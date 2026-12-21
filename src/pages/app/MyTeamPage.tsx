import { useEffect, useMemo, useState, useCallback, useRef, type ChangeEvent } from 'react';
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
import { useManagerNotifications } from '@/hooks/useManagerNotifications';
import { TeamMember, getDisplayName, getEffectiveManager } from '@/lib/hierarchyUtils';
import { cn } from '@/lib/utils';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import { FiberTeam } from '@/components/team/FiberTeam';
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

/** Roster row stars: half a star per year in the industry. */
function RosterExperience({ userId }: { userId: string }) {
  const identity = useIdentity(userId);
  if (!identity?.years) return null;
  return <ExperienceStars years={identity.years} />;
}



const CARD = 'rounded-2xl border border-white/[0.06] bg-card/60 backdrop-blur-sm';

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
  direct_manager: string | null;
  last_active_at: string | null;
  is_active_now: boolean | null;
}

interface TeamRow {
  id: string;
  name: string;
  slug: string;
  leader_id: string | null;
  logo_url?: string | null;
}

export default function MyTeamPage() {
  const { role, profile, user, isLoading: authLoading } = useAuth();
  const { activeVertical } = useWorkspace();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();


  const [loading, setLoading] = useState(true);
  const [profiles, setProfiles] = useState<ProfileRow[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [managerIds, setManagerIds] = useState<Set<string>>(new Set());
  const [weekPoints, setWeekPoints] = useState<Map<string, number>>(new Map());
  const [incompleteProfiles, setIncompleteProfiles] = useState<Map<string, string[]>>(new Map());
  const [missedMeetings, setMissedMeetings] = useState<Map<string, number>>(new Map());
  const [finishingSoon, setFinishingSoon] = useState<
    { user_id: string; full_name: string | null; committed_last_day: string }[]
  >([]);

  const [viewMode, setViewMode] = useState<'teams' | 'members' | 'mentees'>(() => {
    const t = searchParams.get('tab');
    if (t === 'members' || t === 'mentees') return t;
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

  const isAdmin = role === 'admin' || role === 'owner';
  const isManagerRole = role === 'manager' || isAdmin;

  // Manager-only tabs: reps landing on ?tab=triage fall back to Teams
  useEffect(() => {
    if (authLoading) return;
    if (!isManagerRole && viewMode === 'mentees') setViewMode('teams');
  }, [authLoading, isManagerRole, viewMode]);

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

      const [p, t, r] = await Promise.all([
        supabase
          .from('profiles')
          .select(
            'id, user_id, full_name, email, phone, avatar_url, status, experience, team_id, direct_manager, last_active_at, is_active_now'
          )
          .eq('archived', false)
          .in('user_id', memberIds.length > 0 ? memberIds : ['00000000-0000-0000-0000-000000000000'])
          .order('full_name'),
        supabase.from('teams').select('*').eq('retired', false).order('name'),
        supabase.from('user_roles').select('user_id, role'),
      ]);

      setProfiles(((p.data as ProfileRow[]) ?? []).filter(x => x.status !== 'nlc'));
      setTeams((t.data as TeamRow[]) ?? []);
      setManagerIds(
        new Set(
          (r.data ?? [])
            .filter((row: any) => row.role === 'manager' || row.role === 'admin' || row.role === 'owner')
            .map((row: any) => row.user_id)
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
  }, [activeVertical]);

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

  const teamCards = useMemo(() => {
    return teams
      .map(t => {
        const members = profiles.filter(p => p.team_id === t.id);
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
  }, [teams, profiles, managerIds, weekPoints]);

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
    const loose = profiles.filter(p => !p.team_id || !teamIds.has(p.team_id)).sort(byManagerThenName);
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
  }, [teamCards, teams, profiles, managerIds, weekPoints]);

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
    let list = profiles;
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
  }, [profiles, teamFilter, memberSearch]);

  const roleLabel = (userId: string) => (managerIds.has(userId) ? 'Manager' : 'Rookie');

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

  const canAddMembers = isAdmin || teams.some(t => t.leader_id === profile?.user_id);

  // Fiber runs on regions and installs, not the pest downline structure.
  if (activeVertical === 'Fiber') {
    return (
      <AppLayout>
        <main className="mx-auto max-w-3xl space-y-4 px-4 py-6 sm:px-6 sm:py-8">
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
      <main className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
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


          {/* View toggle */}
          <div className="mt-4 inline-flex items-center gap-0.5 p-1 rounded-xl bg-card/40 border border-white/[0.06]">
            {(isManagerRole
              ? (['teams', 'members', 'mentees'] as const)
              : (['teams', 'members'] as const)
            ).map(mode => (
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
        </header>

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


        {loading ? (
          <LoadingList rows={6} />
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
                        <p className="px-4 py-4 text-sm text-muted-foreground">No reps on this team yet.</p>
                      ) : (
                        <>
                          <div className="hidden grid-cols-[minmax(0,1fr)_110px_110px] gap-3 px-4 pt-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground sm:grid">
                            <span>Name</span>
                            <span>Role</span>
                            <span>Status</span>
                          </div>
                          <ul className="divide-y divide-white/[0.05]">
                            {group.members.map(m => (
                              <li key={m.user_id}>
                                <button
                                  onClick={() => setSheetMember(m)}
                                  className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-2.5 text-left hover:bg-white/[0.03] sm:grid-cols-[minmax(0,1fr)_110px_110px]"
                                >
                                  <span className="flex min-w-0 items-center gap-3">
                                    <UserAvatar avatarUrl={m.avatar_url} fullName={m.full_name || 'Unnamed'} size="sm" className="h-9 w-9 flex-shrink-0" />
                                    <span className="min-w-0">
                                      <span className="block truncate text-[14px] font-semibold text-foreground">
                                        {getDisplayName(m.full_name)}
                                      </span>
                                      <span className="mt-0.5 flex items-center gap-1.5 sm:hidden">
                                        <span className="text-[11px] text-muted-foreground">{statusLabel(m.status)}</span>
                                      </span>
                                    </span>
                                  </span>
                                  <span>
                                    <span
                                      className={cn(
                                        'inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold',
                                        managerIds.has(m.user_id) || m.user_id === group.leaderId ? 'bg-primary/15 text-primary' : 'bg-white/[0.06] text-muted-foreground'
                                      )}
                                    >
                                      {m.user_id === group.leaderId ? 'Manager' : roleLabel(m.user_id)}
                                    </span>
                                  </span>
                                  <span className="hidden truncate text-[12px] text-muted-foreground sm:block">{statusLabel(m.status)}</span>
                                </button>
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
                  placeholder="Search name, email, or phone..."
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
                <button
                  key={m.user_id}
                  onClick={() => setSheetMember(m)}
                  className="w-full text-left px-4 py-3 flex items-center gap-3 hover:bg-white/[0.03] transition-colors"
                >
                  <UserAvatar avatarUrl={m.avatar_url} fullName={m.full_name || 'Unnamed'} size="md" className="w-9 h-9 text-xs" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <p className="text-sm font-medium text-foreground truncate">{getDisplayName(m.full_name)}</p>
                      <RankInsignia role={managerIds.has(m.user_id) ? 'manager' : 'rookie'} size="sm" />
                      {isManagerRole && incompleteProfiles.has(m.user_id) && (
                        <span
                          title={`Missing: ${(incompleteProfiles.get(m.user_id) ?? []).join(', ')}`}
                          className="flex-shrink-0 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-white/[0.06] text-muted-foreground/80"
                        >
                          Profile incomplete
                        </span>
                      )}
                      {isManagerRole && missedMeetings.has(m.user_id) && (
                        <span
                          title={`Missed ${missedMeetings.get(m.user_id)} meetings in a row`}
                          className="flex-shrink-0 text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-white/[0.06] text-muted-foreground/80"
                        >
                          Missed {missedMeetings.get(m.user_id)} meetings
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-muted-foreground truncate">{teamName(m.team_id)}</p>
                  </div>
                  <div className="flex items-center gap-1.5 flex-shrink-0">
                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-primary/15 text-primary">
                      {roleLabel(m.user_id)}
                    </span>
                    <span className="hidden sm:inline text-[10px] font-semibold px-2 py-0.5 rounded-full bg-white/[0.06] text-muted-foreground">
                      {statusLabel(m.status)}
                    </span>
                  </div>
                </button>
              ))}
              {directory.length === 0 && (
                <p className="px-4 py-10 text-center text-sm text-muted-foreground">No one found</p>
              )}
            </div>
          </div>
        )}

        {!loading && viewMode === 'mentees' && isManagerRole && <MyMenteesPanel />}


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

                <div className="grid grid-cols-2 gap-2 mb-5">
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
                </div>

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
