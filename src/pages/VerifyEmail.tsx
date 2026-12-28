import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, XCircle } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { Button, LoadingState } from '../components/ui';
import { AuthShell } from './Login';

export default function VerifyEmail() {
  const [params] = useSearchParams();
  const [state, setState] = useState<'loading' | 'ok' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const token = params.get('token');
    if (!token) {
      setState('error');
      setMessage('Verification token is missing.');
      return;
    }
    api
      .post('/accounts/verify-email/', { token })
      .then(() => setState('ok'))
      .catch((err) => {
        setState('error');
        setMessage(apiError(err, 'Verification failed.'));
      });
  }, [params]);

  return (
    <AuthShell title="Email verification">
      <div className="space-y-5">
        {state === 'loading' && <LoadingState label="Verifying your email…" />}
        {state === 'ok' && (
          <div className="rounded-2xl border border-success/20 bg-success/10 p-5 text-center">
            <CheckCircle2 className="mx-auto h-8 w-8 text-success" />
            <h2 className="mt-2 text-base font-semibold">Email verified</h2>
            <p className="mt-1 text-sm text-muted">Your address is confirmed. You can continue to your workspace.</p>
          </div>
        )}
        {state === 'error' && (
          <div className="rounded-2xl border border-danger/20 bg-danger/10 p-5 text-center">
            <XCircle className="mx-auto h-8 w-8 text-danger" />
            <h2 className="mt-2 text-base font-semibold">Verification failed</h2>
            <p className="mt-1 text-sm text-muted">{message}</p>
          </div>
        )}
        <div className="flex justify-center gap-2">
          <Link to="/login"><Button variant="outline">Sign in</Button></Link>
          <Link to="/dashboard"><Button>Go to dashboard</Button></Link>
        </div>
      </div>
    </AuthShell>
  );
}
