import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, Sparkles } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { Button, Field, Input, toast } from '../components/ui';

export function AuthShell({ children, title, subtitle }: { children: React.ReactNode; title: string; subtitle?: string }) {
  return (
    <div className="grid min-h-screen bg-bg lg:grid-cols-[1.05fr_0.95fr]">
      <div className="relative hidden overflow-hidden bg-[#0b0c14] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute inset-0">
          <div className="anim-blob absolute -left-20 top-10 h-80 w-80 rounded-full bg-primary/40 blur-3xl" />
          <div className="anim-blob absolute bottom-0 right-0 h-96 w-96 rounded-full bg-accent/30 blur-3xl [animation-delay:4s]" />
        </div>
        <Link to="/" className="relative flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent"><Sparkles className="h-4 w-4" /></span>
          <span className="text-sm font-semibold tracking-tight">Multi-AI Builder</span>
        </Link>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight">
            Plan, execute and assemble complex projects with any AI provider.
          </h2>
          <div className="mt-6 space-y-3 text-sm text-white/70">
            {['Validated project plans with real dependencies', 'Background workers with retries and recovery', 'Bring your own keys, encrypted at rest', 'Admin-controlled plans, payments and roles'].map((t) => (
              <div key={t} className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white/10"><Check className="h-3 w-3" /></span>
                {t}
              </div>
            ))}
          </div>
        </div>
        <div className="relative text-xs text-white/40">Secure workspace · Role-based access · Real-time updates</div>
      </div>
      <div className="flex items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md anim-up">
          <Link to="/" className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent text-white"><Sparkles className="h-4 w-4" /></span>
            <span className="text-sm font-semibold">Multi-AI Builder</span>
          </Link>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted">{subtitle}</p>}
          <div className="mt-7">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleConfig, setGoogleConfig] = useState<{ google_enabled: boolean; google_client_id: string } | null>(null);
  const googleRef = useRef<HTMLDivElement>(null);
  const nav = useNavigate();
  const [params] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);

  useEffect(() => {
    api
      .get('/accounts/google/config/')
      .then((res) => setGoogleConfig(res.data))
      .catch(() => null);
  }, []);

  async function finishLogin(access: string, refresh: string, user?: Record<string, unknown>) {
    const profile = user || (await api.get('/accounts/profile/', { headers: { Authorization: `Bearer ${access}` } })).data;
    setAuth(profile, access, refresh);
    toast.success('Welcome back!');
    nav(params.get('next') || '/dashboard');
  }

  useEffect(() => {
    if (!googleConfig?.google_enabled || !googleConfig.google_client_id || !googleRef.current) return;
    const w = window as unknown as { google?: { accounts?: { id?: { initialize: (o: unknown) => void; renderButton: (el: HTMLElement, o: unknown) => void } } } };
    const init = () => {
      if (!w.google?.accounts?.id || !googleRef.current) return;
      w.google.accounts.id.initialize({
        client_id: googleConfig.google_client_id,
        callback: async (response: { credential: string }) => {
          try {
            const res = await api.post('/accounts/google/', { credential: response.credential });
            await finishLogin(res.data.access, res.data.refresh, res.data.user);
          } catch (err) {
            setError(apiError(err, 'Google sign-in failed'));
          }
        },
      });
      w.google.accounts.id.renderButton(googleRef.current, { theme: 'outline', size: 'large', width: 360 });
    };
    if (w.google?.accounts?.id) init();
    else {
      const script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.onload = init;
      document.head.appendChild(script);
    }
  }, [googleConfig]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!email || !password) {
      setError('Email and password are required.');
      return;
    }
    setLoading(true);
    try {
      const res = await api.post('/accounts/login/', { email: email.trim(), password });
      await finishLogin(res.data.access, res.data.refresh);
    } catch (err) {
      setError(apiError(err, 'Login failed. Check your credentials.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your project workspace.">
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
        <Field label="Email" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" type="email" autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </Field>
        <Field label="Password" required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              className="pl-9 pr-10"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-fg" aria-label="Toggle password">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <div className="flex justify-end">
          <Link to="/forgot-password" className="text-xs font-medium text-primary hover:underline">Forgot password?</Link>
        </div>
        <Button type="submit" className="w-full" size="lg" loading={loading}>
          Sign in <ArrowRight className="h-4 w-4" />
        </Button>
        {googleConfig?.google_enabled && (
          <>
            <div className="flex items-center gap-3 py-1 text-[11px] uppercase tracking-wide text-muted">
              <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
            </div>
            <div ref={googleRef} className="flex justify-center overflow-hidden rounded-lg" />
          </>
        )}
        <p className="pt-2 text-center text-sm text-muted">
          New here? <Link to="/register" className="font-medium text-primary hover:underline">Create an account</Link>
        </p>
      </form>
    </AuthShell>
  );
}
