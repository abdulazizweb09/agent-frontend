import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import {
  Archive,
  ArchiveRestore,
  Bot,
  Check,
  Copy,
  Menu,
  MessageSquarePlus,
  Pencil,
  Plus,
  RefreshCw,
  Rocket,
  Send,
  Sparkles,
  Square,
  Trash2,
  User,
} from 'lucide-react';
import api, { apiError, streamSSE } from '../lib/api';
import {
  Badge,
  Button,
  ConfirmDialog,
  ErrorState,
  IconButton,
  Input,
  Modal,
  SearchInput,
  Tabs,
  toast,
  cn,
} from '../components/ui';
import { MarkdownBlock } from './ProjectDetail';

interface ChatItem {
  id: number;
  title: string;
  is_archived: boolean;
  updated_at: string;
  message_count?: number;
  last_message?: { role: string; content: string } | null;
}

interface Message {
  id: number;
  role: string;
  content: string;
  created_at: string;
}

const suggestions = [
  'Design a REST API and database schema for a booking system',
  'Create a step-by-step plan for a SaaS analytics dashboard',
  'Outline a production deployment checklist for a Django app',
  'Build a marketing website structure for an AI startup',
];

export default function Chat() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [active, setActive] = useState<number | null>(null);
  const [input, setInput] = useState('');
  const [search, setSearch] = useState('');
  const [tab, setTab] = useState<'active' | 'archived'>('active');
  const [mobileList, setMobileList] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [streamText, setStreamText] = useState('');
  const [pendingUser, setPendingUser] = useState('');
  const [renameOpen, setRenameOpen] = useState(false);
  const [renameValue, setRenameValue] = useState('');
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const { data: chatsData, isLoading: chatsLoading, isError: chatsError, refetch: refetchChats } = useQuery({
    queryKey: ['chats', search, tab],
    queryFn: async () =>
      (
        await api.get('/chat/', {
          params: { q: search || undefined, is_archived: tab === 'archived' ? 'true' : 'false' },
        })
      ).data,
  });
  const chats: ChatItem[] = chatsData?.results || chatsData || [];

  const { data: detail } = useQuery({
    queryKey: ['chat-detail', active],
    queryFn: async () => (await api.get(`/chat/${active}/`)).data as ChatItem,
    enabled: !!active,
  });

  const { data: messagesData, isLoading: messagesLoading, isError: messagesError, refetch: refetchMessages } = useQuery({
    queryKey: ['messages', active],
    queryFn: async () => (await api.get(`/chat/${active}/messages/?page=1&page_size=500`)).data,
    enabled: !!active,
  });
  const messages: Message[] = messagesData?.results || [];

  useEffect(() => {
    if (!active && chats.length > 0 && !search) {
      setActive(chats[0].id);
    }
  }, [active, chats, search]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length, streamText, pendingUser, active]);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 180)}px`;
    }
  }, [input]);

  const createChat = useMutation({
    mutationFn: async () => (await api.post('/chat/', { title: 'New Chat' })).data as ChatItem,
    onSuccess: (created) => {
      qc.invalidateQueries({ queryKey: ['chats'] });
      setActive(created.id);
      setMobileList(false);
      setTab('active');
    },
    onError: (err) => toast.error(apiError(err, 'Could not create chat.')),
  });

  const regenerate = useMutation({
    mutationFn: async () => (await api.post(`/chat/${active}/regenerate/`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['messages', active] });
      qc.invalidateQueries({ queryKey: ['chats'] });
    },
    onError: (err) => toast.error(apiError(err, 'Regenerate failed.')),
  });

  const rename = useMutation({
    mutationFn: async () => (await api.post(`/chat/${active}/rename/`, { title: renameValue.trim() })).data,
    onSuccess: () => {
      toast.success('Chat renamed.');
      setRenameOpen(false);
      qc.invalidateQueries({ queryKey: ['chats'] });
      qc.invalidateQueries({ queryKey: ['chat-detail', active] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const archive = useMutation({
    mutationFn: async () => (await api.post(`/chat/${active}/archive/`, { archived: tab !== 'archived' })).data,
    onSuccess: (res) => {
      toast.success(res.is_archived ? 'Chat archived.' : 'Chat restored.');
      qc.invalidateQueries({ queryKey: ['chats'] });
      qc.invalidateQueries({ queryKey: ['chat-detail', active] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const remove = useMutation({
    mutationFn: async () => api.delete(`/chat/${active}/remove/`),
    onSuccess: () => {
      toast.success('Chat deleted.');
      setDeleteOpen(false);
      setActive(null);
      qc.invalidateQueries({ queryKey: ['chats'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const startProject = useMutation({
    mutationFn: async () => (await api.post(`/chat/${active}/start_project/`, {})).data,
    onSuccess: (res) => {
      toast.success('Project created from this chat.');
      navigate(`/projects/${res.project_id}`);
    },
    onError: (err) => toast.error(apiError(err, 'Could not start project.')),
  });

  async function ensureChat(): Promise<number | null> {
    if (active) return active;
    try {
      const res = await api.post('/chat/', { title: 'New Chat' });
      setActive(res.data.id);
      qc.invalidateQueries({ queryKey: ['chats'] });
      return res.data.id as number;
    } catch (err) {
      toast.error(apiError(err, 'Could not create chat.'));
      return null;
    }
  }

  async function sendMessage(textOverride?: string) {
    const content = (textOverride ?? input).trim();
    if (!content || streaming) return;
    const chatId = await ensureChat();
    if (!chatId) return;
    setInput('');
    setPendingUser(content);
    setStreamText('');
    setStreaming(true);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      await streamSSE(
        `/chat/${chatId}/stream/`,
        { content },
        (ev) => {
          if (ev.type === 'delta') setStreamText((t) => t + (ev.content || ''));
          else if (ev.type === 'error') toast.error(ev.detail || 'The AI provider returned an error.');
        },
        controller.signal
      );
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        toast.error((err as Error).message || 'Message failed.');
      }
    } finally {
      setStreaming(false);
      setPendingUser('');
      setStreamText('');
      abortRef.current = null;
      qc.invalidateQueries({ queryKey: ['messages', chatId] });
      qc.invalidateQueries({ queryKey: ['chats'] });
      qc.invalidateQueries({ queryKey: ['chat-detail', chatId] });
    }
  }

  function stopGeneration() {
    abortRef.current?.abort();
  }

  async function copyMessage(m: Message) {
    try {
      await navigator.clipboard.writeText(m.content);
      setCopiedId(m.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      toast.error('Could not copy.');
    }
  }

  const activeChat = chats.find((c) => c.id === active) || detail;
  const lastAssistantId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i].role === 'assistant') return messages[i].id;
    }
    return null;
  }, [messages]);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="space-y-3 p-3">
        <Button className="w-full" icon={<Plus className="h-4 w-4" />} loading={createChat.isPending} onClick={() => createChat.mutate()}>
          New chat
        </Button>
        <SearchInput value={search} onChange={setSearch} placeholder="Search chats…" />
        <Tabs
          items={[
            { key: 'active', label: 'Active' },
            { key: 'archived', label: 'Archived' },
          ]}
          active={tab}
          onChange={(k) => setTab(k as 'active' | 'archived')}
        />
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {chatsLoading ? (
          <div className="space-y-2 px-2">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="h-12 rounded-lg skeleton" />)}</div>
        ) : chatsError ? (
          <ErrorState message="Could not load chats." onRetry={() => refetchChats()} />
        ) : chats.length === 0 ? (
          <div className="px-4 py-10 text-center text-xs text-muted">
            {search ? 'No chats match your search.' : tab === 'archived' ? 'No archived chats.' : 'No chats yet. Start a new conversation.'}
          </div>
        ) : (
          chats.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => {
                setActive(c.id);
                setMobileList(false);
              }}
              className={cn(
                'mb-1 block w-full rounded-xl px-3 py-2.5 text-left transition',
                active === c.id ? 'bg-primary/10 text-primary' : 'hover:bg-surface2'
              )}
            >
              <div className="flex items-center gap-2">
                <MessageSquarePlus className="h-3.5 w-3.5 shrink-0 opacity-70" />
                <span className="truncate text-sm font-medium">{c.title}</span>
              </div>
              <div className="mt-1 flex items-center justify-between pl-5 text-[10px] text-muted">
                <span>{c.message_count ?? 0} messages</span>
                <span>{new Date(c.updated_at).toLocaleDateString()}</span>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );

  return (
    <div className="anim-fade">
      <div className="grid h-[calc(100dvh-8.5rem)] min-h-[520px] overflow-hidden rounded-2xl border border-border bg-surface shadow-[var(--shadow-sm)] lg:grid-cols-[290px_1fr]">
        {/* Left sidebar */}
        <aside className="hidden min-h-0 border-r border-border bg-surface2/30 lg:block">{sidebar}</aside>

        {mobileList && (
          <div className="fixed inset-0 z-50 lg:hidden">
            <div className="absolute inset-0 bg-black/50 backdrop-blur-[2px]" onClick={() => setMobileList(false)} />
            <aside className="relative z-10 flex h-full w-80 max-w-[85vw] flex-col border-r border-border bg-surface shadow-[var(--shadow-lg)] anim-fade">
              {sidebar}
            </aside>
          </div>
        )}

        {/* Main area */}
        <section className="flex min-h-0 min-w-0 flex-col">
          <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b border-border px-3 sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <IconButton label="Open chat list" className="lg:hidden" onClick={() => setMobileList(true)}>
                <Menu className="h-4 w-4" />
              </IconButton>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h1 className="truncate text-sm font-semibold">{activeChat?.title || 'AI Chat'}</h1>
                  {activeChat?.is_archived && <Badge tone="muted">archived</Badge>}
                </div>
                <div className="text-[11px] text-muted">
                  {active ? `${messagesData?.count ?? messages.length} messages` : 'Select or start a conversation'}
                </div>
              </div>
            </div>
            {active && (
              <div className="flex items-center gap-1">
                <Button variant="subtle" size="sm" icon={<Rocket className="h-3.5 w-3.5" />} loading={startProject.isPending} onClick={() => startProject.mutate()} className="hidden sm:inline-flex">
                  Start project
                </Button>
                <IconButton label="Rename chat" onClick={() => { setRenameValue(activeChat?.title || ''); setRenameOpen(true); }}>
                  <Pencil className="h-4 w-4" />
                </IconButton>
                <IconButton label={activeChat?.is_archived ? 'Restore chat' : 'Archive chat'} onClick={() => archive.mutate()}>
                  {activeChat?.is_archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
                </IconButton>
                <IconButton label="Delete chat" onClick={() => setDeleteOpen(true)}>
                  <Trash2 className="h-4 w-4 text-danger" />
                </IconButton>
              </div>
            )}
          </header>

          {/* Messages */}
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6">
            {!active ? (
              <div className="mx-auto flex h-full max-w-xl flex-col items-center justify-center text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-accent text-white shadow-md">
                  <Sparkles className="h-6 w-6" />
                </span>
                <h2 className="mt-4 text-lg font-semibold">How can I help you build?</h2>
                <p className="mt-1 text-sm text-muted">Chat with your selected AI model. When the idea is ready, turn the conversation into a full project.</p>
                <div className="mt-6 grid w-full gap-2 sm:grid-cols-2">
                  {suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => sendMessage(s)}
                      className="rounded-xl border border-border bg-surface2/50 p-3 text-left text-xs leading-relaxed text-muted transition hover:border-primary/30 hover:bg-primary/5 hover:text-fg"
                    >
                      {s}
                    </button>
                  ))}
                </div>
                <Button className="mt-5" size="sm" icon={<Plus className="h-3.5 w-3.5" />} onClick={() => createChat.mutate()}>New chat</Button>
              </div>
            ) : messagesLoading ? (
              <div className="space-y-4">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className={cn('flex', i % 2 ? 'justify-start' : 'justify-end')}>
                    <div className="h-20 w-2/3 rounded-2xl skeleton" />
                  </div>
                ))}
              </div>
            ) : messagesError ? (
              <ErrorState title="Could not load messages" onRetry={() => refetchMessages()} />
            ) : (
              <div className="mx-auto max-w-3xl space-y-5">
                {messages.length === 0 && !pendingUser && (
                  <div className="py-10 text-center text-sm text-muted">Send the first message to start this conversation.</div>
                )}
                {messages.map((m) => (
                  <div key={m.id} className={cn('flex gap-3', m.role === 'user' ? 'flex-row-reverse' : '')}>
                    <span
                      className={cn(
                        'mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-white',
                        m.role === 'user' ? 'bg-gradient-to-br from-primary to-primary/70' : 'bg-gradient-to-br from-accent to-primary'
                      )}
                    >
                      {m.role === 'user' ? <User className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
                    </span>
                    <div className={cn('min-w-0 max-w-[85%]', m.role === 'user' ? 'items-end text-right' : '')}>
                      <div
                        className={cn(
                          'rounded-2xl px-4 py-3 text-left',
                          m.role === 'user'
                            ? 'rounded-tr-sm bg-primary/10 text-fg'
                            : 'rounded-tl-sm border border-border bg-surface2/40'
                        )}
                      >
                        {m.role === 'assistant' ? (
                          <MarkdownBlock content={m.content} />
                        ) : (
                          <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.content}</p>
                        )}
                      </div>
                      <div className={cn('mt-1.5 flex items-center gap-2 text-[10px] text-muted', m.role === 'user' && 'justify-end')}>
                        <span>{new Date(m.created_at).toLocaleTimeString()}</span>
                        <button type="button" onClick={() => copyMessage(m)} className="inline-flex items-center gap-1 rounded p-1 hover:bg-surface2 hover:text-fg" title="Copy message">
                          {copiedId === m.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                        </button>
                        {m.role === 'assistant' && m.id === lastAssistantId && !streaming && (
                          <button
                            type="button"
                            onClick={() => regenerate.mutate()}
                            disabled={regenerate.isPending}
                            className="inline-flex items-center gap-1 rounded p-1 hover:bg-surface2 hover:text-fg disabled:opacity-50"
                            title="Regenerate response"
                          >
                            <RefreshCw className={cn('h-3 w-3', regenerate.isPending && 'animate-spin')} /> Regenerate
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}

                {pendingUser && (
                  <div className="flex flex-row-reverse gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-primary/70 text-white">
                      <User className="h-4 w-4" />
                    </span>
                    <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-primary/10 px-4 py-3">
                      <p className="whitespace-pre-wrap text-sm leading-relaxed">{pendingUser}</p>
                    </div>
                  </div>
                )}

                {streaming && (
                  <div className="flex gap-3">
                    <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent to-primary text-white">
                      <Bot className="h-4 w-4" />
                    </span>
                    <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-border bg-surface2/40 px-4 py-3">
                      {streamText ? (
                        <MarkdownBlock content={streamText} />
                      ) : (
                        <div className="flex items-center gap-1.5 py-1">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.2s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary [animation-delay:-0.1s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-primary" />
                        </div>
                      )}
                    </div>
                  </div>
                )}
                <div ref={bottomRef} />
              </div>
            )}
          </div>

          {/* Composer */}
          <div className="shrink-0 border-t border-border bg-surface px-3 py-3 sm:px-4">
            <div className="mx-auto flex max-w-3xl items-end gap-2 rounded-2xl border border-border bg-surface2/40 p-2 focus-within:border-primary focus-within:shadow-[0_0_0_3px_var(--ring)]">
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    sendMessage();
                  }
                }}
                placeholder={active ? 'Write a message… (Shift+Enter for a new line)' : 'Write a message to start a new chat…'}
                className="max-h-[180px] flex-1 resize-none bg-transparent px-2 py-1.5 text-sm leading-relaxed text-fg placeholder:text-muted/70 focus:outline-none"
              />
              {streaming ? (
                <Button variant="danger" size="icon" onClick={stopGeneration} title="Stop generation">
                  <Square className="h-3.5 w-3.5" />
                </Button>
              ) : (
                <Button size="icon" onClick={() => sendMessage()} disabled={!input.trim()} title="Send message">
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
            <div className="mx-auto mt-2 flex max-w-3xl items-center justify-between px-1 text-[10px] text-muted">
              <span>Enter to send · Shift+Enter for a new line</span>
              <span>Responses stream in real time</span>
            </div>
          </div>
        </section>
      </div>

      <Modal
        open={renameOpen}
        onClose={() => setRenameOpen(false)}
        title="Rename chat"
        footer={
          <>
            <Button variant="outline" onClick={() => setRenameOpen(false)}>Cancel</Button>
            <Button loading={rename.isPending} onClick={() => { if (!renameValue.trim()) return toast.error('Title is required.'); rename.mutate(); }}>Save</Button>
          </>
        }
      >
        <Input value={renameValue} onChange={(e) => setRenameValue(e.target.value)} placeholder="Chat title" autoFocus />
      </Modal>

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={() => remove.mutate()}
        title="Delete this chat?"
        message="The chat and its messages will be deleted. Projects created from this chat are kept."
        confirmLabel="Delete chat"
        loading={remove.isPending}
      />
    </div>
  );
}
