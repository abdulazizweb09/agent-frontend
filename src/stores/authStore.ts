import { create } from 'zustand';
import { hasAdminAccess, isSuperAdmin } from '../lib/adminNav';

export interface User {
  id: number;
  email: string;
  username: string;
  first_name?: string;
  last_name?: string;
  avatar?: string | null;
  roles?: string[];
  permissions?: string[];
  is_admin?: boolean;
  is_super_admin?: boolean;
  is_email_verified?: boolean;
  is_blocked?: boolean;
  profile?: { bio?: string; company?: string; country?: string };
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  hydrated: boolean;
  setAuth: (user: User, access: string, refresh: string) => void;
  setUser: (user: User) => void;
  logout: () => void;
  loadFromStorage: () => void;
}

function readUser(): User | null {
  try {
    const raw = localStorage.getItem('user');
    return raw ? (JSON.parse(raw) as User) : null;
  } catch {
    return null;
  }
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  hydrated: false,
  setAuth: (user, access, refresh) => {
    localStorage.setItem('access_token', access);
    localStorage.setItem('refresh_token', refresh);
    localStorage.setItem('user', JSON.stringify(user));
    set({ user, accessToken: access, hydrated: true });
  },
  setUser: (user) => {
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
  },
  logout: () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('user');
    set({ user: null, accessToken: null, hydrated: true });
  },
  loadFromStorage: () => {
    set({ user: readUser(), accessToken: localStorage.getItem('access_token'), hydrated: true });
  },
}));

export function isAdminUser(user: User | null | undefined): boolean {
  return hasAdminAccess(user);
}

export function isStaffUser(user: User | null | undefined): boolean {
  if (!user) return false;
  if (isAdminUser(user)) return true;
  return !!user.roles?.some((r) => ['moderator', 'support'].includes(r));
}

export function hasPermission(user: User | null | undefined, code: string): boolean {
  if (!user) return false;
  if (isSuperAdmin(user)) return true;
  if (user.permissions?.includes('*')) return true;
  return !!user.permissions?.includes(code);
}
