import React from 'react';
import { Menu, Activity, ShieldAlert, Cpu, LogOut, User as UserIcon } from 'lucide-react';
import { HealthData } from '../../types';
import { StatusIndicator } from '../common/StatusIndicator';
import { useAuth } from '../../context/AuthContext';
import { getAiProviderStatus, getApprovalPolicyStatus } from '../../utils/aiWorkflow';

interface TopNavProps {
  pageTitle: string;
  health: HealthData | null;
  healthLoading: boolean;
  healthError: string | null;
  onOpenMobileSidebar: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  pageTitle,
  health,
  healthLoading,
  healthError,
  onOpenMobileSidebar,
}) => {
  const { user, logout } = useAuth();
  const isConnected = !healthLoading && !healthError && health !== null;
  const aiStatus = getAiProviderStatus(health, healthLoading, healthError);
  const approvalStatus = getApprovalPolicyStatus(health, healthLoading, healthError);

  return (
    <header className="h-14 border-b border-surface-800 bg-surface-950/80 backdrop-blur-md px-4 lg:px-6 flex items-center justify-between sticky top-0 z-30">
      {/* Left section: mobile hamburger & page title */}
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="lg:hidden min-w-[40px] min-h-[40px] flex items-center justify-center rounded-lg text-surface-300 hover:text-white hover:bg-surface-800 transition-colors"
          aria-label="Open navigation menu"
          title="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <h1 className="text-sm sm:text-base font-semibold text-white tracking-tight truncate">{pageTitle}</h1>
      </div>

      {/* Right section: System telemetry & user auth pills */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* Compact mobile status indicator */}
        <div
          className="flex sm:hidden items-center gap-1.5 px-2 py-1 rounded-md bg-surface-900 border border-surface-800 text-xs"
          title={isConnected ? `FastAPI v${health?.version} · AI: ${aiStatus.badgeLabel}` : 'API Disconnected'}
        >
          <StatusIndicator
            status={isConnected ? 'online' : healthLoading ? 'warning' : 'offline'}
            size="sm"
          />
          <span className={`font-mono ${aiStatus.navTextClass}`}>{aiStatus.badgeLabel}</span>
        </div>

        {/* Backend health status indicator */}
        <div className="hidden sm:flex items-center gap-2 px-2.5 py-1 rounded-md bg-surface-900 border border-surface-800 text-xs">
          <Activity className="w-3.5 h-3.5 text-surface-400" />
          <StatusIndicator
            status={isConnected ? 'online' : healthLoading ? 'warning' : 'offline'}
            label={
              isConnected
                ? `FastAPI v${health?.version}`
                : healthLoading
                  ? 'Connecting...'
                  : 'API Disconnected'
            }
            size="sm"
          />
        </div>

        {/* AI Provider Indicator */}
        <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-900 border border-surface-800 text-xs font-mono">
          <Cpu className="w-3.5 h-3.5 text-cyan-400" />
          <span className="text-surface-400">AI:</span>
          <span className={aiStatus.navTextClass}>{aiStatus.badgeLabel}</span>
        </div>

        {/* Sandbox Approval Policy Pill */}
        <div
          className={`hidden md:flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-surface-900 border border-surface-800 text-xs font-mono ${approvalStatus.textClass}`}
        >
          <ShieldAlert className="w-3.5 h-3.5" />
          <span>{approvalStatus.navLabel}</span>
        </div>

        {/* Authenticated User Menu & Logout */}
        {user ? (
          <div className="flex items-center gap-2 pl-2 border-l border-surface-800">
            <div className="flex items-center gap-2 text-xs font-mono text-surface-300">
              <div className="w-8 h-8 rounded-full bg-brand-600/20 border border-brand-500/40 flex items-center justify-center text-xs font-semibold text-brand-200 shrink-0">
                {user.email.slice(0, 2).toUpperCase()}
              </div>
              <span className="hidden xl:inline truncate max-w-[160px] text-xs text-surface-300">
                {user.email}
              </span>
            </div>
            <button
              type="button"
              onClick={logout}
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-surface-400 hover:text-rose-400 hover:bg-surface-800 transition-colors"
              aria-label="Sign Out"
              title="Sign Out"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-2 pl-2 border-l border-surface-800">
            <div className="w-7 h-7 rounded-full bg-surface-800 flex items-center justify-center text-surface-500">
              <UserIcon className="w-3.5 h-3.5" />
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
