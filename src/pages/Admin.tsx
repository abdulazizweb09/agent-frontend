import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Brain,
  CheckCircle2,
  CreditCard,
  Cpu,
  ExternalLink,
  FolderKanban,
  KeyRound,
  Layers,
  LayoutDashboard,
  ListTree,
  MessageSquare,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  ScrollText,
  Settings,
  ShieldCheck,
  Terminal,
  Trash2,
  Users,
  XCircle,
} from 'lucide-react';
import api, { apiError } from '../lib/api';
import { hasPermission, useAuthStore } from '../stores/authStore';
import { ADMIN_SECTIONS, canAccessSection, isSuperAdmin, visibleAdminSections } from '../lib/adminNav';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DataTable,
  Drawer,
  ErrorState,
  Field,
  IconButton,
  Input,
  Modal,
  PageHeader,
  Pagination,
  SearchInput,
  Select,
  Tabs,
  Textarea,
  statusTone,
  toast,
  cn,
} from '../components/ui';
import ApiExplorer from './ApiExplorer';

const NAV_GROUPS = ['Overview', 'Access', 'Billing', 'AI', 'Operations', 'System'];

const SECTION_ICONS: Record<string, any> = {
  overview: LayoutDashboard,
  users: Users,
  roles: ShieldCheck,
  plans: CreditCard,
  subscriptions: Layers,
  payments: Receipt,
  providers: Cpu,
  models: Brain,
  projects: FolderKanban,
  tasks: ListTree,
  chats: MessageSquare,
  notifications: Bell,
  audit: ScrollText,
  explorer: Terminal,
  settings: Settings,
};

const SECTIONS = ADMIN_SECTIONS.map((section) => ({ ...section, icon: SECTION_ICONS[section.key] }));

function useDebounced(value: string, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setDebounced(value), delay);
    return () => window.clearTimeout(t);
  }, [value, delay]);
  return debounced;
}

function SectionHead({ title, description, actions }: { title: string; description?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {description && <p className="mt-0.5 text-xs text-muted">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

function JsonPre({ value }: { value: unknown }) {
  let text = '';
  try {
    text = JSON.stringify(value ?? {}, null, 2);
  } catch {
    text = String(value);
  }
  return <pre className="max-h-64 overflow-auto rounded-xl border border-border bg-surface2/50 p-3 font-mono text-[11px]">{text}</pre>;
}

/* ================================== OVERVIEW ================================ */
function OverviewSection({ onNavigate }: { onNavigate: (key: string) => void }) {
  const stats = useQuery({ queryKey: ['admin-stats'], queryFn: async () => (await api.get('/system/stats/')).data });
  const subStats = useQuery({ queryKey: ['admin-substats'], queryFn: async () => (await api.get('/subscriptions/stats/')).data });
  const pending = useQuery({ queryKey: ['admin-pending-payments'], queryFn: async () => (await api.get('/payments/?status=pending&page=1')).data });

  if (stats.isLoading) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => <div key={i} className="h-24 rounded-2xl skeleton" />)}
      </div>
    );
  }
  if (stats.isError || !stats.data) {
    return <Card><ErrorState message="Could not load system stats." onRetry={() => stats.refetch()} /></Card>;
  }
  const s = stats.data;
  const cards = [
    { label: 'Users', value: s.users, sub: `${s.blocked_users} blocked`, icon: Users, to: 'users', tone: 'text-primary bg-primary/10' },
    { label: 'Projects', value: s.projects, sub: `${s.running_projects} running · ${s.completed_projects} completed`, icon: FolderKanban, to: 'projects', tone: 'text-accent bg-accent/10' },
    { label: 'Active subscriptions', value: s.active_subscriptions, sub: `${subStats.data?.expiring_soon ?? 0} expiring in 7 days`, icon: Layers, to: 'subscriptions', tone: 'text-success bg-success/10' },
    { label: 'Pending payments', value: s.pending_payments, sub: 'Awaiting admin review', icon: Receipt, to: 'payments', tone: 'text-warning bg-warning/10' },
    { label: 'Approved revenue', value: `$${Number(s.approved_revenue || 0).toFixed(2)}`, sub: 'All approved payments', icon: CreditCard, to: 'payments', tone: 'text-primary bg-primary/10' },
    { label: 'AI keys', value: s.api_keys, sub: `${s.valid_api_keys} valid`, icon: KeyRound, to: 'providers', tone: 'text-accent bg-accent/10' },
    { label: 'Chats', value: s.chats, sub: 'All conversations', icon: MessageSquare, to: 'chats', tone: 'text-primary bg-primary/10' },
    { label: 'Failed projects', value: s.failed_projects, sub: 'Needs attention', icon: XCircle, to: 'tasks', tone: 'text-danger bg-danger/10' },
  ];
  const pendingList = pending.data?.results || pending.data || [];
  return (
    <div className="space-y-4">
      <SectionHead title="Overview" description="Live platform metrics from the database." />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c) => (
          <button
            key={c.label}
            type="button"
            onClick={() => onNavigate(c.to)}
            className="rounded-2xl border border-border bg-surface p-4 text-left shadow-[var(--shadow-sm)] transition hover:border-primary/30 hover:shadow-[var(--shadow-md)]"
          >
            <div className="flex items-center justify-between">
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', c.tone)}><c.icon className="h-4 w-4" /></span>
              <ExternalLink className="h-3.5 w-3.5 text-muted opacity-0 transition group-hover:opacity-100" />
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight">{c.value}</div>
            <div className="text-xs font-medium">{c.label}</div>
            <div className="mt-0.5 text-[11px] text-muted">{c.sub}</div>
          </button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card padding={false}>
          <div className="flex items-center justify-between px-5 py-4">
            <h3 className="text-sm font-semibold">Pending payment requests</h3>
            <Button variant="ghost" size="sm" onClick={() => onNavigate('payments')}>Review all</Button>
          </div>
          <div className="border-t border-border">
            {pendingList.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-muted">No pending payments.</div>
            ) : (
              pendingList.slice(0, 5).map((p: any) => (
                <button key={p.id} type="button" onClick={() => onNavigate('payments')} className="flex w-full items-center justify-between gap-3 border-b border-border px-4 py-3 text-left transition last:border-0 hover:bg-surface2/50">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium">{p.user_email || `User #${p.user}`} · {p.plan_name || `Plan #${p.plan}`}</div>
                    <div className="text-[11px] text-muted">{new Date(p.created_at).toLocaleString()} · {p.payment_method || 'no method'}</div>
                  </div>
                  <span className="shrink-0 text-sm font-semibold">${Number(p.amount).toFixed(2)}</span>
                </button>
              ))
            )}
          </div>
        </Card>
        <Card>
          <h3 className="mb-3 text-sm font-semibold">Quick actions</h3>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'Manage users', key: 'users' },
              { label: 'Review payments', key: 'payments' },
              { label: 'API Explorer', key: 'explorer' },
              { label: 'System settings', key: 'settings' },
            ].map((a) => (
              <button key={a.key} type="button" onClick={() => onNavigate(a.key)} className="rounded-xl border border-border bg-surface2/40 px-3 py-3 text-left text-xs font-medium transition hover:border-primary/30 hover:bg-primary/5">
                {a.label}
              </button>
            ))}
          </div>
          <div className="mt-4 rounded-xl border border-border bg-surface2/40 p-3 text-xs text-muted">
            <div className="flex items-center gap-2 font-medium text-fg"><CheckCircle2 className="h-3.5 w-3.5 text-success" /> Backend enforcement</div>
            <p className="mt-1">Every admin action is checked by role permissions on the server. Buttons here only call real endpoints.</p>
          </div>
        </Card>
      </div>
    </div>
  );
}

/* =================================== USERS ================================== */
const emptyUserForm = {
  email: '', username: '', first_name: '', last_name: '', password: '',
  roles: [] as string[], is_email_verified: true, is_active: true,
};

export function UsersSection() {
  const qc = useQueryClient();
  const { user: me } = useAuthStore();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const q = useDebounced(search);
  const [selected, setSelected] = useState<any>(null);
  const [roleModal, setRoleModal] = useState<any>(null);
  const [roleValue, setRoleValue] = useState('user');
  const [grantModal, setGrantModal] = useState<any>(null);
  const [grantPlan, setGrantPlan] = useState<string>('');
  const [grantDuration, setGrantDuration] = useState('30');
  const [deleteUser, setDeleteUser] = useState<any>(null);
  const [userModal, setUserModal] = useState<any>(null);
  const [uForm, setUForm] = useState({ ...emptyUserForm });

  const usersQuery = useQuery({ queryKey: ['admin-users', page, q], queryFn: async () => (await api.get('/accounts/users/', { params: { page, search: q || undefined } })).data });
  const rolesQuery = useQuery({ queryKey: ['admin-roles'], queryFn: async () => (await api.get('/accounts/roles/')).data, retry: false });
  const plansQuery = useQuery({ queryKey: ['admin-plans'], queryFn: async () => (await api.get('/subscriptions/plans/', { params: { page_size: 200 } })).data });
  const overviewQuery = useQuery({
    queryKey: ['admin-user-overview', selected?.id],
    queryFn: async () => (await api.get(`/accounts/users/${selected.id}/overview/`)).data,
    enabled: !!selected && !(deleteUser && deleteUser.id === selected.id),
  });
  const users: any[] = usersQuery.data?.results || usersQuery.data || [];
  const roles: any[] = rolesQuery.data?.results || rolesQuery.data || [];
  const plans: any[] = plansQuery.data?.results || plansQuery.data || [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-users'] });
    qc.invalidateQueries({ queryKey: ['admin-user-overview'] });
    qc.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const block = useMutation({
    mutationFn: async ({ id, blocked }: { id: number; blocked: boolean }) => api.post(`/accounts/users/${id}/${blocked ? 'block' : 'unblock'}/`),
    onSuccess: (_d, v) => {
      toast.success(v.blocked ? 'User blocked.' : 'User unblocked.');
      setSelected((cur: any) => (cur && cur.id === v.id ? { ...cur, is_blocked: v.blocked } : cur));
      invalidate();
    },
    onError: (e) => toast.error(apiError(e)),
  });
  const changeRole = useMutation({
    mutationFn: async () => (await api.post(`/accounts/users/${roleModal.id}/change_role/`, { role: roleValue })).data,
    onSuccess: () => {
      toast.success('Role updated.');
      setSelected((cur: any) => (cur && cur.id === roleModal.id ? { ...cur, roles: [roleValue] } : cur));
      setRoleModal(null);
      invalidate();
    },
    onError: (e) => toast.error(apiError(e)),
  });
  const grant = useMutation({
    mutationFn: async () => (await api.post(`/accounts/users/${grantModal.id}/grant_plan/`, { plan_id: Number(grantPlan), duration_days: Number(grantDuration) || undefined })).data,
    onSuccess: () => { toast.success('Plan granted.'); setGrantModal(null); invalidate(); qc.invalidateQueries({ queryKey: ['admin-subs'] }); },
    onError: (e) => toast.error(apiError(e)),
  });
  const removeUser = useMutation({
    mutationFn: async (id: number) => api.delete(`/accounts/users/${id}/`),
    onSuccess: () => { toast.success('User deleted.'); setDeleteUser(null); setSelected(null); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const saveUser = useMutation({
    mutationFn: async () => {
      const payload: any = {
        email: uForm.email.trim(),
        username: uForm.username.trim(),
        first_name: uForm.first_name.trim(),
        last_name: uForm.last_name.trim(),
        roles: uForm.roles,
        is_email_verified: uForm.is_email_verified,
        is_active: uForm.is_active,
      };
      if (uForm.password) payload.password = uForm.password;
      if (userModal.mode === 'edit') return (await api.patch(`/accounts/users/${userModal.user.id}/`, payload)).data;
      return (await api.post('/accounts/users/', payload)).data;
    },
    onSuccess: () => {
      toast.success(userModal.mode === 'edit' ? 'User updated.' : 'User created.');
      setUserModal(null);
      setSelected(null);
      invalidate();
    },
    onError: (e) => toast.error(apiError(e)),
  });

  const canManage = hasPermission(me, 'users.manage');
  const isSuper = isSuperAdmin(me);
  const canRoles = isSuper;
  const canGrant = hasPermission(me, 'subscriptions.manage');

  function openCreate() {
    const defaultRole = roles.length === 0 || roles.some((r: any) => r.name === 'user') ? ['user'] : [];
    setUForm({ ...emptyUserForm, roles: defaultRole });
    setUserModal({ mode: 'create' });
  }
  function openEdit(u: any) {
    setUForm({
      email: u.email || '', username: u.username || '', first_name: u.first_name || '', last_name: u.last_name || '',
      password: '', roles: [...(u.roles || [])], is_email_verified: !!u.is_email_verified, is_active: u.is_active !== false,
    });
    setUserModal({ mode: 'edit', user: u });
  }
  function toggleRole(name: string) {
    setUForm((f) => ({ ...f, roles: f.roles.includes(name) ? f.roles.filter((r) => r !== name) : [...f.roles, name] }));
  }
  function submitUser() {
    if (!uForm.email.trim() || !uForm.username.trim()) return toast.error('Email and username are required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(uForm.email.trim())) return toast.error('Enter a valid email address.');
    if (!uForm.username.trim().match(/^[\w.@+-]{2,150}$/)) return toast.error('Username must be 2-150 characters (letters, digits, @ . + - _).');
    if (userModal.mode === 'create' && !uForm.password) return toast.error('Password is required.');
    if (uForm.password && uForm.password.length < 8) return toast.error('Password must be at least 8 characters.');
    saveUser.mutate();
  }

  const ov = overviewQuery.data;

  return (
    <div>
      <SectionHead
        title="Users"
        description={`${usersQuery.data?.count ?? users.length} total users · permissions enforced by the backend`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-64"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search email or username…" /></div>
            {canManage && <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>New user</Button>}
          </div>
        }
      />
      <Card padding={false}>
        {usersQuery.isError ? (
          <ErrorState message="Could not load users." onRetry={() => usersQuery.refetch()} />
        ) : (
          <>
            <DataTable
              columns={[
                {
                  key: 'email', header: 'User', sortable: true, sortValue: (u: any) => u.email,
                  render: (u: any) => (
                    <div>
                      <div className="text-sm font-medium">{u.email}</div>
                      <div className="text-[11px] text-muted">@{u.username}</div>
                    </div>
                  ),
                },
                {
                  key: 'roles', header: 'Roles',
                  render: (u: any) => (
                    <div className="flex flex-wrap gap-1">
                      {(u.roles || []).map((r: string) => <Badge key={r} tone={r === 'user' ? 'neutral' : 'primary'}>{r}</Badge>)}
                    </div>
                  ),
                },
                {
                  key: 'is_blocked', header: 'Status', sortable: true,
                  render: (u: any) => (
                    <div className="flex flex-wrap gap-1">
                      <Badge tone={u.is_blocked ? 'danger' : u.is_active === false ? 'muted' : 'success'} dot>{u.is_blocked ? 'blocked' : u.is_active === false ? 'inactive' : 'active'}</Badge>
                      {!u.is_email_verified && <Badge tone="warning">unverified</Badge>}
                    </div>
                  ),
                },
                { key: 'date_joined', header: 'Joined', hideOnMobile: true, sortable: true, render: (u: any) => new Date(u.date_joined).toLocaleDateString() },
                {
                  key: 'actions', header: '',
                  render: (u: any) => (
                    <div className="flex justify-end">
                      <IconButton label="View user" onClick={() => setSelected(u)}><ExternalLink className="h-4 w-4" /></IconButton>
                    </div>
                  ),
                },
              ]}
              rows={users}
              rowKey={(u: any) => u.id}
              loading={usersQuery.isLoading}
              onRowClick={(u: any) => setSelected(u)}
              empty={<div className="px-4 py-8 text-center text-xs text-muted">No users found.</div>}
            />
            <Pagination page={page} pageSize={20} total={usersQuery.data?.count ?? users.length} onPage={setPage} />
          </>
        )}
      </Card>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title="User details">
        {selected && (
          <div className="space-y-4">
            <div>
              <div className="text-lg font-semibold">{selected.email}</div>
              <div className="text-sm text-muted">@{selected.username} · #{selected.id}</div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {(selected.roles || []).map((r: string) => <Badge key={r} tone="primary">{r}</Badge>)}
                <Badge tone={selected.is_blocked ? 'danger' : 'success'} dot>{selected.is_blocked ? 'blocked' : 'active'}</Badge>
                {selected.is_active === false && <Badge tone="muted">inactive</Badge>}
                <Badge tone={selected.is_email_verified ? 'success' : 'warning'} dot>{selected.is_email_verified ? 'verified' : 'unverified'}</Badge>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['Joined', new Date(selected.date_joined).toLocaleString()],
                ['Last login', selected.last_login ? new Date(selected.last_login).toLocaleString() : '—'],
                ['First name', selected.first_name || '—'],
                ['Last name', selected.last_name || '—'],
                ['Phone', selected.phone || '—'],
                ['Location', selected.profile?.country || '—'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-border bg-surface2/40 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted">{k}</div>
                  <div className="mt-0.5 break-words">{v}</div>
                </div>
              ))}
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={() => openEdit(selected)}>Edit user</Button>
                <Button
                  variant="outline" size="sm"
                  loading={block.isPending}
                  onClick={() => block.mutate({ id: selected.id, blocked: !selected.is_blocked })}
                >
                  {selected.is_blocked ? 'Unblock user' : 'Block user'}
                </Button>
                {canGrant && <Button variant="outline" size="sm" onClick={() => { setGrantModal(selected); setGrantPlan(String(plans[0]?.id || '')); setGrantDuration('30'); }}>Grant plan</Button>}
                {canRoles && <Button variant="outline" size="sm" onClick={() => { setRoleModal(selected); setRoleValue(selected.roles?.[0] || 'user'); }}>Change role</Button>}
                {!selected.is_super_admin && selected.id !== me?.id && (
                  <Button variant="danger" size="sm" onClick={() => setDeleteUser(selected)}>Delete</Button>
                )}
              </div>
            )}

            <div className="border-t border-border pt-4">
              <h4 className="mb-2 text-sm font-semibold">Account overview</h4>
              {overviewQuery.isLoading ? (
                <div className="space-y-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-14 rounded-xl skeleton" />)}</div>
              ) : overviewQuery.isError ? (
                <p className="text-xs text-danger">{apiError(overviewQuery.error, 'Could not load user overview.')}</p>
              ) : ov ? (
                <div className="space-y-4 text-xs">
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Subscriptions ({(ov.subscriptions || []).length})</div>
                    {(ov.subscriptions || []).length === 0 ? <p className="text-muted">No subscriptions.</p> : (ov.subscriptions || []).slice(0, 5).map((sub: any) => (
                      <div key={sub.id} className="flex items-center justify-between rounded-lg border border-border bg-surface2/40 px-2.5 py-2">
                        <span>{sub.plan?.name || 'Plan'} · <Badge tone={statusTone(sub.status)}>{sub.status}</Badge></span>
                        <span className="text-muted">{sub.expires_at ? new Date(sub.expires_at).toLocaleDateString() : '—'} · {sub.project_credits_remaining} credits</span>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Projects ({(ov.projects || []).length})</div>
                    {(ov.projects || []).length === 0 ? <p className="text-muted">No projects.</p> : (ov.projects || []).slice(0, 5).map((proj: any) => (
                      <div key={proj.id} className="flex items-center justify-between rounded-lg border border-border bg-surface2/40 px-2.5 py-2">
                        <span className="truncate font-medium">{proj.title}</span>
                        <Badge tone={statusTone(proj.status)}>{proj.status}</Badge>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">Payments ({(ov.payments || []).length})</div>
                    {(ov.payments || []).length === 0 ? <p className="text-muted">No payments.</p> : (ov.payments || []).slice(0, 5).map((pay: any) => (
                      <div key={pay.id} className="flex items-center justify-between rounded-lg border border-border bg-surface2/40 px-2.5 py-2">
                        <span>#{pay.id} · {pay.plan_name || 'Plan'} · ${Number(pay.amount).toFixed(2)}</span>
                        <Badge tone={statusTone(pay.status)}>{pay.status}</Badge>
                      </div>
                    ))}
                  </div>
                  <div>
                    <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">API keys (metadata only) ({(ov.api_keys || []).length})</div>
                    {(ov.api_keys || []).length === 0 ? <p className="text-muted">No API keys.</p> : (ov.api_keys || []).map((key: any) => (
                      <div key={key.id} className="flex items-center justify-between rounded-lg border border-border bg-surface2/40 px-2.5 py-2">
                        <span>{key.provider} · {key.label || 'unlabelled'} · <span className="font-mono">••••{key.key_hint}</span></span>
                        <Badge tone={statusTone(key.status)}>{key.status}{key.selected_model ? ` · ${key.selected_model}` : ''}</Badge>
                      </div>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={!!userModal}
        onClose={() => setUserModal(null)}
        title={userModal?.mode === 'edit' ? 'Edit user' : 'Create user'}
        description={userModal?.mode === 'edit' ? userModal.user?.email : 'The user can sign in immediately with this email and password.'}
        size="lg"
        footer={<><Button variant="outline" onClick={() => setUserModal(null)}>Cancel</Button><Button loading={saveUser.isPending} onClick={submitUser}>{userModal?.mode === 'edit' ? 'Save changes' : 'Create user'}</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" required><Input type="email" value={uForm.email} onChange={(e) => setUForm({ ...uForm, email: e.target.value })} placeholder="user@example.com" /></Field>
          <Field label="Username" required><Input value={uForm.username} onChange={(e) => setUForm({ ...uForm, username: e.target.value })} placeholder="username" /></Field>
          <Field label="First name"><Input value={uForm.first_name} onChange={(e) => setUForm({ ...uForm, first_name: e.target.value })} /></Field>
          <Field label="Last name"><Input value={uForm.last_name} onChange={(e) => setUForm({ ...uForm, last_name: e.target.value })} /></Field>
          <Field label={userModal?.mode === 'edit' ? 'New password' : 'Password'} required={userModal?.mode === 'create'} hint={userModal?.mode === 'edit' ? 'Leave empty to keep the current password.' : 'At least 8 characters. Stored hashed.'} className="sm:col-span-2">
            <Input type="password" autoComplete="new-password" value={uForm.password} onChange={(e) => setUForm({ ...uForm, password: e.target.value })} placeholder="StrongPass123!" />
          </Field>
          <div className="sm:col-span-2">
            <div className="mb-1.5 text-xs font-medium text-muted">Roles</div>
            {rolesQuery.isError ? <p className="text-[11px] text-muted">Roles list is not available (needs roles.view). The user gets the default role.</p> : (
              <div className="flex flex-wrap gap-2">
                {roles.map((r: any) => (
                  <button
                    key={r.name}
                    type="button"
                    disabled={!canManage || (userModal?.mode === 'edit' && userModal.user?.id === me?.id) || (r.name === 'super_admin' && !isSuper)}
                    onClick={() => toggleRole(r.name)}
                    className={cn(
                      'rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:cursor-not-allowed disabled:opacity-50',
                      uForm.roles.includes(r.name) ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-surface2/40 text-muted'
                    )}
                  >
                    {r.name}
                  </button>
                ))}
                {roles.length === 0 && <span className="text-[11px] text-muted">No roles found.</span>}
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={uForm.is_email_verified} onChange={(e) => setUForm({ ...uForm, is_email_verified: e.target.checked })} /> Email verified</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={uForm.is_active} onChange={(e) => setUForm({ ...uForm, is_active: e.target.checked })} /> Account active</label>
        </div>
      </Modal>

      <Modal
        open={!!roleModal}
        onClose={() => setRoleModal(null)}
        title="Change user role"
        description={roleModal?.email}
        footer={<><Button variant="outline" onClick={() => setRoleModal(null)}>Cancel</Button><Button loading={changeRole.isPending} onClick={() => changeRole.mutate()}>Update role</Button></>}
      >
        <Field label="Role" hint="Only super admins can change roles. The role keeps its own permissions.">
          <Select value={roleValue} onChange={(e) => setRoleValue(e.target.value)}>
            {roles.map((r: any) => <option key={r.name} value={r.name}>{r.name}</option>)}
          </Select>
        </Field>
      </Modal>

      <Modal
        open={!!grantModal}
        onClose={() => setGrantModal(null)}
        title="Grant plan"
        description={grantModal?.email}
        footer={<><Button variant="outline" onClick={() => setGrantModal(null)}>Cancel</Button><Button loading={grant.isPending} onClick={() => { if (!grantPlan) return toast.error('Select a plan.'); grant.mutate(); }}>Grant plan</Button></>}
      >
        <div className="space-y-4">
          <Field label="Plan" required>
            <Select value={grantPlan} onChange={(e) => setGrantPlan(e.target.value)}>
              <option value="">Select plan…</option>
              {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {p.project_credits} credits</option>)}
            </Select>
          </Field>
          <Field label="Duration (days)" hint="Defaults to the plan duration if left empty.">
            <Input type="number" min={1} value={grantDuration} onChange={(e) => setGrantDuration(e.target.value)} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteUser}
        onClose={() => setDeleteUser(null)}
        onConfirm={() => removeUser.mutate(deleteUser.id)}
        title="Delete user?"
        message={`Delete ${deleteUser?.email}? Their projects and data will be removed.`}
        confirmLabel="Delete user"
        loading={removeUser.isPending}
      />
    </div>
  );
}

/* =================================== ROLES ================================== */
export function RolesSection() {
  const qc = useQueryClient();
  const { user: me } = useAuthStore();
  const canManage = hasPermission(me, 'roles.manage');
  const isSuper = isSuperAdmin(me);
  const [drafts, setDrafts] = useState<Record<number, string[]>>({});
  const [newOpen, setNewOpen] = useState(false);
  const [newRole, setNewRole] = useState({ name: '', description: '' });
  const [editModal, setEditModal] = useState<any>(null);
  const [editForm, setEditForm] = useState({ name: '', description: '' });
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);

  const rolesQuery = useQuery({ queryKey: ['admin-roles', q], queryFn: async () => (await api.get('/accounts/roles/', { params: { search: q || undefined, page_size: 100 } })).data });
  const permsQuery = useQuery({ queryKey: ['admin-perms'], queryFn: async () => (await api.get('/accounts/permissions/')).data });
  const roles: any[] = rolesQuery.data?.results || rolesQuery.data || [];
  const permissions: any[] = permsQuery.data?.results || permsQuery.data || [];

  useEffect(() => {
    if (roles.length) {
      setDrafts((prev) => {
        const next = { ...prev };
        for (const r of roles) {
          if (!(r.id in next)) next[r.id] = [...(r.permission_codes || [])];
        }
        return next;
      });
    }
  }, [roles]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-roles'] });
    qc.invalidateQueries({ queryKey: ['profile'] });
    qc.invalidateQueries({ queryKey: ['admin-perms'] });
  };
  const save = useMutation({
    mutationFn: async (role: any) => (await api.patch(`/accounts/roles/${role.id}/`, { permissions: drafts[role.id] || [] })).data,
    onSuccess: () => { toast.success('Role permissions saved.'); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const createRole = useMutation({
    mutationFn: async () => (await api.post('/accounts/roles/', { name: newRole.name.trim().toLowerCase().replace(/\s+/g, '_'), description: newRole.description })).data,
    onSuccess: () => { toast.success('Role created.'); setNewOpen(false); setNewRole({ name: '', description: '' }); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const updateRole = useMutation({
    mutationFn: async () => {
      const payload: any = { description: editForm.description };
      if (!editModal.role.is_system) payload.name = editForm.name.trim().toLowerCase().replace(/\s+/g, '_');
      return (await api.patch(`/accounts/roles/${editModal.role.id}/`, payload)).data;
    },
    onSuccess: () => { toast.success('Role updated.'); setEditModal(null); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const deleteRole = useMutation({
    mutationFn: async (id: number) => api.delete(`/accounts/roles/${id}/`),
    onSuccess: () => { toast.success('Role deleted.'); setDeleteTarget(null); invalidate(); },
    onError: (e) => { toast.error(apiError(e)); setDeleteTarget(null); },
  });

  const groups = useMemo(() => {
    const map: Record<string, any[]> = {};
    for (const p of permissions) {
      const g = String(p.codename).split('.')[0];
      (map[g] = map[g] || []).push(p);
    }
    return map;
  }, [permissions]);

  function toggle(roleId: number, code: string) {
    setDrafts((prev) => {
      const cur = new Set(prev[roleId] || []);
      if (cur.has(code)) cur.delete(code);
      else cur.add(code);
      return { ...prev, [roleId]: Array.from(cur) };
    });
  }

  function openEditRole(role: any) {
    setEditForm({ name: role.name, description: role.description || '' });
    setEditModal({ role });
  }

  return (
    <div>
      <SectionHead
        title="Roles & Permissions"
        description="Role permissions are checked by the backend for every admin action."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48"><SearchInput value={search} onChange={setSearch} placeholder="Search roles…" /></div>
            {canManage && <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setNewOpen(true)}>New role</Button>}
          </div>
        }
      />
      {rolesQuery.isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-56 rounded-2xl skeleton" />)}</div>
      ) : rolesQuery.isError ? (
        <Card><ErrorState message="Could not load roles." onRetry={() => rolesQuery.refetch()} /></Card>
      ) : roles.length === 0 ? (
        <Card><div className="px-4 py-8 text-center text-xs text-muted">No roles found.</div></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {roles.map((role) => {
            const current = drafts[role.id] || [];
            const original = role.permission_codes || [];
            const changed = current.length !== original.length || current.some((c: string) => !original.includes(c));
            const locked = role.name === 'super_admin' || (!isSuper && role.is_system);
            const roleUsers: any[] = role.users || [];
            return (
              <Card key={role.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-sm font-semibold capitalize">{role.name.replace(/_/g, ' ')}</h3>
                      {role.is_system && <Badge tone="neutral">system</Badge>}
                      <Badge tone="muted">{role.user_count ?? 0} users</Badge>
                    </div>
                    <p className="mt-0.5 text-xs text-muted">{role.description || 'No description'}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    {canManage && (!role.is_system || isSuper) && (
                      <IconButton label="Edit role" onClick={() => openEditRole(role)}><Pencil className="h-4 w-4" /></IconButton>
                    )}
                    {canManage && !role.is_system && (
                      <IconButton label="Delete role" onClick={() => setDeleteTarget(role)}><Trash2 className="h-4 w-4 text-danger" /></IconButton>
                    )}
                    {canManage && (
                      <Button size="sm" variant={changed ? 'primary' : 'outline'} loading={save.isPending && save.variables?.id === role.id} disabled={!changed || locked} onClick={() => save.mutate(role)}>
                        Save
                      </Button>
                    )}
                  </div>
                </div>
                {roleUsers.length > 0 && (
                  <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-muted">
                    <span className="mr-1">Assigned:</span>
                    {roleUsers.slice(0, 6).map((u: any) => <Badge key={u.id} tone="neutral">{u.email}</Badge>)}
                    {roleUsers.length > 6 && <span>+{roleUsers.length - 6} more</span>}
                  </div>
                )}
                <div className="mt-4 space-y-3">
                  {Object.entries(groups).map(([group, perms]) => (
                    <div key={group}>
                      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-muted">{group}</div>
                      <div className="flex flex-wrap gap-1.5">
                        {perms.map((p) => {
                          const active = current.includes(p.codename);
                          const disabled = !canManage || locked;
                          return (
                            <button
                              key={p.codename}
                              type="button"
                              disabled={disabled}
                              title={p.description || p.codename}
                              onClick={() => toggle(role.id, p.codename)}
                              className={cn(
                                'rounded-lg border px-2 py-1 text-[11px] font-medium transition disabled:cursor-not-allowed disabled:opacity-70',
                                active ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-surface2/40 text-muted',
                                !disabled && !active && 'hover:text-fg'
                              )}
                            >
                              {p.codename}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                {role.name === 'super_admin' && <p className="mt-3 text-[11px] text-muted">Super Admin always has every permission and cannot be reduced.</p>}
                {!canManage && <p className="mt-3 text-[11px] text-muted">Requires roles.manage to edit role permissions.</p>}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={newOpen}
        onClose={() => setNewOpen(false)}
        title="Create role"
        description="Create a custom role, then assign permissions on its card."
        footer={<><Button variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button><Button loading={createRole.isPending} onClick={() => { if (!newRole.name.trim()) return toast.error('Role name is required.'); createRole.mutate(); }}>Create role</Button></>}
      >
        <div className="space-y-4">
          <Field label="Role name" required hint="2-50 lowercase letters, digits or underscores. Spaces become underscores.">
            <Input value={newRole.name} onChange={(e) => setNewRole({ ...newRole, name: e.target.value })} placeholder="content_manager" />
          </Field>
          <Field label="Description">
            <Input value={newRole.description} onChange={(e) => setNewRole({ ...newRole, description: e.target.value })} placeholder="What is this role for?" />
          </Field>
        </div>
      </Modal>

      <Modal
        open={!!editModal}
        onClose={() => setEditModal(null)}
        title="Edit role"
        description={editModal?.role?.name}
        footer={<><Button variant="outline" onClick={() => setEditModal(null)}>Cancel</Button><Button loading={updateRole.isPending} onClick={() => { if (!editModal.role.is_system && !editForm.name.trim()) return toast.error('Role name is required.'); updateRole.mutate(); }}>Save role</Button></>}
      >
        <div className="space-y-4">
          <Field label="Role name" required hint={editModal?.role?.is_system ? 'System role names cannot be changed.' : 'Lowercase letters, digits or underscores.'}>
            <Input value={editForm.name} disabled={!!editModal?.role?.is_system} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} />
          </Field>
          <Field label="Description">
            <Input value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteRole.mutate(deleteTarget.id)}
        title="Delete role?"
        message={`Delete the custom role "${deleteTarget?.name}"? Users with this role lose its permissions.`}
        confirmLabel="Delete role"
        loading={deleteRole.isPending}
      />
    </div>
  );
}

/* =================================== PLANS ================================== */
const emptyPlan = {
  name: '', slug: '', description: '', price: '0', currency: 'USD', duration_days: 30,
  project_credits: 3, active_projects_limit: 1, priority: 0, display_order: 0, is_active: true,
  features: '', available_providers: [] as number[], available_models: [] as number[],
};

export function PlansSection() {
  const qc = useQueryClient();
  const [modal, setModal] = useState<any>(null);
  const [form, setForm] = useState({ ...emptyPlan });
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const plansQuery = useQuery({ queryKey: ['admin-plans'], queryFn: async () => (await api.get('/subscriptions/plans/', { params: { page_size: 200 } })).data });
  const providersQuery = useQuery({ queryKey: ['admin-providers-all'], queryFn: async () => (await api.get('/ai/providers/', { params: { page_size: 200 } })).data });
  const modelsQuery = useQuery({ queryKey: ['admin-models-all'], queryFn: async () => (await api.get('/ai/models/', { params: { page_size: 200 } })).data });
  const plans: any[] = plansQuery.data?.results || plansQuery.data || [];
  const providers: any[] = providersQuery.data?.results || providersQuery.data || [];
  const models: any[] = modelsQuery.data?.results || modelsQuery.data || [];

  const selectableModels = models.filter((m: any) => form.available_providers.includes(Number(m.provider)));

  function openCreate() {
    setForm({ ...emptyPlan, display_order: plans.length + 1 });
    setModal({ mode: 'create' });
  }
  function openEdit(p: any) {
    setForm({
      name: p.name || '', slug: p.slug || '', description: p.description || '', price: String(p.price ?? '0'),
      currency: p.currency || 'USD', duration_days: p.duration_days || 30, project_credits: p.project_credits || 0,
      active_projects_limit: p.active_projects_limit ?? 1, priority: p.priority || 0, display_order: p.display_order || 0,
      is_active: !!p.is_active, features: (p.features || []).join('\n'),
      available_providers: (p.available_providers || []).map(Number),
      available_models: (p.available_models || []).map(Number),
    });
    setModal({ mode: 'edit', plan: p });
  }

  const save = useMutation({
    mutationFn: async () => {
      const payload = {
        name: form.name.trim(), slug: form.slug.trim().toLowerCase(), description: form.description, price: form.price, currency: form.currency,
        duration_days: Number(form.duration_days), project_credits: Number(form.project_credits),
        active_projects_limit: Number(form.active_projects_limit), priority: Number(form.priority),
        display_order: Number(form.display_order), is_active: form.is_active,
        features: form.features.split('\n').map((line) => line.trim()).filter(Boolean),
        available_providers: form.available_providers,
        available_models: form.available_models,
      };
      if (modal.mode === 'edit') return (await api.patch(`/subscriptions/plans/${modal.plan.id}/`, payload)).data;
      return (await api.post('/subscriptions/plans/', payload)).data;
    },
    onSuccess: () => { toast.success('Plan saved.'); setModal(null); qc.invalidateQueries({ queryKey: ['admin-plans'] }); qc.invalidateQueries({ queryKey: ['plans'] }); },
    onError: (e) => toast.error(apiError(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/subscriptions/plans/${id}/`),
    onSuccess: () => { toast.success('Plan deleted.'); setDeleteTarget(null); qc.invalidateQueries({ queryKey: ['admin-plans'] }); qc.invalidateQueries({ queryKey: ['plans'] }); },
    onError: (e) => { toast.error(apiError(e)); setDeleteTarget(null); },
  });
  const toggleActive = useMutation({
    mutationFn: async (p: any) => (await api.patch(`/subscriptions/plans/${p.id}/`, { is_active: !p.is_active })).data,
    onSuccess: (_d, p) => { toast.success(p.is_active ? 'Plan deactivated.' : 'Plan activated.'); qc.invalidateQueries({ queryKey: ['admin-plans'] }); qc.invalidateQueries({ queryKey: ['plans'] }); },
    onError: (e) => toast.error(apiError(e)),
  });

  function toggleProvider(id: number) {
    setForm((f) => {
      const nextProviders = f.available_providers.includes(id) ? f.available_providers.filter((x) => x !== id) : [...f.available_providers, id];
      const nextModels = f.available_models.filter((mid) => {
        const model = models.find((m: any) => Number(m.id) === mid);
        return model ? nextProviders.includes(Number(model.provider)) : false;
      });
      return { ...f, available_providers: nextProviders, available_models: nextModels };
    });
  }
  function toggleModel(id: number) {
    setForm((f) => ({
      ...f,
      available_models: f.available_models.includes(id) ? f.available_models.filter((x) => x !== id) : [...f.available_models, id],
    }));
  }
  function validate(): string | null {
    if (!form.name.trim() || !form.slug.trim()) return 'Name and slug are required.';
    if (Number(form.price) < 0) return 'Price cannot be negative.';
    if (!Number.isFinite(Number(form.price))) return 'Price must be a number.';
    if (Number(form.duration_days) < 1) return 'Duration must be at least 1 day.';
    if (Number(form.project_credits) < 0) return 'Project credits cannot be negative.';
    if (Number(form.active_projects_limit) < 0) return 'Active project limit cannot be negative.';
    if (!/^[a-z]{3}$/.test(form.currency.trim().toLowerCase())) return 'Currency must be a 3-letter code like USD.';
    return null;
  }

  return (
    <div>
      <SectionHead
        title="Plans"
        description="Create and control pricing, credits, limits, allowed AI providers and models."
        actions={<Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={openCreate}>New plan</Button>}
      />
      <Card padding={false}>
        {plansQuery.isError ? <ErrorState message="Could not load plans." onRetry={() => plansQuery.refetch()} /> : (
          <DataTable
            rows={plans}
            rowKey={(p: any) => p.id}
            loading={plansQuery.isLoading}
            empty={<div className="px-4 py-8 text-center text-xs text-muted">No plans yet. Create the first plan.</div>}
            columns={[
              { key: 'name', header: 'Plan', sortable: true, render: (p: any) => <div><div className="text-sm font-medium">{p.name}</div><div className="font-mono text-[11px] text-muted">{p.slug}</div></div> },
              { key: 'price', header: 'Price', sortable: true, render: (p: any) => <span className="font-medium">${Number(p.price).toFixed(2)} {p.currency}</span> },
              { key: 'project_credits', header: 'Credits', sortable: true },
              { key: 'active_projects_limit', header: 'Active limit', hideOnMobile: true, sortable: true },
              { key: 'duration_days', header: 'Days', hideOnMobile: true, sortable: true },
              { key: 'priority', header: 'Priority', hideOnMobile: true, sortable: true },
              {
                key: 'available_models', header: 'AI access', hideOnMobile: true,
                render: (p: any) => (
                  <div className="text-[11px] text-muted">
                    {(p.available_providers || []).length ? `${(p.available_providers || []).length} provider(s)` : 'All providers'}
                    {(p.available_models || []).length ? ` · ${(p.available_models || []).length} model(s)` : ' · all models'}
                  </div>
                ),
              },
              { key: 'is_active', header: 'Status', render: (p: any) => <Badge tone={p.is_active ? 'success' : 'muted'} dot>{p.is_active ? 'active' : 'inactive'}</Badge> },
              {
                key: 'actions', header: '',
                render: (p: any) => (
                  <div className="flex justify-end gap-1">
                    <Button size="sm" variant="outline" loading={toggleActive.isPending && toggleActive.variables?.id === p.id} onClick={(e) => { e.stopPropagation(); toggleActive.mutate(p); }}>{p.is_active ? 'Deactivate' : 'Activate'}</Button>
                    <IconButton label="Edit plan" onClick={(e) => { e.stopPropagation(); openEdit(p); }}><Pencil className="h-4 w-4" /></IconButton>
                    <IconButton label="Delete plan" onClick={(e) => { e.stopPropagation(); setDeleteTarget(p); }}><Trash2 className="h-4 w-4 text-danger" /></IconButton>
                  </div>
                ),
              },
            ]}
          />
        )}
      </Card>

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'Edit plan' : 'Create plan'}
        size="lg"
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button loading={save.isPending} onClick={() => { const err = validate(); if (err) return toast.error(err); save.mutate(); }}>Save plan</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Pro" /></Field>
          <Field label="Slug" required><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="pro" /></Field>
          <Field label="Description" className="sm:col-span-2"><Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></Field>
          <Field label="Price" required><Input type="number" min="0" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} /></Field>
          <Field label="Currency" required><Input value={form.currency} maxLength={3} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} /></Field>
          <Field label="Duration (days)" required><Input type="number" min={1} value={form.duration_days} onChange={(e) => setForm({ ...form, duration_days: Number(e.target.value) })} /></Field>
          <Field label="Project credits" required><Input type="number" min={0} value={form.project_credits} onChange={(e) => setForm({ ...form, project_credits: Number(e.target.value) })} /></Field>
          <Field label="Active project limit" required><Input type="number" min={0} value={form.active_projects_limit} onChange={(e) => setForm({ ...form, active_projects_limit: Number(e.target.value) })} /></Field>
          <Field label="Priority"><Input type="number" value={form.priority} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} /></Field>
          <Field label="Display order"><Input type="number" value={form.display_order} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} /></Field>
          <Field label="Features (one per line)" className="sm:col-span-2"><Textarea rows={4} value={form.features} onChange={(e) => setForm({ ...form, features: e.target.value })} placeholder={'30 project credits\n3 active projects'} /></Field>
          <div className="sm:col-span-2">
            <div className="mb-1.5 text-xs font-medium text-muted">Available providers <span className="font-normal">(none selected = all providers allowed)</span></div>
            <div className="flex flex-wrap gap-2">
              {providers.map((p: any) => (
                <button key={p.id} type="button" onClick={() => toggleProvider(Number(p.id))} className={cn('rounded-lg border px-2.5 py-1 text-xs font-medium transition', form.available_providers.includes(Number(p.id)) ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-surface2/40 text-muted')}>
                  {p.name}
                </button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <div className="mb-1.5 text-xs font-medium text-muted">Available models <span className="font-normal">({form.available_models.length} selected; none selected = all models of the allowed providers)</span></div>
            {form.available_providers.length === 0 ? (
              <p className="text-[11px] text-muted">Select at least one provider to choose models.</p>
            ) : selectableModels.length === 0 ? (
              <p className="text-[11px] text-muted">No models exist for the selected providers. Add models in AI Models.</p>
            ) : (
              <div className="flex max-h-40 flex-wrap gap-2 overflow-y-auto rounded-xl border border-border bg-surface2/30 p-2">
                {selectableModels.map((m: any) => (
                  <button key={m.id} type="button" onClick={() => toggleModel(Number(m.id))} title={`${m.provider_name || ''} · ${m.model_id}`} className={cn('rounded-lg border px-2.5 py-1 text-xs font-medium transition', form.available_models.includes(Number(m.id)) ? 'border-primary/30 bg-primary/10 text-primary' : 'border-border bg-surface2/40 text-muted')}>
                    {m.provider_slug ? `${m.provider_slug}:` : ''}{m.model_id}
                  </button>
                ))}
              </div>
            )}
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Plan is active
          </label>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={() => remove.mutate(deleteTarget.id)} title="Delete plan?" message={`Delete ${deleteTarget?.name}? Plans with existing subscriptions cannot be deleted.`} confirmLabel="Delete plan" loading={remove.isPending} />
    </div>
  );
}

/* =============================== SUBSCRIPTIONS ============================== */
export function SubscriptionsSection() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [status, setStatus] = useState('');
  const [planFilter, setPlanFilter] = useState('');
  const [grantOpen, setGrantOpen] = useState(false);
  const [userSearch, setUserSearch] = useState('');
  const uq = useDebounced(userSearch);
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const [planId, setPlanId] = useState('');
  const [duration, setDuration] = useState('30');
  const [selectedSub, setSelectedSub] = useState<any>(null);
  const [actionModal, setActionModal] = useState<any>(null);
  const [actionPlanId, setActionPlanId] = useState('');
  const [actionDays, setActionDays] = useState('30');
  const [revokeTarget, setRevokeTarget] = useState<any>(null);

  const subsQuery = useQuery({
    queryKey: ['admin-subs', page, q, status, planFilter],
    queryFn: async () => (await api.get('/subscriptions/', { params: { page, search: q || undefined, status: status || undefined, plan: planFilter || undefined } })).data,
  });
  const plansQuery = useQuery({ queryKey: ['admin-plans'], queryFn: async () => (await api.get('/subscriptions/plans/', { params: { page_size: 200 } })).data });
  const usersQuery = useQuery({
    queryKey: ['admin-grant-users', uq],
    queryFn: async () => (await api.get('/accounts/users/', { params: { search: uq, page: 1 } })).data,
    enabled: grantOpen && uq.length >= 2,
  });
  const subs: any[] = subsQuery.data?.results || subsQuery.data || [];
  const plans: any[] = plansQuery.data?.results || plansQuery.data || [];
  const users: any[] = usersQuery.data?.results || usersQuery.data || [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-subs'] });
    qc.invalidateQueries({ queryKey: ['admin-stats'] });
    qc.invalidateQueries({ queryKey: ['admin-substats'] });
  };

  const grant = useMutation({
    mutationFn: async () => (await api.post(`/subscriptions/${selectedUser.id}/grant/`, { user_id: selectedUser.id, plan_id: Number(planId), duration_days: Number(duration) || undefined })).data,
    onSuccess: () => { toast.success('Subscription granted.'); setGrantOpen(false); setSelectedUser(null); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const changePlan = useMutation({
    mutationFn: async () => (await api.post(`/subscriptions/${actionModal.sub.id}/change_plan/`, { plan_id: Number(actionPlanId) })).data,
    onSuccess: () => { toast.success('Subscription plan changed.'); setActionModal(null); setSelectedSub(null); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const extendSub = useMutation({
    mutationFn: async () => (await api.post(`/subscriptions/${actionModal.sub.id}/extend/`, { days: Number(actionDays) })).data,
    onSuccess: () => { toast.success('Subscription extended.'); setActionModal(null); setSelectedSub(null); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const revokeSub = useMutation({
    mutationFn: async (id: number) => (await api.post(`/subscriptions/${id}/revoke/`)).data,
    onSuccess: () => { toast.success('Subscription revoked.'); setRevokeTarget(null); setSelectedSub(null); invalidate(); },
    onError: (e) => { toast.error(apiError(e)); setRevokeTarget(null); },
  });

  return (
    <div>
      <SectionHead
        title="Subscriptions"
        description={`${subsQuery.data?.count ?? subs.length} subscriptions · expired plans are handled by a background task`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search user…" /></div>
            <Select value={planFilter} onChange={(e) => { setPlanFilter(e.target.value); setPage(1); }} className="w-32">
              <option value="">All plans</option>
              {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-32">
              <option value="">All status</option>
              {['active', 'expired', 'cancelled', 'pending'].map((st) => <option key={st} value={st}>{st}</option>)}
            </Select>
            <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { setGrantOpen(true); setSelectedUser(null); setUserSearch(''); setPlanId(String(plans[0]?.id || '')); }}>Grant plan</Button>
          </div>
        }
      />
      <Card padding={false}>
        {subsQuery.isError ? <ErrorState message="Could not load subscriptions." onRetry={() => subsQuery.refetch()} /> : (
          <>
            <DataTable
              rows={subs}
              rowKey={(sub: any) => sub.id}
              loading={subsQuery.isLoading}
              onRowClick={(sub: any) => setSelectedSub(sub)}
              empty={<div className="px-4 py-8 text-center text-xs text-muted">No subscriptions found.</div>}
              columns={[
                { key: 'user_email', header: 'User', sortable: true, render: (sub: any) => <div><div className="text-sm font-medium">{sub.user_email || `User #${sub.user}`}</div><div className="text-[11px] text-muted">{sub.username}</div></div> },
                { key: 'plan', header: 'Plan', render: (sub: any) => sub.plan?.name || '—' },
                { key: 'status', header: 'Status', render: (sub: any) => <Badge tone={statusTone(sub.status)} dot>{sub.status}</Badge> },
                { key: 'project_credits_remaining', header: 'Credits', sortable: true },
                { key: 'active_projects_used', header: 'Active projects', hideOnMobile: true, render: (sub: any) => sub.active_projects_used ?? 0 },
                { key: 'expires_at', header: 'Expires', hideOnMobile: true, render: (sub: any) => sub.expires_at ? new Date(sub.expires_at).toLocaleDateString() : '—' },
                {
                  key: 'actions', header: '',
                  render: (sub: any) => (
                    <div className="flex justify-end">
                      <IconButton label="Manage subscription" onClick={(e) => { e.stopPropagation(); setSelectedSub(sub); }}><ExternalLink className="h-4 w-4" /></IconButton>
                    </div>
                  ),
                },
              ]}
            />
            <Pagination page={page} pageSize={20} total={subsQuery.data?.count ?? subs.length} onPage={setPage} />
          </>
        )}
      </Card>

      <Drawer open={!!selectedSub} onClose={() => setSelectedSub(null)} title={`Subscription #${selectedSub?.id ?? ''}`}>
        {selectedSub && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(selectedSub.status)} dot>{selectedSub.status}</Badge>
              <span className="font-semibold">{selectedSub.plan?.name || `Plan #${selectedSub.plan}`}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['User', selectedSub.user_email || `#${selectedSub.user}`],
                ['Credits remaining', selectedSub.project_credits_remaining],
                ['Active projects used', selectedSub.active_projects_used ?? 0],
                ['Started', selectedSub.started_at ? new Date(selectedSub.started_at).toLocaleString() : '—'],
                ['Expires', selectedSub.expires_at ? new Date(selectedSub.expires_at).toLocaleString() : '—'],
                ['Created', new Date(selectedSub.created_at).toLocaleString()],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-border bg-surface2/40 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted">{k}</div>
                  <div className="mt-0.5 break-words">{v}</div>
                </div>
              ))}
            </div>
            {selectedSub.plan_snapshot && (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Plan snapshot</div>
                <JsonPre value={selectedSub.plan_snapshot} />
              </div>
            )}
            <div className="flex flex-wrap gap-2 border-t border-border pt-4">
              <Button size="sm" onClick={() => { setActionModal({ mode: 'change', sub: selectedSub }); setActionPlanId(String(selectedSub.plan?.id || plans[0]?.id || '')); }}>Change plan</Button>
              <Button size="sm" variant="outline" onClick={() => { setActionModal({ mode: 'extend', sub: selectedSub }); setActionDays('30'); }}>Extend</Button>
              <Button size="sm" variant="danger" onClick={() => setRevokeTarget(selectedSub)} disabled={selectedSub.status === 'cancelled'}>Revoke</Button>
            </div>
          </div>
        )}
      </Drawer>

      <Modal
        open={!!actionModal}
        onClose={() => setActionModal(null)}
        title={actionModal?.mode === 'change' ? 'Change subscription plan' : 'Extend subscription'}
        description={actionModal ? `${actionModal.sub.user_email || `User #${actionModal.sub.user}`} · current plan ${actionModal.sub.plan?.name || ''}` : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setActionModal(null)}>Cancel</Button>
            {actionModal?.mode === 'change' ? (
              <Button loading={changePlan.isPending} onClick={() => { if (!actionPlanId) return toast.error('Select a plan.'); changePlan.mutate(); }}>Change plan</Button>
            ) : (
              <Button loading={extendSub.isPending} onClick={() => { if (!(Number(actionDays) > 0)) return toast.error('Enter a positive number of days.'); extendSub.mutate(); }}>Extend</Button>
            )}
          </>
        }
      >
        {actionModal?.mode === 'change' ? (
          <div className="space-y-4">
            <Field label="New plan" required hint="Credits are reset to the new plan's credits. The expiry date stays the same.">
              <Select value={actionPlanId} onChange={(e) => setActionPlanId(e.target.value)}>
                <option value="">Select plan…</option>
                {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {p.project_credits} credits</option>)}
              </Select>
            </Field>
            <p className="text-[11px] text-muted">The plan's allowed AI providers and models apply immediately for new project runs.</p>
          </div>
        ) : (
          <Field label="Add days" required hint="Extends from the current expiry date (or from now if expired) and reactivates the subscription.">
            <Input type="number" min={1} value={actionDays} onChange={(e) => setActionDays(e.target.value)} />
          </Field>
        )}
      </Modal>

      <ConfirmDialog
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => revokeSub.mutate(revokeTarget.id)}
        title="Revoke subscription?"
        message={`Revoke ${revokeTarget?.plan?.name || 'this plan'} for ${revokeTarget?.user_email || 'this user'}? The status becomes cancelled.`}
        confirmLabel="Revoke"
        loading={revokeSub.isPending}
      />

      <Modal
        open={grantOpen}
        onClose={() => setGrantOpen(false)}
        title="Grant subscription"
        footer={<><Button variant="outline" onClick={() => setGrantOpen(false)}>Cancel</Button><Button loading={grant.isPending} onClick={() => { if (!selectedUser) return toast.error('Select a user.'); if (!planId) return toast.error('Select a plan.'); grant.mutate(); }}>Grant</Button></>}
      >
        <div className="space-y-4">
          <Field label="Find user" hint="Type at least 2 characters of email or username.">
            <SearchInput value={userSearch} onChange={(v) => { setUserSearch(v); setSelectedUser(null); }} placeholder="Search users…" />
          </Field>
          {users.length > 0 && !selectedUser && (
            <div className="max-h-40 divide-y divide-border overflow-y-auto rounded-xl border border-border">
              {users.map((u: any) => (
                <button key={u.id} type="button" onClick={() => setSelectedUser(u)} className="block w-full px-3 py-2 text-left text-xs transition hover:bg-surface2">
                  <span className="font-medium">{u.email}</span> <span className="text-muted">@{u.username}</span>
                </button>
              ))}
            </div>
          )}
          {selectedUser && (
            <div className="flex items-center justify-between rounded-xl border border-primary/30 bg-primary/5 px-3 py-2 text-xs">
              <span><span className="font-medium">{selectedUser.email}</span> selected</span>
              <button type="button" className="text-muted hover:text-fg" onClick={() => setSelectedUser(null)}>change</button>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Plan" required>
              <Select value={planId} onChange={(e) => setPlanId(e.target.value)}>
                <option value="">Select plan…</option>
                {plans.map((p: any) => <option key={p.id} value={p.id}>{p.name} · {p.project_credits} credits</option>)}
              </Select>
            </Field>
            <Field label="Duration (days)"><Input type="number" min={1} value={duration} onChange={(e) => setDuration(e.target.value)} /></Field>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/* ================================== PAYMENTS ================================ */
function ReceiptPreview({ url }: { url?: string | null }) {
  const [objUrl, setObjUrl] = useState<string | null>(null);
  const [mime, setMime] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!url) return;
    let active = true;
    let created: string | null = null;
    setLoading(true);
    setError('');
    setObjUrl(null);
    api.get(url.replace(/^\/api/, ''), { responseType: 'blob' })
      .then((res) => {
        if (!active) return;
        const blob = res.data as Blob;
        created = URL.createObjectURL(blob);
        setMime(blob.type || String(res.headers['content-type'] || ''));
        setObjUrl(created);
      })
      .catch((e) => { if (active) setError(apiError(e, 'Could not load the receipt.')); })
      .finally(() => { if (active) setLoading(false); });
    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [url]);

  if (loading) return <div className="h-28 rounded-xl skeleton" />;
  if (error) return <p className="text-xs text-danger">{error}</p>;
  if (!objUrl) return null;
  if (mime.startsWith('image/')) {
    return <img src={objUrl} alt="Payment receipt" className="max-h-64 w-full rounded-xl border border-border bg-surface2/40 object-contain" />;
  }
  return (
    <a href={objUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline">
      <ExternalLink className="h-4 w-4" /> Open receipt {mime ? `(${mime})` : ''}
    </a>
  );
}

export function PaymentsSection() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [status, setStatus] = useState('pending');
  const [selected, setSelected] = useState<any>(null);
  const [approveTarget, setApproveTarget] = useState<any>(null);
  const [approveDays, setApproveDays] = useState('');
  const [approveNote, setApproveNote] = useState('');
  const [rejectTarget, setRejectTarget] = useState<any>(null);
  const [reason, setReason] = useState('');
  const [rejectNote, setRejectNote] = useState('');

  const paymentsQuery = useQuery({
    queryKey: ['admin-payments', page, q, status],
    queryFn: async () => (await api.get('/payments/', { params: { page, search: q || undefined, status: status || undefined } })).data,
  });
  const payments: any[] = paymentsQuery.data?.results || paymentsQuery.data || [];

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['admin-payments'] });
    qc.invalidateQueries({ queryKey: ['admin-pending-payments'] });
    qc.invalidateQueries({ queryKey: ['admin-stats'] });
  };

  const approve = useMutation({
    mutationFn: async () => (await api.post(`/payments/${approveTarget.id}/approve/`, {
      duration_days: Number(approveDays) > 0 ? Number(approveDays) : undefined,
      admin_note: approveNote.trim(),
    })).data,
    onSuccess: (d) => {
      toast.success(`Payment approved. Subscription #${d.subscription_id} activated.`);
      setApproveTarget(null); setApproveDays(''); setApproveNote(''); setSelected(null);
      invalidate();
    },
    onError: (e) => toast.error(apiError(e)),
  });
  const reject = useMutation({
    mutationFn: async () => (await api.post(`/payments/${rejectTarget.id}/reject/`, { reason: reason.trim(), admin_note: rejectNote.trim() })).data,
    onSuccess: () => { toast.success('Payment rejected.'); setRejectTarget(null); setReason(''); setRejectNote(''); setSelected(null); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });

  function openApprove(p: any) {
    setApproveTarget(p); setApproveDays(''); setApproveNote(p.admin_note || '');
  }
  function openReject(p: any) {
    setRejectTarget(p); setReason(''); setRejectNote(p.admin_note || '');
  }

  return (
    <div>
      <SectionHead
        title="Payments"
        description="Approve or reject manual payment requests. Approval activates the subscription atomically."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search user or ref…" /></div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-36">
              <option value="">All status</option>
              {['pending', 'approved', 'rejected', 'cancelled'].map((st) => <option key={st} value={st}>{st}</option>)}
            </Select>
          </div>
        }
      />
      <Card padding={false}>
        {paymentsQuery.isError ? <ErrorState message="Could not load payments." onRetry={() => paymentsQuery.refetch()} /> : (
          <>
            <DataTable
              rows={payments}
              rowKey={(p: any) => p.id}
              loading={paymentsQuery.isLoading}
              onRowClick={(p: any) => setSelected(p)}
              empty={<div className="px-4 py-8 text-center text-xs text-muted">No payment requests found.</div>}
              columns={[
                { key: 'id', header: '#', render: (p: any) => <span className="font-mono text-xs">#{p.id}</span> },
                { key: 'user_email', header: 'User', render: (p: any) => <div><div className="text-sm font-medium">{p.user_email || `User #${p.user}`}</div><div className="text-[11px] text-muted">{p.payment_method || '—'} {p.transaction_ref ? `· ${p.transaction_ref}` : ''}</div></div> },
                { key: 'plan_name', header: 'Plan', render: (p: any) => p.plan_name || `Plan #${p.plan}` },
                { key: 'amount', header: 'Amount', sortable: true, render: (p: any) => <span className="font-medium">${Number(p.amount).toFixed(2)} {p.currency}</span> },
                { key: 'status', header: 'Status', render: (p: any) => <Badge tone={statusTone(p.status)} dot>{p.status}</Badge> },
                { key: 'created_at', header: 'Created', hideOnMobile: true, sortable: true, render: (p: any) => new Date(p.created_at).toLocaleDateString() },
                {
                  key: 'actions', header: '',
                  render: (p: any) => p.status === 'pending' ? (
                    <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                      <Button size="sm" onClick={() => openApprove(p)}>Approve</Button>
                      <Button size="sm" variant="outline" onClick={() => openReject(p)}>Reject</Button>
                    </div>
                  ) : null,
                },
              ]}
            />
            <Pagination page={page} pageSize={20} total={paymentsQuery.data?.count ?? payments.length} onPage={setPage} />
          </>
        )}
      </Card>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={`Payment #${selected?.id ?? ''}`}>
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(selected.status)} dot>{selected.status}</Badge>
              <span className="text-lg font-semibold">${Number(selected.amount).toFixed(2)} {selected.currency}</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['User', selected.user_email || `#${selected.user}`],
                ['Plan', selected.plan_name || `#${selected.plan}`],
                ['Method', selected.payment_method || '—'],
                ['Reference', selected.transaction_ref || '—'],
                ['Created', new Date(selected.created_at).toLocaleString()],
                ['Reviewed', selected.reviewed_at ? new Date(selected.reviewed_at).toLocaleString() : '—'],
                ['Reviewed by', selected.reviewed_by_email || '—'],
                ['Admin note', selected.admin_note || '—'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-border bg-surface2/40 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted">{k}</div>
                  <div className="mt-0.5 break-words">{v}</div>
                </div>
              ))}
            </div>
            {selected.comment && <div className="rounded-xl border border-border bg-surface2/40 p-3 text-xs"><div className="mb-1 text-[10px] uppercase tracking-wide text-muted">User comment</div>{selected.comment}</div>}
            {selected.rejection_reason && <div className="rounded-xl border border-danger/20 bg-danger/10 p-3 text-xs text-danger"><div className="mb-1 font-semibold">Rejection reason</div>{selected.rejection_reason}</div>}
            {selected.receipt_url && (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Receipt (private)</div>
                <ReceiptPreview url={selected.receipt_url} />
              </div>
            )}
            {selected.status === 'pending' && (
              <div className="flex flex-wrap gap-2 border-t border-border pt-4">
                <Button onClick={() => openApprove(selected)}>Approve payment</Button>
                <Button variant="outline" onClick={() => openReject(selected)}>Reject</Button>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <Modal
        open={!!approveTarget}
        onClose={() => setApproveTarget(null)}
        title="Approve payment"
        description={approveTarget ? `Payment #${approveTarget.id} · ${approveTarget.user_email || ''} · $${Number(approveTarget.amount).toFixed(2)}` : ''}
        footer={<><Button variant="outline" onClick={() => setApproveTarget(null)}>Cancel</Button><Button loading={approve.isPending} onClick={() => approve.mutate()}>Approve payment</Button></>}
      >
        <div className="space-y-4">
          <Field label="Subscription duration (days)" hint="Leave empty to use the plan's default duration.">
            <Input type="number" min={1} value={approveDays} onChange={(e) => setApproveDays(e.target.value)} placeholder="Plan default" />
          </Field>
          <Field label="Admin note" hint="Internal note stored on the payment and in the audit log.">
            <Textarea rows={2} value={approveNote} onChange={(e) => setApproveNote(e.target.value)} placeholder="Bank transfer verified" />
          </Field>
          <p className="text-[11px] text-muted">Approval creates the active subscription once and notifies the user.</p>
        </div>
      </Modal>

      <Modal
        open={!!rejectTarget}
        onClose={() => setRejectTarget(null)}
        title="Reject payment"
        description={rejectTarget ? `Payment #${rejectTarget.id} · ${rejectTarget.user_email || ''}` : ''}
        footer={<><Button variant="outline" onClick={() => setRejectTarget(null)}>Cancel</Button><Button variant="danger" loading={reject.isPending} onClick={() => { if (!reason.trim()) return toast.error('Please give the user a rejection reason.'); reject.mutate(); }}>Reject payment</Button></>}
      >
        <div className="space-y-4">
          <Field label="Reason" required hint="The user will see this reason in their notification and payment history.">
            <Textarea rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Receipt is unreadable / amount does not match…" />
          </Field>
          <Field label="Admin note" hint="Internal note for other admins.">
            <Input value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} placeholder="Optional internal note" />
          </Field>
        </div>
      </Modal>
    </div>
  );
}

/* ============================ PROVIDERS & MODELS ============================ */
export function ProvidersSection() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [modal, setModal] = useState<any>(null);
  const [form, setForm] = useState({ slug: '', name: '', provider_type: 'custom', api_base_url: '', is_active: true, supports_model_listing: true, supports_usage: false });
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const query = useQuery({ queryKey: ['admin-providers', page, q], queryFn: async () => (await api.get('/ai/providers/', { params: { page, search: q || undefined, page_size: 200 } })).data });
  const rows: any[] = query.data?.results || query.data || [];

  function openEdit(p: any) {
    setForm({ slug: p.slug, name: p.name, provider_type: p.provider_type, api_base_url: p.api_base_url || '', is_active: p.is_active, supports_model_listing: p.supports_model_listing, supports_usage: p.supports_usage });
    setModal({ mode: 'edit', item: p });
  }
  const save = useMutation({
    mutationFn: async () => {
      const payload = { ...form, api_base_url: form.api_base_url || '' };
      if (modal.mode === 'edit') return (await api.patch(`/ai/providers/${modal.item.id}/`, payload)).data;
      return (await api.post('/ai/providers/', payload)).data;
    },
    onSuccess: () => { toast.success('Provider saved.'); setModal(null); qc.invalidateQueries({ queryKey: ['admin-providers'] }); qc.invalidateQueries({ queryKey: ['admin-providers-all'] }); qc.invalidateQueries({ queryKey: ['providers'] }); },
    onError: (e) => toast.error(apiError(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/ai/providers/${id}/`),
    onSuccess: () => { toast.success('Provider deleted.'); setDeleteTarget(null); qc.invalidateQueries({ queryKey: ['admin-providers'] }); qc.invalidateQueries({ queryKey: ['admin-providers-all'] }); },
    onError: (e) => { toast.error(apiError(e)); setDeleteTarget(null); },
  });

  return (
    <div>
      <SectionHead
        title="AI Providers"
        description="Provider adapters: OpenAI-compatible, Gemini and Anthropic."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search providers…" /></div>
            <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { setForm({ slug: '', name: '', provider_type: 'custom', api_base_url: '', is_active: true, supports_model_listing: true, supports_usage: false }); setModal({ mode: 'create' }); }}>New provider</Button>
          </div>
        }
      />
      <Card padding={false}>
        {query.isError ? <ErrorState message="Could not load providers." onRetry={() => query.refetch()} /> : (
          <>
            <DataTable
              rows={rows}
              rowKey={(p: any) => p.id}
              loading={query.isLoading}
              columns={[
                { key: 'name', header: 'Provider', sortable: true, render: (p: any) => <div><div className="text-sm font-medium">{p.name}</div><div className="font-mono text-[11px] text-muted">{p.slug}</div></div> },
                { key: 'provider_type', header: 'Type', render: (p: any) => <Badge tone="neutral">{p.provider_type}</Badge> },
                { key: 'models_count', header: 'Models', sortable: true, render: (p: any) => p.models_count ?? 0 },
                { key: 'keys_count', header: 'User keys', hideOnMobile: true, render: (p: any) => p.keys_count ?? 0 },
                { key: 'api_base_url', header: 'Base URL', hideOnMobile: true, render: (p: any) => <span className="font-mono text-[11px] text-muted">{p.api_base_url || '—'}</span> },
                { key: 'is_active', header: 'Status', render: (p: any) => <Badge tone={p.is_active ? 'success' : 'muted'} dot>{p.is_active ? 'active' : 'inactive'}</Badge> },
                {
                  key: 'actions', header: '',
                  render: (p: any) => (
                    <div className="flex justify-end gap-1">
                      <IconButton label="Edit provider" onClick={() => openEdit(p)}><Pencil className="h-4 w-4" /></IconButton>
                      <IconButton label="Delete provider" onClick={() => setDeleteTarget(p)}><Trash2 className="h-4 w-4 text-danger" /></IconButton>
                    </div>
                  ),
                },
              ]}
            />
            <Pagination page={page} pageSize={20} total={query.data?.count ?? rows.length} onPage={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'Edit provider' : 'New provider'}
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button loading={save.isPending} onClick={() => { if (!form.slug || !form.name) return toast.error('Slug and name are required.'); if (form.provider_type === 'custom' && !/^https?:\/\//.test(form.api_base_url)) return toast.error('Custom providers need an http(s) API base URL.'); save.mutate(); }}>Save provider</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Slug" required><Input value={form.slug} onChange={(e) => setForm({ ...form, slug: e.target.value })} placeholder="custom-openai" /></Field>
          <Field label="Name" required><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="My Custom Provider" /></Field>
          <Field label="Provider type" required>
            <Select value={form.provider_type} onChange={(e) => setForm({ ...form, provider_type: e.target.value })}>
              {['openai', 'gemini', 'anthropic', 'custom'].map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <Field label="API base URL" hint="Required for custom OpenAI-compatible providers.">
            <Input value={form.api_base_url} onChange={(e) => setForm({ ...form, api_base_url: e.target.value })} placeholder="https://api.example.com/v1" />
          </Field>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.supports_model_listing} onChange={(e) => setForm({ ...form, supports_model_listing: e.target.checked })} /> Supports model listing</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.supports_usage} onChange={(e) => setForm({ ...form, supports_usage: e.target.checked })} /> Supports usage info</label>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={() => remove.mutate(deleteTarget.id)} title="Delete provider?" message={`Delete ${deleteTarget?.name}? Its models and user API keys will also be removed.`} confirmLabel="Delete provider" loading={remove.isPending} />
    </div>
  );
}

export function ModelsSection() {
  const qc = useQueryClient();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [providerFilter, setProviderFilter] = useState('');
  const [modal, setModal] = useState<any>(null);
  const [form, setForm] = useState({ provider: '', model_id: '', display_name: '', is_active: true, supports_streaming: true, max_context_tokens: 8192, tier: '' });
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const query = useQuery({ queryKey: ['admin-models', page, q, providerFilter], queryFn: async () => (await api.get('/ai/models/', { params: { page, search: q || undefined, provider: providerFilter || undefined } })).data });
  const providersQuery = useQuery({ queryKey: ['admin-providers-all'], queryFn: async () => (await api.get('/ai/providers/', { params: { page_size: 200 } })).data });
  const rows: any[] = query.data?.results || query.data || [];
  const providers: any[] = providersQuery.data?.results || providersQuery.data || [];

  function openEdit(m: any) {
    setForm({ provider: String(m.provider), model_id: m.model_id, display_name: m.display_name || '', is_active: m.is_active, supports_streaming: m.supports_streaming, max_context_tokens: m.max_context_tokens || 8192, tier: m.tier || '' });
    setModal({ mode: 'edit', item: m });
  }
  const save = useMutation({
    mutationFn: async () => {
      const payload = { ...form, provider: Number(form.provider), max_context_tokens: Number(form.max_context_tokens), tier: form.tier || '' };
      if (modal.mode === 'edit') return (await api.patch(`/ai/models/${modal.item.id}/`, payload)).data;
      return (await api.post('/ai/models/', payload)).data;
    },
    onSuccess: () => { toast.success('Model saved.'); setModal(null); qc.invalidateQueries({ queryKey: ['admin-models'] }); },
    onError: (e) => toast.error(apiError(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/ai/models/${id}/`),
    onSuccess: () => { toast.success('Model deleted.'); setDeleteTarget(null); qc.invalidateQueries({ queryKey: ['admin-models'] }); },
    onError: (e) => { toast.error(apiError(e)); setDeleteTarget(null); },
  });

  return (
    <div>
      <SectionHead
        title="AI Models"
        description="Model catalog synced from providers, plus manual entries."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-44"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search models…" /></div>
            <Select value={providerFilter} onChange={(e) => { setProviderFilter(e.target.value); setPage(1); }} className="w-36">
              <option value="">All providers</option>
              {providers.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
            <Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => { setForm({ provider: String(providers[0]?.id || ''), model_id: '', display_name: '', is_active: true, supports_streaming: true, max_context_tokens: 8192, tier: '' }); setModal({ mode: 'create' }); }}>New model</Button>
          </div>
        }
      />
      <Card padding={false}>
        {query.isError ? <ErrorState message="Could not load models." onRetry={() => query.refetch()} /> : (
          <>
            <DataTable
              rows={rows}
              rowKey={(m: any) => m.id}
              loading={query.isLoading}
              columns={[
                { key: 'model_id', header: 'Model ID', sortable: true, render: (m: any) => <span className="font-mono text-xs">{m.model_id}</span> },
                { key: 'display_name', header: 'Display name', sortable: true, render: (m: any) => m.display_name || '—' },
                { key: 'provider_name', header: 'Provider', render: (m: any) => m.provider_name || `#${m.provider}` },
                { key: 'is_active', header: 'Status', render: (m: any) => <Badge tone={m.is_active ? 'success' : 'muted'} dot>{m.is_active ? 'active' : 'inactive'}</Badge> },
                { key: 'supports_streaming', header: 'Streaming', hideOnMobile: true, render: (m: any) => (m.supports_streaming ? 'yes' : 'no') },
                { key: 'tier', header: 'Tier', hideOnMobile: true, render: (m: any) => m.tier || '—' },
                { key: 'max_context_tokens', header: 'Context', hideOnMobile: true, sortable: true },
                {
                  key: 'actions', header: '',
                  render: (m: any) => (
                    <div className="flex justify-end gap-1">
                      <IconButton label="Edit model" onClick={() => openEdit(m)}><Pencil className="h-4 w-4" /></IconButton>
                      <IconButton label="Delete model" onClick={() => setDeleteTarget(m)}><Trash2 className="h-4 w-4 text-danger" /></IconButton>
                    </div>
                  ),
                },
              ]}
            />
            <Pagination page={page} pageSize={20} total={query.data?.count ?? rows.length} onPage={setPage} />
          </>
        )}
      </Card>

      <Modal
        open={!!modal}
        onClose={() => setModal(null)}
        title={modal?.mode === 'edit' ? 'Edit model' : 'New model'}
        footer={<><Button variant="outline" onClick={() => setModal(null)}>Cancel</Button><Button loading={save.isPending} onClick={() => { if (!form.provider || !form.model_id) return toast.error('Provider and model ID are required.'); save.mutate(); }}>Save model</Button></>}
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Provider" required>
            <Select value={form.provider} onChange={(e) => setForm({ ...form, provider: e.target.value })}>
              <option value="">Select provider…</option>
              {providers.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Model ID" required><Input value={form.model_id} onChange={(e) => setForm({ ...form, model_id: e.target.value })} placeholder="gpt-4o-mini" /></Field>
          <Field label="Display name"><Input value={form.display_name} onChange={(e) => setForm({ ...form, display_name: e.target.value })} /></Field>
          <Field label="Tier"><Input value={form.tier} onChange={(e) => setForm({ ...form, tier: e.target.value })} placeholder="official tier name (optional)" /></Field>
          <Field label="Max context tokens"><Input type="number" value={form.max_context_tokens} onChange={(e) => setForm({ ...form, max_context_tokens: Number(e.target.value) })} /></Field>
          <div className="flex flex-col justify-center gap-2">
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.is_active} onChange={(e) => setForm({ ...form, is_active: e.target.checked })} /> Active</label>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={form.supports_streaming} onChange={(e) => setForm({ ...form, supports_streaming: e.target.checked })} /> Supports streaming</label>
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={() => remove.mutate(deleteTarget.id)} title="Delete model?" message={`Delete ${deleteTarget?.model_id}? Users with this selected model will fall back to no model.`} confirmLabel="Delete model" loading={remove.isPending} />
    </div>
  );
}

/* ================================ PROJECTS / TASKS ========================== */
function ProjectsSection() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [status, setStatus] = useState('');
  const query = useQuery({ queryKey: ['admin-projects', page, q, status], queryFn: async () => (await api.get('/projects/', { params: { page, search: q || undefined, status: status || undefined } })).data });
  const rows: any[] = query.data?.results || query.data || [];

  return (
    <div>
      <SectionHead
        title="Projects"
        description="All user projects across the platform."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search projects…" /></div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-36">
              <option value="">All status</option>
              {['draft', 'planning', 'running', 'paused', 'completed', 'failed', 'cancelled'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          </div>
        }
      />
      <Card padding={false}>
        {query.isError ? <ErrorState message="Could not load projects." onRetry={() => query.refetch()} /> : (
          <>
            <DataTable
              rows={rows}
              rowKey={(p: any) => p.id}
              loading={query.isLoading}
              onRowClick={(p: any) => navigate(`/projects/${p.id}`)}
              columns={[
                { key: 'title', header: 'Project', sortable: true, render: (p: any) => <div><div className="text-sm font-medium">{p.title}</div><div className="text-[11px] text-muted">#{p.id} · {p.user_email}</div></div> },
                { key: 'status', header: 'Status', render: (p: any) => <Badge tone={statusTone(p.status)} dot>{p.status}</Badge> },
                { key: 'progress', header: 'Progress', sortable: true, render: (p: any) => <span className="text-xs font-medium">{p.progress}%</span> },
                { key: 'provider_name', header: 'Provider / model', hideOnMobile: true, render: (p: any) => <div className="text-[11px]"><div>{p.provider_name || '—'}</div><div className="font-mono text-muted">{p.model_id || '—'}</div></div> },
                { key: 'created_at', header: 'Created', hideOnMobile: true, sortable: true, render: (p: any) => new Date(p.created_at).toLocaleDateString() },
              ]}
            />
            <Pagination page={page} pageSize={20} total={query.data?.count ?? rows.length} onPage={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}

function TasksSection() {
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [status, setStatus] = useState('');
  const query = useQuery({
    queryKey: ['admin-tasks', page, q, status],
    queryFn: async () => (await api.get('/projects/admin/tasks/', { params: { page, search: q || undefined, status: status || undefined } })).data,
    refetchInterval: 15000,
  });
  const rows: any[] = query.data?.results || [];

  return (
    <div>
      <SectionHead
        title="Task Monitor"
        description={`${query.data?.count ?? 0} tasks across all projects · auto-refreshes every 15s`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="w-48"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search tasks…" /></div>
            <Select value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} className="w-36">
              <option value="">All status</option>
              {['pending', 'running', 'completed', 'failed', 'skipped'].map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
            <Button variant="outline" size="sm" icon={<RefreshCw className={cn('h-3.5 w-3.5', query.isFetching && 'animate-spin')} />} onClick={() => query.refetch()}>Refresh</Button>
          </div>
        }
      />
      <Card padding={false}>
        {query.isError ? <ErrorState message="Could not load tasks." onRetry={() => query.refetch()} /> : (
          <>
            <DataTable
              rows={rows}
              rowKey={(t: any) => t.id}
              loading={query.isLoading}
              onRowClick={(t: any) => navigate(`/projects/${t.project_id}`)}
              columns={[
                { key: 'title', header: 'Task', sortable: true, render: (t: any) => <div><div className="text-sm font-medium">{t.title}</div><div className="text-[11px] text-muted">#{t.id} · {t.step_id} · {t.project_title}</div></div> },
                { key: 'user_email', header: 'User', hideOnMobile: true, render: (t: any) => <span className="text-xs">{t.user_email}</span> },
                { key: 'status', header: 'Status', render: (t: any) => <Badge tone={statusTone(t.status)} dot>{t.status}</Badge> },
                { key: 'retry_count', header: 'Retries', sortable: true },
                { key: 'duration_seconds', header: 'Duration', hideOnMobile: true, render: (t: any) => t.duration_seconds != null ? `${t.duration_seconds}s` : '—' },
                { key: 'dependencies', header: 'Depends on', hideOnMobile: true, render: (t: any) => (t.dependencies || []).length ? (t.dependencies || []).join(', ') : '—' },
                { key: 'error', header: 'Error', hideOnMobile: true, render: (t: any) => <span className="line-clamp-2 max-w-[240px] text-[11px] text-danger">{t.error || '—'}</span> },
                { key: 'updated_at', header: 'Updated', hideOnMobile: true, render: (t: any) => new Date(t.updated_at).toLocaleString() },
              ]}
            />
            <Pagination page={page} pageSize={20} total={query.data?.count ?? rows.length} onPage={setPage} />
          </>
        )}
      </Card>
    </div>
  );
}

/* =================================== CHATS ================================== */
function ChatsSection() {
  const qc = useQueryClient();
  const { user: me } = useAuthStore();
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [selected, setSelected] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const canManage = hasPermission(me, 'chats.manage');
  const invalidate = () => qc.invalidateQueries({ queryKey: ['admin-chats'] });
  const archiveChat = useMutation({
    mutationFn: async ({ id, archived }: { id: number; archived: boolean }) => (await api.post(`/chat/${id}/${archived ? 'archive' : 'unarchive'}/`, { archived })).data,
    onSuccess: (_d, v) => { toast.success(v.archived ? 'Chat archived.' : 'Chat unarchived.'); setSelected((cur: any) => cur && cur.id === v.id ? { ...cur, is_archived: v.archived } : cur); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const deleteChat = useMutation({
    mutationFn: async (id: number) => api.delete(`/chat/${id}/remove/`),
    onSuccess: () => { toast.success('Chat deleted.'); setDeleteTarget(null); setSelected(null); invalidate(); },
    onError: (e) => { toast.error(apiError(e)); setDeleteTarget(null); },
  });
  const query = useQuery({ queryKey: ['admin-chats', page, q], queryFn: async () => (await api.get('/chat/', { params: { page, q: q || undefined } })).data });
  const rows: any[] = query.data?.results || query.data || [];
  const messagesQuery = useQuery({
    queryKey: ['admin-chat-messages', selected?.id],
    queryFn: async () => (await api.get(`/chat/${selected.id}/messages/?page=1&page_size=100`)).data,
    enabled: !!selected,
  });
  const messages: any[] = messagesQuery.data?.results || [];

  return (
    <div>
      <SectionHead
        title="Chats"
        description="All user conversations. Admin view is read-only here."
        actions={<div className="w-52"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search chats…" /></div>}
      />
      <Card padding={false}>
        {query.isError ? <ErrorState message="Could not load chats." onRetry={() => query.refetch()} /> : (
          <>
            <DataTable
              rows={rows}
              rowKey={(c: any) => c.id}
              loading={query.isLoading}
              onRowClick={(c: any) => setSelected(c)}
              columns={[
                { key: 'title', header: 'Chat', sortable: true, render: (c: any) => <div className="text-sm font-medium">{c.title}</div> },
                { key: 'user_email', header: 'User', hideOnMobile: true, render: (c: any) => <span className="text-xs">{c.user_email || `User #${c.user}`}</span> },
                { key: 'message_count', header: 'Messages', render: (c: any) => c.message_count ?? 0 },
                { key: 'is_archived', header: 'Status', render: (c: any) => <Badge tone={c.is_archived ? 'muted' : 'success'} dot>{c.is_archived ? 'archived' : 'active'}</Badge> },
                { key: 'updated_at', header: 'Updated', hideOnMobile: true, render: (c: any) => new Date(c.updated_at).toLocaleString() },
              ]}
            />
            <Pagination page={page} pageSize={20} total={query.data?.count ?? rows.length} onPage={setPage} />
          </>
        )}
      </Card>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={selected?.title || 'Chat'}>
        {selected && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <Badge tone="neutral">{selected.user_email || `User #${selected.user}`}</Badge>
              <Badge tone={selected.is_archived ? 'muted' : 'success'} dot>{selected.is_archived ? 'archived' : 'active'}</Badge>
              <span className="text-muted">{messagesQuery.data?.count ?? 0} messages</span>
            </div>
            {canManage && (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" loading={archiveChat.isPending} onClick={() => archiveChat.mutate({ id: selected.id, archived: !selected.is_archived })}>
                  {selected.is_archived ? 'Unarchive chat' : 'Archive chat'}
                </Button>
                <Button size="sm" variant="danger" onClick={() => setDeleteTarget(selected)}>Delete chat</Button>
              </div>
            )}
            {messagesQuery.isLoading ? (
              <div className="space-y-2">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 rounded-xl skeleton" />)}</div>
            ) : messages.length === 0 ? (
              <p className="text-xs text-muted">No messages.</p>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={cn('rounded-xl border p-3', m.role === 'user' ? 'border-primary/20 bg-primary/5' : 'border-border bg-surface2/40')}>
                  <div className="mb-1 flex items-center justify-between text-[10px] uppercase tracking-wide text-muted">
                    <span>{m.role}</span>
                    <span>{new Date(m.created_at).toLocaleString()}</span>
                  </div>
                  <p className="max-h-60 overflow-y-auto whitespace-pre-wrap text-xs leading-relaxed">{m.content}</p>
                </div>
              ))
            )}
          </div>
        )}
      </Drawer>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteChat.mutate(deleteTarget.id)}
        title="Delete chat?"
        message={`Delete the chat "${deleteTarget?.title}" with all its messages? Linked projects keep working.`}
        confirmLabel="Delete chat"
        loading={deleteChat.isPending}
      />
    </div>
  );
}

/* ================================ NOTIFICATIONS ============================= */
function NotificationsSection() {
  const qc = useQueryClient();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [type, setType] = useState('system');
  const [userIds, setUserIds] = useState('');
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [page, setPage] = useState(1);

  const sentQuery = useQuery({
    queryKey: ['admin-notifications-sent', page, q],
    queryFn: async () => (await api.get('/notifications/sent/', { params: { page, search: q || undefined } })).data,
  });
  const rows: any[] = sentQuery.data?.results || sentQuery.data || [];

  const send = useMutation({
    mutationFn: async () => {
      const payload: any = { title: title.trim(), message: message.trim(), type };
      const ids = userIds.split(',').map((v) => Number(v.trim())).filter((v) => Number.isFinite(v) && v > 0);
      if (ids.length) payload.user_ids = ids;
      return (await api.post('/notifications/broadcast/', payload)).data;
    },
    onSuccess: (d) => {
      toast.success(d.detail || 'Notification sent.');
      setTitle(''); setMessage(''); setUserIds('');
      qc.invalidateQueries({ queryKey: ['admin-notifications-sent'] });
    },
    onError: (e) => toast.error(apiError(e)),
  });

  return (
    <div>
      <SectionHead title="Notifications" description="Send a notification to all active users (or selected user IDs) and review notification history." />
      <div className="grid gap-4 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <h3 className="mb-3 text-sm font-semibold">Send notification</h3>
          <div className="space-y-3">
            <Field label="Title" required><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Maintenance notice" /></Field>
            <Field label="Type">
              <Select value={type} onChange={(e) => setType(e.target.value)}>
                {['system', 'project_completed', 'planning_completed', 'task_failed', 'payment', 'subscription'].map((t) => <option key={t} value={t}>{t}</option>)}
              </Select>
            </Field>
            <Field label="Message"><Textarea rows={4} value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Write the message users will see…" /></Field>
            <Field label="Target user IDs (optional)" hint="Comma-separated IDs. Leave empty to send to all active, non-blocked users.">
              <Input value={userIds} onChange={(e) => setUserIds(e.target.value)} placeholder="e.g. 2, 5, 9" />
            </Field>
            <Button icon={<Bell className="h-4 w-4" />} loading={send.isPending} onClick={() => { if (!title.trim()) return toast.error('Title is required.'); send.mutate(); }}>Send notification</Button>
            <p className="text-[11px] text-muted">Sending creates one notification per target user and writes an audit log entry.</p>
          </div>
        </Card>
        <Card padding={false}>
          <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
            <div className="text-sm font-semibold">Notification history</div>
            <div className="w-48"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search notifications…" /></div>
          </div>
          <div className="max-h-[520px] overflow-y-auto border-t border-border">
            {sentQuery.isLoading ? (
              <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 rounded-xl skeleton" />)}</div>
            ) : rows.length === 0 ? (
              <div className="px-5 py-10 text-center text-xs text-muted">No notifications found.</div>
            ) : (
              <div className="divide-y divide-border">
                {rows.map((n: any) => (
                  <div key={n.id} className="px-4 py-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium">{n.title}</span>
                      <span className="shrink-0 text-[10px] text-muted">{new Date(n.created_at).toLocaleString()}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-muted">{n.user_email} · {n.type} · {n.is_read ? 'read' : 'unread'}</div>
                    {n.message && <div className="mt-1 line-clamp-2 text-muted">{n.message}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
          <Pagination page={page} pageSize={20} total={sentQuery.data?.count ?? rows.length} onPage={setPage} />
        </Card>
      </div>
    </div>
  );
}

/* =================================== AUDIT ================================== */
function AuditSection() {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const q = useDebounced(search);
  const [selected, setSelected] = useState<any>(null);
  const query = useQuery({ queryKey: ['admin-audit', page, q], queryFn: async () => (await api.get('/audit/', { params: { page, search: q || undefined } })).data });
  const rows: any[] = query.data?.results || query.data || [];

  return (
    <div>
      <SectionHead
        title="Audit Logs"
        description="Admin actions and sensitive operations recorded by the backend."
        actions={<div className="w-56"><SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search action or target…" /></div>}
      />
      <Card padding={false}>
        {query.isError ? <ErrorState message="Could not load audit logs." onRetry={() => query.refetch()} /> : (
          <>
            <DataTable
              rows={rows}
              rowKey={(a: any) => a.id}
              loading={query.isLoading}
              onRowClick={(a: any) => setSelected(a)}
              empty={<div className="px-4 py-8 text-center text-xs text-muted">No audit logs yet.</div>}
              columns={[
                { key: 'created_at', header: 'Time', sortable: true, render: (a: any) => <span className="whitespace-nowrap text-xs">{new Date(a.created_at).toLocaleString()}</span> },
                { key: 'actor_email', header: 'Actor', render: (a: any) => <span className="text-xs">{a.actor_email || (a.actor ? `User #${a.actor}` : 'system')}</span> },
                { key: 'action', header: 'Action', sortable: true, render: (a: any) => <code className="rounded bg-surface2 px-1.5 py-0.5 text-[11px]">{a.action}</code> },
                { key: 'target', header: 'Target', hideOnMobile: true, render: (a: any) => <span className="text-xs text-muted">{a.target_type} {a.target_id}</span> },
                { key: 'ip_address', header: 'IP', hideOnMobile: true, render: (a: any) => <span className="font-mono text-[11px] text-muted">{a.ip_address || '—'}</span> },
              ]}
            />
            <Pagination page={page} pageSize={20} total={query.data?.count ?? rows.length} onPage={setPage} />
          </>
        )}
      </Card>

      <Drawer open={!!selected} onClose={() => setSelected(null)} title={`Audit #${selected?.id ?? ''}`}>
        {selected && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-2 text-xs">
              {[
                ['Action', selected.action],
                ['Actor', selected.actor_email || (selected.actor ? `User #${selected.actor}` : 'system')],
                ['Target', `${selected.target_type || '—'} ${selected.target_id || ''}`],
                ['IP address', selected.ip_address || '—'],
                ['Time', new Date(selected.created_at).toLocaleString()],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl border border-border bg-surface2/40 p-3">
                  <div className="text-[10px] uppercase tracking-wide text-muted">{k}</div>
                  <div className="mt-0.5 break-words">{v}</div>
                </div>
              ))}
            </div>
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Old value</div>
              <JsonPre value={selected.old_value} />
            </div>
            <div>
              <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">New value</div>
              <JsonPre value={selected.new_value} />
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}

/* ================================== SETTINGS ================================ */
function SettingsSection() {
  const qc = useQueryClient();
  const [edits, setEdits] = useState<Record<number, string>>({});
  const [addOpen, setAddOpen] = useState(false);
  const [newSetting, setNewSetting] = useState({ key: '', value: '', description: '' });
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const query = useQuery({ queryKey: ['admin-settings'], queryFn: async () => (await api.get('/system/')).data });
  const rows: any[] = query.data?.results || query.data || [];

  useEffect(() => {
    if (rows.length) {
      setEdits((prev) => {
        const next = { ...prev };
        for (const s of rows) if (!(s.id in next)) next[s.id] = s.value ?? '';
        return next;
      });
    }
  }, [rows]);

  const save = useMutation({
    mutationFn: async (s: any) => (await api.patch(`/system/${s.id}/`, { value: edits[s.id] ?? '' })).data,
    onSuccess: () => { toast.success('Setting saved.'); qc.invalidateQueries({ queryKey: ['admin-settings'] }); },
    onError: (e) => toast.error(apiError(e)),
  });
  const create = useMutation({
    mutationFn: async () => (await api.post('/system/', newSetting)).data,
    onSuccess: () => { toast.success('Setting created.'); setAddOpen(false); setNewSetting({ key: '', value: '', description: '' }); qc.invalidateQueries({ queryKey: ['admin-settings'] }); },
    onError: (e) => toast.error(apiError(e)),
  });
  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/system/${id}/`),
    onSuccess: () => { toast.success('Setting deleted.'); setDeleteTarget(null); qc.invalidateQueries({ queryKey: ['admin-settings'] }); },
    onError: (e) => { toast.error(apiError(e)); setDeleteTarget(null); },
  });

  return (
    <div>
      <SectionHead
        title="System Settings"
        description="Runtime configuration stored in the database."
        actions={<Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setAddOpen(true)}>New setting</Button>}
      />
      <Card padding={false}>
        {query.isError ? <ErrorState message="Could not load settings." onRetry={() => query.refetch()} /> : query.isLoading ? (
          <div className="space-y-2 p-4">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-14 rounded-xl skeleton" />)}</div>
        ) : (
          <div className="divide-y divide-border">
            {rows.map((s: any) => (
              <div key={s.id} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="min-w-0 sm:w-64">
                  <div className="flex items-center gap-1.5 font-mono text-xs font-semibold">{s.key}{s.is_sensitive && <Badge tone="warning">secret</Badge>}</div>
                  <div className="text-[11px] text-muted">{s.description || '—'}</div>
                  <div className="text-[10px] text-muted">Updated {s.updated_at ? new Date(s.updated_at).toLocaleString() : '—'}{s.updated_by_email ? ` by ${s.updated_by_email}` : ''}</div>
                </div>
                <div className="flex flex-1 items-center gap-2">
                  <Input value={edits[s.id] ?? s.value ?? ''} onChange={(e) => setEdits({ ...edits, [s.id]: e.target.value })} className="font-mono text-xs" placeholder={s.is_sensitive ? 'Enter a new secret value' : ''} />
                  <Button size="sm" variant="outline" loading={save.isPending && save.variables?.id === s.id} disabled={(edits[s.id] ?? s.value ?? '') === (s.value ?? '')} onClick={() => save.mutate(s)}>Save</Button>
                  <IconButton label="Delete setting" onClick={() => setDeleteTarget(s)}><Trash2 className="h-4 w-4 text-danger" /></IconButton>
                </div>
              </div>
            ))}
            {rows.length === 0 && <div className="px-4 py-8 text-center text-xs text-muted">No settings yet.</div>}
          </div>
        )}
      </Card>

      <Modal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="New system setting"
        footer={<><Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button><Button loading={create.isPending} onClick={() => { if (!newSetting.key.trim()) return toast.error('Key is required.'); create.mutate(); }}>Create</Button></>}
      >
        <div className="space-y-4">
          <Field label="Key" required><Input value={newSetting.key} onChange={(e) => setNewSetting({ ...newSetting, key: e.target.value })} placeholder="maintenance_message" /></Field>
          <Field label="Value"><Textarea rows={3} value={newSetting.value} onChange={(e) => setNewSetting({ ...newSetting, value: e.target.value })} /></Field>
          <Field label="Description"><Input value={newSetting.description} onChange={(e) => setNewSetting({ ...newSetting, description: e.target.value })} /></Field>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteTarget} onClose={() => setDeleteTarget(null)} onConfirm={() => remove.mutate(deleteTarget.id)} title="Delete setting?" message={`Delete "${deleteTarget?.key}"? Code that reads this key will fall back to defaults.`} confirmLabel="Delete setting" loading={remove.isPending} />
    </div>
  );
}

/* =================================== SHELL ================================== */
export default function Admin() {
  const { user } = useAuthStore();
  const [section, setSection] = useState('overview');
  const navigate = useNavigate();
  const visible = useMemo(() => visibleAdminSections(user, SECTIONS), [user]);
  const current = visible.find((s) => s.key === section);
  const go = (key: string) => {
    if (canAccessSection(user, key)) setSection(key);
  };

  useEffect(() => {
    if (visible.length && !visible.some((s) => s.key === section)) {
      setSection(visible[0].key);
    }
  }, [visible, section]);

  return (
    <div className="space-y-5 anim-fade">
      <PageHeader
        title="Admin Panel"
        description="Control users, billing, AI providers, operations and system settings."
        icon={<ShieldCheck className="h-5 w-5" />}
        actions={
          <>
            <Badge tone="primary">{isSuperAdmin(user) ? 'Super Admin' : 'Staff'}</Badge>
            <Button variant="outline" size="sm" icon={<ExternalLink className="h-3.5 w-3.5" />} onClick={() => navigate('/dashboard')}>Back to app</Button>
          </>
        }
      />

      {visible.length === 0 ? (
        <Card><ErrorState message="Your account has no admin permissions." /></Card>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[228px_1fr]">
          <aside className="hidden lg:block">
            <div className="sticky top-2 max-h-[calc(100dvh-8rem)] space-y-3 overflow-y-auto rounded-2xl border border-border bg-surface p-2 shadow-[var(--shadow-sm)]">
              {NAV_GROUPS.map((group) => {
                const items = visible.filter((s) => s.group === group);
                if (!items.length) return null;
                return (
                  <div key={group}>
                    <div className="px-2 pb-1 pt-2 text-[10px] font-semibold uppercase tracking-wider text-muted">{group}</div>
                    <div className="space-y-0.5">
                      {items.map((s) => (
                        <button
                          key={s.key}
                          type="button"
                          onClick={() => setSection(s.key)}
                          className={cn(
                            'flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition',
                            section === s.key ? 'bg-primary/10 text-primary' : 'text-muted hover:bg-surface2 hover:text-fg'
                          )}
                        >
                          <s.icon className="h-3.5 w-3.5 shrink-0" />
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </aside>

          <div className="min-w-0 space-y-4">
            <div className="lg:hidden">
              <Tabs
                items={visible.map((s) => ({ key: s.key, label: s.label }))}
                active={section}
                onChange={setSection}
              />
            </div>
            <div className="anim-fade" key={section}>
              {section === 'overview' && <OverviewSection onNavigate={go} />}
              {section === 'users' && <UsersSection />}
              {section === 'roles' && <RolesSection />}
              {section === 'plans' && <PlansSection />}
              {section === 'subscriptions' && <SubscriptionsSection />}
              {section === 'payments' && <PaymentsSection />}
              {section === 'providers' && <ProvidersSection />}
              {section === 'models' && <ModelsSection />}
              {section === 'projects' && <ProjectsSection />}
              {section === 'tasks' && <TasksSection />}
              {section === 'chats' && <ChatsSection />}
              {section === 'notifications' && <NotificationsSection />}
              {section === 'audit' && <AuditSection />}
              {section === 'explorer' && <ApiExplorer />}
              {section === 'settings' && <SettingsSection />}
            </div>
          </div>
        </div>
      )}

      {current && <span className="sr-only">{current.label}</span>}
    </div>
  );
}
