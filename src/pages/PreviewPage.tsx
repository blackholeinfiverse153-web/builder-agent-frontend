import React, { useState } from 'react';
import { Monitor, Smartphone, Tablet } from 'lucide-react';
import { ButtonLink } from '../components/common/ButtonLink';

type Viewport = 'desktop' | 'tablet' | 'mobile';

const VIEWPORTS: { value: Viewport; label: string; width: string; Icon: typeof Monitor }[] = [
  { value: 'desktop', label: 'Full width', width: 'w-full', Icon: Monitor },
  { value: 'tablet', label: 'Tablet width (768px)', width: 'max-w-[768px]', Icon: Tablet },
  { value: 'mobile', label: 'Phone width (375px)', width: 'max-w-[375px]', Icon: Smartphone },
];

/**
 * There is nothing to preview: Builder Workspace never starts the application it reviews, and
 * Coding Runtime runs fixed tests without serving the application. The frame width control is
 * kept for when a preview exists.
 */
export const PreviewPage: React.FC = () => {
  const [viewport, setViewport] = useState<Viewport>('desktop');
  const width = VIEWPORTS.find((item) => item.value === viewport)?.width ?? 'w-full';

  return (
    <div className="flex h-[calc(100vh-6rem)] max-w-6xl flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-surface-800 bg-surface-900 px-4 py-2.5">
        <p className="flex items-center gap-2 text-sm text-surface-300">
          <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full border border-surface-400" />
          No application is running
        </p>
        <div role="group" aria-label="Frame width" className="flex items-center gap-0.5 rounded-md border border-surface-700 p-0.5">
          {VIEWPORTS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              aria-pressed={viewport === value}
              aria-label={label}
              title={label}
              onClick={() => setViewport(value)}
              className={`rounded p-1.5 transition-colors ${
                viewport === value ? 'bg-surface-800 text-white' : 'text-surface-400 hover:text-white'
              }`}
            >
              <Icon aria-hidden="true" className="h-4 w-4" />
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto rounded-lg border border-surface-800 bg-surface-950 p-4">
        <div className={`mx-auto h-full rounded-lg border border-dashed border-surface-700 p-6 sm:p-8 ${width}`}>
          <h2 className="text-lg font-semibold text-white">Nothing to preview</h2>
          <div className="mt-2 max-w-prose space-y-2 text-sm text-surface-300">
            <p>
              Builder Workspace reviews proposed source as text. Approving a proposal saves its source; it never starts
              the application, so there is no running application to show here.
            </p>
            <p>
              Coding Runtime runs fixed tests in an isolated container when the operator has enabled it. It does not
              serve the application either.
            </p>
          </div>
          <div className="mt-4">
            <ButtonLink to="/workspace" variant="outline">
              Open Builder Workspace
            </ButtonLink>
          </div>
        </div>
      </div>
    </div>
  );
};
