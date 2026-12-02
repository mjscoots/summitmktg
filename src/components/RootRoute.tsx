import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import Index from '@/pages/Index';

export default function RootRoute() {
  const { user, profile, isLoading } = useAuth();
  const [params] = useSearchParams();
  const archived = profile && 'archived' in profile && profile.archived === true;

  if (!isLoading && user && profile && !archived && profile.status !== 'rejected' && !params.has('ref')) {
    return <Navigate to="/app" replace />;
  }
  return <Index />;
}