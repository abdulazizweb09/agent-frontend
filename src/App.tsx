import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { isAdminUser, useAuthStore } from './stores/authStore';
import Layout from './components/Layout';
import { Toaster } from './components/ui';
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import VerifyEmail from './pages/VerifyEmail';
import Dashboard from './pages/Dashboard';
import Chat from './pages/Chat';
import Projects from './pages/Projects';
import ProjectDetail from './pages/ProjectDetail';
import Plans from './pages/Plans';
import Profile from './pages/Profile';
import ApiKeys from './pages/ApiKeys';
import Admin from './pages/Admin';

const qc = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 15000,
    },
  },
});

function Protected({ children }: { children: React.ReactNode }) {
  const { loadFromStorage, hydrated } = useAuthStore();
  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);
  if (!localStorage.getItem('access_token')) return <Navigate to="/login" replace />;
  if (!hydrated) {
    // loadFromStorage effect runs right after first render; render children next pass.
    return <div className="min-h-screen bg-bg" />;
  }
  return <>{children}</>;
}

function AdminGuard({ children }: { children: React.ReactNode }) {
  const { user, loadFromStorage } = useAuthStore();
  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);
  if (!isAdminUser(user)) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function GuestOnly({ children }: { children: React.ReactNode }) {
  const { loadFromStorage } = useAuthStore();
  useEffect(() => {
    loadFromStorage();
  }, [loadFromStorage]);
  if (localStorage.getItem('access_token')) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
}

function NotFound() {
  const location = useLocation();
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-bg px-4 text-center">
      <div className="text-6xl font-bold tracking-tight text-primary">404</div>
      <p className="text-sm text-muted">
        No page found at <code className="rounded bg-surface2 px-1.5 py-0.5">{location.pathname}</code>
      </p>
      <a href="/" className="mt-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primaryfg">
        Back to home
      </a>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={qc}>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<GuestOnly><Login /></GuestOnly>} />
          <Route path="/register" element={<GuestOnly><Register /></GuestOnly>} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
          <Route path="/verify-email" element={<VerifyEmail />} />

          <Route element={<Protected><Layout /></Protected>}>
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/chat" element={<Chat />} />
            <Route path="/projects" element={<Projects />} />
            <Route path="/projects/:id" element={<ProjectDetail />} />
            <Route path="/plans" element={<Plans />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/api-keys" element={<ApiKeys />} />
            <Route path="/admin" element={<AdminGuard><Admin /></AdminGuard>} />
          </Route>

          <Route path="*" element={<NotFound />} />
        </Routes>
        <Toaster />
      </BrowserRouter>
    </QueryClientProvider>
  );
}
