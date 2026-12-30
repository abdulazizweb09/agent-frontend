import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bot,
  BrainCircuit,
  Check,
  Code2,
  CreditCard,
  Cpu,
  GitBranch,
  KeyRound,
  Layers,
  ListChecks,
  Lock,
  MessageSquare,
  Moon,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Sun,
  Workflow,
  Zap,
} from 'lucide-react';
import api, { API_BASE } from '../lib/api';
import { useThemeStore } from '../lib/theme';
import { Badge, Button, Card, cn } from '../components/ui';

interface Plan {
  id: number;
  name: string;
  slug: string;
  description?: string;
  price: string;
  currency: string;
  duration_days: number;
  project_credits: number;
  active_projects_limit: number;
  features?: string[];
  display_order?: number;
}

const providers = [
  { name: 'OpenAI', desc: 'GPT models via your own API key', mark: 'O', color: 'from-emerald-500/20 to-emerald-500/5' },
  { name: 'Google Gemini', desc: 'Gemini models with long context', mark: 'G', color: 'from-blue-500/20 to-blue-500/5' },
  { name: 'Anthropic Claude', desc: 'Claude models for deep reasoning', mark: 'A', color: 'from-orange-500/20 to-orange-500/5' },
  { name: 'Custom OpenAI-compatible', desc: 'Any compatible endpoint you run', mark: 'C', color: 'from-violet-500/20 to-violet-500/5' },
];

const features = [
  { icon: BrainCircuit, title: 'Smart prompt planning', desc: 'Your prompt is analysed and split into a validated plan of ordered, dependency-aware tasks.' },
  { icon: GitBranch, title: 'Real dependency graph', desc: 'Tasks wait for their dependencies. Cycles and missing steps are rejected before execution.' },
  { icon: Workflow, title: 'Reliable background engine', desc: 'Celery + Redis workers with task locks, safe retries, crash recovery and pause/resume.' },
  { icon: Layers, title: 'Project memory', desc: 'Each step receives relevant prior outputs, architecture decisions and earlier errors.' },
  { icon: ShieldCheck, title: 'Final review & assembly', desc: 'Outputs are reviewed against the prompt. Gaps create fix tasks instead of being ignored.' },
  { icon: MessageSquare, title: 'AI chat workspace', desc: 'Streaming chat with history, markdown, code highlighting, regenerate and start-project action.' },
  { icon: KeyRound, title: 'Bring your own keys', desc: 'Keys are encrypted at rest, never shown again, and each provider is checked independently.' },
  { icon: Lock, title: 'RBAC admin control', desc: 'Roles, permissions, payments, plans and settings are enforced by the backend, not the UI.' },
];

const steps = [
  { n: '01', title: 'Connect a provider', desc: 'Add an OpenAI, Gemini, Anthropic or custom key. We validate it and sync available models.' },
  { n: '02', title: 'Describe the project', desc: 'Write one detailed prompt or start from a chat conversation.' },
  { n: '03', title: 'Plan is generated', desc: 'The architect model returns a JSON plan. It is validated and ordered by dependencies.' },
  { n: '04', title: 'Tasks execute', desc: 'Workers run each ready task with shared project memory and automatic retries.' },
  { n: '05', title: 'Final assembly', desc: 'A review pass checks gaps and conflicts, fixes critical issues, and assembles the deliverable.' },
];

const faqs = [
  { q: 'Do I need my own AI API keys?', a: 'Yes. The platform is bring-your-own-key. You add provider keys, they are encrypted at rest, and the key is never displayed again after saving.' },
  { q: 'Which AI providers are supported?', a: 'OpenAI, Google Gemini, Anthropic Claude, and any custom OpenAI-compatible endpoint with a base URL.' },
  { q: 'How does the project engine split large prompts?', a: 'An architect call returns a JSON plan that is schema-validated. Tasks are ordered with a topological sort and missing or cyclic dependencies are rejected.' },
  { q: 'Can I pause or cancel a running project?', a: 'Yes. Pause, resume, cancel and retry are synchronized with the worker state and persisted in the database.' },
  { q: 'How do payments work?', a: 'Choose a plan, submit a payment request with a receipt. An admin reviews it; approval activates your subscription atomically.' },
  { q: 'Can administrators control plans and pricing?', a: 'Yes. Plans, credits, limits, providers, payments, roles, system settings and API explorer are managed from the admin panel.' },
];

export default function Landing() {
  const navigate = useNavigate();
  const theme = useThemeStore((s) => s.theme);
  const toggleTheme = useThemeStore((s) => s.toggle);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const loggedIn = !!localStorage.getItem('access_token');

  useEffect(() => {
    api
      .get('/subscriptions/plans/')
      .then((res) => {
        const data = res.data;
        const list: Plan[] = data?.results || data || [];
        setPlans(list.filter((p) => p && p.display_order !== -1).sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0)));
      })
      .catch(() => setPlans([]));
  }, []);

  return (
    <div className="min-h-screen overflow-x-hidden bg-bg text-fg">
      {/* Header */}
      <header className="sticky top-0 z-40 border-b border-border/60 bg-bg/75 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-sm font-semibold tracking-tight">Multi-AI Builder</span>
          </Link>
          <nav className="hidden items-center gap-7 text-sm text-muted md:flex">
            <a href="#how" className="hover:text-fg">How it works</a>
            <a href="#features" className="hover:text-fg">Features</a>
            <a href="#providers" className="hover:text-fg">Providers</a>
            <a href="#pricing" className="hover:text-fg">Pricing</a>
            <a href="#faq" className="hover:text-fg">FAQ</a>
          </nav>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-muted transition hover:bg-surface2 hover:text-fg"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {loggedIn ? (
              <Button size="sm" onClick={() => navigate('/dashboard')}>
                Open dashboard <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            ) : (
              <>
                <Button size="sm" variant="ghost" onClick={() => navigate('/login')}>Sign in</Button>
                <Button size="sm" onClick={() => navigate('/register')}>Get started</Button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative isolate overflow-hidden px-4 pb-20 pt-16 sm:px-6 sm:pt-24">
        <div className="pointer-events-none absolute inset-0 -z-10">
          <div className="anim-blob absolute -left-24 top-0 h-80 w-80 rounded-full bg-primary/25 blur-3xl" />
          <div className="anim-blob absolute right-0 top-20 h-96 w-96 rounded-full bg-accent/20 blur-3xl [animation-delay:3s]" />
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,var(--bg)_75%)]" />
        </div>
        <div className="mx-auto grid max-w-6xl items-center gap-12 lg:grid-cols-[1.05fr_0.95fr]">
          <div className="anim-up">
            <Badge tone="primary" className="mb-5 px-3 py-1">
              <Zap className="h-3 w-3" /> Multi-provider AI project engine
            </Badge>
            <h1 className="text-balance text-4xl font-semibold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              Turn one big prompt into a{' '}
              <span className="bg-gradient-to-r from-primary via-primary to-accent bg-clip-text text-transparent">
                finished project
              </span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted sm:text-lg">
              Plan with an architect model, execute dependency-aware tasks in the background, keep project memory, and review the final assembly — all with your own AI API keys.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button size="lg" onClick={() => navigate(loggedIn ? '/dashboard' : '/register')}>
                Start building free <ArrowRight className="h-4 w-4" />
              </Button>
              <Button size="lg" variant="outline" onClick={() => navigate(loggedIn ? '/dashboard' : '/login')} icon={<PlayCircle className="h-4 w-4" />}>
                {loggedIn ? 'Open workspace' : 'Sign in'}
              </Button>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-muted">
              {['Bring your own keys', 'Encrypted at rest', 'Pause & resume anytime', 'Real-time progress'].map((t) => (
                <span key={t} className="inline-flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 text-success" /> {t}
                </span>
              ))}
            </div>
          </div>

          {/* Product visual */}
          <div className="anim-up relative [animation-delay:120ms]">
            <div className="absolute -inset-4 -z-10 rounded-[2rem] bg-gradient-to-tr from-primary/20 via-transparent to-accent/20 blur-2xl" />
            <Card className="overflow-hidden p-0 shadow-[var(--shadow-lg)]">
              <div className="flex items-center justify-between border-b border-border bg-surface2/60 px-4 py-3">
                <div className="flex items-center gap-2 text-xs font-medium">
                  <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-primary/15 text-primary"><Cpu className="h-3.5 w-3.5" /></span>
                  Build a SaaS analytics dashboard
                </div>
                <Badge tone="primary" dot>running</Badge>
              </div>
              <div className="space-y-4 p-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-[11px] text-muted">
                    <span>Overall progress</span><span className="font-semibold text-fg">68%</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface3">
                    <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-primary to-accent" />
                  </div>
                </div>
                {[
                  { id: 'step_1', title: 'Define data model & API contract', state: 'completed' },
                  { id: 'step_2', title: 'Authentication and workspace roles', state: 'completed' },
                  { id: 'step_3', title: 'Dashboard charts and filters', state: 'running' },
                  { id: 'step_4', title: 'Billing and subscription flow', state: 'pending' },
                  { id: 'step_5', title: 'Final review and assembly', state: 'pending' },
                ].map((task, i) => (
                  <div key={task.id} className="flex items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2.5">
                    <span
                      className={cn(
                        'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[10px] font-semibold',
                        task.state === 'completed' && 'bg-success/10 text-success',
                        task.state === 'running' && 'bg-primary/10 text-primary',
                        task.state === 'pending' && 'bg-surface2 text-muted'
                      )}
                    >
                      {task.state === 'completed' ? <Check className="h-3.5 w-3.5" /> : i + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-xs font-medium">{task.title}</div>
                      <div className="text-[10px] text-muted">{task.id} · dependency aware</div>
                    </div>
                    <span className={cn('text-[10px] font-medium capitalize', task.state === 'completed' ? 'text-success' : task.state === 'running' ? 'text-primary' : 'text-muted')}>
                      {task.state}
                    </span>
                  </div>
                ))}
                <div className="flex items-center gap-2 rounded-xl border border-dashed border-border bg-surface2/40 px-3 py-2 text-[11px] text-muted">
                  <Bot className="h-3.5 w-3.5 text-primary" />
                  Project memory: step outputs, decisions and errors are shared with each task.
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      {/* Intro */}
      <section id="how" className="border-y border-border bg-surface/50 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="neutral">How it works</Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">From prompt to assembled deliverable</h2>
            <p className="mt-3 text-muted">A transparent pipeline with persistent state at every step. No hidden magic, no fake progress.</p>
          </div>
          <div className="mt-12 grid gap-4 md:grid-cols-3 lg:grid-cols-5">
            {steps.map((s) => (
              <div key={s.n} className="relative rounded-2xl border border-border bg-surface p-5 shadow-[var(--shadow-sm)]">
                <div className="text-xs font-semibold text-primary">{s.n}</div>
                <h3 className="mt-2 text-sm font-semibold">{s.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Providers */}
      <section id="providers" className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <Badge tone="info">Providers</Badge>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight">One adapter for every major AI provider</h2>
              <p className="mt-3 text-sm leading-relaxed text-muted">
                Connection tests, model listing, chat completion and streaming are normalised. Rate limits and provider errors are translated into clear messages.
              </p>
              <div className="mt-6 space-y-2 text-sm text-muted">
                <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> Model sync into a single catalog</div>
                <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> Per-key model selection with DB ids</div>
                <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> Automatic fallback key on repeated failure</div>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {providers.map((p) => (
                <div key={p.name} className={cn('rounded-2xl border border-border bg-gradient-to-br p-5', p.color)}>
                  <div className="flex items-center gap-3">
                    <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-border bg-surface text-sm font-bold">
                      {p.mark}
                    </span>
                    <div>
                      <div className="text-sm font-semibold">{p.name}</div>
                      <div className="text-xs text-muted">{p.desc}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-y border-border bg-surface/50 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="neutral">Features</Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Built like a production SaaS</h2>
            <p className="mt-3 text-muted">Every control is backed by real backend logic, permissions and persistent state.</p>
          </div>
          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="group rounded-2xl border border-border bg-surface p-5 transition hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-[var(--shadow-md)]">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <f.icon className="h-4.5 w-4.5" />
                </span>
                <h3 className="mt-4 text-sm font-semibold">{f.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Workflow highlight */}
      <section className="px-4 py-20 sm:px-6">
        <div className="mx-auto grid max-w-6xl gap-6 rounded-3xl border border-border bg-gradient-to-br from-primary/10 via-surface to-accent/10 p-6 sm:p-10 lg:grid-cols-3">
          <div>
            <Badge tone="primary">Engine</Badge>
            <h2 className="mt-4 text-2xl font-semibold tracking-tight sm:text-3xl">Not a simple prompt wrapper</h2>
            <p className="mt-3 text-sm leading-relaxed text-muted">
              The execution engine validates plans, enforces dependencies, persists locks, retries failures, builds context from prior steps, and reviews the final result before marking a project complete.
            </p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:col-span-2">
            {[
              { icon: ListChecks, title: 'JSON schema validation', desc: 'Invalid plan → repair attempt → clear failure.' },
              { icon: GitBranch, title: 'Cycle detection', desc: 'Topological order with missing dependency errors.' },
              { icon: Cpu, title: 'Crash recovery', desc: 'Expired task locks reset automatically.' },
              { icon: Code2, title: 'Consistent outputs', desc: 'Markdown deliverables saved per task.' },
            ].map((i) => (
              <div key={i.title} className="rounded-2xl border border-border bg-surface/80 p-4 backdrop-blur">
                <i.icon className="h-4 w-4 text-primary" />
                <div className="mt-2 text-sm font-semibold">{i.title}</div>
                <div className="mt-1 text-xs text-muted">{i.desc}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="border-y border-border bg-surface/50 px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <div className="mx-auto max-w-2xl text-center">
            <Badge tone="neutral">Pricing</Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Simple, admin-managed plans</h2>
            <p className="mt-3 text-muted">Plans and prices come directly from the backend. Payment is reviewed manually by an admin.</p>
          </div>
          <div className="mt-12 grid gap-5 md:grid-cols-3">
            {plans.length === 0 ? (
              <div className="col-span-full rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted">
                No plans available yet. Sign in to view plans after an admin creates them.
              </div>
            ) : (
              plans.map((plan, idx) => {
                const featured = plans.length > 1 && idx === Math.min(1, plans.length - 1);
                return (
                  <div
                    key={plan.id}
                    className={cn(
                      'relative flex flex-col rounded-3xl border bg-surface p-6 shadow-[var(--shadow-sm)]',
                      featured ? 'border-primary ring-1 ring-primary/30 md:-translate-y-2' : 'border-border'
                    )}
                  >
                    {featured && <Badge tone="primary" className="absolute -top-3 left-1/2 -translate-x-1/2">Popular</Badge>}
                    <h3 className="text-lg font-semibold">{plan.name}</h3>
                    {plan.description && <p className="mt-1 text-sm text-muted">{plan.description}</p>}
                    <div className="mt-5 flex items-baseline gap-1">
                      <span className="text-4xl font-semibold tracking-tight">${Number(plan.price).toFixed(0)}</span>
                      <span className="text-sm text-muted">/ {plan.duration_days} days</span>
                    </div>
                    <div className="mt-4 space-y-2 text-sm">
                      <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {plan.project_credits} project credits</div>
                      <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {plan.active_projects_limit} active projects</div>
                      {(plan.features || []).map((f, i) => (
                        <div key={i} className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {f}</div>
                      ))}
                    </div>
                    <Button className="mt-6 w-full" variant={featured ? 'primary' : 'outline'} onClick={() => navigate(loggedIn ? '/plans' : '/register')}>
                      {Number(plan.price) === 0 ? 'Get started' : 'Choose plan'}
                    </Button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="px-4 py-20 sm:px-6">
        <div className="mx-auto max-w-3xl">
          <div className="text-center">
            <Badge tone="neutral">FAQ</Badge>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight sm:text-4xl">Questions, answered</h2>
          </div>
          <div className="mt-10 space-y-3">
            {faqs.map((f, i) => (
              <div key={f.q} className="overflow-hidden rounded-2xl border border-border bg-surface">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-medium"
                >
                  {f.q}
                  <span className={cn('text-muted transition-transform', openFaq === i && 'rotate-45')}>+</span>
                </button>
                {openFaq === i && <div className="border-t border-border px-5 py-4 text-sm leading-relaxed text-muted anim-fade">{f.a}</div>}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-20 sm:px-6">
        <div className="mx-auto max-w-6xl overflow-hidden rounded-3xl border border-primary/20 bg-gradient-to-br from-primary/15 via-surface to-accent/15 p-8 text-center sm:p-14">
          <h2 className="text-3xl font-semibold tracking-tight sm:text-4xl">Ready to build something big?</h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-muted sm:text-base">
            Connect your key, write your prompt, and watch the engine plan, execute and assemble your project.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button size="lg" onClick={() => navigate(loggedIn ? '/dashboard' : '/register')}>
              {loggedIn ? 'Open dashboard' : 'Create free account'} <ArrowRight className="h-4 w-4" />
            </Button>
            <Button size="lg" variant="outline" onClick={() => navigate(loggedIn ? '/plans' : '/login')} icon={<CreditCard className="h-4 w-4" />}>
              View plans
            </Button>
          </div>
        </div>
      </section>

      <footer className="border-t border-border bg-surface/50 px-4 py-10 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 text-xs text-muted sm:flex-row">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-gradient-to-br from-primary to-accent text-white"><Sparkles className="h-3 w-3" /></span>
            Multi-AI Project Builder
          </div>
          <div className="flex items-center gap-5">
            <a href="#features" className="hover:text-fg">Features</a>
            <a href="#pricing" className="hover:text-fg">Pricing</a>
            <a href={`${API_BASE}/api/docs/`} target="_blank" rel="noreferrer" className="hover:text-fg">API Docs</a>
            <Link to="/login" className="hover:text-fg">Sign in</Link>
          </div>
          <span>© {new Date().getFullYear()} Multi-AI Builder. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
}
