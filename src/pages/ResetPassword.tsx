import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, Lock } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { Button, Field, Input, toast } from '../components/ui';
import { AuthShell } from './Login';

export default function ResetPassword() {
  const [params] = useSearchParams();
  const [token, setToken] = useState(params.get('token') || '');
  const [password, setPassword] = useState('');
  const [password2, setPassword2] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const nav = useNavigate();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (password !== password2) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await api.post('/accounts/reset-password/', { token, password });
      toast.success('Password updated. Sign in with your new password.');
      nav('/login');
    } catch (err) {
      setError(apiError(err, 'Could not reset password.'));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Reset password" subtitle="Choose a new password for your account.">
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
        <Field label="Reset token" required>
          <Input value={token} onChange={(e) => setToken(e.target.value)} placeholder="Paste your reset token" />
        </Field>
        <Field label="New password" required>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          </div>
        </Field>
        <Field label="Confirm new password" required>
          <Input type="password" autoComplete="new-password" value={password2} onChange={(e) => setPassword2(e.target.value)} />
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={loading}>Set new password</Button>
        <div className="text-center">
          <Link to="/login" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Back to sign in</Link>
        </div>
      </form>
    </AuthShell>
  );
}
