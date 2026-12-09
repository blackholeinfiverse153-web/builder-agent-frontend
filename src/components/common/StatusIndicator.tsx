import React from 'react';

interface StatusIndicatorProps {
  status: 'online' | 'offline' | 'warning' | 'idle';
  label?: string;
  size?: 'sm' | 'md';
}

/**
 * A static dot beside a label; the label carries the meaning. Nothing pings or pulses. A
 * reachable API is a fact, not a verdict, so "online" is ink rather than success green; red
 * means a request failed, amber that someone must act.
 */
export const StatusIndicator: React.FC<StatusIndicatorProps> = ({
  status,
  label,
  size = 'md',
}) => {
  const dotStyles = {
    online: 'bg-surface-200',
    offline: 'bg-rose-500',
    warning: 'bg-amber-400',
    idle: 'border border-surface-500',
  }[status];

  const dotSize = size === 'sm' ? 'w-2 h-2' : 'w-2.5 h-2.5';

  return (
    <span className="inline-flex items-center gap-2">
      <span aria-hidden="true" className={`inline-flex shrink-0 rounded-full ${dotSize} ${dotStyles}`} />
      {label && <span className="text-sm text-surface-200">{label}</span>}
    </span>
  );
};
