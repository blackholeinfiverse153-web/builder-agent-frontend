import React, { useState, useEffect, useRef } from 'react';
import {
  Terminal,
  FolderTree,
  FileCode,
  Send,
  Eye,
  AlertTriangle,
  CheckCircle2,
  Trash2,
  Plus,
  Check,
  X,
  FileDiff,
  ShieldCheck,
  Cpu,
  Loader2,
} from 'lucide-react';
import { useProjects } from '../hooks/useProjects';
import { useHealth } from '../hooks/useHealth';
import { promptsApi, testingApi, historyApi, jobsApi } from '../services/api';
import {
  ProjectFile,
  ChatMessage,
  LogEntry,
  ActivityHistoryRecord,
  TestResultRecord,
  GenerationJobItem,
  ProposedChange,
} from '../types';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { CodeMirrorEditor } from '../components/editor/CodeMirrorEditor';
import { ReviewEvidence } from '../components/editor/ReviewEvidence';
import {
  executeApprovalAction,
  executePromptSubmission,
  executeRejectionAction,
  findActivePendingJob,
  formatGenerationFailureNotice,
  getAiProviderStatus,
  getApprovalPolicyStatus,
  reconcileSelectedFile,
  parseProposedChanges,
} from '../utils/aiWorkflow';

export const WorkspacePage: React.FC = () => {
  const {
    activeProject,
    projects,
    setActiveProjectId,
    currentFiles,
    filesLoading,
    filesError,
    error: projectsError,
    addFile,
    deleteFile,
    fetchProjectFiles,
  } = useProjects();
  const { health, loading: healthLoading, error: healthError } = useHealth();
  const aiStatus = getAiProviderStatus(health, healthLoading, healthError);
  const approvalStatus = getApprovalPolicyStatus(health, healthLoading, healthError);
  const viewScope = useRef({ projectId: activeProject?.id });
  if (viewScope.current.projectId !== activeProject?.id)
    viewScope.current = { projectId: activeProject?.id };

  // File explorer selection state
  const [selectedFile, setSelectedFile] = useState<ProjectFile | null>(null);

  // Synchronize selectedFile whenever currentFiles changes (updates content, handles deletions/creations)
  useEffect(() => {
    setSelectedFile((prev) => {
      const next = reconcileSelectedFile(currentFiles, prev);
      if (
        prev &&
        next &&
        prev.id === next.id &&
        prev.content === next.content &&
        prev.updated_at === next.updated_at &&
        prev.language === next.language
      ) {
        return prev;
      }
      return next;
    });
  }, [currentFiles]);

  // Prompt chat state
  const [promptInput, setPromptInput] = useState('');
  const [isSubmittingPrompt, setIsSubmittingPrompt] = useState(false);
  const [isLoadingPrompts, setIsLoadingPrompts] = useState(false);
  const [isLoadingMetadata, setIsLoadingMetadata] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorRetryHint, setErrorRetryHint] = useState<string | null>(null);

  // Active Pending AI Generation Job & Proposed Changes
  const [pendingJob, setPendingJob] = useState<GenerationJobItem | null>(null);
  const [reviewJob, setReviewJob] = useState<GenerationJobItem | null>(null);
  const [trackingJobId, setTrackingJobId] = useState<string | null>(null);
  const [proposedChanges, setProposedChanges] = useState<ProposedChange[]>([]);
  const [selectedProposedFile, setSelectedProposedFile] = useState<ProposedChange | null>(null);
  const [isApproving, setIsApproving] = useState(false);
  const [isRejecting, setIsRejecting] = useState(false);

  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      id: 'msg-1',
      sender: 'system',
      content:
        'Workspace initialized. Enter natural language instructions to guide the builder agent.',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  // Reset and load existing prompts for active project from backend
  useEffect(() => {
    let cancelled = false;

    setSelectedFile(null);
    setPendingJob(null);
    setReviewJob(null);
    setTrackingJobId(null);
    setIsSubmittingPrompt(false);
    setIsApproving(false);
    setIsRejecting(false);
    setPromptInput('');
    setLogs([]);
    setProposedChanges([]);
    setSelectedProposedFile(null);
    setErrorMessage(null);
    setErrorRetryHint(null);

    if (!activeProject) {
      setIsLoadingPrompts(false);
      setChatMessages([
        {
          id: 'msg-empty',
          sender: 'system',
          content: 'No active project selected. Select or create a project to begin.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      return;
    }

    const defaultMsgs: ChatMessage[] = [
      {
        id: `msg-init-${activeProject.id}`,
        sender: 'system',
        content: `Project '${activeProject.name}' loaded. Generated source is reviewed here without execution.`,
        timestamp: new Date(activeProject.created_at || Date.now()).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      },
    ];
    setChatMessages(defaultMsgs);
    setIsLoadingPrompts(true);

    promptsApi
      .list(activeProject.id)
      .then(async (existingPrompts) => {
        if (cancelled) return;
        if (existingPrompts && existingPrompts.length > 0) {
          setTrackingJobId(
            existingPrompts.find((p) => p.status === 'running')?.generation_job_id || null,
          );
          const msgs: ChatMessage[] = [...defaultMsgs];

          // Scan across prompts (newest first) for any active pending_review generation job
          try {
            const pendingResolution = await findActivePendingJob(
              existingPrompts,
              jobsApi.getGenerationJob,
            );
            if (cancelled) return;
            if (pendingResolution) {
              setReviewJob(pendingResolution.job);
              setPendingJob(pendingResolution.job);
              setProposedChanges(pendingResolution.changes);
              setSelectedProposedFile(pendingResolution.changes[0] || null);
            } else if (existingPrompts[0]?.generation_job_id) {
              const latestJob = await jobsApi.getGenerationJob(
                existingPrompts[0].generation_job_id,
              );
              if (cancelled) return;
              if (latestJob.proposal_sha256) setReviewJob(latestJob);
            }
          } catch (jobErr: any) {
            if (!cancelled) {
              setErrorMessage(jobErr.message || 'Failed to load pending generation job');
            }
          }

          existingPrompts
            .slice()
            .reverse()
            .forEach((p) => {
              msgs.push({
                id: `prompt-${p.id}`,
                sender: 'user',
                content: p.text,
                timestamp: new Date(p.created_at).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit',
                }),
              });

              if (p.response) {
                const isFailed = p.status === 'failed';
                const isBlocked = p.status === 'blocked_no_provider';
                const notice = isFailed
                  ? formatGenerationFailureNotice(p.response, { status: 'failed' })
                  : isBlocked
                    ? formatGenerationFailureNotice(p.response, { status: 'blocked_no_provider' })
                    : null;
                msgs.push({
                  id: `resp-${p.id}`,
                  sender: 'agent',
                  content: p.response,
                  timestamp: new Date(p.created_at).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  }),
                  status: isFailed || isBlocked ? 'error' : 'delivered',
                  metadata: notice
                    ? {
                        failureHint: notice.retryHint,
                        failureStatus: isBlocked ? 'blocked_no_provider' : 'failed',
                      }
                    : undefined,
                });
              }
            });

          setChatMessages(msgs);
        }
      })
      .catch((err: any) => {
        if (cancelled) return;
        const msg = err.message || 'Failed to load prompts for project';
        setErrorMessage(msg);
        setLogs((prev) => [
          ...prev,
          {
            id: `log-${Date.now()}`,
            timestamp: new Date().toLocaleTimeString(),
            level: 'error',
            source: 'system',
            message: msg,
          },
        ]);
      })
      .finally(() => {
        if (!cancelled) setIsLoadingPrompts(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProject?.id]);

  // Bottom panel tab state
  const [bottomTab, setBottomTab] = useState<'logs' | 'tests' | 'audit'>('logs');
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 'log-1',
      timestamp: new Date().toLocaleTimeString(),
      level: 'info',
      source: 'system',
      message: 'Workspace opened. Backend availability is checked separately.',
    },
  ]);

  // Backend test results and audit history
  const [testResults, setTestResults] = useState<TestResultRecord[]>([]);
  const [auditHistory, setAuditHistory] = useState<ActivityHistoryRecord[]>([]);

  useEffect(() => {
    let cancelled = false;
    setTestResults([]);
    setAuditHistory([]);

    if (!activeProject) {
      setIsLoadingMetadata(false);
      return;
    }

    setIsLoadingMetadata(true);
    Promise.allSettled([testingApi.getResults(activeProject.id), historyApi.list(activeProject.id)])
      .then(([testsRes, historyRes]) => {
        if (cancelled) return;
        if (testsRes.status === 'fulfilled') {
          setTestResults(testsRes.value);
        } else {
          const msg = testsRes.reason?.message || 'Failed to load test results';
          setErrorMessage((prev) => prev || msg);
        }
        if (historyRes.status === 'fulfilled') {
          setAuditHistory(historyRes.value);
        } else {
          const msg = historyRes.reason?.message || 'Failed to load audit history';
          setErrorMessage((prev) => prev || msg);
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoadingMetadata(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeProject?.id]);

  // Reconnect to a recorded generation after a refresh or a lost POST response.
  useEffect(() => {
    if (!trackingJobId) return;
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    const poll = async () => {
      try {
        const job = await jobsApi.getGenerationJob(trackingJobId);
        if (cancelled) return;
        if (job.status !== 'running' && job.status !== 'queued') {
          setTrackingJobId(null);
          const changes = parseProposedChanges(job.proposed_changes_json);
          if (job.status === 'pending_review' && changes.length) {
            setPendingJob(job);
            setReviewJob(job);
            setProposedChanges(changes);
            setSelectedProposedFile(changes[0]);
          } else if (job.status === 'failed')
            setErrorMessage(job.error_message || 'Generation failed. Source was preserved.');
          return;
        }
      } catch {
        if (cancelled) return;
        setErrorMessage(
          'Unable to check the running job. Reconnecting; source status is not yet confirmed.',
        );
      }
      if (!cancelled) timer = setTimeout(poll, 2500);
    };
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [trackingJobId, activeProject?.id]);

  // Handle prompt submission
  const handleSendPrompt = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingPrompt || trackingJobId || !promptInput.trim() || !activeProject) return;
    const operationScope = viewScope.current;

    const userText = promptInput.trim();
    const msgNonce = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setPromptInput('');
    setIsSubmittingPrompt(true);
    setErrorMessage(null);
    setErrorRetryHint(null);

    const userMsg: ChatMessage = {
      id: `usr-${msgNonce}`,
      sender: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    setChatMessages((prev) => [...prev, userMsg]);

    setLogs((prev) => [
      ...prev,
      {
        id: `log-start-${msgNonce}`,
        timestamp: new Date().toLocaleTimeString(),
        level: 'info',
        source: 'agent',
        message: `Dispatching prompt to AI backend for project: ${activeProject.name}...`,
      },
    ]);

    try {
      const outcome = await executePromptSubmission({
        projectId: activeProject.id,
        promptText: userText,
        aiProviderLabel: health?.ai_provider || 'none',
        submitPrompt: promptsApi.submit,
        fetchGenerationJob: jobsApi.getGenerationJob,
      });
      if (viewScope.current !== operationScope) return;
      if (outcome.job?.status === 'running') setTrackingJobId(outcome.job.id);
      if (outcome.job?.proposal_sha256) setReviewJob(outcome.job);

      if (outcome.pendingProposal) {
        setPendingJob(outcome.pendingProposal.job);
        setProposedChanges(outcome.pendingProposal.changes);
        setSelectedProposedFile(outcome.pendingProposal.changes[0] || null);
      } else if (outcome.job && pendingJob?.id === outcome.job.id) {
        setPendingJob(null);
        setProposedChanges([]);
        setSelectedProposedFile(null);
      }

      if (outcome.preservePromptInput) {
        setPromptInput((prev) => prev || userText);
      }

      if (outcome.failureStatus === 'failed' && outcome.failureNotice) {
        setErrorMessage(outcome.failureNotice.message);
        setErrorRetryHint(outcome.failureNotice.retryHint);
      }

      const agentResponseMsg: ChatMessage = {
        id: `ai-${outcome.promptRes.id}`,
        sender: 'agent',
        content: outcome.agentMessageContent,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        status: outcome.agentMessageStatus,
        metadata: outcome.failureNotice
          ? {
              failureStatus: outcome.failureStatus,
              ...(outcome.failureStatus === 'blocked_no_provider'
                ? { failureHint: outcome.failureNotice.retryHint }
                : {}),
            }
          : undefined,
      };
      setChatMessages((prev) =>
        prev.some((m) => m.id === agentResponseMsg.id) ? prev : [...prev, agentResponseMsg],
      );

      setLogs((prev) => [
        ...prev,
        {
          id: `log-res-${msgNonce}`,
          timestamp: new Date().toLocaleTimeString(),
          level: outcome.logLevel,
          source: 'agent',
          message: outcome.logMessage,
        },
      ]);

      // Refresh audit history
      historyApi
        .list(activeProject.id)
        .then((data) => {
          if (viewScope.current === operationScope) setAuditHistory(data);
        })
        .catch(() => {});
    } catch (err: any) {
      if (viewScope.current !== operationScope) return;
      const failure = formatGenerationFailureNotice(err?.message || 'Prompt submission failed', {
        httpStatus: err?.status,
      });
      setErrorMessage(failure.message);
      setErrorRetryHint(failure.retryHint);
      setPromptInput((prev) => prev || userText);

      setLogs((prev) => [
        ...prev,
        {
          id: `log-err-${msgNonce}`,
          timestamp: new Date().toLocaleTimeString(),
          level: 'error',
          source: 'system',
          message: `Prompt submission failed: ${failure.message}`,
        },
      ]);
    } finally {
      if (viewScope.current === operationScope) setIsSubmittingPrompt(false);
    }
  };

  // Handle Human Approval of AI Changes
  const handleApproveChanges = async () => {
    if (!pendingJob || !activeProject || isApproving || isRejecting) return;

    const jobToApprove = pendingJob;
    const operationScope = viewScope.current;
    const changesToApprove = [...proposedChanges];

    setIsApproving(true);
    setErrorMessage(null);
    setErrorRetryHint(null);
    try {
      const outcome = await executeApprovalAction({
        job: jobToApprove,
        proposedChanges: changesToApprove,
        projectId: activeProject.id,
        previousSelectedFile: selectedFile,
        approveJob: jobsApi.approveGenerationJob,
        fetchFiles: fetchProjectFiles,
      });
      if (viewScope.current !== operationScope) return;
      setReviewJob(outcome.updatedJob);
      if (outcome.refreshWarning) setErrorMessage(outcome.refreshWarning);

      setPendingJob(null);
      setProposedChanges([]);
      setSelectedProposedFile(null);
      setSelectedFile(outcome.nextSelectedFile);

      setChatMessages((prev) => [
        ...prev,
        {
          id: `approved-${outcome.updatedJob.id}`,
          sender: 'system',
          content: outcome.confirmationText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: 'delivered',
          metadata: { filesModified: outcome.approvedPaths },
        },
      ]);

      setLogs((prev) => [
        ...prev,
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          level: 'success',
          source: 'agent',
          message: `Human approval confirmed. AI changes from job #${outcome.updatedJob.id.slice(0, 8)} applied to project files.`,
        },
      ]);

      // Refresh audit history
      historyApi
        .list(activeProject.id)
        .then((data) => {
          if (viewScope.current === operationScope) setAuditHistory(data);
        })
        .catch(() => {});
    } catch (err: any) {
      if (viewScope.current !== operationScope) return;
      const msg = err.message || 'Failed to approve changes';
      setErrorMessage(msg);
      if (err?.status === 409)
        setErrorRetryHint(
          'Reload the workspace. If source changed, reject this proposal and generate a new one.',
        );
      if (err?.status === 400 && /already been (approved|rejected)/i.test(msg)) {
        setPendingJob(null);
        setProposedChanges([]);
        setSelectedProposedFile(null);
      }
      setLogs((prev) => [
        ...prev,
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          level: 'error',
          source: 'system',
          message: msg,
        },
      ]);
    } finally {
      if (viewScope.current === operationScope) setIsApproving(false);
    }
  };

  // Handle Human Rejection of AI Changes
  const handleRejectChanges = async () => {
    if (!pendingJob || !activeProject || isApproving || isRejecting) return;

    const jobToReject = pendingJob;
    const operationScope = viewScope.current;
    setIsRejecting(true);
    setErrorMessage(null);
    setErrorRetryHint(null);
    try {
      const { updatedJob, confirmationText } = await executeRejectionAction({
        job: jobToReject,
        rejectJob: jobsApi.rejectGenerationJob,
      });
      if (viewScope.current !== operationScope) return;
      setReviewJob(updatedJob);
      setPendingJob(null);
      setProposedChanges([]);
      setSelectedProposedFile(null);

      setChatMessages((prev) => [
        ...prev,
        {
          id: `rejected-${updatedJob.id}`,
          sender: 'system',
          content: confirmationText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          status: 'delivered',
        },
      ]);

      setLogs((prev) => [
        ...prev,
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          level: 'warn',
          source: 'agent',
          message: `Human rejection confirmed. Proposal #${updatedJob.id.slice(0, 8)} discarded (original files preserved).`,
        },
      ]);

      // Refresh audit history
      historyApi
        .list(activeProject.id)
        .then((data) => {
          if (viewScope.current === operationScope) setAuditHistory(data);
        })
        .catch(() => {});
    } catch (err: any) {
      if (viewScope.current !== operationScope) return;
      const msg = err.message || 'Failed to reject changes';
      setErrorMessage(msg);
      if (err?.status === 400 && /already been (approved|rejected)/i.test(msg)) {
        setPendingJob(null);
        setProposedChanges([]);
        setSelectedProposedFile(null);
      }
      setLogs((prev) => [
        ...prev,
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          level: 'error',
          source: 'system',
          message: msg,
        },
      ]);
    } finally {
      if (viewScope.current === operationScope) setIsRejecting(false);
    }
  };

  // Quick file creation
  const handleCreateFile = async () => {
    if (!activeProject) return;
    const operationScope = viewScope.current;
    const fileName = window.prompt('Enter file name (e.g., main.py, app.ts):');
    if (!fileName || !fileName.trim()) return;

    const trimmed = fileName.trim().replace(/\\/g, '/');
    const filePath = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
    const fileNameOnly = filePath.split('/').pop() || trimmed;
    const ext = fileNameOnly.split('.').pop() || '';
    const langMap: Record<string, string> = {
      py: 'python',
      ts: 'typescript',
      js: 'javascript',
      json: 'json',
      md: 'markdown',
      html: 'html',
      css: 'css',
    };

    try {
      const created = await addFile(activeProject.id, {
        name: fileNameOnly,
        path: filePath,
        content: '',
        language: langMap[ext] || 'plaintext',
        is_folder: false,
      });
      if (viewScope.current !== operationScope) return;
      setSelectedProposedFile(null);
      setSelectedFile(created);
      setErrorMessage(null);
      setLogs((prev) => [
        ...prev,
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          level: 'info',
          source: 'agent',
          message: `Created file '${created.path}' in project.`,
        },
      ]);
    } catch (err: any) {
      if (viewScope.current !== operationScope) return;
      setErrorMessage(err.message || 'Failed to create file');
    }
  };

  const handleDeleteFile = async (fileId: string, filePath: string) => {
    if (!activeProject) return;
    const operationScope = viewScope.current;
    if (!window.confirm(`Delete file '${filePath}'?`)) return;

    try {
      await deleteFile(activeProject.id, fileId);
      if (viewScope.current !== operationScope) return;
      if (selectedFile?.id === fileId) {
        setSelectedFile(null);
      }
      setErrorMessage(null);
      setLogs((prev) => [
        ...prev,
        {
          id: `log-${Date.now()}`,
          timestamp: new Date().toLocaleTimeString(),
          level: 'info',
          source: 'agent',
          message: `Deleted file '${filePath}'.`,
        },
      ]);
    } catch (err: any) {
      if (viewScope.current !== operationScope) return;
      setErrorMessage(err.message || 'Failed to delete file');
    }
  };

  return (
    <div className="min-h-[calc(100vh-5rem)] lg:h-[calc(100vh-5rem)] flex flex-col gap-3">
      {/* Workspace Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-panel border border-line rounded-lg text-xs shrink-0 shadow-sm">
        <div className="flex items-center gap-3 min-w-0 max-w-full">
          <span className="font-mono text-ink-muted">Project:</span>
          {projects.length > 0 ? (
            <select
              aria-label="Active project"
              value={activeProject?.id || ''}
              onChange={(e) => setActiveProjectId(e.target.value)}
              className="min-w-0 max-w-full bg-elevated border border-line-strong rounded px-2.5 py-1 text-xs text-ink focus:outline-none focus:border-brand-500 font-mono"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.language})
                </option>
              ))}
            </select>
          ) : (
            <span className="text-amber-700 dark:text-amber-400 font-mono">No active project</span>
          )}
          {activeProject && (
            <Badge variant="cyan" size="sm">
              {activeProject.framework}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`hidden sm:inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border ${
              aiStatus.state === 'gemini'
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-400/10 border-emerald-200 dark:border-emerald-400/20'
                : aiStatus.state === 'unavailable'
                  ? 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-400/10 border-rose-200 dark:border-rose-400/20'
                  : aiStatus.state === 'none'
                    ? 'text-amber-800 dark:text-amber-400 bg-amber-50 dark:bg-amber-400/10 border-amber-200 dark:border-amber-400/20'
                    : 'text-cyan-800 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-400/10 border-cyan-200 dark:border-cyan-400/20'
            }`}
          >
            {aiStatus.state === 'none' || aiStatus.state === 'unavailable' ? (
              <AlertTriangle className="w-3 h-3" />
            ) : (
              <Cpu className="w-3 h-3" />
            )}
            AI Provider: {aiStatus.badgeLabel}
          </span>
          <span
            className={`inline-flex items-center gap-1 text-[11px] font-mono px-2 py-0.5 rounded border ${
              approvalStatus.state === 'required'
                ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-400/10 border-emerald-200 dark:border-emerald-400/20'
                : approvalStatus.state === 'unavailable'
                  ? 'text-rose-700 dark:text-rose-400 bg-rose-50 dark:bg-rose-400/10 border-rose-200 dark:border-rose-400/20'
                  : 'text-amber-800 dark:text-amber-400 bg-amber-50 dark:bg-amber-400/10 border-amber-200 dark:border-amber-400/20'
            }`}
          >
            <ShieldCheck className="w-3 h-3" /> Human Gate: {approvalStatus.badgeLabel}
          </span>
        </div>
      </div>

      {reviewJob && <ReviewEvidence key={reviewJob.id} job={reviewJob} />}
      {trackingJobId && (
        <p role="status" className="text-xs text-amber-700 dark:text-amber-300">
          Generation is still running. Its recorded status is being checked; source has not been
          changed.
        </p>
      )}
      {/* Main 3-Column Work Area */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-0">
        {/* Left Column: File Explorer (3 cols) */}
        <div className="lg:col-span-3 rounded-lg border border-line bg-panel flex flex-col overflow-hidden shadow-sm">
          <div className="px-3 py-2 border-b border-line bg-elevated/60 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-secondary font-mono flex items-center gap-1.5">
              <FolderTree className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" /> Files
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={handleCreateFile}
                disabled={!activeProject}
                className="p-1 rounded text-ink-muted hover:text-brand-600 dark:hover:text-brand-300 hover:bg-subtle transition-colors disabled:opacity-50"
                title="Create file"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
              <span className="text-[10px] font-mono text-ink-muted">
                {currentFiles.length} items
              </span>
            </div>
          </div>
          <div className="flex-1 p-2 overflow-y-auto space-y-0.5">
            {filesLoading ? (
              <div className="p-4 flex items-center justify-center gap-2 text-xs font-mono text-ink-muted">
                <Loader2 className="w-3.5 h-3.5 animate-spin text-brand-500" />
                <span>Loading files...</span>
              </div>
            ) : filesError ? (
              <p className="text-xs text-rose-700 dark:text-rose-400 p-2 font-mono text-center">
                {filesError}
              </p>
            ) : currentFiles.length > 0 ? (
              currentFiles.map((f) => {
                const isSelected = selectedFile?.id === f.id && !selectedProposedFile;
                return (
                  <div
                    key={f.id}
                    onClick={() => {
                      setSelectedFile(f);
                      setSelectedProposedFile(null);
                    }}
                    className={`group flex items-center justify-between px-2 py-1 text-xs font-mono rounded cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-brand-50 text-brand-700 border border-brand-200 dark:bg-brand-600/20 dark:text-brand-300 dark:border-brand-500/30'
                        : 'text-ink-muted hover:text-ink hover:bg-elevated border border-transparent'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 truncate">
                      <FileCode
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-brand-600 dark:text-brand-400' : 'text-ink-faint'
                        }`}
                      />
                      <span className="truncate">{f.name}</span>
                    </div>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteFile(f.id, f.path);
                      }}
                      className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 transition-opacity"
                      title="Delete file"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                );
              })
            ) : (
              <p className="text-xs text-ink-muted p-2 font-mono text-center">
                No files in project
              </p>
            )}
          </div>
        </div>

        {/* Center Column: AI Prompt & Chat Area (5 cols) */}
        <div className="lg:col-span-5 rounded-lg border border-line bg-panel flex flex-col overflow-hidden shadow-sm">
          <div className="px-3 py-2 border-b border-line bg-elevated/60 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-secondary font-mono flex items-center gap-1.5">
              <Terminal className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" /> Agent Conversation
            </span>
            <span className="text-[10px] font-mono text-ink-muted">
              {isSubmittingPrompt
                ? 'Generating...'
                : isLoadingPrompts
                  ? 'Loading...'
                  : 'FastAPI Backend'}
            </span>
          </div>

          {/* Error Banner */}
          {(errorMessage || projectsError) && (
            <div
              role="alert"
              className="p-2.5 mx-3 mt-3 rounded-lg bg-rose-50 dark:bg-rose-500/10 border border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300 text-xs font-mono flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5" />
              <div className="flex-1 space-y-1">
                <p>{errorMessage || projectsError}</p>
                {errorMessage && errorRetryHint && (
                  <p className="text-[11px] text-rose-600 dark:text-rose-200/80">
                    {errorRetryHint}
                  </p>
                )}
              </div>
              {errorMessage && (
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    setErrorRetryHint(null);
                  }}
                  className="text-ink-muted hover:text-ink"
                  aria-label="Dismiss error"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Pending Changes Review Card (Phase 6 Human Approval Gate) */}
          {pendingJob && proposedChanges.length > 0 && (
            <div className="m-3 p-3.5 rounded-xl border border-amber-300 dark:border-amber-500/40 bg-amber-50/70 dark:bg-amber-950/20 backdrop-blur-md shadow-md space-y-3 font-mono text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileDiff className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                  <span className="font-bold text-ink">AI Proposed Code Changes</span>
                  <Badge variant="warning" size="sm">
                    Pending Approval
                  </Badge>
                </div>
                <span className="text-[10px] text-ink-muted">
                  Model: {pendingJob.model || 'gemini'}
                </span>
              </div>

              {pendingJob.explanation && (
                <p className="text-[11px] text-ink-secondary bg-panel p-2.5 rounded border border-line leading-relaxed font-sans">
                  {pendingJob.explanation}
                </p>
              )}

              {/* Proposed Files List */}
              <div className="space-y-1">
                <span className="text-[10px] text-ink-muted uppercase tracking-wider">
                  Proposed Files ({proposedChanges.length}):
                </span>
                <div className="space-y-1">
                  {proposedChanges.map((change, idx) => (
                    <div
                      key={idx}
                      onClick={() => setSelectedProposedFile(change)}
                      className={`flex items-center justify-between px-2.5 py-1.5 rounded cursor-pointer transition-colors ${
                        selectedProposedFile?.path === change.path
                          ? 'bg-amber-100 dark:bg-amber-500/20 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-500/30'
                          : 'bg-panel text-ink-secondary hover:bg-elevated border border-line'
                      }`}
                    >
                      <span className="truncate">{change.path}</span>
                      <Badge
                        size="sm"
                        variant={
                          change.action === 'create'
                            ? 'success'
                            : change.action === 'delete'
                              ? 'error'
                              : 'warning'
                        }
                      >
                        {change.action.toUpperCase()}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-amber-200 dark:border-surface-800">
                <Button
                  size="sm"
                  variant="outline"
                  loading={isRejecting}
                  disabled={isApproving}
                  onClick={handleRejectChanges}
                  icon={<X className="w-3.5 h-3.5" />}
                >
                  Reject Proposal
                </Button>
                <Button
                  size="sm"
                  variant="primary"
                  loading={isApproving}
                  disabled={
                    isRejecting ||
                    pendingJob.base_revision == null ||
                    !pendingJob.proposal_sha256 ||
                    !pendingJob.validation_json
                  }
                  onClick={handleApproveChanges}
                  icon={<Check className="w-3.5 h-3.5" />}
                >
                  Approve & Apply Changes
                </Button>
              </div>
            </div>
          )}

          {/* Messages list */}
          <div className="flex-1 p-3 overflow-y-auto space-y-3 font-mono text-xs">
            {chatMessages.map((msg) => (
              <div
                key={msg.id}
                className={`p-3 rounded-lg border ${
                  msg.sender === 'user'
                    ? 'bg-brand-50 dark:bg-brand-950/40 border-brand-200 dark:border-brand-500/30 text-ink ml-4'
                    : msg.sender === 'system'
                      ? 'bg-elevated/70 border-line text-ink-muted'
                      : 'bg-panel border-line text-ink-secondary mr-4'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-ink-muted mb-1">
                  <span className="font-bold uppercase tracking-wider text-brand-600 dark:text-brand-400">
                    {msg.sender}
                  </span>
                  <span>{msg.timestamp}</span>
                </div>
                <p className="whitespace-pre-wrap leading-relaxed">{msg.content}</p>
                {msg.status === 'error' && (
                  <div className="mt-2 space-y-1">
                    <div
                      className={`text-[10px] flex items-center gap-1 ${
                        msg.metadata?.failureStatus === 'failed'
                          ? 'text-rose-700 dark:text-rose-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                      <span>
                        {msg.metadata?.failureStatus === 'failed'
                          ? 'Generation Failed'
                          : 'Action Notice / Blocked'}
                      </span>
                    </div>
                    {msg.metadata?.failureHint && (
                      <p className="text-[10px] text-ink-muted leading-relaxed">
                        {msg.metadata.failureHint}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Prompt input form */}
          <form
            onSubmit={handleSendPrompt}
            className="p-2 border-t border-line bg-elevated/50"
          >
            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Build instruction"
                maxLength={4000}
                placeholder={
                  isSubmittingPrompt
                    ? 'AI generation in progress...'
                    : activeProject
                      ? 'Instruct agent: "Add an endpoint /users with Pydantic model"...'
                      : 'Select or create a project first...'
                }
                disabled={!activeProject || isSubmittingPrompt || !!trackingJobId}
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                className="flex-1 min-w-0 bg-panel border border-line-strong rounded-lg px-3 py-2 text-xs text-ink placeholder-ink-faint focus:outline-none focus:border-brand-500 font-mono disabled:opacity-50"
              />
              <Button
                type="submit"
                variant="primary"
                size="sm"
                loading={isSubmittingPrompt}
                disabled={
                  !activeProject || !promptInput.trim() || isSubmittingPrompt || !!trackingJobId
                }
                icon={<Send className="w-3.5 h-3.5" />}
              >
                Submit
              </Button>
            </div>
          </form>
        </div>

        {/* Right Column: Code & Diff Preview Panel (4 cols) */}
        <div className="lg:col-span-4 rounded-lg border border-line bg-panel flex flex-col overflow-hidden shadow-sm">
          <div className="px-3 py-2 border-b border-line bg-elevated/60 flex items-center justify-between text-xs">
            <span className="font-semibold text-ink-secondary font-mono flex items-center gap-1.5 truncate">
              {selectedProposedFile ? (
                <>
                  <FileDiff className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" />
                  <span className="text-amber-700 dark:text-amber-300">
                    Proposed: {selectedProposedFile.path}
                  </span>
                </>
              ) : selectedFile ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-cyan-600 dark:text-cyan-400 shrink-0" />
                  <span>{selectedFile.name}</span>
                </>
              ) : (
                'Code Preview'
              )}
            </span>
            <span className="text-[10px] font-mono text-ink-muted">
              {selectedProposedFile
                ? `${selectedProposedFile.action.toUpperCase()} (${selectedProposedFile.language})`
                : selectedFile?.language || 'raw'}
            </span>
          </div>
          <div className="flex-1 p-2 overflow-hidden bg-panel">
            {selectedProposedFile ? (
              <div className="h-full overflow-y-auto space-y-3 text-xs">
                <section aria-label="Current source">
                  <h3 className="text-ink-muted mb-1">Current source</h3>
                  <pre className="whitespace-pre-wrap break-words rounded border border-line bg-elevated p-2 text-ink-secondary">
                    {currentFiles.find((f) => f.path === selectedProposedFile.path)?.content ??
                      '(File does not exist)'}
                  </pre>
                </section>
                <section aria-label="Proposed source">
                  <h3 className="text-amber-700 dark:text-amber-300 mb-1">
                    {selectedProposedFile.action === 'delete'
                      ? 'Proposed deletion'
                      : 'Proposed source'}
                  </h3>
                  <pre className="whitespace-pre-wrap break-words rounded border border-amber-300 dark:border-amber-500/30 bg-elevated p-2 text-ink">
                    {selectedProposedFile.action === 'delete'
                      ? 'This file will be deleted only after approval.'
                      : selectedProposedFile.content}
                  </pre>
                </section>
              </div>
            ) : selectedFile ? (
              <CodeMirrorEditor
                value={selectedFile.content}
                language={selectedFile.language}
                readOnly={true}
              />
            ) : (
              <div className="h-full flex items-center justify-center text-xs font-mono text-ink-muted">
                Select a file from the explorer or review proposed AI changes
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: Logs & Output Panel */}
      <div className="h-44 rounded-lg border border-line bg-panel flex flex-col overflow-hidden shrink-0 shadow-sm">
        {/* Tab Header */}
        <div className="px-3 py-1.5 border-b border-line bg-elevated/60 flex items-center justify-between text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setBottomTab('logs')}
              className={`px-2.5 py-1 rounded font-mono text-xs transition-colors ${
                bottomTab === 'logs'
                  ? 'bg-panel text-ink font-medium shadow-sm border border-line'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Workspace Logs ({logs.length})
            </button>
            <button
              onClick={() => setBottomTab('tests')}
              className={`px-2.5 py-1 rounded font-mono text-xs transition-colors ${
                bottomTab === 'tests'
                  ? 'bg-panel text-ink font-medium shadow-sm border border-line'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Test Results ({testResults.length})
            </button>
            <button
              onClick={() => setBottomTab('audit')}
              className={`px-2.5 py-1 rounded font-mono text-xs transition-colors ${
                bottomTab === 'audit'
                  ? 'bg-panel text-ink font-medium shadow-sm border border-line'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Audit History ({auditHistory.length})
            </button>
          </div>
          <button
            onClick={() => setLogs([])}
            className="p-1 rounded text-ink-muted hover:text-rose-600 dark:hover:text-rose-400 transition-colors"
            title="Clear logs"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 p-2.5 font-mono text-xs overflow-y-auto space-y-1 bg-panel">
          {bottomTab === 'logs' &&
            (logs.length === 0 ? (
              <p className="text-ink-muted text-[11px]">No active logs.</p>
            ) : (
              logs.map((log) => (
                <div key={log.id} className="flex items-start gap-2 text-[11px] leading-relaxed">
                  <span className="text-ink-muted shrink-0">[{log.timestamp}]</span>
                  <span
                    className={`font-semibold shrink-0 uppercase text-[10px] px-1 rounded ${
                      log.level === 'warn'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-400'
                        : log.level === 'error'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-400'
                          : log.level === 'success'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-400'
                            : 'bg-brand-100 text-brand-700 dark:bg-brand-500/20 dark:text-brand-400'
                    }`}
                  >
                    {log.level}
                  </span>
                  <span className="text-ink-secondary">{log.message}</span>
                </div>
              ))
            ))}

          {bottomTab === 'tests' && (
            <div className="space-y-1 text-[11px]">
              {isLoadingMetadata ? (
                <p className="text-ink-muted text-[11px] flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading test results...
                </p>
              ) : testResults.length === 0 ? (
                <p className="text-ink-muted text-[11px]">
                  No test runs recorded for this project in the backend database.
                </p>
              ) : (
                testResults.map((r) => (
                  <div
                    key={r.id}
                    className="flex items-center gap-2 text-emerald-700 dark:text-emerald-400"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {r.test_suite} [Passed: {r.passed_count}, Failed: {r.failed_count}] (
                      {r.duration_seconds.toFixed(2)}s)
                    </span>
                  </div>
                ))
              )}
            </div>
          )}

          {bottomTab === 'audit' && (
            <div className="text-[11px] text-ink-muted space-y-1">
              {isLoadingMetadata ? (
                <p className="text-ink-muted text-[11px] flex items-center gap-1.5">
                  <Loader2 className="w-3 h-3 animate-spin" /> Loading audit history...
                </p>
              ) : auditHistory.length === 0 ? (
                <p className="text-ink-muted text-[11px]">No activity history logged yet.</p>
              ) : (
                auditHistory.map((h) => (
                  <div key={h.id} className="flex items-start gap-2 leading-relaxed">
                    <span className="text-ink-muted shrink-0">
                      [{new Date(h.created_at).toLocaleTimeString()}]
                    </span>
                    <span className="text-cyan-700 dark:text-cyan-400 font-semibold uppercase text-[10px]">
                      {h.action_type}:
                    </span>
                    <span className="text-ink-secondary">{h.description}</span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
