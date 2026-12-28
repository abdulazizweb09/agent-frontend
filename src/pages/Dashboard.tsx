import { useQuery } from '@tanstack/react-query';
import { Link, useNavigate } from 'react-router-dom';
import {
  Activity,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  FolderKanban,
  Key,
  MessageSquare,
  Plus,
  Rocket,
  Sparkles,
  XCircle,
  Zap,
} from 'lucide-react';
import api from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  ProgressBar,
  ProgressRing,
  Skeleton,
  StatusIndicator,
  statusTone,
  cn,
} from '../components/ui';

interface DashboardData {
  subscription: null | {
    id: number;
    plan_name: string;
    plan_slug: string;
    status: string;
    expires_at: string;
    project_credits_remaining: number;
    active_projects_used: number;
    plan_snapshot?: { project_credits?: number; active_projects_limit?: number };
  };
  stats: { total: number; active: number; completed: number; failed: number; by_status: Record<string, number> };
  recent_projects: Array<{ id: number; title: string; status: string; progress: number; updated_at: string; error_message?: string }>;
  monthly: Array<{ label: string; count: number }>;
  providers: Array<{ id: number; provider: string; provider_slug: string; label: string; status: string; selected_model: string | null; last_checked: string | null }>;
  notifications: Array<{ id: number; title: string; message: string; is_read: boolean; created_at: string; type: string }>;
}

const statusDot = (status: string) => {
  const tone = statusTone(status);
  return tone === 'success' ? 'bg-success' : tone === 'primary' ? 'bg-primary' : tone === 'warning' ? 'bg-warning' : tone === 'danger' ? 'bg-danger' : 'bg-muted';
};

export default function Dashboard() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['dashboard'],
    queryFn: async () => (await api.get('/projects/dashboard/')).data as DashboardData,
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-9 w-64" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="h-28 rounded-2xl skeleton" />
          ))}
        </div>
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-72 rounded-2xl skeleton lg:col-span-2" />
          <div className="h-72 rounded-2xl skeleton" />
        </div>
      </div>
    );
  }
  if (isError || !data) {
    return <Card><ErrorState message="We could not load your dashboard." onRetry={() => refetch()} /></Card>;
  }

  const sub = data.subscription;
  const maxMonthly = Math.max(1, ...data.monthly.map((m) => m.count));
  const totalCredits = sub?.plan_snapshot?.project_credits || 0;
  const credits = sub?.project_credits_remaining ?? 0;
  const creditsPct = totalCredits > 0 ? Math.round((credits / totalCredits) * 100) : 0;
  const statusEntries = Object.entries(data.stats.by_status).filter(([, v]) => v > 0);
  const statusTotal = statusEntries.reduce((a, [, v]) => a + v, 0) || 1;

  const statCards = [
    { label: 'Active projects', value: data.stats.active, icon: Activity, to: '/projects?status=running', tone: 'text-primary bg-primary/10' },
    { label: 'Completed', value: data.stats.completed, icon: CheckCircle2, to: '/projects?status=completed', tone: 'text-success bg-success/10' },
    { label: 'Failed', value: data.stats.failed, icon: XCircle, to: '/projects?status=failed', tone: 'text-danger bg-danger/10' },
    { label: 'Total projects', value: data.stats.total, icon: FolderKanban, to: '/projects', tone: 'text-accent bg-accent/10' },
  ];

  return (
    <div className="space-y-6 anim-fade">
      <PageHeader
        title={`Welcome back, ${user?.first_name || user?.username || 'builder'}`}
        description="Here is what is happening across your AI projects."
        icon={<Sparkles className="h-5 w-5" />}
        actions={
          <>
            <Button variant="outline" size="md" icon={<MessageSquare className="h-4 w-4" />} onClick={() => navigate('/chat')}>New chat</Button>
            <Button size="md" icon={<Plus className="h-4 w-4" />} onClick={() => navigate('/projects?new=1')}>Start project</Button>
          </>
        }
      />

      {/* Plan + quick actions */}
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <ProgressRing value={creditsPct} size={116} label={credits} sublabel="credits left" tone="var(--primary)" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted">Current subscription</span>
                {sub ? <Badge tone={statusTone(sub.status)} dot>{sub.status}</Badge> : <Badge tone="muted">No plan</Badge>}
              </div>
              <div className="mt-1 flex items-baseline gap-2">
                <h2 className="text-2xl font-semibold tracking-tight">{sub ? sub.plan_name : 'No active plan'}</h2>
                {sub && <span className="text-xs text-muted">{sub.plan_snapshot?.project_credits ?? '—'} credits per cycle</span>}
              </div>
              <p className="mt-1 text-sm text-muted">
                {sub
                  ? `Active projects used: ${sub.active_projects_used}${sub.plan_snapshot?.active_projects_limit ? ` / ${sub.plan_snapshot.active_projects_limit}` : ''} · Expires ${new Date(sub.expires_at).toLocaleDateString()}`
                  : 'Choose a plan to unlock project credits and higher limits.'}
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => navigate('/plans')}>{sub ? 'Manage plan' : 'View plans'}</Button>
                <Button size="sm" variant="ghost" icon={<Key className="h-3.5 w-3.5" />} onClick={() => navigate('/api-keys')}>Manage API keys</Button>
              </div>
            </div>
          </div>
        </Card>

        <Card>
          <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Zap className="h-4 w-4 text-primary" /> Quick actions</div>
          <div className="grid grid-cols-2 gap-2">
            {[
              { label: 'New project', icon: Rocket, to: '/projects?new=1' },
              { label: 'AI chat', icon: MessageSquare, to: '/chat' },
              { label: 'Add API key', icon: Key, to: '/api-keys' },
              { label: 'Upgrade plan', icon: BarChart3, to: '/plans' },
            ].map((a) => (
              <button
                key={a.label}
                type="button"
                onClick={() => navigate(a.to)}
                className="flex flex-col items-start gap-2 rounded-xl border border-border bg-surface2/50 p-3 text-left transition hover:border-primary/30 hover:bg-primary/5"
              >
                <a.icon className="h-4 w-4 text-primary" />
                <span className="text-xs font-medium">{a.label}</span>
              </button>
            ))}
          </div>
        </Card>
      </div>

      {/* Stats */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((s) => (
          <Link key={s.label} to={s.to} className="group rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-sm)] transition hover:border-primary/30 hover:shadow-[var(--shadow-md)]">
            <div className="flex items-center justify-between">
              <span className={cn('flex h-9 w-9 items-center justify-center rounded-xl', s.tone)}><s.icon className="h-4 w-4" /></span>
              <ArrowRight className="h-4 w-4 text-muted opacity-0 transition group-hover:opacity-100" />
            </div>
            <div className="mt-3 text-2xl font-semibold tracking-tight">{s.value}</div>
            <div className="text-xs text-muted">{s.label}</div>
          </Link>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Monthly chart */}
        <Card className="lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Projects created</h2>
              <p className="text-xs text-muted">Last 6 months · live data</p>
            </div>
            <Badge tone="neutral">{data.stats.total} total</Badge>
          </div>
          <div className="flex h-44 items-end gap-2 sm:gap-4">
            {data.monthly.map((m) => (
              <div key={m.label} className="flex min-w-0 flex-1 flex-col items-center gap-2">
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t-lg bg-gradient-to-t from-primary/70 to-primary transition-all duration-500"
                    style={{ height: `${Math.max(4, (m.count / maxMonthly) * 100)}%` }}
                    title={`${m.count} projects`}
                  />
                </div>
                <span className="text-[11px] text-muted">{m.label}</span>
                <span className="text-[11px] font-semibold">{m.count}</span>
              </div>
            ))}
          </div>
        </Card>

        {/* Status breakdown */}
        <Card>
          <h2 className="mb-4 text-sm font-semibold">Status breakdown</h2>
          {statusEntries.length === 0 ? (
            <EmptyState title="No projects yet" description="Start your first project to see status data." icon={<FolderKanban className="h-5 w-5" />} />
          ) : (
            <div className="space-y-4">
              {statusEntries.map(([status, count]) => (
                <div key={status}>
                  <div className="mb-1.5 flex items-center justify-between text-xs">
                    <span className="flex items-center gap-1.5 capitalize">
                      <span className={cn('h-1.5 w-1.5 rounded-full', statusDot(status))} /> {status}
                    </span>
                    <span className="font-medium">{count}</span>
                  </div>
                  <ProgressBar value={(count / statusTotal) * 100} tone={statusTone(status) === 'success' ? 'success' : statusTone(status) === 'danger' ? 'danger' : statusTone(status) === 'warning' ? 'warning' : 'primary'} />
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Recent projects */}
        <Card className="lg:col-span-2" padding={false}>
          <div className="flex items-center justify-between px-5 py-4">
            <h2 className="text-sm font-semibold">Recent projects</h2>
            <Link to="/projects" className="text-xs font-medium text-primary hover:underline">View all</Link>
          </div>
          <div className="divide-y divide-border border-t border-border">
            {data.recent_projects.length === 0 ? (
              <EmptyState
                title="No projects yet"
                description="Describe a project prompt and let the engine plan and execute it."
                icon={<Rocket className="h-5 w-5" />}
                action={<Button size="sm" onClick={() => navigate('/projects?new=1')}>Start project</Button>}
              />
            ) : (
              data.recent_projects.map((p) => (
                <Link key={p.id} to={`/projects/${p.id}`} className="block px-5 py-3.5 transition hover:bg-surface2/60">
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="truncate text-sm font-medium">{p.title}</div>
                      <div className="mt-0.5 text-[11px] text-muted">Updated {new Date(p.updated_at).toLocaleString()}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <StatusIndicator status={p.status} />
                      <span className="w-9 text-right text-xs font-medium">{p.progress}%</span>
                    </div>
                  </div>
                  <ProgressBar className="mt-2.5 h-1.5" value={p.progress} tone={p.status === 'failed' ? 'danger' : p.status === 'completed' ? 'success' : 'primary'} />
                </Link>
              ))
            )}
          </div>
        </Card>

        <div className="space-y-4">
          {/* Providers */}
          <Card>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">AI providers</h2>
              <button type="button" onClick={() => navigate('/api-keys')} className="text-xs font-medium text-primary hover:underline">Manage</button>
            </div>
            {data.providers.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border p-4 text-center text-xs text-muted">
                No API keys yet.{' '}
                <button type="button" onClick={() => navigate('/api-keys')} className="font-medium text-primary hover:underline">Add your first key</button>
              </div>
            ) : (
              <div className="space-y-2">
                {data.providers.slice(0, 5).map((p) => (
                  <div key={p.id} className="flex items-center justify-between gap-2 rounded-xl border border-border bg-surface2/40 px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">{p.provider}{p.label ? ` · ${p.label}` : ''}</div>
                      <div className="truncate text-[11px] text-muted">{p.selected_model || 'No model selected'}</div>
                    </div>
                    <StatusIndicator status={p.status} />
                  </div>
                ))}
              </div>
            )}
          </Card>

          {/* Recent activity */}
          <Card>
            <h2 className="mb-3 text-sm font-semibold">Recent activity</h2>
            {data.notifications.length === 0 ? (
              <div className="text-xs text-muted">No activity yet.</div>
            ) : (
              <div className="space-y-3">
                {data.notifications.slice(0, 6).map((n) => (
                  <div key={n.id} className="flex gap-2.5">
                    <span className={cn('mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full', n.is_read ? 'bg-border' : 'bg-primary')} />
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium">{n.title}</div>
                      {n.message && <div className="line-clamp-2 text-[11px] text-muted">{n.message}</div>}
                      <div className="text-[10px] text-muted">{new Date(n.created_at).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
