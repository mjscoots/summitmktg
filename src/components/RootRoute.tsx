import { Navigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import Landing from '@/pages/Landing';

export default function RootRoute() {
  const { user, profile, isLoading } = useAuth();
  const [params] = useSearchParams();
  const archived = profile && 'archived' in profile && profile.archived === true;

  if (!isLoading && user && profile && !archived && profile.status !== 'rejected' && !params.has('ref')) {
    return <Navigate to="/app" replace />;
  }
  // Rollback: render <Index /> here again (Index.tsx is unchanged).
  return <Landing />;
}