import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, KeyRound, Plus, RefreshCw, RotateCcw, Trash2 } from 'lucide-react';
import api, { apiError } from '../lib/api';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  Select,
  StatusIndicator,
  statusTone,
  toast,
  cn,
} from '../components/ui';

interface Provider {
  id: number;
  slug: string;
  name: string;
  provider_type: string;
  api_base_url: string;
  is_active: boolean;
}

interface KeyModel {
  id: number;
  model_id: string;
  display_name: string;
}

interface KeyItem {
  id: number;
  provider: number;
  provider_name: string;
  provider_slug: string;
  label: string;
  key_hint: string;
  status: string;
  selected_model: number | null;
  selected_model_detail?: KeyModel | null;
  available_models: string[];
  models: KeyModel[];
  account_tier: string;
  last_checked: string | null;
  error_info: string;
  created_at: string;
}

const providerStyle: Record<string, string> = {
  openai: 'from-emerald-500/20 to-emerald-500/5 text-emerald-500',
  gemini: 'from-blue-500/20 to-blue-500/5 text-blue-500',
  anthropic: 'from-orange-500/20 to-orange-500/5 text-orange-500',
};

export default function ApiKeys() {
  const qc = useQueryClient();
  const [addOpen, setAddOpen] = useState(false);
  const [provider, setProvider] = useState<string>('');
  const [apiKey, setApiKey] = useState('');
  const [label, setLabel] = useState('');
  const [formError, setFormError] = useState('');
  const [deleteKey, setDeleteKey] = useState<KeyItem | null>(null);
  const [rotate, setRotate] = useState<KeyItem | null>(null);
  const [newKey, setNewKey] = useState('');

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['keys'],
    queryFn: async () => (await api.get('/ai/keys/')).data,
  });
  const { data: providersData } = useQuery({
    queryKey: ['providers'],
    queryFn: async () => (await api.get('/ai/providers/')).data,
  });
  const keys: KeyItem[] = data?.results || data || [];
  const providers: Provider[] = (providersData?.results || providersData || []).filter((p: Provider) => p.is_active);

  const create = useMutation({
    mutationFn: async () =>
      (
        await api.post('/ai/keys/', {
          provider: Number(provider),
          api_key: apiKey.trim(),
          label: label.trim(),
        })
      ).data,
    onSuccess: (created: KeyItem) => {
      qc.invalidateQueries({ queryKey: ['keys'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success(
        created.status === 'valid'
          ? 'API key saved and connection verified.'
          : `Key saved, but validation failed${created.error_info ? `: ${created.error_info}` : '.'}`
      );
      setAddOpen(false);
      setApiKey('');
      setLabel('');
      setFormError('');
    },
    onError: (err) => setFormError(apiError(err, 'Could not save API key.')),
  });

  const check = useMutation({
    mutationFn: async (id: number) => (await api.post(`/ai/keys/${id}/check/`)).data as KeyItem,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['keys'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      if (res.status === 'valid') toast.success(`${res.provider_name} connection is valid.`);
      else toast.error(`${res.provider_name} check failed: ${res.error_info || 'invalid key'}`);
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const setModel = useMutation({
    mutationFn: async ({ id, modelId }: { id: number; modelId: number }) =>
      (await api.post(`/ai/keys/${id}/set_model/`, { model_id: modelId })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keys'] });
      toast.success('Model selected.');
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const updateKey = useMutation({
    mutationFn: async () => (await api.patch(`/ai/keys/${rotate!.id}/`, { api_key: newKey.trim() })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keys'] });
      toast.success('API key rotated and re-validated.');
      setRotate(null);
      setNewKey('');
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const remove = useMutation({
    mutationFn: async (id: number) => api.delete(`/ai/keys/${id}/`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['keys'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      toast.success('API key deleted.');
      setDeleteKey(null);
    },
    onError: (err) => toast.error(apiError(err)),
  });

  return (
    <div className="space-y-6 anim-fade">
      <PageHeader
        title="API Keys"
        description="Bring your own AI keys. Keys are encrypted at rest and never shown again after saving."
        icon={<KeyRound className="h-5 w-5" />}
        actions={<Button icon={<Plus className="h-4 w-4" />} onClick={() => setAddOpen(true)}>Add API key</Button>}
      />

      {isLoading ? (
        <div className="grid gap-4 lg:grid-cols-2">
          {Array.from({ length: 2 }).map((_, i) => <div key={i} className="h-56 rounded-2xl skeleton" />)}
        </div>
      ) : isError ? (
        <Card><ErrorState message="Could not load API keys." onRetry={() => refetch()} /></Card>
      ) : keys.length === 0 ? (
        <Card>
          <EmptyState
            title="No API keys yet"
            description="Add an OpenAI, Gemini, Anthropic or custom key to start planning and running projects."
            icon={<KeyRound className="h-5 w-5" />}
            action={<Button size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => setAddOpen(true)}>Add your first key</Button>}
          />
        </Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {keys.map((k) => {
            const models = k.models?.length ? k.models : (k.available_models || []).map((m, i) => ({ id: -(i + 1), model_id: m, display_name: m }));
            return (
              <Card key={k.id} className="flex flex-col">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br text-sm font-bold', providerStyle[k.provider_slug] || 'from-primary/20 to-primary/5 text-primary')}>
                      {k.provider_name.slice(0, 1)}
                    </span>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold">{k.provider_name}</h3>
                        <Badge tone={statusTone(k.status)} dot>{k.status}</Badge>
                      </div>
                      <div className="mt-0.5 text-xs text-muted">
                        {k.label || 'No label'} · ••••{k.key_hint}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" title="Rotate key" onClick={() => { setRotate(k); setNewKey(''); }}><RotateCcw className="h-4 w-4" /></Button>
                    <Button variant="ghost" size="icon" title="Delete key" onClick={() => setDeleteKey(k)}><Trash2 className="h-4 w-4 text-danger" /></Button>
                  </div>
                </div>

                {k.error_info && (
                  <div className="mt-3 rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-xs text-danger">{k.error_info}</div>
                )}

                <div className="mt-4 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-border bg-surface2/40 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wide text-muted">Models available</div>
                    <div className="mt-0.5 text-sm font-semibold">{models.length || k.available_models?.length || 0}</div>
                  </div>
                  <div className="rounded-xl border border-border bg-surface2/40 px-3 py-2">
                    <div className="text-[10px] uppercase tracking-wide text-muted">Account tier</div>
                    <div className="mt-0.5 text-sm font-semibold">{k.account_tier || '—'}</div>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5">
                  <span className="text-xs font-medium text-muted">Selected model</span>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <Select
                      value={k.selected_model || ''}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (val > 0) setModel.mutate({ id: k.id, modelId: val });
                      }}
                      disabled={models.length === 0 || setModel.isPending}
                    >
                      <option value="">Select a model…</option>
                      {models.map((m) => (
                        <option key={`${m.id}-${m.model_id}`} value={m.id > 0 ? m.id : ''} disabled={m.id < 0}>
                          {m.display_name && m.display_name !== m.model_id ? `${m.display_name} (${m.model_id})` : m.model_id}
                        </option>
                      ))}
                    </Select>
                    <Button
                      variant="outline"
                      loading={check.isPending && check.variables === k.id}
                      icon={<RefreshCw className="h-4 w-4" />}
                      onClick={() => check.mutate(k.id)}
                    >
                      Check
                    </Button>
                  </div>
                  {k.selected_model_detail && (
                    <div className="flex items-center gap-1.5 text-[11px] text-success">
                      <CheckCircle2 className="h-3.5 w-3.5" /> Using {k.selected_model_detail.model_id}
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-border pt-3 text-[11px] text-muted">
                  <span>{k.last_checked ? `Last checked ${new Date(k.last_checked).toLocaleString()}` : 'Never checked'}</span>
                  <StatusIndicator status={k.status} />
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add key modal */}
      <Modal
        open={addOpen}
        onClose={() => { setAddOpen(false); setFormError(''); }}
        title="Add API key"
        description="The key is encrypted immediately. After saving it is never shown again."
        footer={
          <>
            <Button variant="outline" onClick={() => setAddOpen(false)}>Cancel</Button>
            <Button
              loading={create.isPending}
              onClick={() => {
                setFormError('');
                if (!provider) return setFormError('Select a provider.');
                if (apiKey.trim().length < 8) return setFormError('Enter a valid API key.');
                create.mutate();
              }}
            >
              Save & verify
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</div>}
          <Field label="Provider" required>
            <Select value={provider} onChange={(e) => setProvider(e.target.value)}>
              <option value="">Select provider…</option>
              {providers.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </Select>
          </Field>
          <Field label="API key" required hint="Paste the key from your provider dashboard.">
            <Input type="password" autoComplete="off" placeholder="sk-…" value={apiKey} onChange={(e) => setApiKey(e.target.value)} />
          </Field>
          <Field label="Label (optional)">
            <Input placeholder="e.g. Personal OpenAI" value={label} onChange={(e) => setLabel(e.target.value)} />
          </Field>
          <p className="rounded-xl border border-border bg-surface2/50 px-3 py-2 text-xs text-muted">
            Saving checks the connection with the provider and syncs the model list. A failed check still saves the key so you can fix it later.
          </p>
        </div>
      </Modal>

      {/* Rotate key modal */}
      <Modal
        open={!!rotate}
        onClose={() => setRotate(null)}
        title="Rotate API key"
        description={rotate ? `Replace the stored key for ${rotate.provider_name}.` : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setRotate(null)}>Cancel</Button>
            <Button loading={updateKey.isPending} onClick={() => { if (newKey.trim().length < 8) return toast.error('Enter a valid API key.'); updateKey.mutate(); }}>Update key</Button>
          </>
        }
      >
        <Field label="New API key" required>
          <Input type="password" autoComplete="off" placeholder="sk-…" value={newKey} onChange={(e) => setNewKey(e.target.value)} />
        </Field>
      </Modal>

      <ConfirmDialog
        open={!!deleteKey}
        onClose={() => setDeleteKey(null)}
        onConfirm={() => deleteKey && remove.mutate(deleteKey.id)}
        title="Delete API key?"
        message="Projects using this key may fail. The encrypted key will be permanently removed."
        confirmLabel="Delete key"
        loading={remove.isPending}
      />
    </div>
  );
}
