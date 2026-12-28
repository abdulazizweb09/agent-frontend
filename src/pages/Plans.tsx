import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, CreditCard, Receipt, Upload, X } from 'lucide-react';
import api, { apiError } from '../lib/api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  PageHeader,
  ProgressRing,
  Select,
  StatusIndicator,
  Textarea,
  statusTone,
  toast,
  cn,
} from '../components/ui';

interface Plan {
  id: number;
  name: string;
  slug: string;
  description: string;
  price: string;
  currency: string;
  duration_days: number;
  project_credits: number;
  active_projects_limit: number;
  features: string[];
  is_active: boolean;
  display_order: number;
}

interface Subscription {
  id: number;
  status: string;
  expires_at: string;
  started_at: string;
  project_credits_remaining: number;
  active_projects_used: number;
  plan: Plan;
  plan_snapshot: { project_credits?: number; active_projects_limit?: number; duration_days?: number };
}

interface Payment {
  id: number;
  plan: number;
  plan_name: string;
  amount: string;
  currency: string;
  status: string;
  payment_method: string;
  transaction_ref: string;
  receipt: string | null;
  comment: string;
  rejection_reason: string;
  admin_note: string;
  created_at: string;
  reviewed_at: string | null;
}

export default function Plans() {
  const qc = useQueryClient();
  const [selected, setSelected] = useState<Plan | null>(null);
  const [method, setMethod] = useState('');
  const [ref, setRef] = useState('');
  const [comment, setComment] = useState('');
  const [receipt, setReceipt] = useState<File | null>(null);
  const [formError, setFormError] = useState('');

  const plansQuery = useQuery({
    queryKey: ['plans'],
    queryFn: async () => (await api.get('/subscriptions/plans/')).data,
  });
  const meQuery = useQuery({
    queryKey: ['sub'],
    queryFn: async () => (await api.get('/subscriptions/me/')).data as Subscription | Record<string, never>,
    retry: false,
  });
  const paymentsQuery = useQuery({
    queryKey: ['payments'],
    queryFn: async () => (await api.get('/payments/?page=1')).data,
  });

  const plans: Plan[] = useMemo(() => {
    const raw = plansQuery.data;
    const list: Plan[] = raw?.results || raw || [];
    return list
      .filter((p) => p.is_active)
      .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0));
  }, [plansQuery.data]);
  const me = meQuery.data && 'id' in meQuery.data ? (meQuery.data as Subscription) : null;
  const payments: Payment[] = paymentsQuery.data?.results || paymentsQuery.data || [];

  const createPayment = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error('No plan selected.');
      const fd = new FormData();
      fd.append('plan', String(selected.id));
      fd.append('payment_method', method.trim());
      fd.append('transaction_ref', ref.trim());
      fd.append('comment', comment.trim());
      if (receipt) fd.append('receipt', receipt);
      return (await api.post('/payments/', fd)).data;
    },
    onSuccess: () => {
      toast.success('Payment request submitted. An admin will review it.');
      qc.invalidateQueries({ queryKey: ['payments'] });
      setSelected(null);
      setMethod('');
      setRef('');
      setComment('');
      setReceipt(null);
      setFormError('');
    },
    onError: (err) => setFormError(apiError(err, 'Could not submit payment request.')),
  });

  const cancelPayment = useMutation({
    mutationFn: async (id: number) => (await api.post(`/payments/${id}/cancel/`)).data,
    onSuccess: () => {
      toast.info('Payment request cancelled.');
      qc.invalidateQueries({ queryKey: ['payments'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  function openPayment(plan: Plan) {
    setSelected(plan);
    setFormError('');
  }

  const totalCredits = me?.plan_snapshot?.project_credits || me?.plan?.project_credits || 0;
  const creditsPct = totalCredits ? Math.round((me!.project_credits_remaining / totalCredits) * 100) : 0;

  return (
    <div className="space-y-6 anim-fade">
      <PageHeader
        title="Plans & Billing"
        description="Choose a plan. Payment is manual: submit a receipt and an admin approves it."
        icon={<CreditCard className="h-5 w-5" />}
      />

      {/* Current subscription */}
      {me ? (
        <Card>
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <ProgressRing value={creditsPct} size={112} label={me.project_credits_remaining} sublabel="credits left" />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium uppercase tracking-wide text-muted">Current subscription</span>
                <Badge tone={statusTone(me.status)} dot>{me.status}</Badge>
              </div>
              <h2 className="mt-1 text-2xl font-semibold tracking-tight">{me.plan.name}</h2>
              <p className="mt-1 text-sm text-muted">
                Active projects used: {me.active_projects_used}
                {me.plan_snapshot?.active_projects_limit ? ` / ${me.plan_snapshot.active_projects_limit}` : ''} · Expires{' '}
                {new Date(me.expires_at).toLocaleDateString()}
              </p>
            </div>
            <div className="text-right text-xs text-muted">
              <div>Started {me.started_at ? new Date(me.started_at).toLocaleDateString() : '—'}</div>
              <div>{me.plan.project_credits} credits per cycle</div>
            </div>
          </div>
        </Card>
      ) : (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold">No active subscription</h2>
              <p className="mt-0.5 text-xs text-muted">Choose a plan below to get project credits and higher project limits.</p>
            </div>
            <Badge tone="muted">Inactive</Badge>
          </div>
        </Card>
      )}

      {/* Plans */}
      {plansQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-80 rounded-2xl skeleton" />)}
        </div>
      ) : plansQuery.isError ? (
        <Card><ErrorState message="Could not load plans." onRetry={() => plansQuery.refetch()} /></Card>
      ) : plans.length === 0 ? (
        <Card><EmptyState title="No plans configured" description="An administrator has not set up plans yet." /></Card>
      ) : (
        <div className="grid gap-5 md:grid-cols-3">
          {plans.map((plan, idx) => {
            const featured = plans.length > 1 && idx === Math.min(1, plans.length - 1);
            const isCurrent = me?.plan?.id === plan.id && me?.status === 'active';
            return (
              <div
                key={plan.id}
                className={cn(
                  'relative flex flex-col rounded-3xl border bg-surface p-6 shadow-[var(--shadow-sm)]',
                  featured ? 'border-primary ring-1 ring-primary/30 md:-translate-y-1' : 'border-border'
                )}
              >
                {featured && <Badge tone="primary" className="absolute -top-3 left-1/2 -translate-x-1/2">Popular</Badge>}
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-semibold">{plan.name}</h3>
                  {isCurrent && <Badge tone="success">Current</Badge>}
                </div>
                {plan.description && <p className="mt-1 text-sm text-muted">{plan.description}</p>}
                <div className="mt-5 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight">${Number(plan.price).toFixed(0)}</span>
                  <span className="text-sm text-muted">/ {plan.duration_days} days</span>
                </div>
                <div className="mt-5 space-y-2 text-sm">
                  <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {plan.project_credits} project credits</div>
                  <div className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {plan.active_projects_limit} active projects</div>
                  {(plan.features || []).map((f, i) => (
                    <div key={i} className="flex items-center gap-2"><Check className="h-4 w-4 text-success" /> {f}</div>
                  ))}
                </div>
                <Button className="mt-6 w-full" variant={featured ? 'primary' : 'outline'} onClick={() => openPayment(plan)}>
                  {isCurrent ? 'Renew / upgrade' : Number(plan.price) === 0 ? 'Get plan' : 'Choose plan'}
                </Button>
              </div>
            );
          })}
        </div>
      )}

      {/* Payment history */}
      <Card padding={false}>
        <div className="flex items-center justify-between px-5 py-4">
          <h2 className="text-sm font-semibold">Payment requests</h2>
          <Badge tone="neutral">{payments.length}</Badge>
        </div>
        <div className="border-t border-border">
          {paymentsQuery.isLoading ? (
            <div className="space-y-2 p-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-16 rounded-xl skeleton" />)}</div>
          ) : payments.length === 0 ? (
            <EmptyState title="No payment requests" description="Submit a payment request after choosing a plan." icon={<Receipt className="h-5 w-5" />} />
          ) : (
            <div className="divide-y divide-border">
              {payments.map((p) => (
                <div key={p.id} className="flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold">{p.plan_name}</span>
                      <Badge tone={statusTone(p.status)} dot>{p.status}</Badge>
                      <span className="text-sm font-medium">${Number(p.amount).toFixed(2)} {p.currency}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted">
                      <span>#{p.id}</span>
                      <span>{new Date(p.created_at).toLocaleString()}</span>
                      {p.payment_method && <span>{p.payment_method}</span>}
                      {p.transaction_ref && <span className="font-mono">{p.transaction_ref}</span>}
                    </div>
                    {p.rejection_reason && <div className="mt-1 text-[11px] text-danger">Rejected: {p.rejection_reason}</div>}
                    {p.admin_note && <div className="mt-1 text-[11px] text-muted">Admin note: {p.admin_note}</div>}
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {p.receipt && (
                      <a href={p.receipt} target="_blank" rel="noreferrer" className="text-xs font-medium text-primary hover:underline">
                        View receipt
                      </a>
                    )}
                    {p.status === 'pending' && (
                      <Button variant="outline" size="sm" loading={cancelPayment.isPending} onClick={() => cancelPayment.mutate(p.id)}>
                        Cancel
                      </Button>
                    )}
                    {p.status === 'pending' && <StatusIndicator status="pending" label="Awaiting review" />}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      {/* Payment modal */}
      <Modal
        open={!!selected}
        onClose={() => { setSelected(null); setFormError(''); }}
        title={selected ? `Payment for ${selected.name}` : 'Payment'}
        description={selected ? `Amount: $${Number(selected.price).toFixed(2)} ${selected.currency} · ${selected.duration_days} days` : ''}
        footer={
          <>
            <Button variant="outline" onClick={() => setSelected(null)}>Cancel</Button>
            <Button
              loading={createPayment.isPending}
              onClick={() => {
                setFormError('');
                if (!method.trim()) {
                  // method is optional on backend, but helps the admin
                  setFormError('Describe the payment method used (e.g. card, bank transfer).');
                  return;
                }
                createPayment.mutate();
              }}
            >
              Submit payment request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && <div className="rounded-xl border border-danger/20 bg-danger/10 px-3 py-2 text-sm text-danger">{formError}</div>}
          {selected && (
            <div className="rounded-xl border border-border bg-surface2/40 p-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-muted">Plan</span><span className="font-semibold">{selected.name}</span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-muted">Credits</span><span className="font-semibold">{selected.project_credits}</span>
              </div>
              <div className="mt-1 flex items-center justify-between">
                <span className="text-muted">Amount (server-side)</span><span className="font-semibold">${Number(selected.price).toFixed(2)} {selected.currency}</span>
              </div>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Payment method" required>
              <Select value={method} onChange={(e) => setMethod(e.target.value)}>
                <option value="">Select method…</option>
                <option value="card">Card transfer</option>
                <option value="bank_transfer">Bank transfer</option>
                <option value="crypto">Crypto</option>
                <option value="cash">Cash</option>
                <option value="other">Other</option>
              </Select>
            </Field>
            <Field label="Transaction reference">
              <Input placeholder="Reference / receipt number" value={ref} onChange={(e) => setRef(e.target.value)} />
            </Field>
          </div>
          <Field label="Receipt" hint="JPG, PNG, WEBP, GIF or PDF. Maximum 5 MB.">
            <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border bg-surface2/40 px-4 py-6 text-center transition hover:border-primary/40 hover:bg-primary/5">
              {receipt ? (
                <div className="flex items-center gap-2 text-sm font-medium text-fg">
                  <Receipt className="h-4 w-4 text-primary" /> {receipt.name}
                  <button type="button" onClick={(e) => { e.preventDefault(); setReceipt(null); }} className="rounded p-1 text-muted hover:text-danger" aria-label="Remove receipt">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <>
                  <Upload className="h-5 w-5 text-muted" />
                  <span className="text-xs text-muted">Click to upload receipt</span>
                </>
              )}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0] || null;
                  if (file && file.size > 5 * 1024 * 1024) {
                    toast.error('Receipt is larger than 5 MB.');
                    return;
                  }
                  setReceipt(file);
                }}
              />
            </label>
          </Field>
          <Field label="Comment (optional)">
            <Textarea rows={3} placeholder="Anything the admin should know about this payment" value={comment} onChange={(e) => setComment(e.target.value)} />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
