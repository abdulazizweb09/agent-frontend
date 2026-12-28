import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Check, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import { Button, Field, Input, toast } from '../components/ui';
import { AuthShell } from './Login';

export default function Register() {
  const [form, setForm] = useState({ email: '', username: '', password: '', password2: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [registrationEnabled, setRegistrationEnabled] = useState(true);
  const nav = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);

  useEffect(() => {
    let active = true;
    api
      .get('/system/public/')
      .then((res) => {
        const value = res.data?.registration_enabled;
        if (active && value !== undefined && value !== null) {
          setRegistrationEnabled(!['false', '0', 'no', 'off', 'disabled'].includes(String(value).trim().toLowerCase()));
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  function set(key: keyof typeof form, value: string) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  const passwordRules = [
    { label: 'At least 8 characters', ok: form.password.length >= 8 },
    { label: 'Passwords match', ok: !!form.password && form.password === form.password2 },
  ];

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (!form.email || !form.username || !form.password) {
      setError('All fields are required.');
      return;
    }
    if (form.password !== form.password2) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const reg = await api.post('/accounts/register/', form);
      const login = await api.post('/accounts/login/', { email: form.email.trim(), password: form.password });
      const profile = await api.get('/accounts/profile/', { headers: { Authorization: `Bearer ${login.data.access}` } });
      setAuth(profile.data, login.data.access, login.data.refresh);
      toast.success(reg.data?.verification_token ? 'Account created. Verification email sent.' : 'Account created. Welcome!');
      nav('/dashboard');
    } catch (err) {
      setError(apiError(err, 'Registration failed.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Create your account" subtitle="Start building with your own AI keys in minutes.">
      {!registrationEnabled && (
        <div className="mb-4 rounded-xl border border-warning/25 bg-warning/10 px-3 py-2.5 text-sm text-warning">
          Registration is currently disabled by the administrator.
        </div>
      )}
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
        <Field label="Email" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" type="email" autoComplete="email" placeholder="you@example.com" value={form.email} onChange={(e) => set('email', e.target.value)} />
          </div>
        </Field>
        <Field label="Username" required>
          <div className="relative">
            <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" placeholder="yourname" value={form.username} onChange={(e) => set('username', e.target.value)} />
          </div>
        </Field>
        <Field label="Password" required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input
              className="pl-9 pr-10"
              type={showPassword ? 'text' : 'password'}
              autoComplete="new-password"
              placeholder="Create a strong password"
              value={form.password}
              onChange={(e) => set('password', e.target.value)}
            />
            <button type="button" onClick={() => setShowPassword((v) => !v)} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-muted hover:text-fg" aria-label="Toggle password">
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </Field>
        <Field label="Confirm password" required>
          <Input className="h-9" type={showPassword ? 'text' : 'password'} autoComplete="new-password" placeholder="Repeat password" value={form.password2} onChange={(e) => set('password2', e.target.value)} />
        </Field>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {passwordRules.map((r) => (
            <span key={r.label} className={r.ok ? 'inline-flex items-center gap-1 text-success' : 'inline-flex items-center gap-1 text-muted'}>
              <Check className="h-3 w-3" /> {r.label}
            </span>
          ))}
        </div>
        <Button type="submit" className="w-full" size="lg" loading={loading} disabled={!registrationEnabled}>
          Create account <ArrowRight className="h-4 w-4" />
        </Button>
        <p className="pt-2 text-center text-sm text-muted">
          Already have an account? <Link to="/login" className="font-medium text-primary hover:underline">Sign in</Link>
        </p>
      </form>
    </AuthShell>
  );
}
