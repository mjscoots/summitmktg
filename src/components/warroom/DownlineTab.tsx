import { useState, useEffect, useMemo } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { SummitLoader } from '@/components/shared/SummitLoader';
import { MemberProfileModal } from '@/components/team/MemberProfileModal';
import { Progress } from '@/components/ui/progress';
import { getTeamColor } from '@/lib/teamColors';
import { getReachableRookieTrainingItems, getCompletedTrainingCounts } from '@/lib/trainingProgressCalc';
import { useDownline } from '@/hooks/useDownline';
import { cn } from '@/lib/utils';
import { ArrowUp, ArrowDown, AlertTriangle, Copy, Check, UserX } from 'lucide-react';
import { toast } from 'sonner';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { getDisplayName, type TeamMember } from '@/lib/hierarchyUtils';
import { isFirstYearRep } from '@/lib/trainingAccess';
import { stuckByUser, type ChapterCheckRow, type StuckSummary } from '@/lib/pitchStuck';

const CHECKS_PAGE = 1000;

interface TeamMemberRow {
  user_id: string;
  full_name: string;
  last_active_at: string | null;
  trainingPct: number;
  checklistDone: boolean;
  teamName: string | null;
  pillarSlug: string | null;
  /** Where a first-year rep is in Learn Your Pitch. Null for everyone else, and when the checks could not be read. */
  pitch: StuckSummary | null;
}

function getDaysInactive(lastActiveAt: string | null): number {
  if (!lastActiveAt) return 999;
  return Math.floor((Date.now() - new Date(lastActiveAt).getTime()) / 86400000);
}

export function DownlineTab({ managerName, userId }: { managerName: string; userId: string }) {
  const { downline, isLoading: downlineLoading } = useDownline(userId, managerName);
  const [members, setMembers] = useState<TeamMemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [sortKey, setSortKey] = useState<'name' | 'training' | 'checklist' | 'activity'>('training');
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedMember, setSelectedMember] = useState<TeamMember | null>(null);
  const [copied, setCopied] = useState(false);
  const [nlcConfirm, setNlcConfirm] = useState<{ open: boolean; member: TeamMemberRow | null }>({ open: false, member: null });
  const [isMarkingNlc, setIsMarkingNlc] = useState(false);

  useEffect(() => {
    if (downlineLoading) return;
    const reps = downline.filter(m => m.role !== 'manager' && m.role !== 'admin' && m.status !== 'nlc');
    const repIds = reps.map(r => r.user_id);
    if (repIds.length === 0) { setMembers([]); setLoading(false); return; }

    const fetchData = async () => {
      const { data: profiles } = await supabase.from('profiles').select('user_id, full_name, last_active_at, team_id, pillar_slug, experience').in('user_id', repIds);
      const profileMap = new Map((profiles || []).map(p => [p.user_id, p]));

      const teamIds = [...new Set((profiles || []).map(p => p.team_id).filter(Boolean))] as string[];
      const { data: teamsData } = teamIds.length > 0 ? await supabase.from('teams').select('id, name').in('id', teamIds) : { data: [] };
      const teamMap = new Map((teamsData || []).map(t => [t.id, t.name]));

      const items = await getReachableRookieTrainingItems();
      const completedCounts = await getCompletedTrainingCounts(repIds, items);

      const { data: bp } = await supabase.from('bootcamp_progress').select('user_id, bootcamp_completed').in('user_id', repIds);
      const checkMap = new Map((bp || []).map(b => [b.user_id, b.bootcamp_completed]));

      // Video checks of the first-year reps, newest first, read in pages so none are cut off. Read only.
      const roleOf = new Map(reps.map(r => [r.user_id, r.role]));
      const firstYearIds = repIds.filter(uid => isFirstYearRep(roleOf.get(uid), profileMap.get(uid)?.experience));
      const checkRows: ChapterCheckRow[] = [];
      let checksRead = firstYearIds.length > 0;
      for (let from = 0; checksRead; from += CHECKS_PAGE) {
        const { data, error } = await supabase
          .from('pitch_chapter_checks')
          .select('user_id, chapter, score, passed, missed, created_at')
          .in('user_id', firstYearIds)
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .range(from, from + CHECKS_PAGE - 1);
        if (error) { checksRead = false; checkRows.length = 0; break; }
        checkRows.push(...(data ?? []));
        if ((data ?? []).length < CHECKS_PAGE) break;
      }
      const pitchMap = checksRead ? stuckByUser(checkRows, firstYearIds) : new Map<string, StuckSummary>();

      const rows: TeamMemberRow[] = repIds.map(uid => {
        const p = profileMap.get(uid);
        return {
          user_id: uid,
          full_name: p?.full_name || 'Unknown',
          last_active_at: p?.last_active_at || null,
          trainingPct: items.totalCount > 0 ? Math.round(((completedCounts.get(uid) || 0) / items.totalCount) * 100) : 0,
          checklistDone: checkMap.get(uid) || false,
          teamName: p?.team_id ? teamMap.get(p.team_id) || null : null,
          pillarSlug: p?.pillar_slug || null,
          pitch: pitchMap.get(uid) ?? null,
        };
      });

      setMembers(rows);
      setLoading(false);
    };
    fetchData();
  }, [downline, downlineLoading]);

  const handleSort = (key: typeof sortKey) => {
    if (sortKey === key) setSortAsc(!sortAsc);
    else { setSortKey(key); setSortAsc(false); }
  };

  const sorted = useMemo(() => [...members].sort((a, b) => {
    let cmp = 0;
    if (sortKey === 'name') cmp = a.full_name.localeCompare(b.full_name);
    else if (sortKey === 'training') cmp = b.trainingPct - a.trainingPct;
    else if (sortKey === 'checklist') cmp = (b.checklistDone ? 1 : 0) - (a.checklistDone ? 1 : 0);
    else if (sortKey === 'activity') cmp = (new Date(b.last_active_at || 0).getTime()) - (new Date(a.last_active_at || 0).getTime());
    return sortAsc ? -cmp : cmp;
  }), [members, sortKey, sortAsc]);

  const headers: { key: typeof sortKey; label: string }[] = [
    { key: 'name', label: 'Name' },
    { key: 'training', label: 'Training %' },
    { key: 'checklist', label: 'Checklist' },
    { key: 'activity', label: 'Last Active' },
  ];

  if (loading || downlineLoading) return <SummitLoader label="Loading downline..." />;

  const toTeamMember = (row: TeamMemberRow): TeamMember => ({
    id: row.user_id, user_id: row.user_id, full_name: row.full_name, email: '', status: null, experience: null, direct_manager: null, last_active_at: row.last_active_at,
  });

  const inactiveRookies = members.filter(m => getDaysInactive(m.last_active_at) >= 3);

  const handleCopyInactive = () => {
    const byTeam = new Map<string, typeof inactiveRookies>();
    for (const m of inactiveRookies) {
      const team = m.teamName || 'No Team';
      if (!byTeam.has(team)) byTeam.set(team, []);
      byTeam.get(team)!.push(m);
    }
    const sortedTeams = [...byTeam.entries()].sort(([a], [b]) => a.localeCompare(b));
    const lines: string[] = [`Inactive Rookies (3+ days) - ${new Date().toLocaleDateString()}`, ''];
    for (const [team, reps] of sortedTeams) {
      lines.push(team);
      for (const r of reps.sort((a, b) => a.full_name.localeCompare(b.full_name))) {
        const days = getDaysInactive(r.last_active_at);
        lines.push(`  • ${r.full_name} - ${days === 999 ? 'Never active' : `${days} days`}`);
      }
      lines.push('');
    }
    navigator.clipboard.writeText(lines.join('\n'));
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleMarkNlc = async () => {
    if (!nlcConfirm.member) return;
    setIsMarkingNlc(true);
    try {
      const { error } = await supabase
        .from('profiles')
        .update({ status: 'nlc', updated_at: new Date().toISOString() })
        .eq('user_id', nlcConfirm.member.user_id);
      if (error) throw error;
      toast.success(`${getDisplayName(nlcConfirm.member.full_name)} marked as NLC`);
      setMembers(prev => prev.filter(m => m.user_id !== nlcConfirm.member!.user_id));
    } catch (err) {
      console.error('NLC error:', err);
      toast.error('Failed to update status');
    } finally {
      setIsMarkingNlc(false);
      setNlcConfirm({ open: false, member: null });
    }
  };

  return (
    <>
      {inactiveRookies.length > 0 && (
        <div className="flex justify-end mb-3">
          <button onClick={handleCopyInactive} className={cn("flex items-center gap-1.5 text-xs font-medium px-3 py-1.5 rounded-lg border transition-all", copied ? "bg-success/10 border-success/30 text-success" : "bg-destructive/10 border-destructive/30 text-destructive hover:bg-destructive/20")}>
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : `Copy Inactive (${inactiveRookies.length})`}
          </button>
        </div>
      )}
      <div className="bg-card rounded-xl border border-border/50 overflow-x-auto">
        <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-4 py-2.5 border-b border-border/30 bg-muted/30 min-w-[560px]">
          {headers.map(h => (
            <button key={h.key} onClick={() => handleSort(h.key)} className={cn("text-[10px] font-bold uppercase tracking-wider text-left transition-colors flex items-center gap-1", sortKey === h.key ? "text-primary" : "text-muted-foreground hover:text-foreground")}>
              {h.label}
              {sortKey === h.key && (sortAsc ? <ArrowUp className="w-2.5 h-2.5" /> : <ArrowDown className="w-2.5 h-2.5" />)}
            </button>
          ))}
          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground text-right">Action</span>
        </div>
        {sorted.length === 0 ? (
          <p className="text-sm text-muted-foreground text-center py-8">No reps found</p>
        ) : sorted.map(m => {
          const daysInactive = getDaysInactive(m.last_active_at);
          const isInactive3Plus = daysInactive >= 3;
          const teamColor = getTeamColor(m.teamName);
          return (
            <div key={m.user_id} className={cn("border-b border-border/10 min-w-[560px]", isInactive3Plus && "bg-destructive/5 border-l-2 border-l-destructive/40")}>
            <div className="grid grid-cols-[1fr_auto_auto_auto_auto] gap-2 px-4 py-2.5 hover:bg-muted/20 transition-colors items-center">
              <button onClick={() => setSelectedMember(toTeamMember(m))} className={cn("text-sm font-bold hover:underline truncate text-left", teamColor.text)}>{getDisplayName(m.full_name)}</button>
              <div className="flex items-center gap-2 min-w-[100px]">
                <Progress value={m.trainingPct} className="h-1.5 flex-1 bg-muted max-w-[80px]" />
                <span className={cn("text-xs font-bold tabular-nums", m.trainingPct >= 75 ? "text-success" : m.trainingPct >= 50 ? "text-warning" : "text-destructive")}>{m.trainingPct}%</span>
              </div>
              <span className={cn("text-xs font-semibold min-w-[70px]", m.checklistDone ? "text-success" : "text-destructive")}>{m.checklistDone ? 'Done' : 'Incomplete'}</span>
              <span className={cn("text-[11px] min-w-[80px]", isInactive3Plus ? "text-destructive font-semibold" : "text-muted-foreground")}>
                {m.last_active_at ? (() => {
                  if (daysInactive === 0) return 'Today';
                  if (daysInactive === 1) return 'Yesterday';
                  return `${daysInactive}d ago`;
                })() : 'Never'}
                {isInactive3Plus && <AlertTriangle className="w-3 h-3 inline ml-1 text-destructive" />}
              </span>
              <button
                onClick={(e) => { e.stopPropagation(); setNlcConfirm({ open: true, member: m }); }}
                className="flex items-center gap-1 text-[10px] font-semibold px-2 py-1 rounded-md bg-destructive/10 text-destructive hover:bg-destructive/20 transition-colors"
                title="Mark as No Longer Coming"
              >
                <UserX className="w-3 h-3" />
                NLC
              </button>
            </div>
            {m.pitch && (
              // Where a first-year rep is stuck in Learn Your Pitch. Read only: a manager cannot pass a rep.
              <div data-pitch-status={m.user_id} className="sticky left-0 max-w-[calc(100vw-2.5rem)] px-4 pb-3 text-xs text-muted-foreground">
                <p className="flex flex-wrap gap-x-3 gap-y-0.5">
                  <span>Pitch section: <span className="font-semibold text-foreground">{m.pitch.section}</span></span>
                  {!m.pitch.complete && (
                    <>
                      <span>Attempts: <span className="font-semibold tabular-nums text-foreground">{m.pitch.attempts}</span></span>
                      <span>Last score: <span className="font-semibold tabular-nums text-foreground">{m.pitch.lastScore ?? '—'}</span></span>
                    </>
                  )}
                </p>
                {m.pitch.missed.length > 0 && (
                  <div className="mt-1.5">
                    <p className="font-semibold text-foreground">Missed on the last try</p>
                    <ul className="mt-0.5 list-disc space-y-0.5 pl-4">
                      {m.pitch.missed.map((item, index) => <li key={index} className="break-words">{item}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            )}
            </div>
          );
        })}
      </div>
      <MemberProfileModal member={selectedMember} open={!!selectedMember} onClose={() => setSelectedMember(null)} roster={[]} />

      {/* NLC Confirmation Dialog */}
      <AlertDialog open={nlcConfirm.open} onOpenChange={(open) => !open && setNlcConfirm({ open: false, member: null })}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2">
              <UserX className="w-5 h-5 text-destructive" />
              Mark as No Longer Coming?
            </AlertDialogTitle>
            <AlertDialogDescription>
              <strong>{nlcConfirm.member ? getDisplayName(nlcConfirm.member.full_name) : ''}</strong> will be removed from all team stats, leaderboards, and operational views. They will only appear in the Pillar area.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isMarkingNlc}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleMarkNlc}
              disabled={isMarkingNlc}
              className="bg-destructive hover:bg-destructive/90"
            >
              {isMarkingNlc ? 'Updating...' : 'Confirm NLC'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
