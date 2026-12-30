import { LoadingList } from '@/components/shared/LoadingList';
import { isSignedOrOwner } from '@/lib/contractVisibility';
import { useState, useEffect, lazy, Suspense } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { AppLayout } from '@/components/layout/AppLayout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { CreateRepModal } from '@/components/admin/CreateRepModal';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { UserPlus, Search, Shield, CheckCircle, XCircle, Edit2, ChevronUp, ChevronDown, Trash2, Users, Settings, Plus, Eye, Loader2, ArrowUpDown, Swords, FileText, BookOpen, Video, GitBranch } from 'lucide-react';
import AccessTiersPanel from '@/components/admin/AccessTiersPanel';
import SeatsPanel from '@/components/admin/SeatsPanel';
import LeadsImportPanel from '@/components/admin/LeadsImportPanel';
import ConnectManagersPanel from '@/components/admin/ConnectManagersPanel';

import AdminRegionsPanel from '@/components/admin/AdminRegionsPanel';
import AdminVerticalLeadsPanel from '@/components/admin/AdminVerticalLeadsPanel';
const LazyAuditPanel = lazy(() => import('@/components/admin/AdminAuditPanel'));
const LazyIndustries = lazy(() => import('@/components/admin/AdminIndustriesTab'));
const LazyFiberHub = lazy(() => import('@/components/admin/AdminFiberHubTab').then((m) => ({ default: m.AdminFiberHubTab })));
import AdminApplicationsTab from '@/components/admin/AdminApplicationsTab';
import ApplicationsPulseLine from '@/components/admin/ApplicationsPulseLine';
import { BugSheetEditor } from '@/components/admin/BugSheetEditor';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { PageHeader } from '@/components/layout/PageHeader';
import { TableSkeleton } from '@/components/admin/AdminTabSkeleton';
import AdminUsersTab from '@/components/admin/AdminUsersTab';
import { AdminArchivedTab } from '@/components/admin/AdminArchivedTab';
import type { UserRow } from '@/components/admin/AdminUsersTab';
import { useAdminCounts } from '@/hooks/useAdminCounts';
import { toast } from '@/hooks/use-toast';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { useRookieView } from '@/contexts/RookieViewContext';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from '@/components/ui/dialog';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';

import { AdminQueueTab } from '@/components/admin/AdminQueueTab';
import { TeamLeadApplicationsPanel } from '@/components/command/TeamLeadApplicationsPanel';

import { VerticalRequestsPanel } from '@/components/admin/VerticalRequestsPanel';
import { AwaitingIndustryPanel } from '@/components/admin/AwaitingIndustryPanel';
import OnboardingTrackerPanel from '@/components/onboarding/OnboardingTrackerPanel';



const LazyRecruiting = lazy(() => import('@/components/admin/AdminRecruitingTab'));
const LazyExport = lazy(() =>
  import('@/components/admin/AdminExportTab').then((m) => ({ default: m.AdminExportTab }))
);
const LazyMoney = lazy(() =>
  import('@/components/admin/AdminMoneyTab').then((m) => ({ default: m.AdminMoneyTab }))
);
const LazyDrills = lazy(() =>
  import('@/components/admin/AdminDrillsTab').then((m) => ({ default: m.AdminDrillsTab }))
);
const LazyPlaybook = lazy(() =>
  import('@/components/admin/AdminPlaybookTab').then((m) => ({ default: m.AdminPlaybookTab }))
);
const LazyFirstWeek = lazy(() =>
  import('@/components/admin/AdminFirstWeekTab').then((m) => ({ default: m.AdminFirstWeekTab }))
);
const LazyThemes = lazy(() =>
  import('@/components/admin/AdminThemesTab').then((m) => ({ default: m.AdminThemesTab }))
);
const LazyAssistant = lazy(() =>

  import('@/components/admin/AdminAssistantTab').then((m) => ({ default: m.AdminAssistantTab }))
);
const LazyDayOne = lazy(() => import('@/components/admin/DayOneCoursePanel'));
const LazyRestore = lazy(() => import('@/components/admin/RestoreAccessPanel'));
const LazyFeedback = lazy(() => import('@/components/admin/AdminFeedbackTab'));
const LazyStackChanges = lazy(() => import('@/components/admin/StackChangesPanel'));

const LazyReactivations = lazy(() => import('@/components/admin/ReactivationRequestsPanel'));
import { ADMIN_SECTIONS, SECTION_TABS, type AdminSection } from '@/lib/adminSections';



interface TeamRow {
  id: string;
  name: string;
  slug: string;
  created_at: string | null;
  leader_id: string | null;
  retired?: boolean | null;
  member_count: number;
  active_count: number;
  nlc_count: number;
  summer_ready_count: number;
}

const SUPER_ADMIN_EMAIL = import.meta.env.VITE_SUPER_ADMIN_EMAIL || '';

export default function AdminTeamPage({ section = 'requests' }: { section?: AdminSection }) {
  const { role, profile } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { startImpersonating } = useRookieView();
  const adminCounts = useAdminCounts();
  // Counts are always live - no "viewed" zeroing
  const isOwner = role === 'owner';
  const isAdmin = role === 'admin' || isOwner;
  const isSuperAdmin = isOwner || profile?.email === SUPER_ADMIN_EMAIL;

  const permittedTabs = SECTION_TABS[section].filter(
    (t) => (!t.adminOnly || isAdmin) && (!t.ownerOnly || (t.value === 'recruiting' ? isOwner : isSuperAdmin)),
  );
  // Hidden tabs are unlinked from the tab row but still open at ?tab=<value>.
  const sectionTabs = permittedTabs.filter((t) => !t.hidden);
  const wanted = searchParams.get('tab');
  const activeTab = permittedTabs.some((t) => t.value === wanted)
    ? (wanted as string)
    : sectionTabs[0]?.value ?? 'users';


  const [allUsers, setAllUsers] = useState<UserRow[]>([]);
  const [pendingUsers, setPendingUsers] = useState<UserRow[]>([]);
  const [managers, setManagers] = useState<{ user_id: string; full_name: string }[]>([]);
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [teamsSimple, setTeamsSimple] = useState<{ id: string; name: string }[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [settingsLoading, setSettingsLoading] = useState(false);

  // Edit user state
  const [editUser, setEditUser] = useState<UserRow | null>(null);
  const [editForm, setEditForm] = useState({ full_name: '', email: '', phone: '', direct_manager: '', role: '', status: '', team_id: '', experience: '', bootcamp_exempt: false, onboarding_status: '', region: '', office_name: '' });
  const [editLoading, setEditLoading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);
  const [passwordResetTarget, setPasswordResetTarget] = useState<{ email: string; full_name: string } | null>(null);
  const [customPassword, setCustomPassword] = useState('');

  // Teams
  const [newTeamName, setNewTeamName] = useState('');
  const [teamSearch, setTeamSearch] = useState('');
  const [editTeam, setEditTeam] = useState<TeamRow | null>(null);
  const [editTeamName, setEditTeamName] = useState('');
  const [deleteTeam, setDeleteTeam] = useState<TeamRow | null>(null);
  // Display label only. Team ids and data stay as they are.
  const groupLabel = (id: string) => {
    const team = teams.find((t) => t.id === id);
    const manager = team?.leader_id ? managers.find((m) => m.user_id === team.leader_id)?.full_name : null;
    if (manager) return manager + "'s group";
    const idx = teamsSimple.findIndex((t) => t.id === id);
    return idx >= 0 ? "Summit Trinity group " + (idx + 1) : "Summit Trinity group";
  };
  const [reassignTeamId, setReassignTeamId] = useState('');
  const [approvalShowHistory, setApprovalShowHistory] = useState(false);
  const [decidedOpen, setDecidedOpen] = useState(false);

  const fetchData = async () => {
    setLoading(true);
    const [profilesRes, bootcampRes, roleRes, teamsRes, settingsRes] = await Promise.all([
      supabase.from('profiles').select('user_id, contract_signed_at, full_name, email, phone, direct_manager, referred_by, status, approved, created_at, team_id, experience, avatar_url, onboarding_status, organization, last_active_at, region, office_name, recruiter, archived, archived_at, archived_reason, office_id, vertical, runs_vertical, rep_year, recruited_by_name, status_detail').order('created_at', { ascending: false }),
      supabase.from('bootcamp_progress').select('user_id, bootcamp_completed'),
      supabase.from('user_roles').select('user_id, role'),
      supabase.from('teams').select('id, name, slug, created_at, leader_id, retired').order('name'),
      supabase.from('app_settings').select('key, value'),
    ]);

    const bootcampMap = new Map((bootcampRes.data || []).map(b => [b.user_id, b.bootcamp_completed]));
    const roleMap = new Map((roleRes.data || []).map(r => [r.user_id, r.role]));

    // Unsigned accounts are listed only in Owner Access, never on this roster.
    const signedProfiles = (profilesRes.data || []).filter(p => isSignedOrOwner({ contract_signed_at: (p as any).contract_signed_at, role: roleMap.get(p.user_id) }));
    const users: UserRow[] = signedProfiles.map(p => {
      const userRole = roleMap.get(p.user_id) || 'rookie';
      const isManagerOrAdmin = ['manager', 'admin', 'owner', 'spectator'].includes(userRole);
      return {
        ...p,
        bootcamp_completed: isManagerOrAdmin ? true : (bootcampMap.get(p.user_id) ?? true),
        role: userRole,
      };
    });

    // Pending = only users who have explicitly entered approval flow (approved === false) AND not already rejected
    // Also filter out fake/test records from security scans
    const isFakeTestRecord = (u: UserRow) => {
      const genericNames = ['new user', 'test user', 'test', 'admin'];
      const nameLC = (u.full_name || '').toLowerCase().trim();
      const emailLC = (u.email || '').toLowerCase();
      if (genericNames.includes(nameLC)) return true;
      if (emailLC.includes('example.invalid') || emailLC.includes('poc-') || emailLC.includes('inject') || emailLC.includes('xss') || emailLC.includes('sqli') || emailLC.includes('rce') || emailLC.includes('bypass')) return true;
      if (!u.phone && emailLC.includes('@example')) return true;
      return false;
    };
    // Filter out fake/test records from ALL views, not just pending
    const realUsers = users.filter(u => !isFakeTestRecord(u));
    // Waiting on a decision = not archived, never approved, not NLC, not rejected.
    const pending = realUsers.filter(
      r => !r.archived && r.approved === false && r.status !== 'nlc' && r.status !== 'rejected'
    );
    // Dec 30 2026: the owner is not a rep and is not listed on the admin roster.
    const allOthers = realUsers.filter(r => !pending.includes(r) && r.role !== 'owner');
    setPendingUsers(pending);
    setAllUsers(allOthers);


    const managerIds = new Set((roleRes.data || []).filter(r => ['manager', 'admin', 'owner'].includes(r.role)).map(r => r.user_id));
    const mgrs = (profilesRes.data || []).filter(p => managerIds.has(p.user_id)).map(p => ({ user_id: p.user_id, full_name: p.full_name }));
    setManagers(mgrs);

    const teamsList: TeamRow[] = (teamsRes.data || []).map(t => {
      const members = allOthers.filter(r => r.team_id === t.id);
      return {
        ...t,
        member_count: members.length,
        active_count: members.filter(m => m.status === 'active').length,
        nlc_count: members.filter(m => m.status === 'nlc').length,
        summer_ready_count: members.filter(m => (m.onboarding_status || 'pending') === 'summer_ready').length,
      };
    });
    setTeams(teamsList);
    setTeamsSimple((teamsRes.data || []).filter(t => !(t as { retired?: boolean }).retired).map(t => ({ id: t.id, name: t.name })));

    const settingsMap: Record<string, string> = {};
    (settingsRes.data || []).forEach(s => { settingsMap[s.key] = s.value || ''; });
    setSettings(settingsMap);

    setLoading(false);
  };

  useEffect(() => { fetchData(); }, []);

  // ============ HANDLERS ============
  const handleApprove = async (userId: string) => {
    const user = pendingUsers.find(u => u.user_id === userId);
    if (user) { setPendingUsers(prev => prev.filter(u => u.user_id !== userId)); setAllUsers(prev => [{ ...user, status: 'active', approved: true }, ...prev]); }
    toast({ title: 'User Approved' });
    try { await supabase.functions.invoke('admin-approve-user', { body: { action: 'approve', user_id: userId } }); fetchData(); } catch (err: any) {
      if (user) { setPendingUsers(prev => [user, ...prev]); setAllUsers(prev => prev.filter(u => u.user_id !== userId)); }
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleReject = async (userId: string) => {
    const user = pendingUsers.find(u => u.user_id === userId);
    // Optimistically remove from pending AND move to allUsers so it can't reappear
    if (user) {
      setPendingUsers(prev => prev.filter(u => u.user_id !== userId));
      setAllUsers(prev => [{ ...user, approved: null, status: 'rejected' }, ...prev]);
    }
    toast({ title: 'User Rejected' });
    try {
      await supabase.functions.invoke('admin-approve-user', { body: { action: 'reject', user_id: userId } });
      fetchData();
    } catch (err: any) {
      if (user) {
        setPendingUsers(prev => [user, ...prev]);
        setAllUsers(prev => prev.filter(u => u.user_id !== userId));
      }
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
  };

  const handleToggleStatus = async (userId: string, currentStatus: string | null) => {
    const newStatus = currentStatus === 'nlc' ? 'active' : 'nlc';
    const { error } = await supabase.from('profiles').update({ status: newStatus }).eq('user_id', userId);
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else { toast({ title: newStatus === 'nlc' ? 'Account Deactivated' : 'Account Activated' }); fetchData(); }
  };

  const handlePromoteDemote = async (userId: string, currentRole: string | undefined) => {
    const action = currentRole === 'admin' ? 'demote_admin' : currentRole === 'manager' ? 'promote_admin' : 'update_role';
    const newRole = currentRole === 'admin' ? 'manager' : currentRole === 'manager' ? 'admin' : 'manager';
    try { await supabase.functions.invoke('admin-approve-user', { body: { action: action === 'update_role' ? 'update_role' : action, user_id: userId, role: newRole } }); toast({ title: 'Role Updated' }); fetchData(); } catch (err: any) { toast({ title: 'Error', description: err.message, variant: 'destructive' }); }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    const deletedUserId = deleteTarget.user_id;
    // Optimistically remove from UI immediately
    setAllUsers(prev => prev.filter(u => u.user_id !== deletedUserId));
    setPendingUsers(prev => prev.filter(u => u.user_id !== deletedUserId));
    setDeleteTarget(null);
    toast({ title: 'User Deleted' });
    try {
      await supabase.functions.invoke('admin-approve-user', { body: { action: 'delete_user', user_id: deletedUserId } });
      // Background refresh to sync any remaining state
      fetchData();
    } catch (err: any) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
      // Re-fetch to restore accurate state on failure
      fetchData();
    }
  };

  const handleResetPassword = async (email: string, newPassword: string) => {
    try { await supabase.functions.invoke('admin-reset-password', { body: { email, new_password: newPassword } }); toast({ title: 'Password Reset' }); } catch (err: any) { toast({ title: 'Error', description: err.message, variant: 'destructive' }); }
  };

  const openEditModal = (user: UserRow) => {
    setEditUser(user);
    setEditForm({ full_name: user.full_name, email: user.email, phone: user.phone || '', direct_manager: user.direct_manager || '', role: user.role || 'rookie', status: user.status || 'active', team_id: user.team_id || '', experience: user.experience || 'rookie', bootcamp_exempt: false, onboarding_status: user.onboarding_status || 'pending', region: user.region || '', office_name: user.office_name || '' });
  };

  const handleSaveEdit = async () => {
    if (!editUser) return;
    setEditLoading(true);
    const isManagerRole = editForm.role === 'manager' || editForm.role === 'admin' || editForm.role === 'owner';
    const { error } = await supabase.from('profiles').update({
      full_name: editForm.full_name, email: editForm.email, phone: editForm.phone || null, direct_manager: editForm.direct_manager || null,
      status: editForm.status as any, team_id: editForm.team_id || null,
      experience: (isManagerRole ? 'veteran' : 'rookie') as any,
      onboarding_status: editForm.onboarding_status || 'pending',
      region: editForm.region || null, office_name: editForm.office_name || null,
    }).eq('user_id', editUser.user_id);
    if (error) { toast({ title: 'Error', description: error.message, variant: 'destructive' }); setEditLoading(false); return; }
    if (editForm.role !== editUser.role) {
      try { await supabase.functions.invoke('admin-approve-user', { body: { action: 'update_role', user_id: editUser.user_id, role: editForm.role } }); } catch {}
    }
    toast({ title: 'Profile Updated' }); setEditUser(null); setEditLoading(false); fetchData();
  };

  // Team handlers
  const handleCreateTeam = async () => {
    if (!newTeamName.trim()) return;
    const slug = newTeamName.trim().toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    const { error } = await supabase.from('teams').insert({ name: newTeamName.trim(), slug });
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Team Created' }); setNewTeamName(''); fetchData(); }
  };

  const handleAssignLeader = async (teamId: string, leaderId: string | null) => {
    const { error } = await supabase.from('teams').update({ leader_id: leaderId }).eq('id', teamId);
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Team Leader Updated' }); fetchData(); }
  };

  const handleToggleRetired = async (team: TeamRow) => {
    const next = !team.retired;
    const { error } = await (supabase.from('teams') as any).update({ retired: next }).eq('id', team.id);
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else { toast({ title: next ? 'Team retired' : 'Team restored' }); fetchData(); }
  };



  const handleRenameTeam = async () => {
    if (!editTeam || !editTeamName.trim()) return;
    const { error } = await supabase.from('teams').update({ name: editTeamName.trim() }).eq('id', editTeam.id);
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Team Renamed' }); setEditTeam(null); fetchData(); }
  };

  const handleDeleteTeam = async () => {
    if (!deleteTeam) return;
    if (deleteTeam.member_count > 0 && !reassignTeamId) { toast({ title: 'Error', description: 'Reassign members first.', variant: 'destructive' }); return; }
    if (deleteTeam.member_count > 0 && reassignTeamId) {
      await supabase.from('profiles').update({ team_id: reassignTeamId }).eq('team_id', deleteTeam.id);
    }
    const { error } = await supabase.from('teams').delete().eq('id', deleteTeam.id);
    if (error) toast({ title: 'Error', description: error.message, variant: 'destructive' });
    else { toast({ title: 'Team Deleted' }); setDeleteTeam(null); setReassignTeamId(''); fetchData(); }
  };

  const handleToggleSetting = async (key: string) => {
    const newVal = settings[key] === 'true' ? 'false' : 'true';
    setSettingsLoading(true);
    const { error } = await supabase.from('app_settings').upsert({ key, value: newVal }, { onConflict: 'key' });
    if (!error) { setSettings(prev => ({ ...prev, [key]: newVal })); toast({ title: 'Setting Updated' }); }
    setSettingsLoading(false);
  };

  const handleSaveNumberSetting = async (key: string) => {
    const value = String(Math.max(parseInt(settings[key] || '0', 10) || 0, 1));
    setSettingsLoading(true);
    const { error } = await supabase.from('app_settings').upsert({ key, value }, { onConflict: 'key' });
    if (!error) { setSettings(prev => ({ ...prev, [key]: value })); toast({ title: 'Setting Updated' }); }
    setSettingsLoading(false);
  };


  const getTeamName = (teamId: string | null) => teamsSimple.find(t => t.id === teamId)?.name || '-';
  const filteredTeams = teams.filter(t => t.name.toLowerCase().includes(teamSearch.toLowerCase()));

  return (
    <AppLayout>
      <div className="max-w-6xl mx-auto px-4 py-4">
        <PageBackButton to="/app" label="Dashboard" />

        <PageHeader
          title="Admin"
          context="Your system: people, requests and the controls you own"
          className="mb-4"
          action={isAdmin ? (
            <Button size="sm" onClick={() => setCreateOpen(true)} className="gap-1.5 h-9 rounded-xl">
              <UserPlus className="w-3.5 h-3.5" /> Create rep
            </Button>
          ) : undefined}
        />




        <Tabs
          value={activeTab}
          onValueChange={(v) => setSearchParams({ tab: v }, { replace: true })}
          className="w-full"
        >
          {/* Five sections */}
          <div className="overflow-x-auto -mx-4 px-4 mb-3 scrollbar-hide">
            <div className="inline-flex min-w-max items-center gap-1 rounded-xl border border-border/30 bg-card/40 p-1">
              {ADMIN_SECTIONS.map((s) => (
                <button
                  key={s.key}
                  onClick={() => navigate(s.path)}
                  className={cn(
                    'whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition-colors',
                    s.key === section
                      ? 'bg-primary text-primary-foreground'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {s.label}
                  {s.key === 'requests' && adminCounts.total > 0 && (
                    <span className="ml-1 rounded-full bg-destructive px-1.5 py-0.5 text-[9px] font-bold text-destructive-foreground">
                      {adminCounts.total}
                    </span>
                  )}
                </button>
              ))}
            </div>
          </div>

          {/* What this group is for */}
          <p className="mb-3 text-[13px] text-muted-foreground">
            {ADMIN_SECTIONS.find((s) => s.key === section)?.blurb}
          </p>





          {/* Sub-nav inside the group. One lane needs no tab bar. */}
          {sectionTabs.length > 1 && (
            <div className="overflow-x-auto -mx-4 px-4 mb-4 scrollbar-hide">
              <TabsList className="inline-flex min-w-max gap-0.5 bg-transparent p-0 h-auto">
                {sectionTabs.map((t) => (
                  <TabsTrigger
                    key={t.value}
                    value={t.value}
                    className="whitespace-nowrap rounded-lg px-2.5 py-2 text-xs transition-colors data-[state=active]:bg-secondary data-[state=active]:text-foreground"
                  >
                    {t.label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </div>
          )}




          {section === 'people' && (
            <TabsContent value="tiers">
              <AccessTiersPanel />
            </TabsContent>
          )}

          {section === 'people' && (
            <TabsContent value="seats">
              <SeatsPanel />
            </TabsContent>
          )}

          {section === 'people' && isAdmin && (
            <TabsContent value="leadimport">
              <LeadsImportPanel />
            </TabsContent>
          )}

          {section === 'people' && (
            <TabsContent value="restore">
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyRestore />
              </Suspense>
            </TabsContent>
          )}





          {/* ========== PLAYBOOK TAB ========== */}
          {isAdmin && (
            <TabsContent value="playbook">
              <BugSheetEditor />
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyPlaybook />
              </Suspense>
            </TabsContent>
          )}

          {/* ========== DRILLS TAB ========== */}
          {isAdmin && (
            <TabsContent value="drills">
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyDrills />
              </Suspense>
            </TabsContent>
          )}

          {/* ========== FIRST WEEK TAB ========== */}
          {isAdmin && (
            <TabsContent value="firstweek">
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyFirstWeek />
              </Suspense>
            </TabsContent>
          )}



          {/* ========== DAY ONE COURSE TAB ========== */}
          {isAdmin && (
            <TabsContent value="dayone">
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyDayOne />
              </Suspense>
            </TabsContent>
          )}

          {/* ========== ARCHIVED TAB ========== */}
          <TabsContent value="archived">
            <AdminArchivedTab />
          </TabsContent>

          {/* ========== USERS TAB ========== */}
          <TabsContent value="users">
            {loading ? <TableSkeleton columns={8} rows={8} /> : (
              <AdminUsersTab
                users={allUsers.filter(u => !(u as any).archived)}
                managers={managers}
                teams={teamsSimple}
                teamLabels={Object.fromEntries(teamsSimple.map(t => [t.id, groupLabel(t.id)]))}
                isAdmin={isAdmin}
                isSuperAdmin={isSuperAdmin}
                onRefresh={fetchData}
                onEditUser={openEditModal}
                onResetPassword={(email, name) => { setPasswordResetTarget({ email, full_name: name }); setCustomPassword(''); }}
                onToggleStatus={handleToggleStatus}
                onPromoteDemote={handlePromoteDemote}
                onDeleteUser={setDeleteTarget}
                superAdminEmail={SUPER_ADMIN_EMAIL}
              />
            )}
          </TabsContent>

          {section === 'people' && isAdmin && (
            <TabsContent value="connect-managers">
              <ConnectManagersPanel />
            </TabsContent>
          )}

          {/* ========== TEAMS TAB ========== */}
          <TabsContent value="teams">
            <div className="mb-4 space-y-4">
              <AdminVerticalLeadsPanel />
              <AdminRegionsPanel />
            </div>
            {isSuperAdmin && (
              <div className="flex gap-2 mb-4">
                <Input value={newTeamName} onChange={e => setNewTeamName(e.target.value)} placeholder="New group name..." className="bg-card/50 border-border/30 max-w-xs" />
                <Button onClick={handleCreateTeam} disabled={!newTeamName.trim()} className="gap-1"><Plus className="w-4 h-4" /> Create group</Button>
              </div>
            )}
            <div className="relative mb-4">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input value={teamSearch} onChange={e => setTeamSearch(e.target.value)} placeholder="Search managers..." className="pl-9 bg-card/50 border-border/30" />
            </div>
            <div className="border border-border/30 rounded-lg overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border/20 bg-card/30">
                    <th className="text-left px-4 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Manager</th>
                    <th className="text-left px-4 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Team Leader</th>
                    <th className="text-center px-3 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Members</th>
                    <th className="text-center px-3 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Active</th>
                    <th className="text-center px-3 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Summer Ready</th>
                    <th className="text-center px-3 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">NLC</th>
                    {isSuperAdmin && <th className="text-right px-4 py-3 font-semibold text-muted-foreground text-xs uppercase tracking-wider">Actions</th>}
                  </tr>
                </thead>
                <tbody>
                  {filteredTeams.map(team => (
                    <tr key={team.id} className="border-b border-border/10 hover:bg-card/20">
                      <td className="px-4 py-3 font-medium text-foreground flex items-center gap-2"><Users className="w-4 h-4 text-primary/60" />{managers.find(m => m.user_id === team.leader_id)?.full_name ? `${managers.find(m => m.user_id === team.leader_id)?.full_name}'s members` : 'Summit Trinity'}
                        {team.retired && <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-full bg-muted/40 text-muted-foreground">Retired</span>}
                      </td>
                      <td className="px-4 py-3">
                        <Select value={team.leader_id || 'none'} onValueChange={(val) => handleAssignLeader(team.id, val === 'none' ? null : val)}>
                          <SelectTrigger className="w-48 bg-card/50 border-border/30 h-8 text-xs"><SelectValue placeholder="Unassigned" /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">Unassigned</SelectItem>
                            {managers.map(m => <SelectItem key={m.user_id} value={m.user_id}>{m.full_name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </td>
                      <td className="px-3 py-3 text-center text-foreground font-medium">{team.member_count}</td>
                      <td className="px-3 py-3 text-center text-primary font-medium">{team.active_count}</td>
                      <td className="px-3 py-3 text-center text-primary font-medium">{team.summer_ready_count}</td>
                      <td className="px-3 py-3 text-center text-primary font-medium">{team.nlc_count}</td>
                      {isSuperAdmin && (
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => { setEditTeam(team); setEditTeamName(team.name); }} className="p-1.5 rounded text-foreground/40 hover:text-foreground hover:bg-muted/20" title="Rename"><Edit2 className="w-3.5 h-3.5" /></button>
                            <button onClick={() => handleToggleRetired(team)} className="min-h-[36px] px-2 rounded text-[11px] font-semibold text-muted-foreground hover:text-foreground hover:bg-muted/20" title={team.retired ? 'Restore team' : 'Retire team'}>{team.retired ? 'Restore' : 'Retire'}</button>
                            <button onClick={() => { setDeleteTeam(team); setReassignTeamId(''); }} className="p-1.5 rounded text-destructive/60 hover:text-destructive hover:bg-destructive/5" title="Delete"><Trash2 className="w-3.5 h-3.5" /></button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </TabsContent>




          {/* ========== RECRUITING TAB ========== */}
          {isOwner && <TabsContent value="recruiting">
            <Suspense fallback={<TableSkeleton columns={7} rows={8} />}>
              <LazyRecruiting reps={allUsers.map(u => ({ user_id: u.user_id, full_name: u.full_name || u.email || 'Unknown' }))} />
            </Suspense>
          </TabsContent>}



          {section === 'requests' && (
            <TabsContent value="feedback">
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyFeedback />
              </Suspense>
            </TabsContent>
          )}

          {section === 'money' && (
            <TabsContent value="stackchanges">
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyStackChanges />
              </Suspense>
            </TabsContent>
          )}


          {/* ========== DECISIONS LANE ========== */}
          <TabsContent value="queue">
            <div className="space-y-4">
              <AwaitingIndustryPanel />
              <OnboardingTrackerPanel canPlace />
              <TeamLeadApplicationsPanel />
              <AdminQueueTab />

              <button
                onClick={() => setDecidedOpen((o) => !o)}
                className="min-h-11 w-full rounded-xl border border-border/50 px-4 text-left text-[13px] font-semibold text-foreground transition-colors hover:border-primary/50"
              >
                {decidedOpen ? 'Hide decided history' : 'Decided history'}
              </button>

              {decidedOpen && (
                <div className="space-y-6 rounded-xl border border-border/40 bg-card/40 p-3">
          {/* Pending rep approvals, kept wired */}
          <div>
            {loading ? <TableSkeleton columns={3} rows={3} /> : (() => {
              const approvalHistory = allUsers.filter(
                u => !u.archived && (u.approved === true || u.status === 'rejected')
              );
              const displayList = approvalShowHistory ? approvalHistory : pendingUsers;
              const isEmpty = displayList.length === 0;

              return (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-[13px] text-muted-foreground">
                      {approvalShowHistory
                        ? `${approvalHistory.length} decided`
                        : `${pendingUsers.length} waiting`}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="h-11 text-xs"
                      onClick={() => { setApprovalShowHistory(!approvalShowHistory); }}
                    >
                      {approvalShowHistory ? 'Show waiting' : 'Show history'}
                    </Button>
                  </div>

                  {isEmpty ? (
                    <div className="rounded-xl border border-border/40 bg-card/50 px-4 py-12 text-center">
                      <CheckCircle className="mx-auto mb-3 h-8 w-8 text-primary/40" />
                      <p className="text-sm font-medium text-foreground">
                        {approvalShowHistory ? 'No approval history' : 'Nobody waiting'}
                      </p>
                      {!approvalShowHistory && (
                        <p className="mt-1 text-[13px] text-muted-foreground">
                          New reps appear here when they redeem an invite.
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {displayList.map(user => (
                        <div
                          key={user.user_id}
                          className="flex min-w-0 flex-col gap-3 rounded-xl border border-border/40 bg-card/50 p-3 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-foreground">
                              {user.full_name || user.email || 'Unnamed rep'}
                            </p>
                            <p className="mt-0.5 truncate text-[12px] text-muted-foreground">
                              {[
                                user.direct_manager ? `Manager ${user.direct_manager}` : 'No manager assigned',
                                user.created_at ? format(new Date(user.created_at), 'MMM d, yyyy') : null,
                              ].filter(Boolean).join(' · ')}
                            </p>
                          </div>
                          {approvalShowHistory ? (
                            <Badge
                              variant={user.status === 'rejected' ? 'destructive' : 'secondary'}
                              className="w-fit shrink-0 text-[10px] capitalize"
                            >
                              {user.status === 'rejected' ? 'Rejected' : 'Approved'}
                            </Badge>
                          ) : (
                            <div className="flex shrink-0 gap-2">
                              <Button
                                size="sm"
                                className="h-11 gap-1 text-xs"
                                onClick={() => handleApprove(user.user_id)}
                              >
                                <CheckCircle className="h-3.5 w-3.5" /> Approve
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-11 gap-1 text-xs"
                                onClick={() => handleReject(user.user_id)}
                              >
                                <XCircle className="h-3.5 w-3.5" /> Reject
                              </Button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
                  <Suspense fallback={<LoadingList rows={3} />}>
                    <LazyReactivations />
                  </Suspense>
                  {isAdmin && <VerticalRequestsPanel />}
                </div>
              )}
            </div>
          </TabsContent>

          {/* ========== APPLICATIONS LANE ========== */}
          <TabsContent value="applications">
            <div className="space-y-2">
              <ApplicationsPulseLine />
              <AdminApplicationsTab />
            </div>
          </TabsContent>



          {/* ========== MONEY TAB ========== */}
          {isAdmin && (
            <TabsContent value="money">
              <Suspense fallback={<LoadingList rows={5} />}>
                <LazyMoney />
              </Suspense>
            </TabsContent>
          )}



          {/* ========== ASSISTANT TAB ========== */}
          {isAdmin && (
            <TabsContent value="assistant">
              <Suspense fallback={<LoadingList rows={5} />}>
                <LazyAssistant />
              </Suspense>
            </TabsContent>
          )}



          {/* ========== SEASON TAB ========== */}
          <TabsContent value="season">
            <div className="space-y-4">
              <div>
                <h2 className="text-lg font-bold text-foreground">Season mode</h2>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  Off season leads Home with the 2027 re-sign number for staff and training
                  minutes for reps. In season leads with sales. Nothing else on Home moves.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { value: 'in', label: 'In season', desc: 'Home leads with sales' },
                  { value: 'off', label: 'Off season', desc: 'Home leads with re-signs' },
                ].map((opt) => {
                  const current = settings.season_mode === 'in' ? 'in' : 'off';
                  const active = current === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={settingsLoading}
                      onClick={async () => {
                        setSettingsLoading(true);
                        const { error } = await supabase
                          .from('app_settings')
                          .upsert({ key: 'season_mode', value: opt.value }, { onConflict: 'key' });
                        if (!error) {
                          setSettings((prev) => ({ ...prev, season_mode: opt.value }));
                          toast({ title: `Season set to ${opt.label.toLowerCase()}` });
                        }
                        setSettingsLoading(false);
                      }}
                      className={`min-h-[76px] rounded-xl border px-4 py-3 text-left ${
                        active
                          ? 'border-primary bg-primary/10'
                          : 'border-border/30 bg-card/60'
                      }`}
                    >
                      <p className="text-[15px] font-semibold text-foreground">{opt.label}</p>
                      <p className="text-[13px] text-muted-foreground">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>

              <div className="border-t border-border/30 pt-4">
                <h2 className="text-lg font-bold text-foreground">Season dates</h2>
                <p className="mt-1 text-[13px] text-muted-foreground">
                  The start and end of the selling season. Dates only, no behavior attached.
                </p>
                <div className="mt-3 grid grid-cols-2 gap-3">
                  {([
                    ['season_start_date', 'Starts'],
                    ['season_end_date', 'Ends'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="block">
                      <span className="micro-label">{label}</span>
                      <input
                        type="date"
                        value={settings[key] ?? ''}
                        onChange={(e) => setSettings((prev) => ({ ...prev, [key]: e.target.value }))}
                        className="mt-1 min-h-11 w-full rounded-xl border border-border/30 bg-card/60 px-3 text-[15px] text-foreground"
                      />
                    </label>
                  ))}
                </div>
                <Button
                  variant="outline"
                  className="mt-3 min-h-11"
                  disabled={settingsLoading}
                  onClick={async () => {
                    setSettingsLoading(true);
                    const { error } = await supabase.from('app_settings').upsert(
                      [
                        { key: 'season_start_date', value: (settings.season_start_date ?? '').trim() },
                        { key: 'season_end_date', value: (settings.season_end_date ?? '').trim() },
                      ],
                      { onConflict: 'key' }
                    );
                    toast(
                      error
                        ? { title: 'Could not save', description: error.message, variant: 'destructive' }
                        : { title: 'Season dates saved' }
                    );
                    setSettingsLoading(false);
                  }}
                >
                  Save dates
                </Button>
              </div>
            </div>
          </TabsContent>


          {/* ========== SYSTEM TAB ========== */}

          {isSuperAdmin && (
            <TabsContent value="system">
              <div className="space-y-6">
                <div>
                  <h2 className="text-lg font-bold text-foreground mb-4 flex items-center gap-2"><Settings className="w-5 h-5 text-primary" /> Global Settings</h2>
                  <div className="border border-border/30 rounded-lg divide-y divide-border/10">
                    {[
                      { key: 'bootcamp_required', label: 'Summer Checklist Required', desc: 'Require rookies to complete Summer Checklist before app access' },
                      { key: 'bootcamp_skip_allowed', label: 'Allow Checklist Skip', desc: 'Show a "Skip for Now" button' },
                      { key: 'approval_required', label: 'Approval Required', desc: 'Require admin approval for new sign-ups' },
                      { key: 'public_signups', label: 'Public Sign-Ups', desc: 'Allow new users to sign up from login page' },
                      { key: 'maintenance_mode', label: 'Maintenance Mode', desc: 'Disable app for all non-admin users' },
                      { key: 'demo_mode', label: 'Demo Mode', desc: 'Mask sensitive data for presentations' },
                      { key: 'leads_cycling_enabled', label: 'Lead Cycling', desc: 'Move designated leads to the next manager when they sit without activity' },
                    ].map(item => (
                      <div key={item.key} className="flex items-center justify-between px-4 py-4">
                        <div><p className="text-sm font-medium text-foreground">{item.label}</p><p className="text-xs text-muted-foreground">{item.desc}</p></div>
                        <Switch checked={settings[item.key] === 'true'} onCheckedChange={() => handleToggleSetting(item.key)} disabled={settingsLoading} />
                      </div>
                    ))}
                  </div>
                  <div className="mt-4 border border-border/30 rounded-lg divide-y divide-border/10">
                    {[
                      { key: 'leads_cycle_days_default', label: 'Default Cycle Days', desc: 'Days a designated lead may sit without activity' },
                      { key: 'leads_max_open_per_manager', label: 'Open Leads Per Manager', desc: 'A manager at this many open leads is skipped when cycling' },
                    ].map(item => (
                      <div key={item.key} className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
                        <div className="min-w-0"><p className="text-sm font-medium text-foreground">{item.label}</p><p className="text-xs text-muted-foreground">{item.desc}</p></div>
                        <div className="flex items-center gap-2">
                          <Input
                            value={settings[item.key] ?? ''}
                            inputMode="numeric"
                            onChange={e => setSettings(prev => ({ ...prev, [item.key]: e.target.value.replace(/[^0-9]/g, '') }))}
                            className="h-10 w-20 text-sm"
                          />
                          <Button variant="outline" className="min-h-10" disabled={settingsLoading} onClick={() => handleSaveNumberSetting(item.key)}>Save</Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h2 className="text-lg font-bold text-foreground mb-4">Admin Utilities</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Button variant="outline" className="justify-start gap-2 border-border/30 text-foreground/70 hover:text-foreground" onClick={() => {
                      const csv = `Name,Email,Role,Status,Pipeline,Team,Manager\n${allUsers.map(r => `${r.full_name},${r.email},${r.role},${r.status},${r.onboarding_status || 'pending'},${getTeamName(r.team_id)},${r.direct_manager || ''}`).join('\n')}`;
                      const blob = new Blob([csv], { type: 'text/csv' });
                      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'users-export.csv'; a.click();
                      toast({ title: 'Users Exported' });
                    }}>Export Users (CSV)</Button>
                  </div>
                </div>
              </div>
            </TabsContent>
          )}

          {/* ========== AUDIT TAB ========== */}
          <TabsContent value="audit">
            <Suspense fallback={<LoadingList rows={4} />}>
              <LazyAuditPanel />
            </Suspense>
          </TabsContent>

          {/* ========== INDUSTRIES TAB ========== */}
          <TabsContent value="industries">
            <Suspense fallback={<LoadingList rows={4} />}>
              <LazyIndustries />
            </Suspense>
          </TabsContent>



          {/* ========== FIBER HUB TAB ========== */}
          {isAdmin && (
            <TabsContent value="fiberhub">
              <Suspense fallback={<LoadingList rows={4} />}>
                <LazyFiberHub />
              </Suspense>
            </TabsContent>
          )}

          {/* ========== THEMES TAB ========== */}
          <TabsContent value="themes">
            <Suspense fallback={<LoadingList rows={3} />}>
              <LazyThemes />
            </Suspense>
          </TabsContent>

          {/* ========== EXPORT TAB ========== */}
          {isAdmin && (
            <TabsContent value="export">
              <Suspense fallback={<TableSkeleton columns={2} rows={3} />}>
                <LazyExport />
              </Suspense>
            </TabsContent>
          )}

        </Tabs>

        {/* Modals */}
        <CreateRepModal open={createOpen} onOpenChange={setCreateOpen} managers={managers} teams={teamsSimple.map(t => ({ ...t, name: groupLabel(t.id) }))} onSuccess={fetchData} />

        {/* Edit User Modal */}
        <Dialog open={!!editUser} onOpenChange={(open) => !open && setEditUser(null)}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Edit Profile - {editUser?.full_name}</DialogTitle></DialogHeader>
            <div className="space-y-3 mt-2 max-h-[70vh] overflow-y-auto pr-1">
              <div><label className="block text-sm font-medium text-foreground mb-1">Full Name</label><Input value={editForm.full_name} onChange={e => setEditForm(f => ({ ...f, full_name: e.target.value }))} /></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Email</label><Input value={editForm.email} onChange={e => setEditForm(f => ({ ...f, email: e.target.value }))} /></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Phone</label><Input value={editForm.phone} onChange={e => setEditForm(f => ({ ...f, phone: e.target.value }))} /></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Assigned Manager</label>
                <select className="input-field w-full" value={editForm.direct_manager} onChange={e => setEditForm(f => ({ ...f, direct_manager: e.target.value }))}><option value="">None</option>{managers.map(m => <option key={m.user_id} value={m.full_name}>{m.full_name}</option>)}</select></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Role</label>
                <select className="input-field w-full" value={editForm.role} onChange={e => { const r = e.target.value; setEditForm(f => ({ ...f, role: r, experience: r === 'manager' || r === 'admin' || r === 'owner' ? 'veteran' : 'rookie' })); }}><option value="rookie">Rookie</option><option value="manager">Manager</option><option value="admin">Admin</option></select></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Status</label>
                <select className="input-field w-full" value={editForm.status} onChange={e => setEditForm(f => ({ ...f, status: e.target.value }))}><option value="active">Active</option><option value="nlc">Disabled (NLC)</option></select></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Progress Status</label>
                <select className="input-field w-full" value={editForm.onboarding_status} onChange={e => setEditForm(f => ({ ...f, onboarding_status: e.target.value }))}>
                  <option value="pending">Prospect Added</option>
                  <option value="contract_signed">Paperwork signed</option>
                  <option value="info_added">Info Added</option>
                  <option value="onboarded">Onboarded</option>
                  <option value="summer_ready">Summer Ready</option>
                </select></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Region</label>
                <Input value={editForm.region} onChange={e => setEditForm(f => ({ ...f, region: e.target.value }))} placeholder="e.g. Phoenix, Boston" /></div>
              <div><label className="block text-sm font-medium text-foreground mb-1">Office</label>
                <Input value={editForm.office_name} onChange={e => setEditForm(f => ({ ...f, office_name: e.target.value }))} placeholder="Office name" /></div>
              <div className="flex justify-end gap-2 pt-2">
                <Button variant="outline" onClick={() => setEditUser(null)}>Cancel</Button>
                <Button onClick={handleSaveEdit} disabled={editLoading}>{editLoading ? 'Saving...' : 'Save Changes'}</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Change Password */}
        <Dialog open={!!passwordResetTarget} onOpenChange={(open) => !open && setPasswordResetTarget(null)}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Change Password</DialogTitle></DialogHeader>
            <p className="text-sm text-muted-foreground">Set a new password for <strong>{passwordResetTarget?.full_name}</strong></p>
            <div className="space-y-4 mt-2">
              <Input type="password" placeholder="New password (min 6 characters)" value={customPassword} onChange={e => setCustomPassword(e.target.value)} onKeyDown={e => e.key === 'Enter' && customPassword.length >= 6 && handleResetPassword(passwordResetTarget!.email, customPassword) && setPasswordResetTarget(null)} />
              <div className="flex justify-end gap-2">
                <Button variant="outline" onClick={() => setPasswordResetTarget(null)}>Cancel</Button>
                <Button onClick={async () => { await handleResetPassword(passwordResetTarget!.email, customPassword); setPasswordResetTarget(null); setCustomPassword(''); }} disabled={customPassword.length < 6}>Set Password</Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete User */}
        <AlertDialog open={!!deleteTarget} onOpenChange={(open) => !open && setDeleteTarget(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Permanently Delete User?</AlertDialogTitle>
              <AlertDialogDescription asChild>
                <div className="space-y-2 text-sm text-muted-foreground">
                  <p>Are you sure you want to permanently delete <strong className="text-foreground">{deleteTarget?.full_name}</strong>?</p>
                  <p>Consider marking them as <strong className="text-foreground">'Inactive'</strong> instead.</p>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="flex-col sm:flex-row gap-2">
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={() => { if (deleteTarget) { handleToggleStatus(deleteTarget.user_id, deleteTarget.status === 'nlc' ? 'nlc' : 'active'); setDeleteTarget(null); } }} className="bg-amber-600 text-white hover:bg-amber-700">Mark Inactive</AlertDialogAction>
              <AlertDialogAction onClick={handleDeleteUser} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Permanently Delete</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Rename Team */}
        <Dialog open={!!editTeam} onOpenChange={(open) => !open && setEditTeam(null)}>
          <DialogContent className="bg-card border-border">
            <DialogHeader><DialogTitle>Rename Team</DialogTitle></DialogHeader>
            <div className="space-y-4 mt-2">
              <Input value={editTeamName} onChange={e => setEditTeamName(e.target.value)} />
              <div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setEditTeam(null)}>Cancel</Button><Button onClick={handleRenameTeam}>Save</Button></div>
            </div>
          </DialogContent>
        </Dialog>

        {/* Delete Team */}
        <AlertDialog open={!!deleteTeam} onOpenChange={(open) => !open && setDeleteTeam(null)}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Delete {deleteTeam ? groupLabel(deleteTeam.id) : 'group'}?</AlertDialogTitle>
              <AlertDialogDescription>
                {deleteTeam && deleteTeam.member_count > 0 ? (
                  <>This team has {deleteTeam.member_count} member(s). Reassign them first:<br />
                    <select className="input-field w-full mt-2" value={reassignTeamId} onChange={e => setReassignTeamId(e.target.value)}>
                      <option value="">Select a manager's group to reassign to...</option>
                      {teamsSimple.filter(t => t.id !== deleteTeam?.id).map(t => <option key={t.id} value={t.id}>{groupLabel(t.id)}</option>)}
                    </select>
                  </>
                ) : 'This will permanently delete this team.'}
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancel</AlertDialogCancel>
              <AlertDialogAction onClick={handleDeleteTeam} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete Team</AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </AppLayout>
  );
}
