import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FolderKanban, Plus, Rocket } from 'lucide-react';
import api, { apiError } from '../lib/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Pagination,
  ProgressBar,
  SearchInput,
  Select,
  Textarea,
  statusTone,
  toast,
  cn,
} from '../components/ui';

interface KeyItem {
  id: number;
  provider: number;
  provider_name: string;
  provider_slug: string;
  label: string;
  status: string;
  key_hint: string;
  selected_model: number | null;
  selected_model_detail?: { id: number; model_id: string } | null;
  models: Array<{ id: number; model_id: string; display_name: string }>;
}

interface ProjectItem {
  id: number;
  title: string;
  status: string;
  progress: number;
  created_at: string;
  updated_at: string;
  provider_name?: string;
  model_id?: string;
  task_counts?: { total: number; completed: number; failed: number };
  error_message?: string;
}

const statusFilters = ['all', 'running', 'planning', 'paused', 'completed', 'failed', 'cancelled', 'draft'];

export default function Projects() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState(params.get('status') || 'all');
  const [page, setPage] = useState(1);
  const [createOpen, setCreateOpen] = useState(params.get('new') === '1');

  const [prompt, setPrompt] = useState('');
  const [title, setTitle] = useState('');
  const [keyId, setKeyId] = useState<number | ''>('');
  const [modelId, setModelId] = useState<number | ''>('');
  const [formError, setFormError] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['projects', page, search, status],
    queryFn: async () =>
      (
        await api.get('/projects/', {
          params: {
            page,
            search: search || undefined,
            status: status === 'all' ? undefined : status,
          },
        })
      ).data,
  });
  const { data: keysData } = useQuery({
    queryKey: ['keys'],
    queryFn: async () => (await api.get('/ai/keys/')).data,
  });
  const keys: KeyItem[] = useMemo(() => keysData?.results || keysData || [], [keysData]);

  const activeKeys = keys.filter((k) => k.status === 'valid');
  const selectedKey = keys.find((k) => k.id === Number(keyId));

  useEffect(() => {
    if (params.get('new') === '1') setCreateOpen(true);
  }, [params]);

  useEffect(() => {
    if (!keyId && activeKeys.length > 0) {
      const preferred = activeKeys.find((k) => k.selected_model) || activeKeys[0];
      setKeyId(preferred.id);
    }
  }, [activeKeys, keyId]);

  useEffect(() => {
    if (selectedKey) {
      const models = selectedKey.models || [];
      const preferred = selectedKey.selected_model && models.some((m) => m.id === selectedKey.selected_model)
        ? selectedKey.selected_model
        : models[0]?.id;
      setModelId((prev) => {
        if (prev && models.some((m) => m.id === Number(prev))) return prev;
        return preferred || '';
      });
    }
  }, [selectedKey]);

  const create = useMutation({
    mutationFn: async () =>
      (
        await api.post('/projects/', {
          prompt,
          title: title || undefined,
          provider_key_id: keyId ? Number(keyId) : undefined,
          model_id: modelId ? Number(modelId) : undefined,
        })
      ).data,
    onSuccess: (created) => {
      toast.success('Project created. The engine is planning tasks.');
      qc.invalidateQueries({ queryKey: ['projects'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      setCreateOpen(false);
      setPrompt('');
      setTitle('');
      if (params.get('new')) {
        params.delete('new');
        setParams(params, { replace: true });
      }
      navigate(`/projects/${created.id}`);
    },
    onError: (err) => setFormError(apiError(err, 'Could not create project.')),
  });

  function closeModal() {
    setCreateOpen(false);
    setFormError('');
    if (params.get('new')) {
      params.delete('new');
      setParams(params, { replace: true });
    }
  }

  const results: ProjectItem[] = data?.results || data || [];
  const count: number = data?.count ?? results.length;

  return (
    <div className="space-y-6 anim-fade">
      <PageHeader
        title="Projects"
        description="Every prompt becomes a planned, dependency-aware project."
        icon={<FolderKanban className="h-5 w-5" />}
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setCreateOpen(true)}>New project</Button>}
      />

      <Card padding={false}>
        <div className="flex flex-col gap-3 border-b border-border p-4 sm:flex-row sm:items-center">
          <SearchInput value={search} onChange={(v) => { setSearch(v); setPage(1); }} placeholder="Search projects…" className="sm:max-w-xs" />
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {statusFilters.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setStatus(s);
                  setPage(1);
                }}
                className={cn(
                  'shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium capitalize transition',
                  status === s ? 'bg-primary/10 text-primary' : 'text-muted hover:bg-surface2 hover:text-fg'
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="space-y-3 p-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-20 rounded-xl skeleton" />
            ))}
          </div>
        ) : isError ? (
          <ErrorState message="Could not load projects." onRetry={() => refetch()} />
        ) : results.length === 0 ? (
          <EmptyState
            title={search || status !== 'all' ? 'No matching projects' : 'No projects yet'}
            description={
              search || status !== 'all'
                ? 'Try a different search or status filter.'
                : 'Write a detailed prompt and the engine will plan the tasks and execute them.'
            }
            icon={<Rocket className="h-5 w-5" />}
            action={<Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setCreateOpen(true)}>Start a project</Button>}
          />
        ) : (
          <div className="divide-y divide-border">
            {results.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => navigate(`/projects/${p.id}`)}
                className="block w-full px-4 py-4 text-left transition hover:bg-surface2/50 sm:px-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-semibold">{p.title}</span>
                      <Badge tone={statusTone(p.status)} dot>{p.status}</Badge>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      {p.provider_name && <span>{p.provider_name}</span>}
                      {p.model_id && <span className="font-mono">{p.model_id}</span>}
                      {p.task_counts && <span>{p.task_counts.completed}/{p.task_counts.total} tasks</span>}
                      <span>Created {new Date(p.created_at).toLocaleDateString()}</span>
                    </div>
                    {p.error_message && <div className="mt-1 line-clamp-1 text-[11px] text-danger">{p.error_message}</div>}
                  </div>
                  <div className="flex w-full items-center gap-3 sm:w-48">
                    <ProgressBar value={p.progress} tone={p.status === 'failed' ? 'danger' : p.status === 'completed' ? 'success' : 'primary'} />
                    <span className="w-9 text-right text-xs font-medium">{p.progress}%</span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        )}
        {count > 20 && <Pagination page={page} pageSize={20} total={count} onPage={setPage} />}
      </Card>

      <Modal
        open={createOpen}
        onClose={closeModal}
        title="Start a new project"
        description="Describe what you want to build. A planner model will split it into tasks."
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={closeModal}>Cancel</Button>
            <Button
              loading={create.isPending}
              icon={<Rocket className="h-4 w-4" />}
              onClick={() => {
                setFormError('');
                if (prompt.trim().length < 10) {
                  setFormError('Describe the project in at least 10 characters.');
                  return;
                }
                if (!keyId) {
                  setFormError('Add and validate an AI API key first.');
                  return;
                }
                if (!modelId) {
                  setFormError('Select a model for the API key.');
                  return;
                }
                create.mutate();
              }}
            >
              Create project
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</div>}
          {activeKeys.length === 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-warning/25 bg-warning/10 px-3 py-2.5 text-sm text-warning">
              <span>No valid AI API key found.</span>
              <Button size="sm" variant="outline" onClick={() => navigate('/api-keys')}>Add API key</Button>
            </div>
          )}
          <Field label="Prompt" required>
            <Textarea
              rows={6}
              placeholder="Example: Build a full-stack task management app with authentication, teams, billing and an admin dashboard…"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </Field>
          <Field label="Title (optional)">
            <Input placeholder="Auto-generated from the prompt if left empty" value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="API key" required>
              <Select
                value={keyId}
                onChange={(e) => {
                  setKeyId(e.target.value ? Number(e.target.value) : '');
                  setModelId('');
                }}
              >
                <option value="">Select a key</option>
                {activeKeys.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.provider_name} {k.label ? `· ${k.label}` : ''} (…{k.key_hint})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Model" required>
              <Select value={modelId} onChange={(e) => setModelId(e.target.value ? Number(e.target.value) : '')} disabled={!selectedKey}>
                <option value="">Select a model</option>
                {(selectedKey?.models || []).map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.display_name || m.model_id}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <p className="text-xs text-muted">
            One project credit is used when the project is created. Tasks run in the background; you can pause, resume or retry them.
          </p>
        </div>
      </Modal>
    </div>
  );
}
