import { ButtonLink } from '../components/common/ButtonLink';

/**
 * Where code runs, scoped honestly: Builder Workspace never runs proposed code; Coding Runtime
 * runs the operator's fixed tests in an isolated container, and only when the operator has
 * enabled it. Nothing here claims verified runtime controls or offers execution approvals.
 */
export const SandboxPage = () => (
  <div className="max-w-4xl space-y-6">
    <section aria-labelledby="sandbox-workspace-title" className="space-y-3 rounded-lg border border-surface-800 bg-surface-900 p-5 sm:p-6">
      <h2 id="sandbox-workspace-title" className="text-xl font-semibold text-white">
        Code execution is unavailable in Builder Workspace
      </h2>
      <p className="max-w-prose text-base text-surface-200">
        Builder Workspace reviews proposed source as text. For isolated test runs, see Coding Runtime.
      </p>
      <p className="max-w-prose text-sm text-surface-300">
        No runtime sandbox is connected to Builder Workspace. It has no execution approvals or test runs to show, and
        no container memory, timeout or network controls apply to it.
      </p>
      <p className="max-w-prose text-sm text-surface-300">
        There you can inspect proposed files, approve or reject source changes and download a review packet. Approving
        source never runs or deploys it.
      </p>
      <div className="pt-1">
        <ButtonLink to="/workspace" variant="outline">
          Open Builder Workspace
        </ButtonLink>
      </div>
    </section>

    <section aria-labelledby="sandbox-coding-title" className="space-y-3 rounded-lg border border-surface-800 bg-surface-900 p-5 sm:p-6">
      <h2 id="sandbox-coding-title" className="text-lg font-semibold text-white">
        Isolated test runs
      </h2>
      <p className="max-w-prose text-sm text-surface-300">
        Coding Runtime runs the operator’s fixed tests in an isolated container after the run owner approves the exact
        plan and file scope, and only when the operator has enabled it. A different person then reviews the result.
        Available capabilities on the Coding Runtime page shows whether it is enabled, its fixed commands and which
        files each repository allows it to change.
      </p>
      <div className="pt-1">
        <ButtonLink to="/coding" variant="outline">
          Open Coding Runtime
        </ButtonLink>
      </div>
    </section>
  </div>
);
