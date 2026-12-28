import { useEffect, useMemo, useState, useCallback, useRef, type ChangeEvent } from 'react';
import { keepVisibleMembers } from '@/lib/contractVisibility';
import { UserAvatar } from '@/components/shared/UserAvatar';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import {
  Users,
  Search,
  UserPlus,
  ChevronDown,
  ChevronRight,
  Phone,
  Mail,
  X,
  Pencil,
  Check,
  Camera,
  Loader2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { LoadingList } from '@/components/shared/LoadingList';
import { AddMemberModal } from '@/components/team/AddMemberModal';
import { PageHeader } from '@/components/layout/PageHeader';
import { InviteDialog } from '@/components/invites/InviteDialog';
import { MemberProfileModal } from '@/components/team/MemberProfileModal';
import { RepScorecard } from '@/components/shared/RepScorecard';
import { RankInsignia } from '@/components/badges/RankInsignia';
import { MyMenteesPanel } from '@/components/team/MyMenteesPanel';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useManagerNotifications } from '@/hooks/useManagerNotifications';
import { TeamMember, getDisplayName, getEffectiveManager } from '@/lib/hierarchyUtils';
import { cn } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { FiberTeam } from '@/components/team/FiberTeam';
import { AllRepsList } from '@/components/team/AllRepsList';
import { ThisWeekStrip } from '@/components/team/ThisWeekStrip';
import { RollToFiberDialog } from '@/components/team/RollToFiberDialog';
import { GoingColdCard } from '@/components/team/GoingColdCard';
import { NewRepsPanel } from '@/components/team/NewRepsPanel';
import { GatedRecruitsPanel } from '@/components/team/GatedRecruitsPanel';
import { DarkRepRadar } from '@/components/team/DarkRepRadar';
import OnboardingTrackerPanel from '@/components/onboarding/OnboardingTrackerPanel';
import { OwedThisWeek } from '@/components/team/OwedThisWeek';
import { useRollover } from '@/hooks/useRollover';
import { daysUntil, formatStart } from '@/lib/rollover';
import { ExperienceStars } from '@/components/shared/ExperienceStars';
import { useIdentity } from '@/hooks/useIdentityChips';
import { LockedInBadge } from '@/components/badges/LockedInBadge';
import { ContractsPanel } from '@/components/team/ContractsPanel';
import { useRookieView } from '@/contexts/RookieViewContext';
import { formatLastActive, isActiveNow } from '@/lib/lastActive';
import { UNIFIED_ROLE_LABEL, roleDisplay, type UnifiedRole } from '@/lib/unifiedRole';
import { canOpenManage } from '@/lib/appNav';
import { useContractsData, type ContractsScope } from '@/hooks/useContractsData';
import { filterByPhoto, hasProfilePhoto, type PhotoFilter } from '@/lib/inviteFunnel';
import { OBSIDIAN } from '@/lib/obsidian';
import { refreshMyTeam } from '@/hooks/useMyTeam';

/** Relative last-active time, with a dot only when it is within the last five minutes. */
function LastActive({ at, className }: { at: string | null; className?: string }) {
  const active = isActiveNow(at);
  return (
    <span className={cn('inline-flex items-center gap-1 text-[11px]', active ? 'font-medium text-primary' : 'text-muted-foreground', className)}>
      {active && <span className="h-1.5 w-1.5 rounded-full bg-primary" aria-label="Active" />}
      {formatLastActive(at)}
    </span>
  );
}

/** Flags an active account that has not added a profile photo. */
function NoPhotoTag() {
  return <span className="flex-shrink-0 rounded-full border border-white/[0.1] px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-muted-foreground [.light_&]:border-border">No photo</span>;
}

/** Roster row stars: half a star per year in the industry. */
function RosterExperience({ userId }: { userId: string }) {
  const identity = useIdentity(userId);
  if (!identity?.years) return null;
  return <ExperienceStars years={identity.years} />;
}



const CARD = OBSIDIAN.card;

interface ProfileRow {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone: string | null;
  avatar_url: string | null;
  status: string;
  experience: string;
  team_id: string | null;
  manager_id: string | null;
  direct_manager: string | null;
  last_active_at: string | null;
}

/** What every active member may see about another: no email, phone or paperwork status. */
interface DirectoryRow {
  user_id: string;
  full_name: string | null;
  avatar_url: string | null;
  team_id: string | null;
  experience: string | null;
  role: string;
  last_active_at: string | null;
}

interface DownlineEdgeRow {
  parent_user_id: string;
  child_user_id: string;
}

interface TeamRow {
  id: string;
  name: string;
  slug: string;
  leader_id: string | null;
  logo_url?: string | null;
}

export default function MyTeamPage() {
  const { role, realRole, isViewingAs, profile, user, isLoading: authLoading } = useAuth();
  const { isRookieView } = useRookieView();
  const { activeVertical } = useWorkspace();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  // The flat list reads full rows, which only managers and returning reps may load; everyone else keeps By Team.
  const canSeeAllReps = canOpenManage(role, profile?.experience);
  // By Team is the roster below; All Reps is one flat list of every rep. Kept in the address so Back returns to it.
  const allReps = canSeeAllReps && searchParams.get('view') === 'all';
  const setAllReps = (value: boolean) =>
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value) next.set('view', 'all');
      else next.delete('view');
      return next;
    }, { replace: true });


  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [managerIds, setManagerIds] = useState<Set<string>>(new Set());
  const [roleByUser, setRoleByUser] = useState<Map<string, string>>(new Map());
  const [protectedRoleIds, setProtectedRoleIds] = useState<Set<string>>(new Set());
  const [downlineEdges, setDownlineEdges] = useState<DownlineEdgeRow[]>([]);
  const [weekPoints, setWeekPoints] = useState<Map<string, number>>(new Map());
  const [incompleteProfiles, setIncompleteProfiles] = useState<Map<string, string[]>>(new Map());
  const [missedMeetings, setMissedMeetings] = useState<Map<string, number>>(new Map());
  const [finishingSoon, setFinishingSoon] = useState<
    { user_id: string; full_name: string | null; committed_last_day: string }[]
  >([]);

  const [viewMode, setViewMode] = useState<'teams' | 'members' | 'mentees' | 'contracts'>(() => {
    const t = searchParams.get('tab');
    if (t === 'members' || t === 'mentees' || t === 'contracts') return t;
    return 'teams';
  });
  const [expandedTeam, setExpandedTeam] = useState<string | null>(null);
  // Roster view: every team starts open (Team -> Manager -> Reps); tap a header to fold it.
  const [collapsedTeams, setCollapsedTeams] = useState<Set<string>>(new Set());
  const [editingTeamId, setEditingTeamId] = useState<string | null>(null);
  const [editingTeamName, setEditingTeamName] = useState('');
  const [savingTeamName, setSavingTeamName] = useState(false);
  const [uploadingLogoTeamId, setUploadingLogoTeamId] = useState<string | null>(null);
  const [brokenLogoIds, setBrokenLogoIds] = useState<Set<string>>(new Set());
  const logoInputRef = useRef<HTMLInputElement>(null);
  const logoUploadTargetRef = useRef<{ id: string; name: string } | null>(null);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [memberSearch, setMemberSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState<string>(() => {
    try {
      return sessionStorage.getItem('team-filter') || 'all';
    } catch {
      return 'all';
    }
  });

  const [sheetMember, setSheetMember] = useState<ProfileRow | null>(null);
  const [addMemberOpen, setAddMemberOpen] = useState(false);
  const [profileModalMember, setProfileModalMember] = useState<TeamMember | null>(null);
  const [editMember, setEditMember] = useState<ProfileRow | null>(null);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState<UnifiedRole>('rookie');
  const [editManagerId, setEditManagerId] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [updatingRoleId, setUpdatingRoleId] = useState<string | null>(null);

  const isAdmin = role === 'admin' || role === 'owner';
  const isManagerRole = role === 'manager' || isAdmin;
  // Who signed is for the owner and admins, the only people the database lets read it: never a manager, a rookie or any preview.
  // A manager's Signed Contracts view holds their own invite counts and nobody's paperwork.
  const inPreview = isViewingAs || isRookieView;
  const contractsScope: ContractsScope | null = inPreview
    ? null
    : realRole === 'owner' || realRole === 'admin'
      ? 'full'
      : role === 'manager'
        ? 'invites'
        : null;
  const showContracts = contractsScope !== null;
  const contracts = useContractsData(contractsScope);

  // Active Roster photo filter, kept in the address. Accounts with no photo sit apart unless asked for.
  const photoParam = searchParams.get('photo');
  const photoFilter: PhotoFilter = photoParam === 'missing' || photoParam === 'all' ? photoParam : 'with';
  const setPhotoFilter = (value: PhotoFilter) =>
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      if (value === 'with') next.delete('photo');
      else next.set('photo', value);
      return next;
    }, { replace: true });

  // Manager-only and owner-only tabs fall back to Teams for everyone else
  useEffect(() => {
    if (authLoading) return;
    if (!isManagerRole && viewMode === 'mentees') setViewMode('teams');
    if (!showContracts && viewMode === 'contracts') setViewMode('teams');
  }, [authLoading, isManagerRole, showContracts, viewMode]);

  useManagerNotifications();

  // Off-season rollover: pest reps into fiber before the season ends.
  const rollover = useRollover();
  const [rollOpen, setRollOpen] = useState(false);
  const seasonDays = rollover.seasonEnd ? daysUntil(rollover.seasonEnd) : null;
  const showSeasonLine = seasonDays !== null && seasonDays >= 0 && seasonDays <= 21;
  const withFiber = rollover.reps.filter(r => r.hasFiber).length;

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      // The workspace is the wall: only people who belong to the active
      // industry appear on this roster.
      const { data: memberRows } = await (supabase as any).rpc('vertical_member_ids', {
        _vertical: activeVertical,
      });
      const memberIds = ((memberRows as { user_id: string }[]) ?? []).map((m) => m.user_id);

      const [p, t, dir, d] = await Promise.all([
        // Managers read the full rows they are allowed; everyone else builds the list from the shared directory.
        isManagerRole
          ? supabase
              .from('profiles')
              .select(
                'id, user_id, full_name, email, phone, avatar_url, status, experience, team_id, manager_id, direct_manager, last_active_at'
              )
              .eq('archived', false)
              .in('user_id', memberIds.length > 0 ? memberIds : ['00000000-0000-0000-0000-000000000000'])
              .order('full_name')
          : Promise.resolve({ data: null }),
        supabase.from('teams').select('*').eq('retired', false).order('name'),
        (supabase as any).rpc('get_active_team_directory', { _vertical: activeVertical }),
        (supabase as any)
          .from('downline_edges')
          .select('parent_user_id, child_user_id')
          .eq('edge_type', 'manages'),
      ]);

      // People who have not signed paperwork are not listed here, for anyone.
      const directoryRows = await keepVisibleMembers((dir.data as DirectoryRow[] | null) ?? []);
      const fullRows = await keepVisibleMembers(((p.data as ProfileRow[] | null) ?? []).filter(x => x.status !== 'nlc'));
      setProfiles(
        isManagerRole
          ? fullRows
          : directoryRows.map(row => ({
              id: row.user_id,
              user_id: row.user_id,
              full_name: row.full_name ?? '',
              email: '',
              phone: null,
              avatar_url: row.avatar_url,
              status: 'active',
              experience: row.experience ?? 'rookie',
              team_id: row.team_id,
              manager_id: null,
              direct_manager: null,
              last_active_at: row.last_active_at,
            }))
      );
      setTeams((t.data as TeamRow[]) ?? []);
      setDownlineEdges((d.data as DownlineEdgeRow[] | null) ?? []);
      setRoleByUser(new Map(directoryRows.map(row => [row.user_id, row.role])));
      setManagerIds(
        new Set(
          directoryRows
            .filter(row => row.role === 'manager' || row.role === 'admin' || row.role === 'owner' || row.role === 'president')
            .map(row => row.user_id)
        )
      );
      setProtectedRoleIds(
        new Set(
          directoryRows
            .filter(row => row.role === 'owner' || row.role === 'admin' || row.role === 'president')
            .map(row => row.user_id)
        )
      );

      // Points this week for team cards
      try {
        const { data: lb } = await supabase.rpc('get_current_leaderboard', { _vertical: activeVertical } as never);
        const map = new Map<string, number>();
        for (const row of (lb as any[]) ?? []) {
          map.set(row.user_id, row.total_points ?? 0);
        }
        setWeekPoints(map);
      } catch {
        // points are optional
      }

      // Incomplete profile flags - manager/admin/owner only
      try {
        const { data: incomplete } = await supabase.rpc('get_incomplete_profiles' as never, { _vertical: activeVertical } as never);
        const incMap = new Map<string, string[]>();
        for (const row of (incomplete as any[]) ?? []) {
          incMap.set(row.user_id, row.missing ?? []);
        }
        setIncompleteProfiles(incMap);
      } catch {
        // optional, only visible to managers+
      }

      // Missed-meeting flags - manager/admin/owner only
      try {
        const { data: flags } = await (supabase as any).rpc('get_attendance_flags', { _vertical: activeVertical });
        const fMap = new Map<string, number>();
        for (const row of (flags as any[]) ?? []) {
          if ((row.missed_streak ?? 0) >= 2) fMap.set(row.user_id, row.missed_streak);
        }
        setMissedMeetings(fMap);
      } catch {
        // optional, only visible to managers+
      }

      // Finishing soon (committed last day within 14 days) - manager/admin/owner only
      try {
        const { data: fs } = await (supabase as any).rpc('get_finishing_soon', { _days: 14, _vertical: activeVertical });
        setFinishingSoon((fs?.soon as any[]) ?? []);
      } catch {
        // optional, only visible to managers+
      }
    } catch (err) {
      console.error('Error loading team data:', err);
    } finally {
      setLoading(false);
    }
  }, [activeVertical, isManagerRole]);

  useEffect(() => {
    if (!authLoading) fetchData();
  }, [authLoading, fetchData]);

  useEffect(() => {
    try {
      sessionStorage.setItem('team-filter', teamFilter);
    } catch {
      /* ignore */
    }
  }, [teamFilter]);

  const teamName = useCallback(
    (id: string | null) => (id ? teams.find(t => t.id === id)?.name ?? 'Unassigned' : 'Unassigned'),
    [teams]
  );

  const isPillar = useMemo(
    () => Boolean(user?.id && teams.some(team => team.leader_id === user.id)),
    [teams, user?.id]
  );

  const getDescendantIds = useCallback((rootUserId: string): Set<string> => {
    const childrenByParent = new Map<string, Set<string>>();
    const addChild = (parentId: string | null, childId: string | null) => {
      if (!parentId || !childId || parentId === childId) return;
      const children = childrenByParent.get(parentId) ?? new Set<string>();
      children.add(childId);
      childrenByParent.set(parentId, children);
    };
    for (const edge of downlineEdges) addChild(edge.parent_user_id, edge.child_user_id);
    for (const person of profiles) addChild(person.manager_id, person.user_id);

    const descendants = new Set<string>();
    const visited = new Set<string>([rootUserId]);
    const queue = [rootUserId];
    while (queue.length > 0) {
      const parentId = queue.shift()!;
      for (const childId of childrenByParent.get(parentId) ?? []) {
        if (visited.has(childId)) continue;
        visited.add(childId);
        descendants.add(childId);
        queue.push(childId);
      }
    }
    return descendants;
  }, [downlineEdges, profiles]);

  const scopedRepIds = useMemo(() => {
    const scoped = new Set<string>();
    if (!user?.id) return scoped;
    if (isAdmin) {
      for (const person of profiles) {
        if (person.user_id !== user.id) scoped.add(person.user_id);
      }
      return scoped;
    }
    if (!isManagerRole) return scoped;

    for (const descendantId of getDescendantIds(user.id)) scoped.add(descendantId);
    const ledTeamIds = new Set(
      teams.filter(team => team.leader_id === user.id).map(team => team.id)
    );
    for (const person of profiles) {
      if (person.user_id !== user.id && person.team_id && ledTeamIds.has(person.team_id)) {
        scoped.add(person.user_id);
      }
    }
    scoped.delete(user.id);
    return scoped;
  }, [profiles, teams, user?.id, isAdmin, isManagerRole, getDescendantIds]);

  const photoCounts = useMemo(() => {
    const withPhoto = profiles.filter(p => hasProfilePhoto(p.avatar_url)).length;
    return { with: withPhoto, missing: profiles.length - withPhoto, all: profiles.length };
  }, [profiles]);
  /** The people the roster and the member list show under the photo filter; scopes and manager pickers keep using everyone. */
  const rosterProfiles = useMemo(() => filterByPhoto(profiles, photoFilter), [profiles, photoFilter]);

  const teamCards = useMemo(() => {
    return teams
      .map(t => {
        const members = rosterProfiles.filter(p => p.team_id === t.id);
        const managers = members.filter(m => managerIds.has(m.user_id));
        const leader = t.leader_id ? profiles.find(p => p.user_id === t.leader_id) : undefined;
        const points = members.reduce((sum, m) => sum + (weekPoints.get(m.user_id) ?? 0), 0);
        return {
          ...t,
          members,
          managerName: leader?.full_name ?? managers[0]?.full_name ?? null,
          repCount: members.length,
          points,
        };
      })
      .sort((a, b) => b.repCount - a.repCount);
  }, [teams, profiles, rosterProfiles, managerIds, weekPoints]);

  /** Roster groups: each team with its manager first, then reps A to Z; anyone without a team last. */
  const rosterGroups = useMemo(() => {
    const byManagerThenName = (a: ProfileRow, b: ProfileRow) => {
      const am = managerIds.has(a.user_id) ? 0 : 1;
      const bm = managerIds.has(b.user_id) ? 0 : 1;
      if (am !== bm) return am - bm;
      return (a.full_name || '').localeCompare(b.full_name || '');
    };
    const groups = teamCards.map(t => {
      const leaderFirst = [...t.members].sort((a, b) => {
        if (t.leader_id && a.user_id === t.leader_id) return -1;
        if (t.leader_id && b.user_id === t.leader_id) return 1;
        return byManagerThenName(a, b);
      });
      return { id: t.id, name: t.name, logoUrl: t.logo_url ?? null, managerName: t.managerName, leaderId: t.leader_id ?? null, repCount: t.repCount, points: t.points, members: leaderFirst };
    });
    const teamIds = new Set(teams.map(t => t.id));
    const loose = rosterProfiles.filter(p => !p.team_id || !teamIds.has(p.team_id)).sort(byManagerThenName);
    if (loose.length > 0) {
      groups.push({
        id: '__unassigned',
        name: 'No team yet',
        logoUrl: null,
        managerName: null,
        leaderId: null,
        repCount: loose.length,
        points: loose.reduce((sum, m) => sum + (weekPoints.get(m.user_id) ?? 0), 0),
        members: loose,
      });
    }
    return groups;
  }, [teamCards, teams, rosterProfiles, managerIds, weekPoints]);

  const saveTeamName = async (group: { id: string; name: string }) => {
    const trimmed = editingTeamName.trim();
    if (!trimmed || trimmed.length > 60) {
      toast.error('Team name must be between 1 and 60 characters');
      return;
    }
    if (savingTeamName) return;

    setSavingTeamName(true);
    try {
      const { data, error } = await supabase
        .from('teams')
        .update({ name: trimmed })
        .eq('id', group.id)
        .select('id, name')
        .single();
      if (error) throw error;

      setTeams(current => current.map(team => team.id === group.id ? { ...team, name: data.name } : team));
      // The header and Home crest read the team once per tab; tell them the name changed.
      refreshMyTeam(group.id);
      setEditingTeamId(null);
      setEditingTeamName('');
      toast.success('Team name updated');
    } catch {
      toast.error('Could not update team name');
    } finally {
      setSavingTeamName(false);
    }
  };

  const handleTeamLogoFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    const target = logoUploadTargetRef.current;

    try {
      if (!file || !target) return;
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        toast.error('Please select a PNG, JPG, or WebP image');
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Logo must be 5 MB or smaller');
        return;
      }

      const ext = file.type === 'image/png' ? 'png' : file.type === 'image/jpeg' ? 'jpg' : 'webp';
      const path = `team-logos/${target.id}-${Date.now()}.${ext}`;
      setUploadingLogoTeamId(target.id);

      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, file, { contentType: file.type, upsert: true });
      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage.from('avatars').getPublicUrl(path);
      const { data, error } = await supabase
        .from('teams')
        .update({ logo_url: publicUrl })
        .eq('id', target.id)
        .select('id, logo_url')
        .single();
      if (error) throw error;

      setTeams(current => current.map(team => team.id === target.id ? { ...team, logo_url: data.logo_url } : team));
      setBrokenLogoIds(prev => {
        const next = new Set(prev);
        next.delete(target.id);
        return next;
      });
      toast.success('Team logo updated');
    } catch {
      toast.error('Could not upload team logo');
    } finally {
      event.target.value = '';
      setUploadingLogoTeamId(null);
      logoUploadTargetRef.current = null;
    }
  };

  const directory = useMemo(() => {
    let list = rosterProfiles;
    if (teamFilter !== 'all') list = list.filter(p => p.team_id === teamFilter);
    const q = memberSearch.trim().toLowerCase();
    if (q) {
      list = list.filter(
        p =>
          p.full_name?.toLowerCase().includes(q) ||
          p.email?.toLowerCase().includes(q) ||
          (p.phone ?? '').toLowerCase().includes(q)
      );
    }
    return [...list].sort((a, b) => a.full_name.localeCompare(b.full_name));
  }, [rosterProfiles, teamFilter, memberSearch]);

  /** One label per person: Owner, or Manager, or Rookie. */
  const roleLabel = (userId: string) => roleDisplay(roleByUser.get(userId) ?? (managerIds.has(userId) ? 'manager' : 'rookie'));
  const unifiedRoleOf = (userId: string): UnifiedRole => (managerIds.has(userId) ? 'manager' : 'rookie');

  const statusLabel = (status: string) => {
    switch (status) {
      case 'active':
        return 'Active';
      case 'contract_signed':
        return 'Signed';
      case 'onboarded':
        return 'Onboarded';
      case 'info_added':
        return 'Info added';
      case 'pending':
        return 'Pending';
      default:
        return status;
    }
  };

  const openProfileModal = (p: ProfileRow) => {
    const member: TeamMember = {
      id: p.id,
      user_id: p.user_id,
      full_name: p.full_name,
      email: p.email,
      phone: p.phone,
      status: p.status as any,
      experience: p.experience as any,
      direct_manager: getEffectiveManager(p.direct_manager),
      role: managerIds.has(p.user_id) ? 'manager' : 'rookie',
    };
    setSheetMember(null);
    setProfileModalMember(member);
  };

  const openEditRep = (member: ProfileRow) => {
    setEditMember(member);
    setEditFullName(member.full_name ?? '');
    setEditPhone(member.phone ?? '');
    setEditRole(unifiedRoleOf(member.user_id));
    setEditManagerId(member.manager_id ?? '');
  };

  const eligibleEditManagers = useMemo(() => {
    if (!editMember) return [] as { user_id: string; full_name: string }[];
    const excluded = getDescendantIds(editMember.user_id);
    excluded.add(editMember.user_id);

    if (isAdmin) {
      return profiles
        .filter(person => !excluded.has(person.user_id))
        .map(person => ({ user_id: person.user_id, full_name: person.full_name }))
        .sort((a, b) => a.full_name.localeCompare(b.full_name));
    }

    const managers = profiles
      .filter(person =>
        !excluded.has(person.user_id) &&
        (person.user_id === user?.id || scopedRepIds.has(person.user_id))
      )
      .map(person => ({ user_id: person.user_id, full_name: person.full_name }))
      .sort((a, b) => a.full_name.localeCompare(b.full_name));
    if (user?.id && !excluded.has(user.id) && !managers.some(person => person.user_id === user.id)) {
      managers.unshift({ user_id: user.id, full_name: profile?.full_name || 'Me' });
    }
    return managers;
  }, [editMember, getDescendantIds, isAdmin, profiles, scopedRepIds, user?.id, profile?.full_name]);

  /** Owner, admin and president accounts are never changed here, and nobody changes their own role. */
  const canChangeRole = (member: ProfileRow) =>
    isManagerRole &&
    (isAdmin || isPillar || role === 'manager') &&
    scopedRepIds.has(member.user_id) &&
    member.user_id !== user?.id &&
    !protectedRoleIds.has(member.user_id);

  /** One call moves the role and the experience level together in the database. */
  const applyRole = async (member: ProfileRow, next: UnifiedRole): Promise<boolean> => {
    const { error } = await (supabase as any).rpc('set_downline_rep_role', {
      _rep_user_id: member.user_id,
      _new_role: next,
    });
    if (error) {
      toast.error('Could not update role');
      return false;
    }
    const experience = next === 'manager' ? 'veteran' : 'rookie';
    setProfiles(current => current.map(person =>
      person.user_id === member.user_id ? { ...person, experience } : person
    ));
    setRoleByUser(current => new Map(current).set(member.user_id, next));
    setManagerIds(current => {
      const updated = new Set(current);
      if (next === 'manager') updated.add(member.user_id);
      else updated.delete(member.user_id);
      return updated;
    });
    return true;
  };

  const changeRowRole = async (member: ProfileRow, next: UnifiedRole) => {
    if (updatingRoleId || next === unifiedRoleOf(member.user_id)) return;
    setUpdatingRoleId(member.user_id);
    const ok = await applyRole(member, next);
    setUpdatingRoleId(null);
    if (ok) toast.success(`${getDisplayName(member.full_name)} is now ${UNIFIED_ROLE_LABEL[next]}`);
  };

  const saveRepEdit = async () => {
    if (!editMember || savingEdit) return;
    const fullName = editFullName.trim();
    if (!fullName) {
      toast.error('Full name is required');
      return;
    }

    setSavingEdit(true);
    const phone = editPhone.trim() || null;
    const infoChanged = fullName !== editMember.full_name || phone !== editMember.phone;

    if (infoChanged) {
      const { error } = await (supabase as any).rpc('update_downline_rep_info', {
        _rep_user_id: editMember.user_id,
        _full_name: fullName,
        _phone: phone,
      });
      if (error) {
        toast.error('Could not update rep info');
        setSavingEdit(false);
        return;
      }
    }

    if (canChangeRole(editMember) && editRole !== unifiedRoleOf(editMember.user_id)) {
      const ok = await applyRole(editMember, editRole);
      if (!ok) {
        await fetchData();
        setSavingEdit(false);
        return;
      }
    }

    if (editManagerId !== (editMember.manager_id ?? '') && editManagerId) {
      const { error } = await (supabase as any).rpc('reassign_downline_rep', {
        _rep_user_id: editMember.user_id,
        _new_manager_id: editManagerId,
      });
      if (error) {
        toast.error('Could not reassign manager');
        await fetchData();
        setSavingEdit(false);
        return;
      }
    }

    await fetchData();
    setSavingEdit(false);
    setEditMember(null);
    toast.success('Rep updated');
  };

  /** The one Role control: a picker for people this user may change, a plain label for everyone else. */
  const renderRole = (member: ProfileRow, leaderId?: string | null) => {
    if (!canChangeRole(member)) {
      const highlighted = managerIds.has(member.user_id) || member.user_id === leaderId;
      return (
        <span
          className={cn(
            'inline-block flex-shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold',
            highlighted ? 'bg-primary/15 text-primary' : 'bg-white/[0.06] text-muted-foreground'
          )}
        >
          {roleLabel(member.user_id)}
        </span>
      );
    }
    return (
      <Select
        value={unifiedRoleOf(member.user_id)}
        onValueChange={value => void changeRowRole(member, value as UnifiedRole)}
        disabled={updatingRoleId === member.user_id}
      >
        <SelectTrigger
          aria-label={`Role for ${member.full_name}`}
          className="h-8 w-auto flex-shrink-0 gap-1 rounded-full border-white/[0.08] bg-white/[0.04] px-2.5 text-[10px] font-semibold"
        >
          {updatingRoleId === member.user_id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <SelectValue />}
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="manager">{UNIFIED_ROLE_LABEL.manager}</SelectItem>
          <SelectItem value="rookie">{UNIFIED_ROLE_LABEL.rookie}</SelectItem>
        </SelectContent>
      </Select>
    );
  };

  const renderRepControls = (member: ProfileRow) => {
    if (!isManagerRole || !scopedRepIds.has(member.user_id)) return null;
    return (
      <button
        type="button"
        aria-label="Edit rep"
        title="Edit rep"
        onClick={event => {
          event.stopPropagation();
          openEditRep(member);
        }}
        className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground"
      >
        <Pencil className="h-3.5 w-3.5" />
      </button>
    );
  };

  const canAddMembers = isAdmin || teams.some(t => t.leader_id === profile?.user_id);

  // Fiber runs on regions and installs, not the pest downline structure.
  if (activeVertical === 'Fiber') {
    return (
      <AppLayout>
        <main className="mx-auto min-w-0 w-full max-w-full overflow-x-hidden space-y-4 px-4 py-6 sm:max-w-3xl sm:px-6 sm:py-8">
          <PageHeader
            title="Team"
            context="Your region, by installs this week."
            action={isManagerRole ? (
              <div className="flex items-center gap-2">
                {false && <Button variant="outline" size="sm" className="rounded-xl" onClick={() => navigate('/app/stacks')}>
                  Stacks
                </Button>}
                <InviteDialog managerLocked={!isAdmin} />
              </div>
            ) : undefined}
          />


          <OwedThisWeek />

          {isManagerRole && <OnboardingTrackerPanel canPlace={canAddMembers} />}

          {isManagerRole && <DarkRepRadar />}

          <FiberTeam />

        </main>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <main className="min-w-0 w-full max-w-full overflow-x-hidden mx-auto px-4 sm:max-w-5xl sm:px-6 py-6 sm:py-8">
        <input
          ref={logoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={event => void handleTeamLogoFileChange(event)}
        />
        {/* Header */}
        <header className="mb-5">
          <PageHeader
            title="Team"
            context={`${profiles.length} active ${profiles.length === 1 ? 'rep' : 'reps'} across ${teams.length} ${teams.length === 1 ? 'team' : 'teams'}`}
            className="border-none pb-0"
            action={
              <div className="flex items-center gap-2">
                {/* Pass 89 - the bulk roll is owner and admin only. A manager's
                    path is telling reps to request Fiber access. */}
                {false && isAdmin && activeVertical === 'Pest' && (
                  <Button variant="outline" size="sm" className="rounded-xl" onClick={() => setRollOpen(true)}>
                    Roll into Fiber
                  </Button>
                )}

                {false && isManagerRole && (
                  <Button variant="outline" size="sm" className="rounded-xl" onClick={() => navigate('/app/stacks')}>
                    Stacks
                  </Button>
                )}

                {isManagerRole && <InviteDialog managerLocked={!isAdmin} />}
                {canAddMembers ? (
                  <Button onClick={() => setAddMemberOpen(true)} size="sm" className="gap-1.5 rounded-xl flex-shrink-0">
                    <UserPlus className="w-3.5 h-3.5" />
                    Add
                  </Button>
                ) : null}
              </div>
            }
          />


          {/* Active Roster vs Signed Contracts: real counts, and the switch between the two views. */}
          <div role="tablist" aria-label="Roster and contracts" className={cn('mt-4 grid gap-2', showContracts ? 'grid-cols-2' : 'grid-cols-1')}>
            {([
              {
                key: 'roster' as const,
                label: 'Active Roster',
                value: loading ? '-' : `${photoCounts.all}`,
                sub: loading ? 'Loading' : `${photoCounts.with} with photo · ${photoCounts.missing} missing`,
              },
              ...(showContracts ? [{
                key: 'contracts' as const,
                label: 'Signed Contracts',
                value: !contracts.data ? '-' : contractsScope === 'full' ? `${contracts.data.signedCount} of ${contracts.data.rows.length}` : `${contracts.data.invites.joined} of ${contracts.data.invites.sent}`,
                sub: contracts.isError ? 'Could not load' : !contracts.data ? 'Loading' : contractsScope === 'full' ? 'signed the rep agreement' : 'of your invites joined',
              }] : []),
            ]).map((tile) => {
              const selected = tile.key === 'contracts' ? viewMode === 'contracts' : viewMode !== 'contracts';
              return (
                <button
                  key={tile.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  data-team-segment={tile.key}
                  onClick={() => {
                    if (tile.key === 'contracts') {
                      setAllReps(false);
                      setViewMode('contracts');
                    } else if (viewMode === 'contracts') {
                      setViewMode('teams');
                    }
                  }}
                  className={cn('relative min-h-11 overflow-hidden px-4 py-3 text-left', OBSIDIAN.card, OBSIDIAN.cardHover, selected && 'border-white/[0.2] [.light_&]:border-foreground/40')}
                >
                  {selected && <span aria-hidden="true" className="absolute inset-x-0 top-0 h-[2px] bg-[#FF6A00]" />}
                  <span className={cn('block', OBSIDIAN.eyebrow, selected && 'text-[#FF6A00]')}>{tile.label}</span>
                  <span className="mt-1 block text-2xl font-bold leading-none tabular-nums text-foreground">{tile.value}</span>
                  <span className="mt-1 block truncate text-xs text-muted-foreground">{tile.sub}</span>
                </button>
              );
            })}
          </div>

          {/* By Team or every rep */}
          {canSeeAllReps && viewMode !== 'contracts' && (
          <div role="tablist" aria-label="Team view" className="mt-4 grid max-w-md grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-card/40 p-1">
            {([
              { all: false, label: 'By Team' },
              { all: true, label: 'All Reps (Every Rep)' },
            ]).map((option) => (
              <button
                key={option.label}
                role="tab"
                aria-selected={allReps === option.all}
                onClick={() => setAllReps(option.all)}
                className={cn(
                  'min-h-11 rounded-lg px-3 text-xs font-semibold transition-all',
                  allReps === option.all ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          )}

          {/* View toggle */}
          <div className={cn('mt-4 inline-flex', (allReps || viewMode === 'contracts') && 'hidden')}>
          <div className="inline-flex items-center gap-0.5 p-1 rounded-xl bg-card/40 border border-white/[0.06]">
            {([
              'teams',
              'members',
              ...(isManagerRole ? (['mentees'] as const) : []),
            ] as const).map(mode => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={cn(
                  'px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-all',
                  viewMode === mode
                    ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {mode === 'teams' ? 'Roster' : mode}
              </button>
            ))}
          </div>
          </div>
        </header>

        {allReps && <AllRepsList />}
        <div className={cn(allReps && 'hidden')}>

        {isManagerRole && showSeasonLine && rollover.seasonEnd && (
          <p className="mb-4 text-[13px] text-muted-foreground">
            Season ends {formatStart(rollover.seasonEnd)}. {withFiber} of your {rollover.reps.length} active reps
            have a Fiber start.
          </p>
        )}

        {/* Dec 4 2026 clean-up: the manager panels sit behind one closed
            "Manager tools" row so the roster leads. Nothing removed. */}
        {isManagerRole && (
          <div className="mb-5">
            <button
              onClick={() => setToolsOpen((v) => !v)}
              aria-expanded={toolsOpen}
              className={cn(CARD, 'flex min-h-11 w-full items-center gap-2 px-4 py-3 text-left')}
            >
              <span className="flex-1 text-[13px] font-semibold text-foreground">Manager tools</span>
              <span className="text-[12px] text-muted-foreground">This week, onboarding, new reps</span>
              <ChevronDown className={cn('h-4 w-4 text-muted-foreground transition-transform', toolsOpen && 'rotate-180')} />
            </button>
          </div>
        )}

        {toolsOpen && (
          <div className="mb-5">
            <OwedThisWeek />
          </div>
        )}

        {isManagerRole && toolsOpen && (
          <div className="mb-5">
            <ThisWeekStrip />
          </div>
        )}

        {isManagerRole && toolsOpen && (
          <div className="mb-5">
            <OnboardingTrackerPanel canPlace={canAddMembers} />
          </div>
        )}

        {isManagerRole && toolsOpen && (
          <div className="mb-5">
            <DarkRepRadar />
          </div>
        )}

        {isManagerRole && toolsOpen && (
          <div className="mb-5">
            <GatedRecruitsPanel />
          </div>
        )}

        {isManagerRole && toolsOpen && (
          <div className="mb-5">
            <NewRepsPanel />
          </div>
        )}

        {isAdmin && toolsOpen && !rollover.loading && (
          <div className="mb-5">
            <GoingColdCard
              reps={rollover.reps}
              carriers={rollover.carriers}
              seasonEnd={rollover.seasonEnd}
              onDone={() => void rollover.refresh()}
            />
          </div>
        )}

        {rollOpen && (
          <RollToFiberDialog
            open={rollOpen}
            onOpenChange={setRollOpen}
            reps={rollover.reps}
            carriers={rollover.carriers}
            seasonEnd={rollover.seasonEnd}
            onDone={() => void rollover.refresh()}
          />
        )}


        {!loading && (viewMode === 'teams' || viewMode === 'members') && (
          <div className="mb-3 flex flex-wrap gap-1.5" role="group" aria-label="Profile photo filter">
            {([
              ['with', 'With Photo'],
              ['missing', 'Missing Photo'],
              ['all', 'All Active'],
            ] as const).map(([key, label]) => (
              <button key={key} type="button" aria-pressed={photoFilter === key} onClick={() => setPhotoFilter(key)} className={cn(OBSIDIAN.pill, photoFilter === key ? OBSIDIAN.pillOn : OBSIDIAN.pillOff)}>
                {label} <span className="tabular-nums opacity-80">{photoCounts[key]}</span>
              </button>
            ))}
          </div>
        )}

        {loading ? (
          <LoadingList rows={6} />
        ) : viewMode === 'contracts' && contractsScope ? (
          /* ===== SIGNED CONTRACTS: who signed for the owner and admins, own invite counts for a manager ===== */
          <ContractsPanel scope={contractsScope} />
        ) : viewMode === 'teams' ? (
          /* ===== ROSTER: Team -> Manager -> Reps (Dec 4 2026) ===== */
          <div className="space-y-3">
            {rosterGroups.map(group => {
              const isOpen = !collapsedTeams.has(group.id);
              const isRenaming = editingTeamId === group.id;
              const canRename = group.id !== '__unassigned__' && group.id !== '__unassigned' && (isAdmin || user?.id === group.leaderId);
              return (
                <section key={group.id} className={cn(CARD, 'overflow-hidden')} data-roster-team={group.name}>
                  <div className="relative px-4 py-3 transition-colors hover:bg-white/[0.03]">
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedTeams(prev => {
                          const next = new Set(prev);
                          if (next.has(group.id)) next.delete(group.id);
                          else next.add(group.id);
                          return next;
                        })
                      }
                      aria-expanded={isOpen}
                      aria-label={`${isOpen ? 'Collapse' : 'Expand'} ${group.name}`}
                      className="absolute inset-0 h-full w-full text-left"
                    />
                    <div className="pointer-events-none relative flex items-center gap-3">
                      <div className={cn(
                        'w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center flex-shrink-0',
                        group.logoUrl && !brokenLogoIds.has(group.id)
                          ? 'border border-white/15 bg-white/[0.04]'
                          : 'bg-primary/30 border border-primary/20'
                      )}>
                        {group.logoUrl && !brokenLogoIds.has(group.id) ? (
                          <img
                            src={group.logoUrl}
                            alt={`${group.name} logo`}
                            className="w-full h-full object-cover"
                            onError={() => setBrokenLogoIds(prev => {
                              const next = new Set(prev);
                              next.add(group.id);
                              return next;
                            })}
                          />
                        ) : (
                          <Users className="w-4 h-4 text-primary" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        {isRenaming ? (
                          <div className="pointer-events-auto flex min-w-0 items-center gap-1.5" onClick={event => event.stopPropagation()}>
                            <Input
                              value={editingTeamName}
                              onChange={event => setEditingTeamName(event.target.value)}
                              onClick={event => event.stopPropagation()}
                              onKeyDown={event => {
                                event.stopPropagation();
                                if (event.key === 'Enter') {
                                  event.preventDefault();
                                  void saveTeamName(group);
                                } else if (event.key === 'Escape') {
                                  event.preventDefault();
                                  setEditingTeamId(null);
                                  setEditingTeamName('');
                                }
                              }}
                              maxLength={60}
                              autoFocus
                              disabled={savingTeamName}
                              aria-label="Team name"
                              className="h-9 min-w-0 flex-1 px-2 text-sm"
                            />
                            <button
                              type="button"
                              aria-label="Save team name"
                              title="Save team name"
                              disabled={savingTeamName}
                              onClick={event => {
                                event.stopPropagation();
                                void saveTeamName(group);
                              }}
                              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-primary transition-colors hover:bg-primary/10 disabled:opacity-50"
                            >
                              <Check className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              aria-label="Cancel team rename"
                              title="Cancel"
                              disabled={savingTeamName}
                              onClick={event => {
                                event.stopPropagation();
                                setEditingTeamId(null);
                                setEditingTeamName('');
                              }}
                              className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-white/[0.06] hover:text-foreground disabled:opacity-50"
                            >
                              <X className="h-4 w-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex min-w-0 items-center gap-1">
                              <p className="min-w-0 truncate text-[15px] font-semibold text-foreground">{group.name}</p>
                              {canRename && (
                                <>
                                  <button
                                    type="button"
                                    aria-label="Rename team"
                                    title="Rename team"
                                    onClick={event => {
                                      event.stopPropagation();
                                      setEditingTeamId(group.id);
                                      setEditingTeamName(group.name);
                                    }}
                                    className="pointer-events-auto flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-white/[0.06] hover:text-foreground"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Upload team logo"
                                    title="Upload team logo"
                                    disabled={uploadingLogoTeamId === group.id}
                                    onClick={event => {
                                      event.stopPropagation();
                                      logoUploadTargetRef.current = { id: group.id, name: group.name };
                                      logoInputRef.current?.click();
                                    }}
                                    className="pointer-events-auto flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground/70 transition-colors hover:bg-white/[0.06] hover:text-foreground disabled:opacity-50"
                                  >
                                    {uploadingLogoTeamId === group.id ? (
                                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                    ) : (
                                      <Camera className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                            <p className="text-xs text-muted-foreground truncate">
                              {group.managerName ? `Manager: ${getDisplayName(group.managerName)}` : 'No manager set'}
                            </p>
                          </>
                        )}
                      </div>
                      <div className="text-right flex-shrink-0">
                        <p className="text-sm font-bold text-foreground tabular-nums">{group.repCount}</p>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">reps</p>
                      </div>
                      <div className="hidden text-right flex-shrink-0 w-16 sm:block">
                        <p className="text-sm font-bold text-primary tabular-nums">{group.points}</p>
                        <p className="text-[10px] uppercase tracking-wider text-muted-foreground">pts/wk</p>
                      </div>
                      <ChevronDown className={cn('w-4 h-4 text-muted-foreground flex-shrink-0 transition-transform', !isOpen && '-rotate-90')} />
                    </div>
                  </div>

                  {isOpen && (
                    <div className="border-t border-white/[0.06]">
                      {group.members.length === 0 ? (
                        <p className="px-4 py-4 text-sm text-muted-foreground">
                          {photoFilter === 'all' ? 'No reps on this team yet.' : photoFilter === 'with' ? 'No one on this team has a profile photo yet.' : 'Everyone on this team has a profile photo.'}
                        </p>
                      ) : (
                        <>
                          <div className="hidden items-center gap-3 px-4 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:flex">
                            <span className="flex-1">Name</span>
                            <span>Role</span>
                            <span className="w-[76px] whitespace-nowrap">Last active</span>
                            {isManagerRole && <span className="w-[70px]">Status</span>}
                            {isManagerRole && <span className="w-8" aria-hidden="true" />}
                          </div>
                          <ul className="divide-y divide-white/[0.05]">
                            {group.members.map(m => (
                              <li key={m.user_id} className="flex items-center gap-2 px-3 py-2.5 hover:bg-white/[0.03] sm:px-4">
                                <button
                                  onClick={() => setSheetMember(m)}
                                  className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-left"
                                >
                                  <UserAvatar avatarUrl={m.avatar_url} fullName={m.full_name || 'Unnamed'} size="sm" className="h-9 w-9 flex-shrink-0" />
                                  <span className="min-w-0">
                                    <span className="flex min-w-0 items-center gap-1.5">
                                      <span className="min-w-0 truncate text-[14px] font-semibold text-foreground">{getDisplayName(m.full_name)}</span>
                                      {!hasProfilePhoto(m.avatar_url) && <NoPhotoTag />}
                                    </span>
                                    <span className="mt-0.5 flex items-center gap-1.5 sm:hidden">
                                      <LastActive at={m.last_active_at} />
                                      {isManagerRole && <span className="text-[11px] text-muted-foreground">· {statusLabel(m.status)}</span>}
                                    </span>
                                  </span>
                                </button>
                                {renderRole(m, group.leaderId)}
                                <LastActive at={m.last_active_at} className="hidden w-[76px] sm:inline-flex" />
                                {isManagerRole && <span className="hidden w-[70px] truncate text-[12px] text-muted-foreground sm:block">{statusLabel(m.status)}</span>}
                                {renderRepControls(m)}
                              </li>
                            ))}
                          </ul>
                        </>
                      )}
                    </div>
                  )}
                </section>
              );
            })}
            {rosterGroups.length === 0 && (
              <p className={cn(CARD, 'px-4 py-10 text-center text-sm text-muted-foreground')}>No teams yet.</p>
            )}
          </div>
        ) : (
          /* ===== MEMBERS DIRECTORY ===== */
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={memberSearch}
                  onChange={e => setMemberSearch(e.target.value)}
                  placeholder={isManagerRole ? 'Search name, email, or phone...' : 'Search by name...'}
                  className="pl-9 bg-card/50 border-white/[0.08]"
                />
              </div>
              <div className="relative">
                <select
                  value={teamFilter}
                  onChange={e => setTeamFilter(e.target.value)}
                  className="appearance-none w-full sm:w-auto pl-3 pr-9 py-2 text-sm rounded-md bg-card/50 border border-white/[0.08] text-foreground"
                >
                  <option value="all">All teams</option>
                  {teams.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
                <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              </div>
              {teamFilter !== 'all' && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setTeamFilter('all')}
                  className="h-9 w-9 flex-shrink-0 text-muted-foreground"
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>

            <p className="text-xs text-muted-foreground">
              {directory.length} {directory.length === 1 ? 'person' : 'people'}
            </p>

            <div className={cn(CARD, 'divide-y divide-white/[0.05] overflow-hidden')}>
              {directory.map(m => (
                <div
                  key={m.user_id}
                  className="flex w-full items-center gap-2 px-3 py-3 transition-colors hover:bg-white/[0.03] sm:px-4"
                >
                  <button
                    onClick={() => setSheetMember(m)}
                    className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden text-left"
                  >
                    <UserAvatar avatarUrl={m.avatar_url} fullName={m.full_name || 'Unnamed'} size="md" className="h-9 w-9 flex-shrink-0 text-xs" />
                    <div className="min-w-0 flex-1">
                      <div className="flex min-w-0 items-center gap-1.5 overflow-hidden">
                        <p className="truncate text-sm font-medium text-foreground">{getDisplayName(m.full_name)}</p>
                        <RankInsignia role={managerIds.has(m.user_id) ? 'manager' : 'rookie'} size="sm" />
                        {!hasProfilePhoto(m.avatar_url) && <NoPhotoTag />}
                        {isManagerRole && incompleteProfiles.has(m.user_id) && (
                          <span
                            title={`Missing: ${(incompleteProfiles.get(m.user_id) ?? []).join(', ')}`}
                            className="flex-shrink-0 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground/80"
                          >
                            Profile incomplete
                          </span>
                        )}
                        {isManagerRole && missedMeetings.has(m.user_id) && (
                          <span
                            title={`Missed ${missedMeetings.get(m.user_id)} meetings in a row`}
                            className="flex-shrink-0 rounded-full bg-white/[0.06] px-1.5 py-0.5 text-[9px] font-medium text-muted-foreground/80"
                          >
                            Missed {missedMeetings.get(m.user_id)} meetings
                          </span>
                        )}
                      </div>
                      <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
                        <span className="truncate">{teamName(m.team_id)}</span>
                        <span aria-hidden="true">·</span>
                        <LastActive at={m.last_active_at} className="flex-shrink-0 text-xs" />
                      </p>
                    </div>
                  </button>
                  <div className="flex flex-shrink-0 items-center gap-1.5">
                    {renderRole(m)}
                    {isManagerRole && (
                      <span className="hidden rounded-full bg-white/[0.06] px-2 py-0.5 text-[10px] font-semibold text-muted-foreground sm:inline">
                        {statusLabel(m.status)}
                      </span>
                    )}
                    {renderRepControls(m)}
                  </div>
                </div>
              ))}
              {directory.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">No one found</p>
              )}
            </div>
          </div>
        )}

        {!loading && viewMode === 'mentees' && isManagerRole && <MyMenteesPanel />}
        </div>


        {/* Member detail sheet */}
        <Sheet open={!!sheetMember} onOpenChange={open => !open && setSheetMember(null)}>
          <SheetContent side="bottom" className="max-h-[85vh] overflow-y-auto rounded-t-2xl">
            {sheetMember && (
              <>
                <SheetHeader className="text-left">
                  <SheetTitle className="sr-only">{sheetMember.full_name}</SheetTitle>
                </SheetHeader>
                <div className="flex items-center gap-3 mb-5">
                  {sheetMember.avatar_url ? (
                    <img loading="lazy" decoding="async" width={56} height={56}
                      src={sheetMember.avatar_url}
                      alt=""
                      className="w-14 h-14 rounded-full object-cover flex-shrink-0"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-primary/15 border border-primary/20 flex items-center justify-center flex-shrink-0">
                      <span className="text-lg font-bold text-primary">
                        {sheetMember.full_name?.charAt(0)?.toUpperCase() ?? '?'}
                      </span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-lg font-bold text-foreground truncate">
                      {getDisplayName(sheetMember.full_name)}
                    </p>
                    <p className="text-sm text-muted-foreground truncate">
                      {roleLabel(sheetMember.user_id)} · {teamName(sheetMember.team_id)}
                    </p>
                  </div>
                </div>

                <p className="mb-5 text-sm text-muted-foreground">
                  Last active: <LastActive at={sheetMember.last_active_at} className="text-sm" />
                </p>

                {isManagerRole && <div className="grid grid-cols-2 gap-2 mb-5">
                  <a
                    href={sheetMember.phone ? `tel:${sheetMember.phone}` : undefined}
                    className={cn(
                      'flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium border border-white/[0.08] bg-background/40',
                      sheetMember.phone
                        ? 'text-foreground hover:bg-background/70'
                        : 'text-muted-foreground pointer-events-none opacity-60'
                    )}
                  >
                    <Phone className="w-4 h-4" />
                    {sheetMember.phone ? 'Call' : 'No phone'}
                  </a>
                  <a
                    href={sheetMember.email ? `mailto:${sheetMember.email}` : undefined}
                    className={cn(
                      'flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm font-medium border border-white/[0.08] bg-background/40',
                      sheetMember.email
                        ? 'text-foreground hover:bg-background/70'
                        : 'text-muted-foreground pointer-events-none opacity-60'
                    )}
                  >
                    <Mail className="w-4 h-4" />
                    Email
                  </a>
                </div>}

                {isManagerRole && (
                  <div className="space-y-3">
                    <RepScorecard userId={sheetMember.user_id} />
                    <Button
                      variant="outline"
                      className="w-full rounded-xl"
                      onClick={() => openProfileModal(sheetMember)}
                    >
                      Open full profile
                    </Button>
                  </div>
                )}
              </>
            )}
          </SheetContent>
        </Sheet>

        <Dialog
          open={!!editMember}
          onOpenChange={open => {
            if (!open && !savingEdit) setEditMember(null);
          }}
        >
          <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-md">
            <DialogHeader>
              <DialogTitle>Edit rep</DialogTitle>
              <DialogDescription>Update rep details, role, and manager.</DialogDescription>
            </DialogHeader>
            {editMember && (
              <div className="space-y-4">
                <div>
                  <Label htmlFor="edit-rep-full-name">Full name</Label>
                  <Input
                    id="edit-rep-full-name"
                    value={editFullName}
                    onChange={event => setEditFullName(event.target.value)}
                    className="min-h-11"
                  />
                </div>
                <div>
                  <Label htmlFor="edit-rep-phone">Phone</Label>
                  <Input
                    id="edit-rep-phone"
                    type="tel"
                    value={editPhone}
                    onChange={event => setEditPhone(event.target.value)}
                    className="min-h-11"
                  />
                </div>
                <div>
                  <Label>Role</Label>
                  {canChangeRole(editMember) ? (
                    <Select value={editRole} onValueChange={value => setEditRole(value as UnifiedRole)}>
                      <SelectTrigger className="mt-1 min-h-11" aria-label="Role">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="manager">{UNIFIED_ROLE_LABEL.manager}</SelectItem>
                        <SelectItem value="rookie">{UNIFIED_ROLE_LABEL.rookie}</SelectItem>
                      </SelectContent>
                    </Select>
                  ) : (
                    <p className="mt-1 text-sm text-muted-foreground">{roleLabel(editMember.user_id)}</p>
                  )}
                </div>
                <div>
                  <Label>Direct manager</Label>
                  <Select value={editManagerId} onValueChange={setEditManagerId}>
                    <SelectTrigger className="min-h-11" aria-label="Direct manager">
                      <SelectValue placeholder="Select a manager" />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {eligibleEditManagers.map(manager => (
                        <SelectItem key={manager.user_id} value={manager.user_id}>
                          {manager.user_id === user?.id ? `Me (${manager.full_name})` : manager.full_name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="mt-1.5 text-xs text-muted-foreground">Keeps rep on their current team.</p>
                </div>

                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 flex-1"
                    disabled={savingEdit}
                    onClick={() => setEditMember(null)}
                  >
                    Cancel
                  </Button>
                  <Button
                    type="button"
                    className="min-h-11 flex-1"
                    disabled={savingEdit}
                    onClick={() => void saveRepEdit()}
                  >
                    {savingEdit && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save
                  </Button>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>

        <AddMemberModal
          open={addMemberOpen}
          onClose={() => setAddMemberOpen(false)}
          onMemberAdded={fetchData}
          teams={teams.map(t => ({ id: t.id, name: t.name, slug: t.slug }))}
        />

        <MemberProfileModal
          member={profileModalMember}
          open={!!profileModalMember}
          onClose={() => setProfileModalMember(null)}
          roster={profiles.map(p => ({
            id: p.id,
            user_id: p.user_id,
            full_name: p.full_name,
            email: p.email,
            phone: p.phone,
            status: p.status as any,
            experience: p.experience as any,
            direct_manager: getEffectiveManager(p.direct_manager),
            role: managerIds.has(p.user_id) ? 'manager' : 'rookie',
          }))}
          pillars={teams.map(t => ({ id: t.id, name: t.name, slug: t.slug }))}
          onMemberClick={m => setProfileModalMember(m)}
          onStatusChange={fetchData}
        />
      </main>
    </AppLayout>
  );
}
