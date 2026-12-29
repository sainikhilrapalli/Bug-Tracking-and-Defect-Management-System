import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import Layout from './components/Layout';
import LoginRegisterPage from './pages/LoginRegisterPage';
import DashboardPage from './pages/DashboardPage';
import BugReportingPage from './pages/BugReportingPage';
import BugManagementPage from './pages/BugManagementPage';
import AIAnalysisPage from './pages/AIAnalysisPage';
import DuplicateDetectionPage from './pages/DuplicateDetectionPage';
import DeveloperManagementPage from './pages/DeveloperManagementPage';
import KnowledgeManagementPage from './pages/KnowledgeManagementPage';
import BugAnalyticsPage from './pages/BugAnalyticsPage';
import ProjectManagementPage from './pages/ProjectManagementPage';
import NotificationsPage from './pages/NotificationsPage';
import AdminUsersSettingsPage from './pages/AdminUsersSettingsPage';

function RoleRoute({ roles, children }) {
  const { user } = useAuth();
  if (roles && !roles.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }
  return children;
}

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-100 dark:bg-slate-950 text-sm text-slate-500">
        Verifying session...
      </div>
    );
  }

  if (!user) {
    return <LoginRegisterPage />;
  }

  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/report-bug" element={<BugReportingPage />} />
        <Route path="/bugs" element={<BugManagementPage />} />
        <Route path="/ai-analysis" element={<AIAnalysisPage />} />
        <Route path="/duplicates" element={<DuplicateDetectionPage />} />
        <Route
          path="/developers"
          element={
            <RoleRoute roles={['Admin', 'Project Manager', 'Developer']}>
              <DeveloperManagementPage />
            </RoleRoute>
          }
        />
        <Route path="/knowledge" element={<KnowledgeManagementPage />} />
        <Route path="/analytics" element={<BugAnalyticsPage />} />
        <Route path="/projects" element={<ProjectManagementPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route
          path="/admin"
          element={
            <RoleRoute roles={['Admin']}>
              <AdminUsersSettingsPage />
            </RoleRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
