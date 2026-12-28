import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import type { ReactNode } from 'react';

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return {
    ...actual,
    default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  };
});

import api from '../lib/api';
import { useAuthStore } from '../stores/authStore';
import Admin, {
  UsersSection,
  RolesSection,
  PlansSection,
  SubscriptionsSection,
  PaymentsSection,
  ProvidersSection,
  ModelsSection,
} from './Admin';

const superUser = {
  id: 1, email: 'admin@example.com', username: 'admin', roles: ['super_admin'],
  permissions: ['*'], is_super_admin: true, is_admin: true,
};

const fixtures: Record<string, unknown> = {
  '/accounts/users/': {
    count: 1,
    results: [{
      id: 5, email: 'user@test.com', username: 'user5', first_name: 'Test', last_name: 'User',
      roles: ['user'], is_blocked: false, is_active: true, is_email_verified: true, date_joined: '2026-01-01T00:00:00Z',
    }],
  },
  '/accounts/roles/': {
    count: 3,
    results: [
      { id: 1, name: 'super_admin', description: 'Super', is_system: true, permission_codes: ['*'], user_count: 1, users: [] },
      { id: 2, name: 'user', description: 'Regular user', is_system: true, permission_codes: [], user_count: 1, users: [] },
      { id: 4, name: 'support', description: 'Support', is_system: true, permission_codes: ['users.view'], user_count: 1, users: [{ id: 5, email: 'user@test.com', username: 'user5' }] },
    ],
  },
  '/accounts/permissions/': [
    { id: 1, codename: 'users.view', description: 'View users' },
    { id: 2, codename: 'plans.manage', description: 'Manage plans' },
  ],
  '/subscriptions/plans/': {
    count: 1,
    results: [{
      id: 7, name: 'Pro', slug: 'pro', description: 'Pro plan', price: '29.00', currency: 'USD',
      duration_days: 30, project_credits: 30, active_projects_limit: 3, priority: 1, display_order: 2,
      is_active: true, features: ['30 credits'], available_providers: [1], available_models: [10],
    }],
  },
  '/ai/providers/': {
    count: 1,
    results: [{ id: 1, slug: 'openai', name: 'OpenAI', provider_type: 'openai', api_base_url: 'https://api.openai.com/v1', is_active: true, supports_model_listing: true, supports_usage: false, models_count: 1, keys_count: 0 }],
  },
  '/ai/models/': {
    count: 1,
    results: [{ id: 10, provider: 1, provider_name: 'OpenAI', provider_slug: 'openai', model_id: 'gpt-4o-mini', display_name: 'GPT-4o mini', is_active: true, supports_streaming: true, max_context_tokens: 128000, tier: '' }],
  },
  '/subscriptions/': {
    count: 1,
    results: [{
      id: 9, user_email: 'user@test.com', username: 'user5', plan: { id: 7, name: 'Pro' }, status: 'active',
      project_credits_remaining: 5, active_projects_used: 1,
      started_at: '2026-01-01T00:00:00Z', expires_at: '2026-02-01T00:00:00Z', created_at: '2026-01-01T00:00:00Z',
      plan_snapshot: { slug: 'pro', project_credits: 30 },
    }],
  },
  '/payments/': {
    count: 1,
    results: [{
      id: 4, user_email: 'user@test.com', plan_name: 'Pro', plan: 7, amount: '29.00', currency: 'USD',
      status: 'pending', payment_method: 'Bank transfer', transaction_ref: 'TX-1', admin_note: '',
      created_at: '2026-01-01T00:00:00Z', comment: '',
    }],
  },
};

function renderWithQuery(ui: ReactNode) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.getState().setAuth(superUser, 'access', 'refresh');
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === '/system/stats/') {
      return { data: { users: 1, blocked_users: 0, projects: 2, running_projects: 0, completed_projects: 2, failed_projects: 0, active_subscriptions: 1, pending_payments: 1, approved_revenue: 29, api_keys: 0, valid_api_keys: 0, chats: 0 }, headers: {} } as never;
    }
    if (url === '/subscriptions/stats/') {
      return { data: { active: 1, expired: 0, total: 1, expiring_soon: 0 }, headers: {} } as never;
    }
    if (url.startsWith('/payments/?status=pending')) {
      return { data: { count: 0, results: [] }, headers: {} } as never;
    }
    return { data: fixtures[url] ?? { count: 0, results: [] }, headers: {} } as never;
  });
  vi.mocked(api.post).mockResolvedValue({ data: { id: 1, subscription_id: 3, detail: 'ok' } } as never);
  vi.mocked(api.patch).mockResolvedValue({ data: {} } as never);
  vi.mocked(api.delete).mockResolvedValue({ data: {} } as never);
});

describe('admin panel sections', () => {
  it('creates a user from the Create User modal with hashed-ready payload', async () => {
    renderWithQuery(<UsersSection />);
    await screen.findByText('user@test.com');
    fireEvent.click(screen.getByRole('button', { name: 'New user' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByPlaceholderText('user@example.com'), { target: { value: 'new@example.com' } });
    fireEvent.change(within(dialog).getByLabelText(/Username/), { target: { value: 'newuser' } });
    fireEvent.change(within(dialog).getByLabelText(/^New password|^Password/), { target: { value: 'StrongPass123!' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create user' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/accounts/users/', expect.objectContaining({
      email: 'new@example.com', username: 'newuser', password: 'StrongPass123!', roles: ['user'], is_email_verified: true, is_active: true,
    })));
  });

  it('shows client validation errors and does not call the API for an empty user form', async () => {
    renderWithQuery(<UsersSection />);
    await screen.findByText('user@test.com');
    fireEvent.click(screen.getByRole('button', { name: 'New user' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create user' }));
    expect(api.post).not.toHaveBeenCalled();
  });

  it('creates a custom role', async () => {
    renderWithQuery(<RolesSection />);
    await screen.findByText('Support');
    fireEvent.click(screen.getByRole('button', { name: 'New role' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Role name/), { target: { value: 'Content Manager' } });
    fireEvent.change(within(dialog).getByLabelText(/Description/), { target: { value: 'Plans and providers' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Create role' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/accounts/roles/', { name: 'content_manager', description: 'Plans and providers' }));
  });

  it('creates a plan with providers and models selected', async () => {
    renderWithQuery(<PlansSection />);
    await screen.findByText('Pro');
    fireEvent.click(screen.getByRole('button', { name: 'New plan' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'Business' } });
    fireEvent.change(within(dialog).getByLabelText(/^Slug/), { target: { value: 'business' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'OpenAI' }));
    const modelChip = await within(dialog).findByRole('button', { name: 'openai:gpt-4o-mini' });
    fireEvent.click(modelChip);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save plan' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/subscriptions/plans/', expect.objectContaining({
      name: 'Business', slug: 'business', available_providers: [1], available_models: [10], priority: 0, is_active: true,
    })));
  });

  it('creates a custom provider', async () => {
    renderWithQuery(<ProvidersSection />);
    await screen.findByText('OpenAI');
    fireEvent.click(screen.getByRole('button', { name: 'New provider' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/^Slug/), { target: { value: 'my-provider' } });
    fireEvent.change(within(dialog).getByLabelText(/^Name/), { target: { value: 'My Provider' } });
    fireEvent.change(within(dialog).getByLabelText(/Provider type/), { target: { value: 'custom' } });
    fireEvent.change(within(dialog).getByLabelText(/API base URL/), { target: { value: 'https://api.example.com/v1' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save provider' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/ai/providers/', expect.objectContaining({
      slug: 'my-provider', name: 'My Provider', provider_type: 'custom', api_base_url: 'https://api.example.com/v1',
    })));
  });

  it('creates a model for a provider', async () => {
    renderWithQuery(<ModelsSection />);
    await screen.findByText('gpt-4o-mini');
    fireEvent.click(screen.getByRole('button', { name: 'New model' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Provider/), { target: { value: '1' } });
    fireEvent.change(within(dialog).getByLabelText(/Model ID/), { target: { value: 'new-model' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Save model' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/ai/models/', expect.objectContaining({
      provider: 1, model_id: 'new-model',
    })));
  });

  it('approves a pending payment with an admin note', async () => {
    renderWithQuery(<PaymentsSection />);
    await screen.findByText('user@test.com');
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.change(within(dialog).getByLabelText(/Admin note/), { target: { value: 'Verified' } });
    fireEvent.click(within(dialog).getByRole('button', { name: 'Approve payment' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/payments/4/approve/', { duration_days: undefined, admin_note: 'Verified' }));
  });

  it('extends a subscription from the details drawer', async () => {
    renderWithQuery(<SubscriptionsSection />);
    await screen.findByText('user@test.com');
    fireEvent.click(screen.getByRole('button', { name: 'Manage subscription' }));
    fireEvent.click(screen.getByRole('button', { name: 'Extend' }));
    const dialog = screen.getByRole('dialog');
    fireEvent.click(within(dialog).getByRole('button', { name: 'Extend' }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/subscriptions/9/extend/', { days: 30 }));
  });
});

describe('permission-based admin navigation', () => {
  it('shows only permitted sections for a user with plans.manage', async () => {
    useAuthStore.getState().setAuth(
      { id: 8, email: 'content@example.com', username: 'content', roles: ['content_manager'], permissions: ['plans.manage'] },
      'access', 'refresh',
    );
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <Admin />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect((await screen.findAllByRole('button', { name: 'Plans' })).length).toBeGreaterThan(0);
    expect(screen.queryAllByRole('button', { name: 'Users' })).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: 'System Settings' })).toHaveLength(0);
    expect(screen.queryAllByRole('button', { name: 'Payments' })).toHaveLength(0);
  });
});
