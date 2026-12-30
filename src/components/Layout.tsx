import { useEffect, useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Code2,
  CreditCard,
  FolderKanban,
  Key,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Settings,
  Shield,
  Sparkles,
  Sun,
  User,
  X,
} from 'lucide-react';
import api, { API_BASE } from '../lib/api';
import { useThemeStore } from '../lib/theme';
import { isAdminUser, useAuthStore } from '../stores/authStore';
import { Avatar, Badge, cn, Dropdown, IconButton } from './ui';

const primaryNav = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/chat', label: 'Chat', icon: MessageSquare },
  { to: '/projects', label: 'Projects', icon: FolderKanban },
  { to: '/plans', label: 'Plans', icon: CreditCard },
  { to: '/api-keys', label: 'API Keys', icon: Key },
  { to: '/profile', label: 'Profile', icon: User },
];

function NavItem({ to, label, icon: Icon, onClick }: { to: string; label: string; icon: typeof User; onClick?: () => void }) {
  return (
    <NavLink
      to={to}
      onClick={onClick}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium transition',
          isActive
            ? 'bg-primary/10 text-primary'
            : 'text-muted hover:bg-surface2 hover:text-fg'
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" />
      {label}
    </NavLink>
  );
}

function NotificationsBell() {
  const [open, setOpen] = useState(false);
  const qc = useQueryClient();
  const { data: unread } = useQuery({
    queryKey: ['notifications-unread'],
    queryFn: async () => (await api.get('/notifications/unread_count/')).data?.count ?? 0,
    refetchInterval: 30000,
  });
  const { data: notifications } = useQuery({
    queryKey: ['notifications-mini'],
    queryFn: async () => (await api.get('/notifications/?page_size=10')).data,
    enabled: open,
  });
  const list = notifications?.results || notifications || [];

  async function markAll() {
    await api.post('/notifications/mark_all_read/');
    qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    qc.invalidateQueries({ queryKey: ['notifications-mini'] });
  }

  async function markOne(id: number) {
    await api.post(`/notifications/${id}/read/`);
    qc.invalidateQueries({ queryKey: ['notifications-unread'] });
    qc.invalidateQueries({ queryKey: ['notifications-mini'] });
  }

  return (
    <div className="relative">
      <IconButton label="Notifications" onClick={() => setOpen((v) => !v)} className="relative">
        <Bell className="h-4 w-4" />
        {!!unread && (
          <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[9px] font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </IconButton>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-surface shadow-[var(--shadow-lg)] anim-scale">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <span className="text-sm font-semibold">Notifications</span>
              <button type="button" onClick={markAll} className="text-xs text-primary hover:underline">
                Mark all read
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto">
              {list.length === 0 ? (
                <div className="px-4 py-8 text-center text-sm text-muted">No notifications yet.</div>
              ) : (
                list.map((n: { id: number; title: string; message?: string; is_read: boolean; created_at: string }) => (
                  <button
                    key={n.id}
                    type="button"
                    onClick={() => markOne(n.id)}
                    className={cn(
                      'block w-full border-b border-border px-4 py-3 text-left transition last:border-0 hover:bg-surface2',
                      !n.is_read && 'bg-primary/5'
                    )}
                  >
                    <div className="flex items-start gap-2">
                      {!n.is_read && <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />}
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium">{n.title}</div>
                        {n.message && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{n.message}</div>}
                        <div className="mt-1 text-[10px] text-muted">{new Date(n.created_at).toLocaleString()}</div>
                      </div>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

export default function Layout() {
  const { user, logout, setUser } = useAuthStore();
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggle);
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const admin = isAdminUser(user);

  const { data: profile } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await api.get('/accounts/profile/')).data,
    staleTime: 60000,
  });

  useEffect(() => {
    if (profile && (profile.roles?.join(',') !== user?.roles?.join(',') || profile.is_admin !== user?.is_admin)) {
      setUser(profile);
    }
  }, [profile, user, setUser]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-5">
        <NavLink to="/dashboard" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-sm">
            <Sparkles className="h-4 w-4" />
          </span>
          <span className="text-sm font-semibold tracking-tight">Multi-AI Builder</span>
        </NavLink>
        <IconButton label="Close menu" className="lg:hidden" onClick={() => setMobileOpen(false)}>
          <X className="h-4 w-4" />
        </IconButton>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3">
        <div className="px-3 pb-1.5 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">Workspace</div>
        {primaryNav.map((item) => (
          <NavItem key={item.to} {...item} onClick={() => setMobileOpen(false)} />
        ))}
        {admin && (
          <>
            <div className="px-3 pb-1.5 pt-4 text-[10px] font-semibold uppercase tracking-wider text-muted">Administration</div>
            <NavItem to="/admin" label="Admin Panel" icon={Shield} onClick={() => setMobileOpen(false)} />
          </>
        )}
        <div className="px-3 pb-1.5 pt-4 text-[10px] font-semibold uppercase tracking-wider text-muted">Developer</div>
        <a
          href={`${API_BASE}/api/docs/`}
          target="_blank"
          rel="noreferrer"
          onClick={() => setMobileOpen(false)}
          className="group flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-muted transition hover:bg-surface2 hover:text-fg"
        >
          <Code2 className="h-4 w-4 shrink-0" /> API Docs (Swagger)
        </a>
      </nav>

      <div className="border-t border-border p-3">
        <div className="flex items-center gap-2.5 rounded-xl bg-surface2 p-2">
          <Avatar name={user?.username || user?.email} size={34} />
          <div className="min-w-0 flex-1">
            <div className="truncate text-xs font-semibold">{user?.username || 'User'}</div>
            <div className="truncate text-[11px] text-muted">{user?.email}</div>
          </div>
          {admin && <Badge tone="primary">Admin</Badge>}
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          className="mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-muted transition hover:bg-danger/10 hover:text-danger"
        >
          <LogOut className="h-4 w-4" /> Sign out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex h-dvh overflow-hidden bg-bg text-fg">
      <aside className="hidden w-64 shrink-0 border-r border-border bg-surface lg:block">{sidebar}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 h-full w-72 border-r border-border bg-surface shadow-[var(--shadow-lg)] anim-fade">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border bg-surface/80 px-3 backdrop-blur sm:px-5">
          <div className="flex items-center gap-2">
            <IconButton label="Open menu" className="lg:hidden" onClick={() => setMobileOpen(true)}>
              <Menu className="h-5 w-5" />
            </IconButton>
            <span className="hidden text-xs text-muted sm:block">AI project workspace</span>
          </div>
          <div className="flex items-center gap-1">
            <IconButton label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} onClick={toggleTheme}>
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </IconButton>
            <NotificationsBell />
            <Dropdown
              trigger={
                <button type="button" className="ml-1 flex items-center gap-2 rounded-lg p-1 hover:bg-surface2" aria-label="User menu">
                  <Avatar name={user?.username || user?.email} size={30} />
                </button>
              }
              items={[
                { label: 'Profile', icon: <User className="h-4 w-4" />, onClick: () => navigate('/profile') },
                { label: 'API Keys', icon: <Key className="h-4 w-4" />, onClick: () => navigate('/api-keys') },
                ...(admin ? [{ label: 'Admin Panel', icon: <Settings className="h-4 w-4" />, onClick: () => navigate('/admin') }] : []),
                {
                  label: 'Sign out',
                  icon: <LogOut className="h-4 w-4" />,
                  danger: true,
                  onClick: () => {
                    logout();
                    navigate('/login');
                  },
                },
              ]}
            />
          </div>
        </header>
        <main className="min-h-0 flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-[1400px] p-4 sm:p-6">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
