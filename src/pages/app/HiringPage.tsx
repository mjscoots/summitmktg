import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clock, Copy, Loader2, MessageSquare, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { InterviewsSection } from '@/components/interviews/InterviewsSection';
import { LoadingList } from '@/components/shared/LoadingList';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/hooks/useAuth';
import { useWorkspace } from '@/contexts/WorkspaceContext';
import {
  HIRING_STATUSES, canCancel, canDecideOffer, canResend, isDuplicateInviteError, isPendingOwnerResult, needsOwnerApproval, inviteName, inviteRoleLabel, inviteUrl, isValidInviteEmail, smsHref, statusCounts,
  type HiringFilter, type HiringInvite, type HiringStatus,
} from '@/lib/hiring';
import { UNIFIED_ROLE_LABEL, UNIFIED_ROLES, type UnifiedRole } from '@/lib/unifiedRole';
import { cn } from '@/lib/utils';

type HiringTab = 'interviews' | 'onboard';
const TABS: { key: HiringTab; label: string }[] = [
  { key: 'interviews', label: 'Interview Forms' },
  { key: 'onboard', label: 'Onboard New Reps' },
];

const CARD = 'rounded-2xl border border-[rgba(255,106,0,0.18)] bg-card/40 shadow-[0_6px_18px_rgba(0,0,0,0.28)]';
const OUTLINE_BTN = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border px-4 text-sm font-semibold text-foreground transition-colors hover:bg-secondary disabled:opacity-60';
const PRIMARY_BTN = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-primary/25 bg-primary/10 px-4 text-sm font-semibold text-primary disabled:opacity-60';

function CopyLinkButton({ url, className }: { url: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={cn(OUTLINE_BTN, className)}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast.error('Could not copy. Press and hold the link to copy it.');
        }
      }}
    >
      {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" strokeWidth={1.75} />}
      {copied ? 'Copied' : 'Copy link'}
    </button>
  );
}

/** The link goes out by text from the sender's own phone, or by copying it. Nothing is emailed. */
function SendBar({ url, phone, firstName }: { url: string; phone?: string | null; firstName?: string | null }) {
  return (
    <div className="grid grid-cols-1 gap-2 sm:flex">
      <a href={smsHref(phone, firstName, url)} className={PRIMARY_BTN}>
        <MessageSquare className="h-4 w-4" strokeWidth={1.75} />
        Text link
      </a>
      <CopyLinkButton url={url} />
    </div>
  );
}

function StatusBadge({ status }: { status: HiringStatus }) {
  return (
    <span
      className={cn(
        'rounded-full border px-2 py-0.5 text-[11px] font-semibold',
        status === 'Signed' && 'border-primary/40 bg-primary/10 text-primary',
        (status === 'Expired' || status === 'Cancelled' || status === 'Declined') && 'border-border bg-muted/40 text-muted-foreground',
        status === 'Needs owner approval' && 'border-[#FF6A00]/40 bg-[#FF6A00]/10 text-[#FF8A33]',
        (status === 'Sent' || status === 'Opened') && 'border-border text-foreground',
      )}
    >
      {status}
    </span>
  );
}

/** url is null when a Manager offer is waiting for the owner: there is no link to send yet. */
interface Made { url: string | null; firstName: string; phone: string; role: UnifiedRole }

function OnboardForm({ onCreated }: { onCreated: () => void }) {
  const { activeVertical } = useWorkspace();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UnifiedRole>('rookie');
  const [made, setMade] = useState<Made | null>(null);
  // A phone or email that already belongs to someone: the exact answer stays on screen under the form.
  const [duplicate, setDuplicate] = useState<string | null>(null);

  const create = useMutation({
    mutationFn: async () => {
      const { data, error } = await (supabase as any).rpc(role === 'manager' ? 'create_manager_invite' : 'create_invite', {
        _first_name: firstName.trim(),
        _last_name: lastName.trim() || null,
        _phone: phone.trim() || null,
        _email: email.trim() || null,
        _vertical: activeVertical,
      });
      if (error) throw error;
      const result = data as { token?: string | null; approval_status?: string | null } | null;
      // A Manager offer from a non-owner waits for the owner and comes back without a link.
      if (isPendingOwnerResult(result)) return null;
      if (!result?.token) throw new Error('No link was returned.');
      return result.token;
    },
    onMutate: () => setDuplicate(null),
    onSuccess: (token) => {
      setMade({ url: token ? inviteUrl(window.location.origin, token) : null, firstName: firstName.trim(), phone: phone.trim(), role });
      setFirstName(''); setLastName(''); setPhone(''); setEmail(''); setRole('rookie');
      onCreated();
    },
    // The form keeps what was typed, so the sender can see who it matches.
    onError: (error: Error) => {
      if (isDuplicateInviteError(error.message)) setDuplicate(error.message.trim());
      toast.error('Could not create the onboarding link', { description: error.message });
    },
  });

  if (made && !made.url) {
    return (
      <section className={cn(CARD, 'p-5 sm:p-6')} aria-label="Waiting for owner approval" role="status">
        <p className="micro-label flex items-center gap-1.5 !text-[#FF8A33]"><Clock className="h-3.5 w-3.5" strokeWidth={1.75} />Needs owner approval</p>
        <h2 className="mt-1 text-lg font-semibold text-foreground">Manager offer for {made.firstName} is waiting for owner approval</h2>
        <p className="mt-1 text-sm text-muted-foreground">No link is available until Mathew approves it. Once he does, the link shows in the Sent list below, ready to text or copy.</p>
        <button type="button" onClick={() => setMade(null)} className="mt-4 min-h-11 text-sm font-semibold text-muted-foreground hover:text-foreground">
          Onboard someone else
        </button>
      </section>
    );
  }

  if (made?.url) {
    return (
      <section className={cn(CARD, 'p-5 sm:p-6')} aria-label="Ready to send">
        <p className="micro-label !text-primary">Ready to send</p>
        <h2 className="mt-1 text-lg font-semibold text-foreground">Onboarding link for {made.firstName}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{UNIFIED_ROLE_LABEL[made.role]} link. It works once. Send it by text or copy it.</p>
        <p className="mt-4 break-all rounded-xl border border-border bg-muted/30 px-4 py-3 text-sm font-medium text-foreground" data-testid="invite-link">{made.url}</p>
        <div className="mt-4"><SendBar url={made.url} phone={made.phone} firstName={made.firstName} /></div>
        <button type="button" onClick={() => setMade(null)} className="mt-4 min-h-11 text-sm font-semibold text-muted-foreground hover:text-foreground">
          Onboard someone else
        </button>
      </section>
    );
  }

  const emailOk = isValidInviteEmail(email);
  const ready = firstName.trim().length > 0 && emailOk && !create.isPending;

  return (
    <form
      className={cn(CARD, 'space-y-4 p-5 sm:p-6')}
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) create.mutate();
      }}
    >
      <div>
        <h2 className="text-lg font-semibold text-foreground">Onboard a new rep</h2>
        <p className="mt-1 text-sm text-muted-foreground">Make their onboarding link, then text it to them. They create their account and sign their paperwork from it.</p>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <Label htmlFor="hire-first">First name</Label>
          <Input id="hire-first" className="min-h-11" required autoComplete="off" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={80} />
        </div>
        <div>
          <Label htmlFor="hire-last">Last name</Label>
          <Input id="hire-last" className="min-h-11" autoComplete="off" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={80} />
        </div>
        <div>
          <Label htmlFor="hire-phone">Phone</Label>
          <Input id="hire-phone" type="tel" inputMode="tel" className="min-h-11" autoComplete="off" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={30} />
        </div>
        <div>
          <Label htmlFor="hire-email">Email</Label>
          <Input id="hire-email" type="email" inputMode="email" className="min-h-11" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={255} aria-invalid={!emailOk} />
          {!emailOk && <p className="mt-1 text-xs text-destructive">Enter a full email address or leave it blank.</p>}
        </div>
      </div>

      <div>
        <p id="hire-role" className="text-sm font-medium text-foreground">Role</p>
        <div role="radiogroup" aria-labelledby="hire-role" className="mt-2 grid grid-cols-2 gap-2">
          {UNIFIED_ROLES.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={role === option}
              onClick={() => setRole(option)}
              className={cn(
                'min-h-11 rounded-xl border px-4 text-sm font-semibold transition-colors',
                role === option ? 'border-primary/40 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground',
              )}
            >
              {UNIFIED_ROLE_LABEL[option]}
            </button>
          ))}
        </div>
      </div>

      {duplicate && (
        <p role="alert" data-testid="duplicate-alert" className="break-words rounded-xl border border-destructive/50 bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
          {duplicate}
        </p>
      )}

      <button type="submit" disabled={!ready} className={cn(PRIMARY_BTN, 'w-full sm:w-auto')}>
        {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" strokeWidth={1.75} />}
        Create onboarding link
      </button>
    </form>
  );
}

interface InviteCardProps {
  row: HiringInvite;
  showInviter: boolean;
  onCancel: () => void;
  cancelling: boolean;
  /** Only the owner decides a waiting Manager offer. */
  canDecide: boolean;
  onDecide: (approve: boolean) => void;
  deciding: boolean;
}

function InviteCard({ row, showInviter, onCancel, cancelling, canDecide, onDecide, deciding }: InviteCardProps) {
  const [resend, setResend] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // No link exists while a Manager offer waits for the owner.
  const active = canResend(row);
  const url = active && row.token ? inviteUrl(window.location.origin, row.token) : '';
  const waiting = needsOwnerApproval(row);
  return (
    <li className="min-w-0 rounded-2xl border border-border bg-card/40 p-4" data-invite-row={row.id}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-foreground">{inviteName(row)}</p>
          {row.email && <p className="truncate text-sm text-muted-foreground">{row.email}</p>}
          <p className="mt-1 truncate text-sm text-muted-foreground">
            Sent {new Date(row.created_at).toLocaleDateString(undefined, { dateStyle: 'medium' })}
            {showInviter && row.inviter_name ? ` · by ${row.inviter_name}` : ''}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-full border border-border bg-muted/40 px-2 py-0.5 text-[11px] font-semibold text-foreground">{inviteRoleLabel(row)}</span>
            <StatusBadge status={row.hiring_status} />
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {active && (
            <button type="button" aria-expanded={resend} onClick={() => setResend((open) => !open)} className={cn(OUTLINE_BTN, 'flex-1 sm:flex-none')}>
              Resend
            </button>
          )}
          {active && !resend && <CopyLinkButton url={url} className="flex-1 sm:flex-none" />}
          {canDecide && (
            <>
              <button type="button" disabled={deciding} onClick={() => onDecide(true)} className={cn(PRIMARY_BTN, 'flex-1 sm:flex-none')}>
                {deciding ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
                Approve
              </button>
              <button type="button" disabled={deciding} onClick={() => onDecide(false)} className={cn(OUTLINE_BTN, 'flex-1 text-muted-foreground sm:flex-none')}>
                Decline
              </button>
            </>
          )}
          {canCancel(row.hiring_status) && !canDecide && !confirming && (
            <button type="button" onClick={() => setConfirming(true)} className={cn(OUTLINE_BTN, 'flex-1 text-muted-foreground sm:flex-none')}>
              Cancel
            </button>
          )}
        </div>
      </div>
      {waiting && !canDecide && (
        <p className="mt-3 border-t border-border pt-3 text-sm text-muted-foreground">Waiting for owner approval. No link is available until Mathew approves it.</p>
      )}
      {resend && active && (
        <div className="mt-3 border-t border-border pt-3">
          <p className="mb-2 break-all text-xs text-muted-foreground">{url}</p>
          <SendBar url={url} phone={row.phone} firstName={row.first_name} />
        </div>
      )}
      {confirming && (
        <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-muted-foreground">Cancel this link? It will stop working.</p>
          <div className="grid grid-cols-2 gap-2 sm:flex">
            <button type="button" onClick={() => setConfirming(false)} className={OUTLINE_BTN}>Keep it</button>
            <button type="button" disabled={cancelling} onClick={onCancel} className={cn(OUTLINE_BTN, 'border-destructive/40 text-destructive')}>
              {cancelling ? <Loader2 className="h-4 w-4 animate-spin" /> : <X className="h-4 w-4" />}
              Cancel link
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function OnboardTab() {
  const { user, role } = useAuth();
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const isStaff = role === 'admin' || role === 'owner';
  const queryKey = ['hiring-invites', isStaff ? 'all' : 'mine', user?.id];
  const requested = params.get('status');
  const filter: HiringFilter = HIRING_STATUSES.includes(requested as HiringStatus) ? (requested as HiringStatus) : 'All';

  const invites = useQuery({
    queryKey,
    enabled: Boolean(user?.id),
    queryFn: async () => {
      const { data, error } = await (supabase as any).rpc(isStaff ? 'all_invites' : 'my_invites');
      if (error) throw error;
      return ((data as HiringInvite[] | null) ?? []).filter(Boolean);
    },
  });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['hiring-invites'] });
    void queryClient.invalidateQueries({ queryKey: ['team-contracts'] });
  };

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase as any).rpc('revoke_invite', { _id: id });
      if (error) throw error;
    },
    onSuccess: () => { toast.success('Link cancelled'); refresh(); },
    onError: () => toast.error('Could not cancel that link. Please try again.'),
  });

  const decide = useMutation({
    mutationFn: async ({ id, approve }: { id: string; approve: boolean }) => {
      const { error } = await (supabase as any).rpc(approve ? 'approve_manager_invite' : 'decline_manager_invite', { _id: id });
      if (error) throw error;
      return approve;
    },
    onSuccess: (approve) => { toast.success(approve ? 'Manager offer approved. The link is ready to send.' : 'Manager offer declined'); refresh(); },
    onError: (error: Error) => toast.error('Could not save that decision. Please try again.', { description: error.message }),
  });

  const rows = invites.data ?? [];
  const counts = statusCounts(rows);
  const shown = filter === 'All' ? rows : rows.filter((row) => row.hiring_status === filter);

  return (
    <div className="space-y-8">
      <OnboardForm onCreated={refresh} />

      <section aria-label="Sent links">
        <h2 className="text-lg font-semibold text-foreground">Sent</h2>
        <p className="mt-1 text-sm text-muted-foreground">{isStaff ? 'Every onboarding link, from everyone.' : 'The onboarding links you made.'}</p>

        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Status filter">
          {(['All', ...HIRING_STATUSES] as HiringFilter[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={filter === key}
              onClick={() => setParams((prev) => {
                const next = new URLSearchParams(prev);
                if (key === 'All') next.delete('status'); else next.set('status', key);
                return next;
              }, { replace: true })}
              className={cn(
                'micro-label min-h-10 rounded-full border px-3.5 transition-colors',
                filter === key ? 'border-primary/25 bg-primary/10 !text-primary' : 'border-border/50 hover:border-border/80 hover:text-foreground',
              )}
            >
              {key} <span className="tabular-nums opacity-80">{counts[key]}</span>
            </button>
          ))}
        </div>

        <div className="mt-4">
          {invites.isError ? (
            <div className="rounded-2xl border border-border px-4 py-10 text-center">
              <p className="text-sm text-muted-foreground">Could not load the sent links.</p>
              <button type="button" onClick={() => invites.refetch()} className={cn(OUTLINE_BTN, 'mt-3')}>Try again</button>
            </div>
          ) : invites.isLoading ? (
            <LoadingList rows={4} />
          ) : shown.length === 0 ? (
            <p className="rounded-2xl border border-border px-4 py-10 text-center text-sm text-muted-foreground">
              {rows.length === 0 ? 'No onboarding links yet.' : filter === 'Needs owner approval' ? 'Nothing is waiting for owner approval.' : `No ${filter.toLowerCase()} links.`}
            </p>
          ) : (
            <ul className="space-y-2">
              {shown.map((row) => (
                <InviteCard
                  key={row.id}
                  row={row}
                  showInviter={isStaff}
                  cancelling={cancel.isPending && cancel.variables === row.id}
                  onCancel={() => cancel.mutate(row.id)}
                  canDecide={canDecideOffer(row, role)}
                  deciding={decide.isPending && decide.variables?.id === row.id}
                  onDecide={(approve) => decide.mutate({ id: row.id, approve })}
                />
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}

export default function HiringPage() {
  const [params, setParams] = useSearchParams();
  const tab: HiringTab = params.get('tab') === 'onboard' ? 'onboard' : 'interviews';

  return (
    <AppLayout>
      <main className="relative mx-auto min-h-full w-full min-w-0 max-w-5xl bg-[#0D0A08] px-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-8 sm:px-6 lg:pb-12">
        <PageBackButton to="/app" label="Home" />
        <PageHeader title="Hiring" context="Interview recruits and send onboarding links." className="mb-8" />

        <div className="relative mb-8 sm:mb-10" role="tablist" aria-label="Hiring">
          <div className="absolute inset-x-0 bottom-0 h-px bg-border/50" />
          <div className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {TABS.map((item) => (
              <button
                key={item.key}
                role="tab"
                aria-selected={tab === item.key}
                onClick={() => setParams({ tab: item.key }, { replace: true })}
                className={cn(
                  'relative min-h-11 shrink-0 whitespace-nowrap rounded-t-xl px-4 text-[13px] font-semibold transition-all duration-180 sm:px-5 sm:text-sm',
                  tab === item.key ? 'text-foreground' : 'text-muted-foreground hover:text-foreground/80',
                )}
              >
                {item.label}
                {tab === item.key && <div className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />}
              </button>
            ))}
          </div>
        </div>

        {tab === 'interviews' ? <InterviewsSection /> : <OnboardTab />}
      </main>
    </AppLayout>
  );
}
