import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mail } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { Button, Field, Input } from '../components/ui';
import { AuthShell } from './Login';

export default function ForgotPassword() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState('');
  const [error, setError] = useState('');
  const [devToken, setDevToken] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await api.post('/accounts/forgot-password/', { email: email.trim() });
      setDone(res.data.detail || 'If the email exists, a reset link has been sent.');
      if (res.data.reset_token) setDevToken(res.data.reset_token);
    } catch (err) {
      setError(apiError(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell title="Forgot password" subtitle="We will send a reset link to your email.">
      <form onSubmit={submit} className="space-y-4">
        {error && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{error}</div>}
        {done && (
          <div className="rounded-xl border border-success/20 bg-success/10 px-3 py-3 text-sm text-success">
            {done}
            {devToken && (
              <div className="mt-2">
                <Link to={`/reset-password?token=${devToken}`} className="font-medium underline">
                  Development only: open reset link
                </Link>
              </div>
            )}
          </div>
        )}
        <Field label="Email" required>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <Input className="pl-9" type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
        </Field>
        <Button type="submit" className="w-full" size="lg" loading={loading}>Send reset link</Button>
        <div className="text-center">
          <Link to="/login" className="inline-flex items-center gap-1 text-sm text-primary hover:underline"><ArrowLeft className="h-3.5 w-3.5" /> Back to sign in</Link>
        </div>
      </form>
    </AuthShell>
  );
}
