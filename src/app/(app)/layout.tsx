'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useSession, signOut } from 'next-auth/react';
import {
  TrendingUp,
  LayoutDashboard,
  BookOpen,
  PlusCircle,
  FolderOpen,
  HelpCircle,
  Settings,
  LogOut,
  Shield,
  ChevronRight,
  Menu,
  X,
  Info,
  Stethoscope,
  Users,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { CookieSettingsButton } from '@/components/consent/consent-manager';
import AuthProvider from '@/components/shared/auth-provider';

const NAV_ITEMS = [
  { href: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { href: '/scenarios', label: 'Scenarios', icon: BookOpen },
  { href: '/campaigns/new', label: 'New Campaign', icon: PlusCircle },
  { href: '/campaigns', label: 'My Campaigns', icon: FolderOpen },
  { href: '/cases', label: 'Diagnosis Cases', icon: Stethoscope },
  { href: '/batches', label: 'Batches', icon: Users },
  { href: '/settings', label: 'Settings & privacy', icon: Settings },
  { href: '/help/kpis', label: 'KPI Help', icon: HelpCircle },
  { href: '/about', label: 'About GrowthLab', icon: Info },
];

const ADMIN_ITEMS = [
  { href: '/admin/scenarios', label: 'Admin', icon: Shield },
  { href: '/admin/metrics', label: 'Launch metrics', icon: Shield },
];

function AppLayoutContent({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const isAdmin = (session?.user as { role?: string })?.role === 'ADMIN';
  const router = useRouter();
  const needsAge = Boolean(session?.user) && (session?.user as { isAdult?: boolean }).isAdult !== true;

  // New Google accounts confirm they are 18+ before using the app.
  useEffect(() => {
    if (needsAge) router.replace(`/confirm-age?callbackUrl=${encodeURIComponent(pathname)}`);
  }, [needsAge, pathname, router]);

  return (
    <div className="min-h-screen bg-surface-0 flex">
      {/* ─── Sidebar ───────────────────────────────────────────────────── */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-surface-1 border-r border-border-subtle flex flex-col transition-transform lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Logo */}
        <div className="flex items-center gap-2 px-6 py-5 border-b border-border-subtle">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-brand-400 to-accent-500">
            <TrendingUp className="h-5 w-5 text-white" />
          </div>
          <span className="text-lg font-bold text-text-primary">GrowthLab</span>
          <button
            onClick={() => setSidebarOpen(false)}
            className="ml-auto lg:hidden text-text-tertiary hover:text-text-primary"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/about' && pathname.startsWith(item.href + '/'));
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-brand-500/10 text-brand-400 border border-brand-500/20'
                    : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'
                }`}
              >
                <item.icon className="h-4.5 w-4.5" />
                {item.label}
                {isActive && <ChevronRight className="h-3.5 w-3.5 ml-auto" />}
              </Link>
            );
          })}

          {isAdmin && (
            <>
              <div className="border-t border-border-subtle my-3" />
              {ADMIN_ITEMS.map((item) => {
                const isActive = pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setSidebarOpen(false)}
                    className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-brand-500/10 text-brand-400 border border-brand-500/20'
                        : 'text-text-secondary hover:text-text-primary hover:bg-surface-2'
                    }`}
                  >
                    <item.icon className="h-4.5 w-4.5" />
                    {item.label}
                  </Link>
                );
              })}
            </>
          )}
        </nav>

        {/* User Menu */}
        <div className="border-t border-border-subtle px-3 py-4 space-y-1">
          <div className="flex items-center gap-3 px-3 py-2 mb-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-500/20 text-brand-400 text-sm font-bold">
              {session?.user?.name?.[0]?.toUpperCase() || '?'}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-text-primary truncate">
                {session?.user?.name || 'User'}
              </p>
              <p className="text-xs text-text-tertiary truncate">
                {session?.user?.email}
              </p>
            </div>
          </div>
          <button
            onClick={() => signOut({ callbackUrl: '/' })}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-xl text-sm text-text-secondary hover:text-danger hover:bg-danger/10 transition-all"
          >
            <LogOut className="h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      {/* ─── Sidebar overlay (mobile) ──────────────────────────────────── */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* ─── Main Content ──────────────────────────────────────────────── */}
      <div className="flex-1 min-w-0 lg:ml-64 flex flex-col min-h-screen">
        {/* Top bar (mobile) */}
        <header className="sticky top-0 z-20 glass-strong lg:hidden">
          <div className="flex items-center gap-3 px-4 py-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="text-text-secondary hover:text-text-primary"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="flex h-6 w-6 items-center justify-center rounded-md bg-gradient-to-br from-brand-400 to-accent-500">
                <TrendingUp className="h-3.5 w-3.5 text-white" />
              </div>
              <span className="text-sm font-bold text-text-primary">GrowthLab</span>
            </div>
          </div>
        </header>

        {/* Training disclaimer */}
        <div className="training-disclaimer">
          Training simulation: results are educational, not live media forecasts.
        </div>

        {/* Page content */}
        <main className="flex-1 p-4 md:p-6 lg:p-8">
          {needsAge ? null : children}
        </main>
        <footer className="px-4 md:px-6 lg:px-8 py-4 text-xs text-text-tertiary flex flex-wrap gap-4 border-t border-border-subtle">
          <a href="/privacy" className="hover:text-text-primary">Privacy notice</a>
          <a href="/methodology" className="hover:text-text-primary">Methodology and sources</a>
          <CookieSettingsButton />
        </footer>
      </div>
    </div>
  );
}

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <AppLayoutContent>{children}</AppLayoutContent>
    </AuthProvider>
  );
}
