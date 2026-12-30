import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Copy, Play, RefreshCw, Send, Terminal, Webhook } from 'lucide-react';
import api, { apiError, API_BASE } from '../lib/api';
import {
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  LoadingState,
  SearchInput,
  Tabs,
  Textarea,
  toast,
  cn,
} from '../components/ui';

interface Endpoint {
  method: string;
  path: string;
  url: string;
  name: string;
  summary: string;
  description: string;
  module: string;
  tags: string[];
  auth_required: boolean;
  permissions: string;
  parameters: Array<{ name: string; in: string; required?: boolean; schema?: unknown; description?: string }>;
  request_body: unknown;
  request_example: unknown;
  responses: Array<{ status: string; description: string }>;
  response_example: unknown;
  status_codes: string[];
}

interface WsEndpoint {
  path: string;
  auth: string;
  description: string;
  event_types: Array<{ event: string; payload: unknown }>;
  client_messages?: Array<{ type: string; payload: unknown; description: string }>;
  payload_format?: string;
}

interface ExplorerData {
  title: string;
  version: string;
  count: number;
  endpoints: Endpoint[];
  websockets: WsEndpoint[];
}

const methodTone: Record<string, string> = {
  GET: 'border-success/25 bg-success/10 text-success',
  POST: 'border-primary/25 bg-primary/10 text-primary',
  PUT: 'border-warning/25 bg-warning/10 text-warning',
  PATCH: 'border-accent/25 bg-accent/10 text-accent',
  DELETE: 'border-danger/25 bg-danger/10 text-danger',
  WS: 'border-border bg-surface2 text-fg',
};

export function MethodBadge({ method, size = 'sm' }: { method: string; size?: 'sm' | 'md' }) {
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-md border font-bold tracking-wide',
        size === 'sm' ? 'min-w-[48px] px-1.5 py-0.5 text-[10px]' : 'min-w-[58px] px-2 py-1 text-xs',
        methodTone[method.toUpperCase()] || methodTone.WS
      )}
    >
      {method.toUpperCase()}
    </span>
  );
}

function JsonBlock({ value }: { value: unknown }) {
  const text = useMemo(() => {
    if (value === undefined || value === null) return '';
    try {
      return JSON.stringify(value, null, 2);
    } catch {
      return String(value);
    }
  }, [value]);
  if (!text) return null;
  return (
    <pre className="max-h-72 overflow-auto rounded-xl border border-border bg-surface2/50 p-3 font-mono text-[11px] leading-relaxed text-fg">
      {text}
    </pre>
  );
}

export default function ApiExplorer() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['api-explorer'],
    queryFn: async () => (await api.get('/system/api-explorer/')).data as ExplorerData,
  });
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('ALL');
  const [selected, setSelected] = useState<Endpoint | null>(null);
  const [tab, setTab] = useState<'docs' | 'try'>('docs');
  const [pathValue, setPathValue] = useState('');
  const [queryText, setQueryText] = useState('{}');
  const [bodyText, setBodyText] = useState('');
  const [headersText, setHeadersText] = useState('{}');
  const [confirmDangerous, setConfirmDangerous] = useState(false);
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<null | { status_code: number; elapsed_ms: number; body: unknown; headers: Record<string, string>; content_type?: string }>(null);
  const [resultError, setResultError] = useState('');
  const [wsOpen, setWsOpen] = useState(false);

  const endpoints = data?.endpoints || [];
  const methods = ['ALL', 'GET', 'POST', 'PUT', 'PATCH', 'DELETE'];

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return endpoints.filter((e) => {
      if (methodFilter !== 'ALL' && e.method !== methodFilter) return false;
      if (!q) return true;
      return (
        e.path.toLowerCase().includes(q) ||
        e.name.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.module.toLowerCase().includes(q) ||
        e.permissions.toLowerCase().includes(q)
      );
    });
  }, [endpoints, search, methodFilter]);

  function selectEndpoint(ep: Endpoint) {
    setSelected(ep);
    setTab('docs');
    setPathValue(ep.path);
    setQueryText('{}');
    setHeadersText('{}');
    setConfirmDangerous(false);
    setResult(null);
    setResultError('');
    if (ep.method !== 'GET' && ep.request_example !== null && ep.request_example !== undefined) {
      const example = ep.request_example;
      setBodyText(typeof example === 'string' ? example : JSON.stringify(example, null, 2));
    } else {
      setBodyText('');
    }
  }

  function parseJsonField(label: string, text: string): unknown {
    if (!text.trim()) return {};
    try {
      return JSON.parse(text);
    } catch {
      throw new Error(`${label} must be valid JSON.`);
    }
  }

  async function sendRequest() {
    if (!selected) return;
    setResultError('');
    setResult(null);
    setSending(true);
    try {
      const query = parseJsonField('Query parameters', queryText);
      const body = bodyText.trim() ? parseJsonField('Request body', bodyText) : null;
      const headers = parseJsonField('Headers', headersText);
      const res = await api.post('/system/api-explorer/test/', {
        method: selected.method,
        path: pathValue.trim() || selected.path,
        query,
        body,
        headers,
        confirm_dangerous: confirmDangerous,
      });
      setResult(res.data);
    } catch (err) {
      const msg = (err as Error).message?.includes('must be valid JSON') ? (err as Error).message : apiError(err, 'Request failed.');
      setResultError(msg);
    } finally {
      setSending(false);
    }
  }

  async function copy(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copied to clipboard.');
    } catch {
      toast.error('Could not copy.');
    }
  }

  if (isLoading) {
    return (
      <Card>
        <LoadingState label="Building endpoint inventory from the live schema…" />
      </Card>
    );
  }
  if (isError || !data) {
    return <Card><ErrorState message="Could not load the API inventory." onRetry={() => refetch()} /></Card>;
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold"><Terminal className="h-4 w-4 text-primary" /> API Explorer</h2>
          <p className="mt-0.5 text-xs text-muted">
            {data.count} HTTP endpoints and {data.websockets.length} WebSocket endpoint · generated from the live OpenAPI schema
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <a href={`${API_BASE}/api/docs/`} target="_blank" rel="noreferrer" className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-fg">Swagger UI</a>
          <a href={`${API_BASE}/api/redoc/`} target="_blank" rel="noreferrer" className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-fg">ReDoc</a>
          <a href={`${API_BASE}/api/schema/`} target="_blank" rel="noreferrer" className="rounded-lg border border-border px-3 py-1.5 text-xs font-medium text-muted hover:text-fg">OpenAPI schema</a>
          <Button variant="outline" size="sm" icon={<RefreshCw className="h-3.5 w-3.5" />} onClick={() => refetch()}>Refresh</Button>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[380px_1fr]">
        {/* Left list */}
        <Card padding={false} className="flex max-h-[75vh] flex-col overflow-hidden">
          <div className="space-y-2 border-b border-border p-3">
            <SearchInput value={search} onChange={setSearch} placeholder="Search path, name, module, permission…" />
            <div className="no-scrollbar flex gap-1 overflow-x-auto">
              {methods.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMethodFilter(m)}
                  className={cn(
                    'shrink-0 rounded-md px-2 py-1 text-[10px] font-semibold transition',
                    methodFilter === m ? 'bg-primary/10 text-primary' : 'text-muted hover:bg-surface2 hover:text-fg'
                  )}
                >
                  {m}
                </button>
              ))}
            </div>
            <div className="text-[11px] text-muted">{filtered.length} endpoints</div>
          </div>
          <div className="flex-1 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">No endpoints match your filters.</div>
            ) : (
              filtered.map((ep) => (
                <button
                  key={`${ep.method}-${ep.path}`}
                  type="button"
                  onClick={() => selectEndpoint(ep)}
                  className={cn(
                    'flex w-full items-start gap-2 border-b border-border px-3 py-2.5 text-left transition last:border-0 hover:bg-surface2/60',
                    selected?.method === ep.method && selected?.path === ep.path && 'bg-primary/5'
                  )}
                >
                  <MethodBadge method={ep.method} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-mono text-[11px] font-medium">{ep.path}</div>
                    <div className="mt-0.5 truncate text-[10px] text-muted">{ep.summary || ep.name}</div>
                  </div>
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Right detail */}
        <div className="min-w-0 space-y-4">
          {!selected ? (
            <Card className="flex min-h-[320px] flex-col items-center justify-center text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary"><Terminal className="h-5 w-5" /></div>
              <h3 className="mt-3 text-sm font-semibold">Select an endpoint</h3>
              <p className="mt-1 max-w-sm text-xs text-muted">
                Inspect parameters, request and response schemas, then execute a real request against the backend with “Try it out”.
              </p>
            </Card>
          ) : (
            <Card padding={false} className="overflow-hidden">
              <div className="border-b border-border p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <MethodBadge method={selected.method} size="md" />
                  <code className="break-all font-mono text-xs font-medium sm:text-sm">{selected.path}</code>
                  <Button variant="ghost" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => copy(selected.url)}>Copy URL</Button>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs text-muted">
                  <span>{selected.summary || selected.name}</span>
                  {selected.module && <Badge tone="neutral">{selected.module}</Badge>}
                  <Badge tone={selected.auth_required ? 'warning' : 'success'} dot>{selected.auth_required ? 'Auth required' : 'Public'}</Badge>
                  <Badge tone="info">{selected.permissions}</Badge>
                </div>
              </div>

              <div className="border-b border-border px-4 py-3">
                <Tabs
                  items={[
                    { key: 'docs', label: 'Documentation' },
                    { key: 'try', label: 'Try it out' },
                  ]}
                  active={tab}
                  onChange={(k) => setTab(k as 'docs' | 'try')}
                  className="w-fit"
                />
              </div>

              {tab === 'docs' ? (
                <div className="space-y-4 p-4">
                  {selected.description && <p className="whitespace-pre-wrap text-sm leading-relaxed text-muted">{selected.description}</p>}
                  <div className="grid gap-2 text-xs sm:grid-cols-3">
                    <div className="rounded-xl border border-border bg-surface2/40 p-3">
                      <div className="text-[10px] uppercase tracking-wide text-muted">Module</div>
                      <div className="mt-0.5 font-medium">{selected.module}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface2/40 p-3">
                      <div className="text-[10px] uppercase tracking-wide text-muted">Permissions</div>
                      <div className="mt-0.5 font-medium">{selected.permissions}</div>
                    </div>
                    <div className="rounded-xl border border-border bg-surface2/40 p-3">
                      <div className="text-[10px] uppercase tracking-wide text-muted">Status codes</div>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {selected.status_codes.map((c) => (
                          <span key={c} className={cn('rounded border px-1.5 py-0.5 text-[10px] font-semibold', c.startsWith('2') ? 'border-success/25 bg-success/10 text-success' : c.startsWith('4') ? 'border-warning/25 bg-warning/10 text-warning' : 'border-danger/25 bg-danger/10 text-danger')}>{c}</span>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Full URL</div>
                    <code className="block break-all rounded-xl border border-border bg-surface2/40 px-3 py-2 font-mono text-[11px]">{selected.url}</code>
                  </div>

                  {selected.parameters?.length > 0 && (
                    <div>
                      <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-muted">Parameters</div>
                      <div className="overflow-x-auto rounded-xl border border-border">
                        <table className="w-full min-w-[460px] text-left text-xs">
                          <thead className="bg-surface2/60 text-[10px] uppercase tracking-wide text-muted">
                            <tr>
                              <th className="px-3 py-2">Name</th>
                              <th className="px-3 py-2">In</th>
                              <th className="px-3 py-2">Required</th>
                              <th className="px-3 py-2">Type</th>
                              <th className="px-3 py-2">Description</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selected.parameters.map((p, i) => (
                              <tr key={`${p.name}-${i}`} className="border-t border-border">
                                <td className="px-3 py-2 font-mono">{p.name}</td>
                                <td className="px-3 py-2 text-muted">{p.in}</td>
                                <td className="px-3 py-2">{p.required ? 'yes' : 'no'}</td>
                                <td className="px-3 py-2 font-mono text-[11px]">{p.schema ? JSON.stringify(p.schema) : '—'}</td>
                                <td className="px-3 py-2 text-muted">{p.description || '—'}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  )}

                  {selected.request_body ? (
                    <div>
                      <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Request body schema</div>
                      <JsonBlock value={selected.request_body} />
                      {selected.request_example !== null && selected.request_example !== undefined && (
                        <>
                          <div className="mb-1.5 mt-3 text-[11px] font-semibold uppercase tracking-wide text-muted">Example request body</div>
                          <JsonBlock value={selected.request_example} />
                        </>
                      )}
                    </div>
                  ) : null}

                  <div>
                    <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Example response</div>
                    {selected.response_example !== null && selected.response_example !== undefined ? (
                      <JsonBlock value={selected.response_example} />
                    ) : (
                      <div className="rounded-xl border border-dashed border-border p-3 text-xs text-muted">No response schema available.</div>
                    )}
                  </div>

                  <Button icon={<Play className="h-4 w-4" />} onClick={() => setTab('try')}>Try it out</Button>
                </div>
              ) : (
                <div className="space-y-4 p-4">
                  <div className="rounded-xl border border-border bg-surface2/40 p-3 text-xs text-muted">
                    This sends a real request to the backend as your admin user. Sensitive values in the response are masked automatically.
                    Replace path parameters like <code className="rounded bg-surface3 px-1 py-0.5">{'{id}'}</code> with real values.
                  </div>
                  <Field label="Request path" hint="Must start with /api/ and match an existing endpoint.">
                    <input
                      className="h-9 w-full rounded-lg border border-border bg-surface px-3 font-mono text-xs text-fg focus:border-primary focus:shadow-[0_0_0_3px_var(--ring)]"
                      value={pathValue}
                      onChange={(e) => setPathValue(e.target.value)}
                    />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Query parameters (JSON)">
                      <Textarea rows={4} className="font-mono text-xs" value={queryText} onChange={(e) => setQueryText(e.target.value)} placeholder='{"page": 1}' />
                    </Field>
                    <Field label="Headers (JSON)">
                      <Textarea rows={4} className="font-mono text-xs" value={headersText} onChange={(e) => setHeadersText(e.target.value)} placeholder='{"X-Custom": "value"}' />
                    </Field>
                  </div>
                  <Field label={`Request body (JSON)${selected.method === 'GET' ? ' — not sent for GET' : ''}`}>
                    <Textarea rows={7} className="font-mono text-xs" value={bodyText} onChange={(e) => setBodyText(e.target.value)} placeholder='{"key": "value"}' />
                  </Field>
                  {selected.method === 'DELETE' && (
                    <label className="flex items-start gap-2 rounded-xl border border-danger/25 bg-danger/5 p-3 text-xs text-danger">
                      <input type="checkbox" className="mt-0.5" checked={confirmDangerous} onChange={(e) => setConfirmDangerous(e.target.checked)} />
                      <span>I understand this is a dangerous DELETE request and I confirm it should run.</span>
                    </label>
                  )}
                  {resultError && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{resultError}</div>}
                  <div className="flex flex-wrap gap-2">
                    <Button icon={<Send className="h-4 w-4" />} loading={sending} onClick={sendRequest}>Send request</Button>
                    <Button variant="outline" onClick={() => { setPathValue(selected.path); setQueryText('{}'); setHeadersText('{}'); setResult(null); setResultError(''); setConfirmDangerous(false); if (selected.request_example != null) setBodyText(JSON.stringify(selected.request_example, null, 2)); else setBodyText(''); }}>Reset</Button>
                  </div>

                  {result && (
                    <div className="space-y-3 rounded-2xl border border-border bg-surface2/30 p-4">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone={result.status_code < 300 ? 'success' : result.status_code < 400 ? 'warning' : 'danger'} dot>
                          Status {result.status_code}
                        </Badge>
                        <Badge tone="neutral">{result.elapsed_ms} ms</Badge>
                        {result.content_type && <Badge tone="neutral">{result.content_type}</Badge>}
                      </div>
                      <div>
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-wide text-muted">Response body</span>
                          <Button variant="ghost" size="sm" icon={<Copy className="h-3.5 w-3.5" />} onClick={() => copy(typeof result.body === 'string' ? result.body : JSON.stringify(result.body, null, 2))}>Copy</Button>
                        </div>
                        <pre className="max-h-96 overflow-auto rounded-xl border border-border bg-surface p-3 font-mono text-[11px] leading-relaxed">
                          {typeof result.body === 'string' ? result.body : JSON.stringify(result.body, null, 2)}
                        </pre>
                      </div>
                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-muted">Response headers</div>
                        <pre className="max-h-48 overflow-auto rounded-xl border border-border bg-surface p-3 font-mono text-[11px]">{JSON.stringify(result.headers, null, 2)}</pre>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </Card>
          )}

          {/* WebSocket documentation */}
          <Card>
            <button type="button" className="flex w-full items-center justify-between gap-2 text-left" onClick={() => setWsOpen((v) => !v)}>
              <span className="flex items-center gap-2 text-sm font-semibold"><Webhook className="h-4 w-4 text-primary" /> WebSocket endpoints ({data.websockets.length})</span>
              <span className="text-xs text-muted">{wsOpen ? 'Hide' : 'Show'}</span>
            </button>
            {wsOpen && (
              <div className="mt-4 space-y-4">
                {data.websockets.map((ws) => (
                  <div key={ws.path} className="rounded-xl border border-border bg-surface2/40 p-4">
                    <div className="flex flex-wrap items-center gap-2">
                      <MethodBadge method="WS" />
                      <code className="font-mono text-xs font-medium">{ws.path}</code>
                      <Badge tone="warning">JWT required</Badge>
                    </div>
                    <p className="mt-2 text-xs text-muted">{ws.description}</p>
                    <div className="mt-2 rounded-lg border border-border bg-surface px-3 py-2 text-[11px]">
                      <span className="font-semibold">Auth: </span>{ws.auth}
                    </div>
                    {ws.payload_format && <p className="mt-2 text-[11px] text-muted">{ws.payload_format}</p>}
                    <div className="mt-3 overflow-x-auto rounded-lg border border-border">
                      <table className="w-full min-w-[380px] text-left text-[11px]">
                        <thead className="bg-surface2/60 text-[10px] uppercase tracking-wide text-muted">
                          <tr><th className="px-3 py-2">Event</th><th className="px-3 py-2">Payload</th></tr>
                        </thead>
                        <tbody>
                          {ws.event_types.map((ev) => (
                            <tr key={ev.event} className="border-t border-border">
                              <td className="px-3 py-1.5 font-mono">{ev.event}</td>
                              <td className="px-3 py-1.5 font-mono text-muted">{JSON.stringify(ev.payload)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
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
