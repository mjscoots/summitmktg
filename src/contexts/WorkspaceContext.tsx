import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { LoadingScreen } from '@/components/brand/LoadingScreen';

export type MembershipStatus =
  | 'interested'
  | 'applied'
  | 'approved'
  | 'onboarding'
  | 'active'
  | 'rejected'
  | 'paused'
  | null;

export interface WorkspaceApprover {
  user_id: string;
  name: string | null;
  decision: 'approved' | 'rejected' | null;
}

export interface Workspace {
  vertical: string;
  slug: string;
  name: string;
  short_name: string;
  unit: string;
  accent_token: string;
  status: 'active' | 'coming_soon';
  display_order: number;
  is_president: boolean;
  president_name: string | null;
  membership_status: MembershipStatus;
  reject_reason: string | null;
  /** Pass 89 - the rep's latest request for a locked vertical. */
  request_status?: 'pending' | 'approved' | 'rejected' | null;
  request_reviewed_at?: string | null;
  approvers: WorkspaceApprover[];
}


const MEMBER_STATUSES: MembershipStatus[] = ['approved', 'onboarding', 'active', 'paused'];

export function isMember(w: Workspace): boolean {
  return MEMBER_STATUSES.includes(w.membership_status);
}

interface WorkspaceContextValue {
  workspaces: Workspace[];
  myWorkspaces: Workspace[];
  lockedWorkspaces: Workspace[];
  active: Workspace | null;
  activeVertical: string;
  isLoading: boolean;
  isPresidentOfActive: boolean;
  /** Increments on every workspace switch so screens remount and refetch. */
  epoch: number;
  switchWorkspace: (vertical: string) => Promise<void>;
  refresh: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | undefined>(undefined);

// Publish a workspace only after the server accepts the same scope.
export async function persistWorkspace(vertical: string): Promise<boolean> {
  try {
    const { data, error } = await supabase.rpc('set_active_vertical' as never, { _vertical: vertical } as never);
    return !error && (data as { success?: boolean } | null)?.success === true;
  } catch {
    return false;
  }
}

export async function synchronizedWorkspace(serverVertical: string, preferred: string): Promise<string> {
  return preferred === serverVertical || await persistWorkspace(preferred) ? preferred : serverVertical;
}

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [epoch, setEpoch] = useState(0);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  // Pass 148 - the server decides the active workspace. Nothing is read from or
  // written to local storage, so a workspace opened once on this device can
  // never outrank profiles.active_vertical on the next open.
  const [activeVertical, setActiveVertical] = useState<string>('Pest');
  const [isLoading, setIsLoading] = useState(true);
  // #1240: the app opens in Pest (the full app with the training library) on the
  // first load of each session for anyone in Pest. Switching industries still works
  // for the rest of the session.
  const chosenRef = useRef<{ userId: string; vertical: string } | null>(null);

  const refresh = useCallback(async () => {
    if (!user?.id) {
      setWorkspaces([]);
      setIsLoading(false);
      return;
    }
    const { data } = await supabase.rpc('get_my_workspaces' as never);
    const res = data as unknown as {
      active_vertical: string | null;
      workspaces: Workspace[];
    } | null;
    const rows = res?.workspaces || [];
    setWorkspaces(rows);

    const pestMember = rows.some((w) => w.vertical === 'Pest' && isMember(w));
    const chosen = chosenRef.current?.userId === user.id ? chosenRef.current.vertical : null;
    const serverVertical = res?.active_vertical || 'Pest';
    const preferred = chosen || (pestMember ? 'Pest' : serverVertical);
    const next = await synchronizedWorkspace(serverVertical, preferred);
    setActiveVertical((prev) => {
      if (prev !== next) setEpoch((n) => n + 1);
      return next;
    });
    setIsLoading(false);
  }, [user?.id]);

  useEffect(() => {
    if (user?.id) setIsLoading(true);
    refresh();
  }, [refresh]);

  const switchWorkspace = useCallback(
    async (vertical: string) => {
      if (vertical === activeVertical) return;
      const name = workspaces.find((w) => w.vertical === vertical)?.name || vertical;
      if (!await persistWorkspace(vertical)) {
        toast.error('Could not switch industries. Try again.');
        return;
      }
      if (user?.id) chosenRef.current = { userId: user.id, vertical };
      setActiveVertical(vertical);
      // The app restarts in the new workspace: land on Home, top of page, and
      // bump the epoch so every screen unmounts and refetches with the new scope.
      setEpoch((n) => n + 1);
      navigate('/app');
      window.scrollTo({ top: 0, behavior: 'auto' });
      toast(`Now in ${name}`);
      await refresh();
    },
    [activeVertical, workspaces, navigate, refresh, user?.id]
  );


  const value = useMemo<WorkspaceContextValue>(() => {
    const myWorkspaces = workspaces.filter(isMember);
    const active = workspaces.find((w) => w.vertical === activeVertical) || myWorkspaces[0] || null;
    return {
      workspaces,
      myWorkspaces,
      lockedWorkspaces: workspaces.filter((w) => !isMember(w)),
      active,
      activeVertical: active?.vertical || activeVertical,
      isLoading,
      isPresidentOfActive: Boolean(active?.is_president),
      epoch,
      switchWorkspace,
      refresh,
    };
  }, [workspaces, activeVertical, isLoading, epoch, switchWorkspace, refresh]);


  return <WorkspaceContext.Provider value={value}>{user && isLoading ? <LoadingScreen /> : children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    return {
      workspaces: [],
      myWorkspaces: [],
      lockedWorkspaces: [],
      active: null,
      activeVertical: 'Pest',
      isLoading: false,
      isPresidentOfActive: false,
      epoch: 0,
      switchWorkspace: async () => {},
      refresh: async () => {},
    };
  }
  return ctx;
}
