import {
  BarChart3,
  Bell,
  Brain,
  FileSpreadsheet,
  GraduationCap,
  History,
  LayoutDashboard,
  LogOut,
  Shield,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import type { AuthUser } from '../types/student';

export type WorkspaceView =
  | 'overview'
  | 'directory'
  | 'register'
  | 'programs'
  | 'security-dashboard'
  | 'ai-analysis'
  | 'incidents'
  | 'audit'
  | 'account';

interface SidebarProps {
  activeView: WorkspaceView;
  onSelectView: (view: WorkspaceView) => void;
  user: AuthUser;
  onSignOut: () => void;
  totalStudents: number | null;
  unreadAlerts: number | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const NAV_ITEMS: Array<{
  id: WorkspaceView;
  label: string;
  icon: typeof LayoutDashboard;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'directory', label: 'Student Directory', icon: Users },
  { id: 'register', label: 'Register Student', icon: UserPlus },
  { id: 'programs', label: 'Courses & Reports', icon: FileSpreadsheet },
  { id: 'security-dashboard', label: 'Security Dashboard', icon: BarChart3 },
  { id: 'ai-analysis', label: 'AI Threat Analysis', icon: Brain },
  { id: 'incidents', label: 'Incidents & Alerts', icon: Bell },
  { id: 'audit', label: 'Audit Trail & Logs', icon: History },
  { id: 'account', label: 'Administrator', icon: Shield },
];

export function Sidebar({
  activeView,
  onSelectView,
  user,
  onSignOut,
  totalStudents,
  unreadAlerts,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-[248px]">
      <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200 shrink-0">
        <button
          type="button"
          onClick={() => {
            onSelectView('overview');
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 rounded-md"
        >
          <div className="w-8 h-8 rounded-lg bg-blue-700 flex items-center justify-center shrink-0">
            <GraduationCap className="w-4 h-4 text-white" />
          </div>
          <span className="font-display text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap">
            ScholarBase
          </span>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 text-slate-500 hover:text-slate-900 rounded-md"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav aria-label="Primary navigation" className="flex-1 px-3 py-5 space-y-1 overflow-y-auto">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectView(item.id);
                onCloseMobile();
              }}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 ${
                isActive
                  ? 'bg-blue-50 text-blue-700'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/70'
              }`}
            >
              <span className="flex items-center gap-2.5 truncate">
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-blue-700' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'directory' && totalStudents !== null && (
                <span className="text-xs font-mono tabular-nums text-slate-500">
                  {totalStudents}
                </span>
              )}
              {item.id === 'incidents' &&
                unreadAlerts !== null &&
                unreadAlerts > 0 && (
                  <span className="text-xs font-mono font-semibold tabular-nums text-rose-700">
                    {unreadAlerts}
                  </span>
                )}
            </button>
          );
        })}
      </nav>

      <div className="p-4 border-t border-slate-200 shrink-0">
        <div className="mb-3">
          <p className="text-sm font-medium text-slate-900 truncate">
            {user.fullName}
          </p>
          <p className="text-xs text-slate-500 truncate">
            @{user.username} · {user.email}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900 transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0">{navContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 flex h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
