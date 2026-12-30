import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useParams } from 'react-router-dom';
import Markdown from 'react-markdown';
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter';
import { oneDark } from 'react-syntax-highlighter/dist/esm/styles/prism';
import {
  ArrowLeft,
  Brain,
  Check,
  Clock,
  Copy,
  Cpu,
  GitBranch,
  ListTree,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Square,
  Terminal,
  XCircle,
} from 'lucide-react';
import api, { apiError, API_BASE } from '../lib/api';
import {
  Badge,
  Breadcrumb,
  Button,
  Card,
  Drawer,
  EmptyState,
  ErrorState,
  ProgressRing,
  Skeleton,
  statusTone,
  toast,
  cn,
} from '../components/ui';

export function MarkdownBlock({ content }: { content: string }) {
  return (
    <div className="prose-chat">
      <Markdown
        components={{
          code({ className, children, ...props }: { className?: string; children?: React.ReactNode }) {
            const match = /language-(\w+)/.exec(className || '');
            const text = String(children ?? '');
            if (!match && !text.includes('\n')) {
              return (
                <code className={className} {...props}>
                  {children}
                </code>
              );
            }
            return (
              <SyntaxHighlighter
                language={match?.[1] || 'text'}
                style={oneDark}
                customStyle={{ margin: 0, borderRadius: '10px', fontSize: '12px', padding: '12px' }}
              >
                {text.replace(/\n$/, '')}
              </SyntaxHighlighter>
            );
          },
        }}
      >
        {content || ''}
      </Markdown>
    </div>
  );
}

interface TaskLog {
  id: number;
  message: string;
  level: string;
  created_at: string;
}

interface Task {
  id: number;
  step_id: string;
  order: number;
  title: string;
  description: string;
  requirements: string;
  expected_result: string;
  dependencies: string[];
  complexity: string;
  status: string;
  retry_count: number;
  max_retries: number;
  output: string;
  error: string;
  started_at: string | null;
  completed_at: string | null;
  duration_seconds: number | null;
  logs: TaskLog[];
}

interface Project {
  id: number;
  title: string;
  original_prompt: string;
  status: string;
  progress: number;
  provider_name?: string;
  model_id?: string;
  api_key_label?: string;
  current_task_id: string;
  start_time: string | null;
  last_activity: string | null;
  completed_at: string | null;
  error_message: string;
  task_counts?: { total: number; completed: number; failed: number; pending?: number };
}

interface Assembly {
  id: number;
  summary: string;
  completed_tasks: string[];
  failed_tasks: string[];
  fixed_issues: string[];
  final_output: string;
  completion_date: string | null;
}

const levelColor: Record<string, string> = {
  info: 'text-muted',
  warning: 'text-warning',
  error: 'text-danger',
};

export default function ProjectDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [selectedTaskId, setSelectedTaskId] = useState<number | null>(null);
  const [wsState, setWsState] = useState<'connecting' | 'connected' | 'offline'>('connecting');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  const projectQuery = useQuery({
    queryKey: ['project', id],
    queryFn: async () => (await api.get(`/projects/${id}/`)).data as Project,
  });
  const tasksQuery = useQuery({
    queryKey: ['tasks', id],
    queryFn: async () => (await api.get(`/projects/${id}/tasks/`)).data as Task[],
  });
  const assemblyQuery = useQuery({
    queryKey: ['assembly', id],
    queryFn: async () => (await api.get(`/projects/${id}/assembly/`)).data as Assembly,
    retry: false,
  });
  const planQuery = useQuery({
    queryKey: ['plan', id],
    queryFn: async () => (await api.get(`/projects/${id}/plan/`)).data as { summary: string; architecture: string; total_tasks: number },
    retry: false,
  });

  useEffect(() => {
    if (!id) return;
    let disposed = false;
    let retry = 0;
    let timer: number | undefined;

    function connect() {
      const token = localStorage.getItem('access_token') || '';
      const proto = window.location.protocol === 'https:' ? 'wss' : 'ws';
      const wsBase = API_BASE ? API_BASE.replace(/^http/, 'ws') : `${proto}://${window.location.host}`;
      const ws = new WebSocket(`${wsBase}/ws/projects/${id}/?token=${encodeURIComponent(token)}`);
      wsRef.current = ws;
      ws.onopen = () => {
        retry = 0;
        setWsState('connected');
      };
      ws.onmessage = () => {
        qc.invalidateQueries({ queryKey: ['project', id] });
        qc.invalidateQueries({ queryKey: ['tasks', id] });
        qc.invalidateQueries({ queryKey: ['assembly', id] });
        qc.invalidateQueries({ queryKey: ['plan', id] });
      };
      ws.onclose = () => {
        if (disposed) return;
        setWsState('offline');
        retry += 1;
        timer = window.setTimeout(connect, Math.min(10000, 1500 * retry));
      };
      ws.onerror = () => ws.close();
    }
    connect();
    return () => {
      disposed = true;
      if (timer) window.clearTimeout(timer);
      wsRef.current?.close();
    };
  }, [id, qc]);

  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ['project', id] });
    qc.invalidateQueries({ queryKey: ['tasks', id] });
    qc.invalidateQueries({ queryKey: ['assembly', id] });
  };

  const pause = useMutation({ mutationFn: async () => api.post(`/projects/${id}/pause/`), onSuccess: () => { toast.info('Project paused.'); invalidate(); }, onError: (e) => toast.error(apiError(e)) });
  const resume = useMutation({ mutationFn: async () => api.post(`/projects/${id}/resume/`), onSuccess: () => { toast.info('Project resumed.'); invalidate(); }, onError: (e) => toast.error(apiError(e)) });
  const cancel = useMutation({ mutationFn: async () => api.post(`/projects/${id}/cancel/`), onSuccess: () => { toast.info('Project cancelled.'); invalidate(); }, onError: (e) => toast.error(apiError(e)) });
  const retryFailed = useMutation({
    mutationFn: async () => (await api.post(`/projects/${id}/retry_failed/`)).data,
    onSuccess: (d) => { toast.success(d.detail || 'Retrying failed tasks.'); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });
  const retryTask = useMutation({
    mutationFn: async (taskId: number) => (await api.post(`/projects/${id}/retry_task/`, { task_id: taskId })).data,
    onSuccess: () => { toast.success('Task scheduled for retry.'); invalidate(); },
    onError: (e) => toast.error(apiError(e)),
  });

  const project = projectQuery.data;
  const tasks = useMemo(() => tasksQuery.data || [], [tasksQuery.data]);
  const selectedTask = tasks.find((t) => t.id === selectedTaskId) || null;
  const byStep = useMemo(() => Object.fromEntries(tasks.map((t) => [t.step_id, t])), [tasks]);
  const counts = useMemo(() => {
    const c = { pending: 0, running: 0, completed: 0, failed: 0, skipped: 0 };
    for (const t of tasks) {
      if (t.status in c) c[t.status as keyof typeof c] += 1;
    }
    return c;
  }, [tasks]);

  const history = useMemo(() => {
    const entries: Array<{ id: string; title: string; message: string; level: string; created_at: string }> = [];
    for (const t of tasks) {
      for (const log of t.logs || []) {
        entries.push({ id: `${t.id}-${log.id}`, title: t.title, message: log.message, level: log.level, created_at: log.created_at });
      }
    }
    return entries.sort((a, b) => (a.created_at < b.created_at ? 1 : -1)).slice(0, 30);
  }, [tasks]);

  async function copyText(text: string, key: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      toast.success('Copied to clipboard.');
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Could not copy text.');
    }
  }

  if (projectQuery.isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <div className="h-40 rounded-2xl skeleton" />
        <div className="h-96 rounded-2xl skeleton" />
      </div>
    );
  }
  if (projectQuery.isError || !project) {
    return <Card><ErrorState title="Project not found" message="This project may not exist or you do not have access." onRetry={() => projectQuery.refetch()} /></Card>;
  }

  const isActive = ['planning', 'running', 'draft'].includes(project.status);
  const ringTone = project.status === 'failed' ? 'var(--danger)' : project.status === 'completed' ? 'var(--success)' : 'var(--primary)';

  return (
    <div className="space-y-5 anim-fade">
      <Breadcrumb items={[{ label: 'Projects', onClick: () => navigate('/projects') }, { label: project.title }]} />

      {/* Header card */}
      <Card>
        <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">{project.title}</h1>
              <Badge tone={statusTone(project.status)} dot>{project.status}</Badge>
              <Badge tone={wsState === 'connected' ? 'success' : wsState === 'connecting' ? 'warning' : 'muted'} dot>
                {wsState === 'connected' ? 'live' : wsState === 'connecting' ? 'connecting' : 'offline'}
              </Badge>
            </div>
            {project.error_message && (
              <div className="mt-3 flex items-start gap-2 rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">
                <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {project.error_message}
              </div>
            )}
            <div className="mt-4 grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-3">
              <div className="rounded-xl border border-border bg-surface2/40 px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wide text-muted">Original prompt</div>
                <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-xs text-fg">{project.original_prompt}</p>
              </div>
              <div className="rounded-xl border border-border bg-surface2/40 px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wide text-muted">Provider / model</div>
                <div className="mt-1 flex items-center gap-1.5 font-medium"><Cpu className="h-3.5 w-3.5 text-primary" /> {project.provider_name || '—'}</div>
                <div className="mt-0.5 truncate font-mono text-[11px] text-muted">{project.model_id || '—'}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface2/40 px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wide text-muted">Current task</div>
                <div className="mt-1 flex items-center gap-1.5 font-medium"><ListTree className="h-3.5 w-3.5 text-primary" /> {project.current_task_id || '—'}</div>
                <div className="mt-0.5 text-[11px] text-muted">Key: {project.api_key_label || '—'}</div>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-muted">
              <span className="inline-flex items-center gap-1"><Clock className="h-3 w-3" /> Started: {project.start_time ? new Date(project.start_time).toLocaleString() : '—'}</span>
              <span className="inline-flex items-center gap-1"><RefreshCw className="h-3 w-3" /> Last activity: {project.last_activity ? new Date(project.last_activity).toLocaleString() : '—'}</span>
              <span className="inline-flex items-center gap-1"><Check className="h-3 w-3" /> Completed: {project.completed_at ? new Date(project.completed_at).toLocaleString() : '—'}</span>
            </div>
          </div>

          <div className="flex shrink-0 flex-col items-center gap-3">
            <ProgressRing value={project.progress} size={112} label={`${project.progress}%`} sublabel="progress" tone={ringTone} />
            <div className="flex flex-wrap justify-center gap-2">
              {isActive && (
                <Button variant="outline" size="sm" icon={<Pause className="h-3.5 w-3.5" />} loading={pause.isPending} onClick={() => pause.mutate()}>Pause</Button>
              )}
              {project.status === 'paused' && (
                <Button variant="outline" size="sm" icon={<Play className="h-3.5 w-3.5" />} loading={resume.isPending} onClick={() => resume.mutate()}>Resume</Button>
              )}
              {['completed', 'failed', 'cancelled', 'running', 'planning', 'paused'].includes(project.status) && project.status !== 'completed' && project.status !== 'cancelled' && (
                <Button variant="outline" size="sm" icon={<Square className="h-3.5 w-3.5" />} loading={cancel.isPending} onClick={() => cancel.mutate()}>Cancel</Button>
              )}
              {(project.status === 'failed' || counts.failed + counts.skipped > 0) && (
                <Button variant="outline" size="sm" icon={<RotateCcw className="h-3.5 w-3.5" />} loading={retryFailed.isPending} onClick={() => retryFailed.mutate()}>Retry failed</Button>
              )}
            </div>
          </div>
        </div>
      </Card>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {[
          { label: 'Tasks', value: tasks.length, tone: 'text-fg' },
          { label: 'Completed', value: counts.completed, tone: 'text-success' },
          { label: 'Running', value: counts.running, tone: 'text-primary' },
          { label: 'Pending', value: counts.pending, tone: 'text-warning' },
          { label: 'Failed', value: counts.failed + counts.skipped, tone: 'text-danger' },
        ].map((s) => (
          <div key={s.label} className="rounded-2xl border border-border bg-surface px-4 py-3 shadow-[var(--shadow-sm)]">
            <div className={cn('text-xl font-semibold', s.tone)}>{s.value}</div>
            <div className="text-[11px] text-muted">{s.label}</div>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-5">
          {/* Task list */}
          <Card padding={false}>
            <div className="flex items-center justify-between px-5 py-4">
              <h2 className="text-sm font-semibold">Tasks</h2>
              <span className="text-xs text-muted">{counts.completed} of {tasks.length || '—'} completed</span>
            </div>
            <div className="border-t border-border">
              {tasksQuery.isLoading ? (
                <div className="space-y-2 p-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-16 rounded-xl skeleton" />)}</div>
              ) : tasks.length === 0 ? (
                <EmptyState
                  title={project.status === 'failed' ? 'No tasks were created' : 'Planning in progress'}
                  description={project.status === 'failed' ? 'The planner could not produce a valid task list. Check the error above.' : 'Tasks will appear as soon as the planner returns a valid plan.'}
                  icon={<Brain className="h-5 w-5" />}
                />
              ) : (
                <div className="divide-y divide-border">
                  {tasks.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTaskId(t.id)}
                      className={cn(
                        'block w-full px-4 py-3.5 text-left transition hover:bg-surface2/50 sm:px-5',
                        t.status === 'running' && 'bg-primary/[0.04]'
                      )}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[11px] font-semibold',
                            t.status === 'completed' && 'bg-success/10 text-success',
                            t.status === 'running' && 'bg-primary/10 text-primary',
                            t.status === 'failed' && 'bg-danger/10 text-danger',
                            t.status === 'skipped' && 'bg-surface3 text-muted',
                            t.status === 'pending' && 'bg-surface2 text-muted'
                          )}
                        >
                          {t.status === 'completed' ? <Check className="h-3.5 w-3.5" /> : t.status === 'failed' ? <XCircle className="h-3.5 w-3.5" /> : t.order + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium">{t.title}</span>
                            <Badge tone={statusTone(t.status)}>{t.status}</Badge>
                            {t.complexity && <Badge tone="neutral">{t.complexity}</Badge>}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                            <span className="font-mono">{t.step_id}</span>
                            {t.dependencies?.length > 0 && (
                              <span className="inline-flex items-center gap-1"><GitBranch className="h-3 w-3" /> {t.dependencies.join(', ')}</span>
                            )}
                            {t.duration_seconds != null && <span>{t.duration_seconds}s</span>}
                            {t.retry_count > 0 && <span className="text-warning">retries: {t.retry_count}</span>}
                          </div>
                          {t.error && <div className="mt-1 line-clamp-1 text-[11px] text-danger">{t.error}</div>}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </Card>

          {/* Dependency map */}
          {tasks.some((t) => (t.dependencies || []).length > 0) && (
            <Card>
              <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><GitBranch className="h-4 w-4 text-primary" /> Dependency map</div>
              <div className="flex flex-wrap gap-2">
                {tasks.flatMap((t) =>
                  (t.dependencies || []).map((dep) => {
                    const d = byStep[dep];
                    return (
                      <div key={`${dep}-${t.id}`} className="flex items-center gap-1.5 rounded-lg border border-border bg-surface2/50 px-2.5 py-1.5 text-[11px]">
                        <span className={cn('h-1.5 w-1.5 rounded-full', d?.status === 'completed' ? 'bg-success' : d?.status === 'failed' ? 'bg-danger' : 'bg-warning')} />
                        <span className="font-mono">{dep}</span>
                        <span className="text-muted">→</span>
                        <span className="max-w-[140px] truncate">{t.title}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          )}
        </div>

        <div className="space-y-5">
          {/* Plan */}
          <Card>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Brain className="h-4 w-4 text-primary" /> Plan</div>
            {planQuery.data ? (
              <div className="space-y-3 text-sm">
                {planQuery.data.summary && <p className="leading-relaxed text-muted">{planQuery.data.summary}</p>}
                {planQuery.data.architecture && (
                  <div>
                    <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted">Architecture</div>
                    <MarkdownBlock content={planQuery.data.architecture} />
                  </div>
                )}
              </div>
            ) : (
              <p className="text-xs text-muted">The plan will appear after the architect step completes.</p>
            )}
          </Card>

          {/* Execution history */}
          <Card padding={false}>
            <div className="flex items-center gap-2 px-5 py-4 text-sm font-semibold"><Terminal className="h-4 w-4 text-primary" /> Execution history</div>
            <div className="max-h-80 overflow-y-auto border-t border-border">
              {history.length === 0 ? (
                <div className="px-5 py-6 text-center text-xs text-muted">No execution logs yet.</div>
              ) : (
                <div className="divide-y divide-border">
                  {history.map((h) => (
                    <div key={h.id} className="px-4 py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-medium">{h.title}</span>
                        <span className="shrink-0 text-[10px] text-muted">{new Date(h.created_at).toLocaleTimeString()}</span>
                      </div>
                      <div className={cn('mt-0.5 break-words', levelColor[h.level] || 'text-muted')}>{h.message}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </div>

      {/* Final assembly */}
      <Card>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-semibold"><ListTree className="h-4 w-4 text-primary" /> Final assembly</div>
          {assemblyQuery.data?.completion_date && (
            <span className="text-[11px] text-muted">Completed {new Date(assemblyQuery.data.completion_date).toLocaleString()}</span>
          )}
        </div>
        {assemblyQuery.data ? (
          <div className="space-y-5">
            {assemblyQuery.data.summary && (
              <div className="rounded-xl border border-border bg-surface2/40 p-4">
                <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted">Summary</div>
                <p className="text-sm leading-relaxed">{assemblyQuery.data.summary}</p>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              <Badge tone="success">Completed: {assemblyQuery.data.completed_tasks?.length || 0}</Badge>
              <Badge tone={assemblyQuery.data.failed_tasks?.length ? 'danger' : 'muted'}>Failed: {assemblyQuery.data.failed_tasks?.length || 0}</Badge>
              {assemblyQuery.data.fixed_issues?.length > 0 && <Badge tone="warning">Issues found: {assemblyQuery.data.fixed_issues.length}</Badge>}
            </div>
            {assemblyQuery.data.fixed_issues?.length > 0 && (
              <ul className="list-disc space-y-1 rounded-xl border border-warning/20 bg-warning/5 p-4 pl-8 text-xs text-fg">
                {assemblyQuery.data.fixed_issues.map((issue, i) => <li key={i}>{issue}</li>)}
              </ul>
            )}
            <div className="rounded-2xl border border-border bg-surface2/30 p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[11px] font-medium uppercase tracking-wide text-muted">Final output</span>
                <Button variant="ghost" size="sm" icon={copiedId === 'assembly' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} onClick={() => copyText(assemblyQuery.data?.final_output || '', 'assembly')}>Copy</Button>
              </div>
              <div className="max-h-[600px] overflow-y-auto pr-1">
                <MarkdownBlock content={assemblyQuery.data.final_output || ''} />
              </div>
            </div>
          </div>
        ) : (
          <p className="text-xs text-muted">
            {project.status === 'completed' || project.status === 'failed'
              ? 'No assembly output is available.'
              : 'Final review and assembly will run after all tasks finish.'}
          </p>
        )}
      </Card>

      {/* Task drawer */}
      <Drawer
        open={!!selectedTask}
        onClose={() => setSelectedTaskId(null)}
        title={selectedTask ? `${selectedTask.order + 1}. ${selectedTask.title}` : 'Task'}
        footer={
          selectedTask && selectedTask.status !== 'completed' ? (
            <Button
              variant="outline"
              icon={<RotateCcw className="h-4 w-4" />}
              loading={retryTask.isPending}
              onClick={() => retryTask.mutate(selectedTask.id)}
            >
              Retry this task
            </Button>
          ) : undefined
        }
      >
        {selectedTask && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={statusTone(selectedTask.status)} dot>{selectedTask.status}</Badge>
              <Badge tone="neutral">{selectedTask.complexity}</Badge>
              <span className="font-mono text-[11px] text-muted">{selectedTask.step_id}</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="rounded-xl border border-border bg-surface2/40 p-3">
                <div className="text-[10px] uppercase tracking-wide text-muted">Started</div>
                <div className="mt-0.5">{selectedTask.started_at ? new Date(selectedTask.started_at).toLocaleString() : '—'}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface2/40 p-3">
                <div className="text-[10px] uppercase tracking-wide text-muted">Duration</div>
                <div className="mt-0.5">{selectedTask.duration_seconds != null ? `${selectedTask.duration_seconds}s` : '—'}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface2/40 p-3">
                <div className="text-[10px] uppercase tracking-wide text-muted">Retries</div>
                <div className="mt-0.5">{selectedTask.retry_count} / {selectedTask.max_retries}</div>
              </div>
              <div className="rounded-xl border border-border bg-surface2/40 p-3">
                <div className="text-[10px] uppercase tracking-wide text-muted">Dependencies</div>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(selectedTask.dependencies || []).length === 0 ? (
                    <span className="text-muted">None</span>
                  ) : (
                    selectedTask.dependencies.map((dep) => (
                      <span key={dep} className={cn('rounded-md border px-1.5 py-0.5 font-mono text-[10px]', byStep[dep]?.status === 'completed' ? 'border-success/30 bg-success/10 text-success' : byStep[dep]?.status === 'failed' ? 'border-danger/30 bg-danger/10 text-danger' : 'border-border bg-surface2 text-muted')}>
                        {dep} · {byStep[dep]?.status || 'missing'}
                      </span>
                    ))
                  )}
                </div>
              </div>
            </div>

            {[
              { label: 'Description', value: selectedTask.description },
              { label: 'Requirements', value: selectedTask.requirements },
              { label: 'Expected result', value: selectedTask.expected_result },
            ]
              .filter((b) => b.value)
              .map((block) => (
                <div key={block.label}>
                  <div className="mb-1 text-[11px] font-medium uppercase tracking-wide text-muted">{block.label}</div>
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{block.value}</p>
                </div>
              ))}

            {selectedTask.error && (
              <div className="rounded-xl border border-danger/20 bg-danger/10 p-3 text-xs text-danger">
                <div className="mb-1 font-semibold">Error log</div>
                <pre className="whitespace-pre-wrap font-mono">{selectedTask.error}</pre>
              </div>
            )}

            {selectedTask.output && (
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-[11px] font-medium uppercase tracking-wide text-muted">AI output</span>
                  <Button variant="ghost" size="sm" icon={copiedId === `task-${selectedTask.id}` ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />} onClick={() => copyText(selectedTask.output, `task-${selectedTask.id}`)}>Copy</Button>
                </div>
                <div className="max-h-[420px] overflow-y-auto rounded-xl border border-border bg-surface2/30 p-3">
                  <MarkdownBlock content={selectedTask.output} />
                </div>
              </div>
            )}

            {(selectedTask.logs || []).length > 0 && (
              <div>
                <div className="mb-2 text-[11px] font-medium uppercase tracking-wide text-muted">Logs</div>
                <div className="space-y-1.5">
                  {selectedTask.logs.map((log) => (
                    <div key={log.id} className="flex items-start justify-between gap-3 rounded-lg border border-border bg-surface2/40 px-3 py-2 text-xs">
                      <span className={levelColor[log.level] || 'text-muted'}>{log.message}</span>
                      <span className="shrink-0 text-[10px] text-muted">{new Date(log.created_at).toLocaleTimeString()}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </Drawer>

      <div className="flex justify-start">
        <Button variant="ghost" size="sm" icon={<ArrowLeft className="h-3.5 w-3.5" />} onClick={() => navigate('/projects')}>Back to projects</Button>
      </div>
    </div>
  );
}
