import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>();
  return {
    ...actual,
    default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
  };
});

import api from '../lib/api';
import Login from './Login';
import Register from './Register';
import { useAuthStore } from '../stores/authStore';

const profile = { id: 1, email: 'user@example.com', username: 'user', roles: ['user'], permissions: [] };

beforeEach(() => {
  vi.clearAllMocks();
  useAuthStore.getState().logout();
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === '/accounts/google/config/') {
      return { data: { google_enabled: false, google_client_id: '', expose_auth_tokens: true } } as never;
    }
    if (url === '/system/public/') {
      return { data: { registration_enabled: 'true' } } as never;
    }
    if (url === '/accounts/profile/') {
      return { data: profile } as never;
    }
    return { data: {} } as never;
  });
  vi.mocked(api.post).mockImplementation(async (url: string) => {
    if (url === '/accounts/login/') {
      return { data: { access: 'access-token', refresh: 'refresh-token' } } as never;
    }
    if (url === '/accounts/register/') {
      return { data: { user: profile, verification_token: null } } as never;
    }
    return { data: {} } as never;
  });
});

describe('login', () => {
  it('requires email and password', async () => {
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByText('Email and password are required.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('logs in and stores tokens', async () => {
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'StrongPass123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/accounts/login/', { email: 'user@example.com', password: 'StrongPass123!' }));
    await waitFor(() => expect(localStorage.getItem('access_token')).toBe('access-token'));
    expect(useAuthStore.getState().user?.email).toBe('user@example.com');
  });

  it('shows the API error message for wrong credentials', async () => {
    vi.mocked(api.post).mockRejectedValueOnce({ response: { data: { detail: 'No active account found with the given credentials' } } });
    render(<MemoryRouter><Login /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'user@example.com' } });
    fireEvent.change(screen.getByLabelText(/Password/), { target: { value: 'wrong-password' } });
    fireEvent.click(screen.getByRole('button', { name: /Sign in/i }));
    expect(await screen.findByText('No active account found with the given credentials')).toBeInTheDocument();
  });
});

describe('registration', () => {
  it('validates that passwords match', async () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'new@example.com' } });
    fireEvent.change(screen.getByLabelText(/Username/), { target: { value: 'newuser' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'StrongPass123!' } });
    fireEvent.change(screen.getByLabelText(/Confirm password/), { target: { value: 'Different123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));
    expect(await screen.findByText('Passwords do not match.')).toBeInTheDocument();
    expect(api.post).not.toHaveBeenCalled();
  });

  it('registers then logs in automatically', async () => {
    render(<MemoryRouter><Register /></MemoryRouter>);
    fireEvent.change(screen.getByLabelText(/Email/), { target: { value: 'new@example.com' } });
    fireEvent.change(screen.getByLabelText(/Username/), { target: { value: 'newuser' } });
    fireEvent.change(screen.getByLabelText(/^Password/), { target: { value: 'StrongPass123!' } });
    fireEvent.change(screen.getByLabelText(/Confirm password/), { target: { value: 'StrongPass123!' } });
    fireEvent.click(screen.getByRole('button', { name: /Create account/i }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith('/accounts/register/', expect.objectContaining({
      email: 'new@example.com', username: 'newuser', password: 'StrongPass123!', password2: 'StrongPass123!',
    })));
    await waitFor(() => expect(localStorage.getItem('access_token')).toBe('access-token'));
  });
});
