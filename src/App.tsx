import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AppShell } from '@/components/app-shell';
import { AuthProvider, useAuth } from '@/components/auth-provider';
import { FullPageLoader } from '@/components/full-page-loader';
import { LoginScreen } from '@/components/login-screen';
import { ThemeProvider } from '@/components/theme-provider';
import { NotFoundPage } from '@/pages/not-found-page';
import { OverviewPage } from '@/pages/overview-page';
import { ProjectDetailPage } from '@/pages/project-detail-page';
import { ProjectsPage } from '@/pages/projects-page';
import { SettingsPage } from '@/pages/settings-page';
import { UsersPage } from '@/pages/users-page';

/**
 * Every /dashboard route sits behind this layout. While the session is loading we show a
 * splash; when there is no session - including after any API call returns 401 - the sign-in
 * screen is shown instead of the dashboard.
 */
function ProtectedLayout() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageLoader />;
  if (status !== 'authenticated') return <LoginScreen />;
  return <AppShell />;
}

function LoginPage() {
  const { status } = useAuth();
  if (status === 'loading') return <FullPageLoader label="Checking your session…" />;
  if (status === 'authenticated') return <Navigate to="/dashboard" replace />;
  return <LoginScreen />;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LoginPage />} />
            <Route element={<ProtectedLayout />}>
              <Route path="/dashboard" element={<OverviewPage />} />
              <Route path="/dashboard/users" element={<UsersPage />} />
              <Route path="/dashboard/projects" element={<ProjectsPage />} />
              <Route path="/dashboard/projects/:id" element={<ProjectDetailPage />} />
              <Route path="/dashboard/settings" element={<SettingsPage />} />
            </Route>
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
