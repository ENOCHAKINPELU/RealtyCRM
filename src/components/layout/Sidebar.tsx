'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { useState, useEffect } from 'react';
import {
  LayoutDashboard,
  Users,
  Kanban,
  Building2,
  CalendarCheck,
  CheckSquare,
  UserCog,
  ClipboardList,
  BarChart2,
  Workflow,
  Settings,
  ChevronRight,
  Bell,
  AlertTriangle,
  Menu,
  X,
  PanelLeftClose,
  PanelLeft,
  Loader2,
} from 'lucide-react';

// Rendered as a child of next/link's <Link>; useLinkStatus reflects that
// specific link's in-flight navigation state, not global route state.
function NavIcon({ icon: Icon, active }: { icon: React.ElementType; active: boolean }) {
  const { pending } = useLinkStatus();
  if (pending) {
    return <Loader2 className="w-4 h-4 shrink-0 animate-spin text-[#00C8FF]" />;
  }
  return <Icon className={cn('w-4 h-4 shrink-0', active ? 'text-[#1E6FFF]' : '')} />;
}

const navItems = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/leads', label: 'Leads', icon: Users },
  { href: '/pipeline', label: 'Pipeline', icon: Kanban },
  { href: '/properties', label: 'Properties', icon: Building2 },
  { href: '/inspections', label: 'Inspections', icon: CalendarCheck },
  { href: '/follow-ups', label: 'Follow-Ups', icon: CheckSquare },
  { href: '/notifications', label: 'Notifications', icon: Bell },
  { href: '/settings', label: 'Settings', icon: Settings },
];

const adminItems = [
  { href: '/users', label: 'Users', icon: UserCog },
  { href: '/reports', label: 'Reports', icon: BarChart2 },
  { href: '/stalled-leads', label: 'Stalled Leads', icon: AlertTriangle },
  { href: '/workflow-logs', label: 'Workflow Logs', icon: Workflow, adminOnly: true },
  { href: '/audit-log', label: 'Audit Log', icon: ClipboardList, adminOnly: true },
];

interface SidebarProps {
  userRole?: string;
  unreadNotifications?: number;
}

export function Sidebar({ userRole, unreadNotifications = 0 }: SidebarProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  // Close mobile sidebar on route change
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  // Close on outside click (mobile)
  useEffect(() => {
    if (!mobileOpen) return;
    function handler(e: MouseEvent) {
      const aside = document.getElementById('crm-sidebar');
      if (aside && !aside.contains(e.target as Node)) setMobileOpen(false);
    }
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [mobileOpen]);

  const sidebarContent = (
    <aside
      id="crm-sidebar"
      className={cn(
        'flex flex-col bg-[#060D1C] border-r border-white/[0.07] h-screen transition-all duration-200',
        collapsed ? 'w-[64px]' : 'w-64',
        // Mobile: fixed overlay; Desktop: sticky sidebar
        'fixed top-0 left-0 z-40 lg:sticky lg:shrink-0',
        'lg:translate-x-0',
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      )}
    >
      {/* Logo */}
      <div className={cn('border-b border-white/[0.07] flex items-center', collapsed ? 'px-4 py-5 justify-center' : 'px-5 py-5')}>
        {!collapsed ? (
          <Link href="/dashboard" className="flex items-center gap-3 group flex-1 min-w-0">
            <svg width="36" height="36" viewBox="0 0 120 120" className="shrink-0">
              <defs>
                <linearGradient id="sidebarGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#0A1F3C"/>
                  <stop offset="0.55" stopColor="#1E6FFF"/>
                  <stop offset="1" stopColor="#00C8FF"/>
                </linearGradient>
              </defs>
              <rect x="4" y="4" width="112" height="112" rx="28" fill="url(#sidebarGrad)"/>
              <path d="M30 58 L60 34 L90 58" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
              <rect x="38" y="74" width="11" height="16" rx="5" fill="#fff"/>
              <rect x="54.5" y="66" width="11" height="24" rx="5" fill="#fff"/>
              <rect x="71" y="58" width="11" height="32" rx="5" fill="#fff"/>
            </svg>
            <span className="font-extrabold text-xl tracking-tight">
              <span className="text-white">Realty</span>
              <span className="text-[#00C8FF]">CRM</span>
            </span>
          </Link>
        ) : (
          <Link href="/dashboard">
            <svg width="32" height="32" viewBox="0 0 120 120">
              <defs>
                <linearGradient id="sidebarGrad2" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0" stopColor="#0A1F3C"/>
                  <stop offset="0.55" stopColor="#1E6FFF"/>
                  <stop offset="1" stopColor="#00C8FF"/>
                </linearGradient>
              </defs>
              <rect x="4" y="4" width="112" height="112" rx="28" fill="url(#sidebarGrad2)"/>
              <path d="M30 58 L60 34 L90 58" fill="none" stroke="#fff" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round"/>
              <rect x="38" y="74" width="11" height="16" rx="5" fill="#fff"/>
              <rect x="54.5" y="66" width="11" height="24" rx="5" fill="#fff"/>
              <rect x="71" y="58" width="11" height="32" rx="5" fill="#fff"/>
            </svg>
          </Link>
        )}
        {/* Collapse toggle (desktop only) */}
        <button
          onClick={() => setCollapsed(c => !c)}
          className={cn('hidden lg:flex p-1 text-white/30 hover:text-white/70 transition-colors rounded-md', collapsed ? 'mt-2 mx-auto' : 'ml-auto')}
          title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {collapsed ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
        </button>
        {/* Mobile close */}
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden ml-auto p-1 text-white/40 hover:text-white transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav */}
      <nav className="flex-1 px-2 py-4 overflow-y-auto overflow-x-hidden">
        {!collapsed && (
          <p className="text-[10px] font-bold tracking-widest text-white/30 uppercase px-3 mb-2">Main</p>
        )}
        <ul className="space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(item.href + '/');
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  title={collapsed ? item.label : undefined}
                  className={cn(
                    'flex items-center gap-3 rounded-lg text-sm font-medium transition-all relative',
                    collapsed ? 'px-3 py-2.5 justify-center' : 'px-3 py-2.5',
                    active
                      ? 'bg-[#1E6FFF]/20 text-[#00C8FF] border border-[#1E6FFF]/30'
                      : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                  )}
                >
                  <NavIcon icon={Icon} active={active} />
                  {!collapsed && (
                    <>
                      {item.label}
                      {item.href === '/notifications' && unreadNotifications > 0 && (
                        <span className="ml-auto bg-[#1E6FFF] text-white text-[10px] font-bold rounded-full min-w-[18px] h-[18px] flex items-center justify-center px-1">
                          {unreadNotifications > 99 ? '99+' : unreadNotifications}
                        </span>
                      )}
                      {active && item.href !== '/notifications' && <ChevronRight className="w-3 h-3 ml-auto opacity-60" />}
                    </>
                  )}
                  {/* Collapsed notification dot */}
                  {collapsed && item.href === '/notifications' && unreadNotifications > 0 && (
                    <span className="absolute top-1 right-1 w-2 h-2 bg-[#1E6FFF] rounded-full" />
                  )}
                </Link>
              </li>
            );
          })}
        </ul>

        {(userRole === 'administrator' || userRole === 'sales_manager') && (
          <>
            {!collapsed && (
              <p className="text-[10px] font-bold tracking-widest text-white/30 uppercase px-3 mb-2 mt-6">Admin</p>
            )}
            {collapsed && <div className="mt-4 mb-1 border-t border-white/[0.07]" />}
            <ul className="space-y-0.5 mt-1">
              {adminItems
                .filter(item => !('adminOnly' in item && item.adminOnly) || userRole === 'administrator')
                .map((item) => {
                  const Icon = item.icon;
                  const active = pathname === item.href;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        title={collapsed ? item.label : undefined}
                        className={cn(
                          'flex items-center gap-3 rounded-lg text-sm font-medium transition-all',
                          collapsed ? 'px-3 py-2.5 justify-center' : 'px-3 py-2.5',
                          active
                            ? 'bg-[#1E6FFF]/20 text-[#00C8FF] border border-[#1E6FFF]/30'
                            : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                        )}
                      >
                        <NavIcon icon={Icon} active={active} />
                        {!collapsed && item.label}
                      </Link>
                    </li>
                  );
              })}
            </ul>
          </>
        )}
      </nav>

      {/* Version */}
      {!collapsed && (
        <div className="px-5 py-3 border-t border-white/[0.07]">
          <p className="font-mono text-[10px] text-white/20 tracking-widest uppercase">v1.0 MVP · E-Tech Solutions</p>
        </div>
      )}
    </aside>
  );

  return (
    <>
      {/* Mobile hamburger — rendered in the Sidebar's own output so CRM layout stays clean */}
      <button
        onClick={() => setMobileOpen(true)}
        className={cn(
          'lg:hidden fixed top-3 left-3 z-30 p-2 rounded-lg bg-[#060D1C] border border-white/[0.07] text-white/70 hover:text-white transition-colors shadow-lg',
          mobileOpen && 'hidden'
        )}
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Mobile backdrop */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-30 bg-black/50 backdrop-blur-sm"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {sidebarContent}
    </>
  );
}
