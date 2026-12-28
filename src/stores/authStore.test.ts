import { describe, it, expect, beforeEach } from 'vitest';
import { hasPermission, isAdminUser, useAuthStore } from './authStore';

beforeEach(() => {
  useAuthStore.getState().logout();
});

describe('auth store', () => {
  it('stores and clears tokens on login and logout', () => {
    useAuthStore.getState().setAuth(
      { id: 1, email: 'admin@example.com', username: 'admin', roles: ['super_admin'], permissions: ['*'], is_super_admin: true },
      'access-token', 'refresh-token',
    );
    expect(localStorage.getItem('access_token')).toBe('access-token');
    expect(localStorage.getItem('refresh_token')).toBe('refresh-token');
    expect(useAuthStore.getState().user?.email).toBe('admin@example.com');
    useAuthStore.getState().logout();
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('hydrates the user from storage', () => {
    localStorage.setItem('user', JSON.stringify({ id: 2, email: 'u@example.com', username: 'u', permissions: ['plans.manage'] }));
    localStorage.setItem('access_token', 'tok');
    useAuthStore.getState().loadFromStorage();
    expect(useAuthStore.getState().user?.email).toBe('u@example.com');
    expect(useAuthStore.getState().accessToken).toBe('tok');
  });

  it('checks permissions', () => {
    const user = { id: 2, email: 'u@example.com', username: 'u', roles: ['content_manager'], permissions: ['plans.manage'] };
    expect(hasPermission(user, 'plans.manage')).toBe(true);
    expect(hasPermission(user, 'payments.review')).toBe(false);
    expect(isAdminUser(user)).toBe(true);
    expect(isAdminUser({ id: 3, email: 'x@example.com', username: 'x', roles: ['user'], permissions: [] })).toBe(false);
  });
});
