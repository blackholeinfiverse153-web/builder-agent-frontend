import React from 'react';
import { Link } from 'react-router-dom';
import {
  FolderGit2,
  Terminal,
  Shield,
  Cpu,
  Plus,
  ArrowRight,
  Code2,
  Server,
  FileCode,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { useHealth } from '../hooks/useHealth';
import { useProjects } from '../hooks/useProjects';
import { Card } from '../components/common/Card';
import { Button } from '../components/common/Button';
import { Badge } from '../components/common/Badge';
import { EmptyState } from '../components/common/EmptyState';
import { getAiProviderStatus, getApprovalPolicyStatus } from '../utils/aiWorkflow';

export const DashboardPage: React.FC = () => {
  const { health, loading: healthLoading, error: healthError } = useHealth();
  const { projects, setActiveProjectId, loading: projectsLoading } = useProjects();

  const isConnected = !healthLoading && !healthError && health !== null;
  const aiStatus = getAiProviderStatus(health, healthLoading, healthError);
  const approvalStatus = getApprovalPolicyStatus(health, healthLoading, healthError);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      <Link
        to="/tasks"
        className="block rounded-xl border border-brand-200 dark:border-brand-500/40 bg-brand-50/70 dark:bg-brand-600/10 p-5 hover:bg-brand-100/70 dark:hover:bg-brand-600/20 transition-colors"
      >
        <span className="block text-xl font-semibold text-ink">Open the task workspace</span>
        <span className="block text-base text-ink-secondary mt-2">
          Plan assigned work, review seven-section guidance, and collect testing and handover
          evidence.
        </span>
      </Link>
      {/* Welcome & Platform Overview */}
      <div className="rounded-xl border border-line bg-panel p-6 shadow-sm dark:shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-brand-500/10 rounded-full blur-3xl -z-10" />
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-xs font-mono uppercase tracking-wider text-brand-700 dark:text-brand-400 bg-brand-50 dark:bg-brand-500/10 px-2.5 py-0.5 rounded border border-brand-200 dark:border-brand-500/20">
                Source review workspace
              </span>
              <span className="text-xs text-ink-muted font-mono">v0.1.0</span>
            </div>
            <h1 className="text-2xl font-bold text-ink tracking-tight">
              BHIV Builder Agent Sandbox
            </h1>
            <p className="text-ink-muted text-xs sm:text-sm mt-1 max-w-2xl leading-relaxed">
              Generate bounded source proposals, inspect changes, and record human approval with
              persistent review evidence. Code execution is unavailable in this release.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <Link to="/projects/new">
              <Button variant="primary" icon={<Plus className="w-4 h-4" />}>
                New Project
              </Button>
            </Link>
            <Link to="/workspace">
              <Button variant="secondary" icon={<Terminal className="w-4 h-4" />}>
                Workspace
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Real-time System Status Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Backend API Status */}
        <Card
          title="Backend Service"
          subtitle="FastAPI Runtime"
          icon={<Server className="w-4 h-4 text-brand-600 dark:text-brand-400" />}
          footer={
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-ink-muted">Endpoint:</span>
              <span className="text-ink-secondary truncate max-w-[180px]">/api/v1/health</span>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-muted">Connection:</span>
              {isConnected ? (
                <Badge variant="success">Connected</Badge>
              ) : healthLoading ? (
                <Badge variant="warning">Checking...</Badge>
              ) : (
                <Badge variant="error">Disconnected</Badge>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-muted">Python Environment:</span>
              <span className="text-xs font-mono text-ink">
                {health?.python_version ? `Python ${health.python_version}` : 'Unknown'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-muted">Database configuration:</span>
              <span className="text-xs font-mono text-ink">
                {!health
                  ? healthLoading
                    ? 'Checking...'
                    : 'Unavailable'
                  : health.database_url_configured
                    ? 'Configured'
                    : 'Not Configured'}
              </span>
            </div>
          </div>
        </Card>

        {/* AI Adapter Status */}
        <Card
          title="AI Provider Adapter"
          subtitle="Inference Configuration"
          icon={<Cpu className="w-4 h-4 text-cyan-600 dark:text-cyan-400" />}
          footer={
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-ink-muted">Generation Gate:</span>
              <span className={aiStatus.gateTextClass}>{aiStatus.gateLabel}</span>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-muted">Configured Provider:</span>
              <Badge variant={aiStatus.badgeVariant}>{aiStatus.badgeLabel}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-muted">Pluggable Interface:</span>
              <span
                className={`text-xs font-mono ${aiStatus.state === 'unavailable' ? 'text-rose-700 dark:text-rose-400' : 'text-emerald-700 dark:text-emerald-400'}`}
              >
                {aiStatus.state === 'unavailable' ? 'Offline' : 'Ready'}
              </span>
            </div>
            <p className="text-[11px] text-ink-muted leading-relaxed">{aiStatus.description}</p>
          </div>
        </Card>

        {/* Execution Sandbox Policy */}
        <Card
          title="Execution Sandbox"
          subtitle="Security & Isolation"
          icon={<Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
          footer={
            <div className="flex items-center justify-between font-mono text-[11px]">
              <span className="text-ink-muted">Approval Policy:</span>
              <span className={`font-medium ${approvalStatus.textClass}`}>
                {approvalStatus.policyLabel}
              </span>
            </div>
          }
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-muted">Human Approval:</span>
              <Badge variant={approvalStatus.badgeVariant}>{approvalStatus.badgeLabel}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-ink-muted">Code execution:</span>
              <span className="text-xs font-mono text-ink">Unavailable</span>
            </div>
            <p className="text-[11px] text-ink-muted leading-relaxed">
              AI proposals never write project files automatically; explicit human approval is
              required before changes are applied.
            </p>
          </div>
        </Card>
      </div>

      {/* Projects Overview Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink tracking-tight flex items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-brand-600 dark:text-brand-400" />
              Software Projects
            </h2>
            <p className="text-xs text-ink-muted mt-0.5">
              {projectsLoading
                ? 'Loading projects from backend...'
                : `${projects.length} project${projects.length === 1 ? '' : 's'} loaded from the backend`}
            </p>
          </div>
          <Link to="/projects">
            <Button variant="ghost" size="sm" icon={<ArrowRight className="w-4 h-4" />}>
              View All
            </Button>
          </Link>
        </div>

        {projectsLoading ? (
          <div className="flex items-center justify-center p-12 border border-line rounded-xl bg-panel text-xs font-mono text-ink-muted">
            <Loader2 className="w-5 h-5 animate-spin mr-2 text-brand-500" />
            Loading projects from backend database...
          </div>
        ) : projects.length === 0 ? (
          <EmptyState
            icon={<FolderGit2 className="w-6 h-6" />}
            title="No projects initialized yet"
            description="Create a project to submit a build instruction and review proposed source."
            actionLabel="Create First Project"
            onAction={() => {
              window.location.hash = '#/projects/new';
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.slice(0, 3).map((project) => (
              <Card
                key={project.id}
                title={project.name}
                subtitle={`${project.language} • ${project.framework}`}
                icon={<FileCode className="w-4 h-4 text-brand-600 dark:text-brand-400" />}
                footer={
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-ink-muted">
                      ID: {project.id.slice(0, 8)}...
                    </span>
                    <Link to="/workspace" onClick={() => setActiveProjectId(project.id)}>
                      <span className="text-brand-600 dark:text-brand-400 hover:text-brand-700 dark:hover:text-brand-300 font-medium text-xs flex items-center gap-1">
                        Open Workspace <ArrowRight className="w-3 h-3" />
                      </span>
                    </Link>
                  </div>
                }
              >
                <p className="text-xs text-ink-muted line-clamp-2 leading-relaxed">
                  {project.description || 'No description provided.'}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <Badge variant="brand" size="sm">
                    {project.language}
                  </Badge>
                  <Badge variant="cyan" size="sm">
                    {project.framework}
                  </Badge>
                  <Badge variant="neutral" size="sm">
                    {project.status}
                  </Badge>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* Quick Action Shortcuts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link to="/workspace" className="group">
          <div className="p-4 rounded-xl border border-line bg-panel hover:bg-elevated/70 hover:border-brand-300 dark:hover:border-brand-500/40 shadow-sm transition-all">
            <Terminal className="w-5 h-5 text-brand-600 dark:text-brand-400 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-xs font-semibold text-ink">Builder Workspace</h3>
            <p className="text-[11px] text-ink-muted mt-1">
              Chat with agent and view project files.
            </p>
          </div>
        </Link>
        <Link to="/editor" className="group">
          <div className="p-4 rounded-xl border border-line bg-panel hover:bg-elevated/70 hover:border-brand-300 dark:hover:border-brand-500/40 shadow-sm transition-all">
            <Code2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-xs font-semibold text-ink">Code Editor</h3>
            <p className="text-[11px] text-ink-muted mt-1">
              Inspect and edit files with CodeMirror 6.
            </p>
          </div>
        </Link>
        <Link to="/sandbox" className="group">
          <div className="p-4 rounded-xl border border-line bg-panel hover:bg-elevated/70 hover:border-brand-300 dark:hover:border-brand-500/40 shadow-sm transition-all">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-xs font-semibold text-ink">Execution Sandbox</h3>
            <p className="text-[11px] text-ink-muted mt-1">
              Review approval gates and security policies.
            </p>
          </div>
        </Link>
        <Link to="/settings" className="group">
          <div className="p-4 rounded-xl border border-line bg-panel hover:bg-elevated/70 hover:border-brand-300 dark:hover:border-brand-500/40 shadow-sm transition-all">
            <Server className="w-5 h-5 text-cyan-600 dark:text-cyan-400 mb-2 group-hover:scale-110 transition-transform" />
            <h3 className="text-xs font-semibold text-ink">API Settings</h3>
            <p className="text-[11px] text-ink-muted mt-1">
              Configure endpoints and AI credentials.
            </p>
          </div>
        </Link>
      </div>
    </div>
  );
};
