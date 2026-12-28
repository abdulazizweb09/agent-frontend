import { describe, it, expect } from 'vitest';
import { ADMIN_SECTIONS, canAccessSection, hasAdminAccess, visibleAdminSections } from './adminNav';

describe('permission-based admin navigation', () => {
  it('denies regular users every section', () => {
    const user = { roles: ['user'], permissions: [] };
    expect(hasAdminAccess(user)).toBe(false);
    expect(visibleAdminSections(user, ADMIN_SECTIONS)).toEqual([]);
    expect(canAccessSection(user, 'users')).toBe(false);
  });

  it('shows every section to super admins', () => {
    const user = { roles: ['super_admin'], permissions: ['*'], is_super_admin: true };
    expect(visibleAdminSections(user, ADMIN_SECTIONS)).toHaveLength(ADMIN_SECTIONS.length);
  });

  it('shows only permitted sections for a custom role', () => {
    const user = { roles: ['content_manager'], permissions: ['plans.manage'] };
    const keys = visibleAdminSections(user, ADMIN_SECTIONS).map((s) => s.key);
    expect(keys).toEqual(['plans']);
    expect(canAccessSection(user, 'payments')).toBe(false);
    expect(hasAdminAccess(user)).toBe(true);
  });

  it('shows support users only users/payments/projects access', () => {
    const user = { roles: ['support'], permissions: ['users.view', 'payments.review', 'projects.view_all'] };
    const keys = visibleAdminSections(user, ADMIN_SECTIONS).map((s) => s.key);
    expect(keys).toContain('users');
    expect(keys).toContain('payments');
    expect(keys).toContain('projects');
    expect(keys).not.toContain('settings');
    expect(keys).not.toContain('roles');
  });

  it('does not trust is_admin flag without permissions', () => {
    const user = { roles: ['admin'], permissions: [], is_admin: true };
    expect(canAccessSection(user, 'settings')).toBe(false);
    expect(hasAdminAccess(user)).toBe(false);
  });

  it('a wildcard permission opens every section', () => {
    const user = { roles: [], permissions: ['*'] };
    expect(hasAdminAccess(user)).toBe(true);
    expect(canAccessSection(user, 'explorer')).toBe(true);
  });
});
