import type { ReactElement } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useTranslation } from 'react-i18next';

interface ProtectedRouteProps {
  children: ReactElement;
}

export default function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { token, loading } = useAuth();
  const { t } = useTranslation();

  if (loading) {
    return <main className="flex min-h-screen items-center justify-center bg-background font-sans text-sm text-muted">{t('app.loadingSession')}</main>;
  }
  return token ? children : <Navigate to="/login" replace />;
}