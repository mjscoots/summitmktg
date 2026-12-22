import { azWeekStart } from '@/lib/pointsSeason';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AppLayout } from '@/components/layout/AppLayout';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { createTasksFromRookieForm, createTasksFromManagerForm } from '@/hooks/usePriorityTasks';
import { ActionItemsField } from '@/components/shared/ActionItemsField';
import { PrepForm } from '@/components/one-on-one-prep/PrepForm';
import { ManagerPrepForm, ManagerPrepFormData, initialManagerPrepFormData } from '@/components/one-on-one-prep/ManagerPrepForm';
import { WeekContextCard } from '@/components/one-on-one-prep/WeekContextCard';
import { RepFactsCard } from '@/components/one-on-one-prep/RepFactsCard';
import { PrepRosterView } from '@/components/one-on-one-prep/PrepRosterView';
import { usePrepRoster, PrepRosterPerson, nextYearLabel } from '@/hooks/usePrepRoster';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { ChevronDown, X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { PageHeader } from '@/components/layout/PageHeader';
import type { PrepRep } from '@/hooks/useOneOnOnePrep';

export interface PrepFormData {
  week_description: string;
  big_win: string;
  completed_challenge: string;
  upcoming_activities: string;
  pitch_work_needed: string;
  weekly_mission: string;
  commitment: string;
  focus_area: string;
}

const initialFormData: PrepFormData = {
  week_description: '',
  big_win: '',
  completed_challenge: '',
  upcoming_activities: '',
  pitch_work_needed: '',
  weekly_mission: '',
  commitment: '',
  focus_area: '',
};

export default function OneOnOnePrepPage() {
  const { user, profile } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const mode = (searchParams.get('mode') === 'manager' ? 'manager' : 'rookie') as 'rookie' | 'manager';
  const setMode = (next: 'rookie' | 'manager') => {
    // The two forms log different people, so a picked rep does not carry across.
    setPerson(null);
    setSearchParams((previous) => {
      const params = new URLSearchParams(previous);
      params.set('mode', next);
      return params;
    }, { replace: true });
  };
  const [pickerOpen, setPickerOpen] = useState(false);

  const { groups, total, loggedIds, owedCount, loading, search, setSearch, markLogged, refresh } = usePrepRoster(mode);

  const [person, setPerson] = useState<PrepRosterPerson | null>(null);
  const [formData, setFormData] = useState<PrepFormData>(initialFormData);
  const [mgrFormData, setMgrFormData] = useState<ManagerPrepFormData>(initialManagerPrepFormData);
  const [submitting, setSubmitting] = useState(false);

  // Picking a rep only says who the save is for; whatever is already typed stays.
  const openPerson = (p: PrepRosterPerson) => {
    setPerson(p);
    setPickerOpen(false);
  };

  const formRep = person
    ? ({ user_id: person.user_id, full_name: person.full_name, team_name: person.team_name } as PrepRep)
    : null;

  const handleSubmitRookie = async () => {
    if (!user?.id || !person || !profile) return;
    const required = ['week_description', 'big_win', 'completed_challenge', 'upcoming_activities', 'pitch_work_needed', 'weekly_mission'] as const;
    for (const field of required) {
      if (!formData[field].trim()) {
        toast.error('Please fill out all fields');
        return;
      }
    }
    setSubmitting(true);
    try {
      const { data: submission, error } = await supabase
        .from('weekly_one_on_ones_rookie')
        .insert({
          rookie_name: person.full_name,
          rookie_user_id: person.user_id,
          manager_name: profile.full_name,
          team: person.team_name || '',
          week_description: formData.week_description,
          big_win: formData.big_win,
          completed_challenge: formData.completed_challenge,
          upcoming_activities: formData.upcoming_activities,
          pitch_work_needed: formData.pitch_work_needed,
          weekly_mission: formData.weekly_mission,
          commitment: formData.commitment.trim() || null,
          focus_area: formData.focus_area || null,
          submitted_by: user.id,
          submitted_at: new Date().toISOString(),
        })
        .select('id')
        .single();
      if (error) throw error;

      await createTasksFromRookieForm(
        person.user_id, submission.id, user.id,
        formData.pitch_work_needed, formData.weekly_mission
      );
      try {
        // 50 points, once per person per week (Monday, Arizona time); the server checks the caller is a manager.
        await (supabase as any).rpc('award_one_on_one_points', { _user_id: person.user_id, _week_start: azWeekStart() });
      } catch {}

      markLogged(person.user_id);
      toast.success(`1:1 saved for ${person.full_name}`);
      setFormData(initialFormData);
      setPerson(null);
      void refresh();
    } catch (err) {
      console.error('Error submitting 1:1:', err);
      toast.error('Failed to save. Your form data is preserved, try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitManager = async () => {
    if (!user?.id || !person || !profile) return;
    const required = ['rep_relationship', 'obstacles_encountered', 'obstacles_review', 'completed_mission', 'weekly_mission', 'recruit_goal', 'gethawx_review', 'training_progress_check', 'interview_forms_check', 'upcoming_events', 'manager_improvement'] as const;
    for (const field of required) {
      if (!mgrFormData[field].trim()) {
        toast.error('Please fill out all fields');
        return;
      }
    }
    setSubmitting(true);
    try {
      const { data: submission, error } = await supabase
        .from('weekly_one_on_ones_manager')
        .insert({
          manager_name: person.full_name,
          manager_user_id: person.user_id,
          interviewer_name: profile.full_name,
          team: person.team_name || '',
          rep_relationship: mgrFormData.rep_relationship,
          obstacles_encountered: mgrFormData.obstacles_encountered,
          obstacles_review: mgrFormData.obstacles_review,
          completed_mission: mgrFormData.completed_mission,
          weekly_mission: mgrFormData.weekly_mission,
          recruit_goal: mgrFormData.recruit_goal,
          gethawx_review: mgrFormData.gethawx_review,
          training_progress_check: mgrFormData.training_progress_check,
          interview_forms_check: mgrFormData.interview_forms_check,
          upcoming_events: mgrFormData.upcoming_events,
          team_development: mgrFormData.team_development,
          system_utilization_rating: mgrFormData.system_utilization_rating,
          manager_improvement: mgrFormData.manager_improvement,
          commitment: mgrFormData.commitment.trim() || null,
          focus_area: mgrFormData.focus_area || null,
          submitted_by: user.id,
          submitted_at: new Date().toISOString(),
        })
        .select('id')
        .single();
      if (error) throw error;

      await createTasksFromManagerForm(
        person.user_id, submission.id, user.id,
        mgrFormData.weekly_mission, mgrFormData.recruit_goal
      );
      try {
        // 50 points, once per person per week (Monday, Arizona time); the server checks the caller is a manager.
        await (supabase as any).rpc('award_one_on_one_points', { _user_id: person.user_id, _week_start: azWeekStart() });
      } catch {}

      markLogged(person.user_id);
      toast.success(`Manager 1:1 saved for ${person.full_name}`);
      setMgrFormData(initialManagerPrepFormData);
      setPerson(null);
      void refresh();
    } catch (err) {
      console.error('Error submitting manager 1:1:', err);
      toast.error('Failed to save. Your form data is preserved, try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const pickLabel = mode === 'manager' ? 'manager' : 'rep';

  return (
    <AppLayout>
      <div className="mx-auto max-w-3xl px-4 py-6 pb-28">
        <PageBackButton to="/app/manage?section=weekly-1on1s" label="Manage" />
        <PageHeader
          title={mode === 'manager' ? 'Manager 1-on-1' : 'Rookie Manager 1-on-1'}
          context="Read every question right away. Pick someone only if you want to save it."
          className="mb-5 mt-2"
        />

        {/* Which form */}
        <div role="tablist" aria-label="Which 1-on-1" className="mb-5 grid grid-cols-2 gap-1 rounded-xl border border-border bg-card p-1">
          {([
            { key: 'rookie', label: 'Rookie Manager 1-on-1' },
            { key: 'manager', label: 'Manager 1-on-1' },
          ] as const).map((tab) => (
            <button
              key={tab.key}
              role="tab"
              aria-selected={mode === tab.key}
              onClick={() => { if (mode !== tab.key) setMode(tab.key); }}
              className={cn(
                'min-h-11 rounded-lg px-2 text-[13px] font-semibold transition-colors',
                mode === tab.key ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Optional: who this is saved for */}
        <Collapsible open={pickerOpen} onOpenChange={setPickerOpen} className="mb-5 rounded-xl border border-border bg-card">
          <div className="flex min-h-[52px] items-center gap-2 px-4">
            <CollapsibleTrigger className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-left">
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold text-foreground">Log for a {pickLabel} (optional)</span>
                <span className="block truncate text-[12px] text-muted-foreground">
                  {person
                    ? `Saving for ${person.full_name}`
                    : total > 0
                      ? `${owedCount} of ${total} not logged this week`
                      : 'Nobody picked. The form below is still yours to read.'}
                </span>
              </span>
              <ChevronDown className={cn('h-4 w-4 shrink-0 text-muted-foreground transition-transform', pickerOpen && 'rotate-180')} />
            </CollapsibleTrigger>
            {person && (
              <button
                type="button"
                onClick={() => setPerson(null)}
                aria-label={`Clear ${person.full_name}`}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
          <CollapsibleContent>
            <div className="border-t border-border p-4">
              <PrepRosterView
                groups={groups}
                loggedIds={loggedIds}
                loading={loading}
                search={search}
                setSearch={setSearch}
                onSelect={openPerson}
              />
            </div>
          </CollapsibleContent>
        </Collapsible>

        {person && (
          <div className="mb-5">
            <p className="mb-3 text-[12px] text-muted-foreground">
              {person.is_vet ? 'Vet' : 'Rookie'} · {nextYearLabel(person.rep_year)} for 2027
              {person.team_name ? ` · ${person.team_name}` : ''}
            </p>
            <RepFactsCard userId={person.user_id} mode={mode} />
            <div className="h-3" />
            <WeekContextCard userId={person.user_id} />
          </div>
        )}

        {/* The full form, readable with nobody picked */}
        <div className="rounded-xl border border-border bg-card">
          {mode === 'manager' ? (
            <ManagerPrepForm
              rep={formRep}
              formData={mgrFormData}
              setFormData={setMgrFormData}
              onSubmit={handleSubmitManager}
              submitting={submitting}
            />
          ) : (
            <PrepForm
              rep={formRep}
              formData={formData}
              setFormData={setFormData}
              onSubmit={handleSubmitRookie}
              submitting={submitting}
            />
          )}
        </div>

        {person && (
          <div className="mt-6 px-1">
            <h3 className="mb-1 text-sm font-semibold text-foreground">Action items</h3>
            <p className="mb-3 text-xs text-muted-foreground">
              Saved instantly. {person.full_name.split(' ')[0]} sees these on their Home page.
            </p>
            <ActionItemsField
              source="one-on-one"
              assignees={[{ user_id: person.user_id, full_name: person.full_name }]}
              defaultAssignee={person.user_id}
            />
          </div>
        )}
      </div>
    </AppLayout>
  );
}
