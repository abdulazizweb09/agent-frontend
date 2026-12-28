export interface AdminUserLike {
  roles?: string[];
  permissions?: string[];
  is_admin?: boolean;
  is_super_admin?: boolean;
}

export interface AdminSectionDef {
  key: string;
  label: string;
  group: string;
  permissions: string[];
}

/** Each admin section lists the permission codes that may open it (any one is enough). */
export const ADMIN_SECTIONS: AdminSectionDef[] = [
  {
    key: 'overview',
    label: 'Overview',
    group: 'Overview',
    permissions: ['settings.manage', 'users.view', 'payments.review', 'projects.view_all', 'subscriptions.manage', 'audit.view'],
  },
  { key: 'users', label: 'Users', group: 'Access', permissions: ['users.view', 'users.manage'] },
  { key: 'roles', label: 'Roles & Permissions', group: 'Access', permissions: ['roles.view', 'roles.manage'] },
  { key: 'plans', label: 'Plans', group: 'Billing', permissions: ['plans.manage'] },
  { key: 'subscriptions', label: 'Subscriptions', group: 'Billing', permissions: ['subscriptions.manage'] },
  { key: 'payments', label: 'Payments', group: 'Billing', permissions: ['payments.review'] },
  { key: 'providers', label: 'AI Providers', group: 'AI', permissions: ['providers.manage'] },
  { key: 'models', label: 'AI Models', group: 'AI', permissions: ['models.manage'] },
  { key: 'projects', label: 'Projects', group: 'Operations', permissions: ['projects.view_all', 'projects.manage'] },
  { key: 'tasks', label: 'Task Monitor', group: 'Operations', permissions: ['projects.view_all', 'projects.manage'] },
  { key: 'chats', label: 'Chats', group: 'Operations', permissions: ['chats.view_all', 'chats.manage'] },
  { key: 'notifications', label: 'Notifications', group: 'Operations', permissions: ['notifications.send'] },
  { key: 'audit', label: 'Audit Logs', group: 'Operations', permissions: ['audit.view'] },
  { key: 'explorer', label: 'API Explorer', group: 'System', permissions: ['api_explorer.use'] },
  { key: 'settings', label: 'System Settings', group: 'System', permissions: ['settings.manage'] },
];

export const ADMIN_PERMISSION_CODES: string[] = Array.from(
  new Set(['users.view', 'users.manage', 'roles.view', 'roles.manage', 'plans.manage', 'subscriptions.manage',
    'payments.review', 'providers.manage', 'models.manage', 'projects.view_all', 'projects.manage',
    'chats.view_all', 'chats.manage', 'notifications.send', 'audit.view', 'settings.manage', 'api_explorer.use'])
);

function has(user: AdminUserLike | null | undefined, code: string): boolean {
  if (!user) return false;
  const perms = user.permissions || [];
  if (perms.includes('*')) return true;
  return perms.includes(code);
}

export function isSuperAdmin(user: AdminUserLike | null | undefined): boolean {
  if (!user) return false;
  if (user.is_super_admin) return true;
  return !!user.roles?.includes('super_admin');
}

/** Frontend navigation filter only. The backend always checks permissions again. */
export function canAccessSection(user: AdminUserLike | null | undefined, key: string): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  const section = ADMIN_SECTIONS.find((s) => s.key === key);
  if (!section) return false;
  return section.permissions.some((code) => has(user, code));
}

export function visibleAdminSections<T extends { key: string }>(user: AdminUserLike | null | undefined, sections: T[]): T[] {
  return sections.filter((s) => canAccessSection(user, s.key));
}

export function hasAdminAccess(user: AdminUserLike | null | undefined): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  return ADMIN_SECTIONS.some((s) => canAccessSection(user, s.key));
}
