import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Card } from '../components/common/Card';
import { Badge } from '../components/common/Badge';

export const SandboxPage = () => (
  <div className="space-y-6 max-w-4xl mx-auto">
    <Card
      title="Code execution is unavailable"
      subtitle="This release generates and reviews source only."
      icon={<ShieldAlert className="w-5 h-5 text-amber-600 dark:text-amber-400" />}
    >
      <Badge variant="warning">Execution disabled</Badge>
      <p className="text-sm text-ink-secondary mt-4">
        No runtime sandbox is connected. There are no execution approvals or test runs to display,
        and no container memory, timeout, or network controls have been verified.
      </p>
      <p className="text-sm text-ink-muted mt-3">
        You can inspect proposed files, approve or reject source changes, and download a review
        packet in the workspace. Source approval does not authorize execution or deployment.
      </p>
      <Link className="inline-block mt-4 text-brand-700 dark:text-brand-300 underline" to="/workspace">
        Open source review workspace
      </Link>
    </Card>
    <Card
      title="Future execution requirements"
      subtitle="Planned controls; not active capabilities."
    >
      <p className="text-sm text-ink-muted">
        A future runner needs a separate authorization boundary, isolated workers, explicit network
        and resource limits, cancellation, artifact retention, and tested recovery. Enabling it
        requires implementation and acceptance tests.
      </p>
    </Card>
  </div>
);
