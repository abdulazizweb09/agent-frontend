import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MailCheck, Moon, Save, ShieldCheck, Sun, User as UserIcon } from 'lucide-react';
import api, { apiError } from '../lib/api';
import { useThemeStore } from '../lib/theme';
import { useAuthStore } from '../stores/authStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Skeleton,
  Textarea,
  toast,
  cn,
} from '../components/ui';

interface ProfileData {
  id: number;
  email: string;
  username: string;
  first_name: string;
  last_name: string;
  phone: string;
  avatar: string | null;
  roles: string[];
  is_email_verified: boolean;
  is_super_admin: boolean;
  date_joined: string;
  profile?: { bio?: string; company?: string; country?: string };
}

export default function Profile() {
  const qc = useQueryClient();
  const { setUser } = useAuthStore();
  const theme = useThemeStore((s) => s.theme);
  const setTheme = useThemeStore((s) => s.setTheme);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['profile'],
    queryFn: async () => (await api.get('/accounts/profile/')).data as ProfileData,
  });

  const [form, setForm] = useState({ username: '', first_name: '', last_name: '', phone: '', bio: '', company: '', country: '' });
  const [pw, setPw] = useState({ old_password: '', new_password: '', new_password2: '' });
  const [pwError, setPwError] = useState('');

  useEffect(() => {
    if (data) {
      setForm({
        username: data.username || '',
        first_name: data.first_name || '',
        last_name: data.last_name || '',
        phone: data.phone || '',
        bio: data.profile?.bio || '',
        company: data.profile?.company || '',
        country: data.profile?.country || '',
      });
    }
  }, [data]);

  const saveProfile = useMutation({
    mutationFn: async () =>
      (
        await api.put('/accounts/profile/', {
          username: form.username,
          first_name: form.first_name,
          last_name: form.last_name,
          phone: form.phone,
          profile: { bio: form.bio, company: form.company, country: form.country },
        })
      ).data as ProfileData,
    onSuccess: (updated) => {
      toast.success('Profile updated.');
      setUser(updated);
      qc.invalidateQueries({ queryKey: ['profile'] });
    },
    onError: (err) => toast.error(apiError(err, 'Could not update profile.')),
  });

  const changePassword = useMutation({
    mutationFn: async () => (await api.post('/accounts/change-password/', pw)).data,
    onSuccess: () => {
      toast.success('Password changed.');
      setPw({ old_password: '', new_password: '', new_password2: '' });
      setPwError('');
    },
    onError: (err) => setPwError(apiError(err, 'Could not change password.')),
  });

  const resend = useMutation({
    mutationFn: async () => (await api.post('/accounts/verify-email/resend/')).data,
    onSuccess: (res) => toast.success(res.detail || 'Verification email sent.'),
    onError: (err) => toast.error(apiError(err)),
  });

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-48" />
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="h-64 rounded-2xl skeleton" />
          <div className="h-96 rounded-2xl skeleton lg:col-span-2" />
        </div>
      </div>
    );
  }
  if (isError || !data) {
    return <Card><ErrorState message="Could not load profile." onRetry={() => refetch()} /></Card>;
  }

  return (
    <div className="space-y-6 anim-fade">
      <PageHeader title="Profile & Settings" description="Manage your account details, password and appearance." icon={<UserIcon className="h-5 w-5" />} />

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Summary */}
        <div className="space-y-5">
          <Card className="text-center">
            <div className="flex justify-center">
              <Avatar name={data.username || data.email} src={data.avatar} size={84} />
            </div>
            <h2 className="mt-3 text-lg font-semibold">{data.username}</h2>
            <p className="text-sm text-muted">{data.email}</p>
            <div className="mt-3 flex flex-wrap justify-center gap-1.5">
              {data.is_super_admin && <Badge tone="primary">Super Admin</Badge>}
              {(data.roles || []).map((r) => (
                <Badge key={r} tone={r === 'user' ? 'neutral' : 'primary'}>{r.replace('_', ' ')}</Badge>
              ))}
              <Badge tone={data.is_email_verified ? 'success' : 'warning'} dot>
                {data.is_email_verified ? 'Email verified' : 'Email unverified'}
              </Badge>
            </div>
            {!data.is_email_verified && (
              <Button variant="outline" size="sm" className="mt-4" icon={<MailCheck className="h-3.5 w-3.5" />} loading={resend.isPending} onClick={() => resend.mutate()}>
                Resend verification
              </Button>
            )}
            <div className="mt-4 border-t border-border pt-3 text-xs text-muted">
              Member since {new Date(data.date_joined).toLocaleDateString()}
            </div>
          </Card>

          <Card>
            <div className="mb-3 flex items-center gap-2 text-sm font-semibold"><Sun className="h-4 w-4 text-primary" /> Appearance</div>
            <div className="grid grid-cols-2 gap-2">
              {(['light', 'dark'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTheme(t)}
                  className={cn(
                    'flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition',
                    theme === t ? 'border-primary bg-primary/10 text-primary' : 'border-border bg-surface2/40 text-muted hover:text-fg'
                  )}
                >
                  {t === 'light' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
                  <span className="capitalize">{t}</span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-[11px] text-muted">The theme applies to every page and is saved on this device.</p>
          </Card>
        </div>

        {/* Forms */}
        <div className="space-y-5 lg:col-span-2">
          <Card>
            <h2 className="mb-4 text-sm font-semibold">Account details</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Username">
                <Input value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
              </Field>
              <Field label="Phone">
                <Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder="+1 555 0100" />
              </Field>
              <Field label="First name">
                <Input value={form.first_name} onChange={(e) => setForm({ ...form, first_name: e.target.value })} />
              </Field>
              <Field label="Last name">
                <Input value={form.last_name} onChange={(e) => setForm({ ...form, last_name: e.target.value })} />
              </Field>
              <Field label="Company">
                <Input value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
              </Field>
              <Field label="Country">
                <Input value={form.country} onChange={(e) => setForm({ ...form, country: e.target.value })} />
              </Field>
              <Field label="Bio" className="sm:col-span-2">
                <Textarea rows={3} value={form.bio} onChange={(e) => setForm({ ...form, bio: e.target.value })} placeholder="Tell us about yourself" />
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button icon={<Save className="h-4 w-4" />} loading={saveProfile.isPending} onClick={() => saveProfile.mutate()}>Save changes</Button>
            </div>
          </Card>

          <Card>
            <div className="mb-4 flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="h-4 w-4 text-primary" /> Change password</div>
            {pwError && <div className="mb-3 rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{pwError}</div>}
            <div className="grid gap-4 sm:grid-cols-3">
              <Field label="Current password">
                <Input type="password" autoComplete="current-password" value={pw.old_password} onChange={(e) => setPw({ ...pw, old_password: e.target.value })} />
              </Field>
              <Field label="New password">
                <Input type="password" autoComplete="new-password" value={pw.new_password} onChange={(e) => setPw({ ...pw, new_password: e.target.value })} />
              </Field>
              <Field label="Confirm new password">
                <Input type="password" autoComplete="new-password" value={pw.new_password2} onChange={(e) => setPw({ ...pw, new_password2: e.target.value })} />
              </Field>
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                variant="outline"
                loading={changePassword.isPending}
                onClick={() => {
                  setPwError('');
                  if (!pw.old_password || !pw.new_password) return setPwError('Fill all password fields.');
                  if (pw.new_password !== pw.new_password2) return setPwError('New passwords do not match.');
                  changePassword.mutate();
                }}
              >
                Update password
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
