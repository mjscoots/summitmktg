import { useState } from 'react';
import { LoadingList } from '@/components/shared/LoadingList';
import { formatLastActive } from '@/lib/lastActive';
import { OBSIDIAN } from '@/lib/obsidian';
import { cn } from '@/lib/utils';
import { useContractsData, type ContractsScope } from '@/hooks/useContractsData';

type SignedFilter = 'signed' | 'unsigned' | 'all';

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className={cn('min-w-0 px-4 py-3', OBSIDIAN.card)}>
      <p className={OBSIDIAN.eyebrow}>{label}</p>
      <p className="mt-1 text-xl font-bold leading-tight tabular-nums text-foreground">{value}</p>
      {sub && <p className="mt-0.5 truncate text-xs text-muted-foreground">{sub}</p>}
    </div>
  );
}

/**
 * Signed Contracts on Team. The owner and admins see who signed and when; a manager sees only
 * their own invite counts, because the database does not let a manager read anyone's paperwork.
 */
export function ContractsPanel({ scope = 'full' }: { scope?: ContractsScope }) {
  const { data, isLoading, isError } = useContractsData(scope);
  const [filter, setFilter] = useState<SignedFilter>('signed');

  if (isError) return <p className={cn('px-4 py-10 text-center text-sm text-muted-foreground', OBSIDIAN.card)}>Could not load contracts. Please try again.</p>;
  if (isLoading || !data) return <LoadingList rows={6} />;

  const inviteStats = (
    <div className="grid grid-cols-3 gap-2" aria-label={scope === 'full' ? 'Invites' : 'Your invites'}>
      <Stat label="Invites sent" value={`${data.invites.sent}`} />
      <Stat label="Opened" value={`${data.invites.opened}`} />
      <Stat label="Joined" value={`${data.invites.joined}`} />
    </div>
  );

  if (scope === 'invites') {
    return (
      <div className="space-y-3" data-contracts="invites">
        {inviteStats}
        <p className="text-xs text-muted-foreground">These are the invites you sent. Who signed their paperwork is visible to the owner and admins only.</p>
      </div>
    );
  }

  const counts = { signed: data.signedCount, unsigned: data.rows.length - data.signedCount, all: data.rows.length };
  const rows = data.rows.filter(row => filter === 'all' || Boolean(row.signed) === (filter === 'signed'));

  return (
    <div className="space-y-3" data-contracts="full">
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Signed rep agreement" value={`${data.signedCount} of ${data.rows.length}`} sub="Active accounts" />
        <Stat label="Signed for next season" value={`${data.nextSeasonSigned}`} sub="Marked Signed on the re-sign board" />
      </div>
      {inviteStats}

      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Agreement filter">
        {([
          ['signed', 'Signed'],
          ['unsigned', 'Not signed'],
          ['all', 'All active'],
        ] as const).map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => setFilter(key)} className={cn(OBSIDIAN.pill, filter === key ? OBSIDIAN.pillOn : OBSIDIAN.pillOff)}>
            {label} <span className="tabular-nums opacity-80">{counts[key]}</span>
          </button>
        ))}
      </div>

      <div className={cn('overflow-x-auto', OBSIDIAN.card)}>
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead>
            <tr className={cn('border-b text-[10px] font-semibold uppercase tracking-wider text-muted-foreground', OBSIDIAN.hairline)}>
              <th className="px-4 py-2.5">Name</th>
              <th className="px-4 py-2.5">Role</th>
              <th className="px-4 py-2.5">Org</th>
              <th className="px-4 py-2.5">Onboarding</th>
              <th className="px-4 py-2.5">Last active</th>
              <th className="px-4 py-2.5">Rep agreement</th>
              <th className="px-4 py-2.5">Next season</th>
            </tr>
          </thead>
          <tbody className={OBSIDIAN.divide}>
            {rows.map(row => (
              <tr key={row.user_id}>
                <td className="px-4 py-3 font-medium text-foreground">{row.name}</td>
                <td className="px-4 py-3 text-muted-foreground">{row.role}</td>
                <td className="px-4 py-3 text-muted-foreground">Summit Trinity</td>
                <td className="px-4 py-3 text-muted-foreground">{row.hasPhoto ? 'Onboarded' : 'Not onboarded'}</td>
                <td className="px-4 py-3 text-muted-foreground">{formatLastActive(row.lastActiveAt)}</td>
                <td className="px-4 py-3">
                  {row.signed ? (
                    <>
                      <p className="font-medium text-foreground">Signed{row.signed.version ? ` v${row.signed.version.replace(/^v/i, '')}` : ''}</p>
                      <p className="text-xs text-muted-foreground">
                        {row.signed.typedName} · {new Date(row.signed.acceptedAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                      </p>
                    </>
                  ) : (
                    <span className="text-muted-foreground">Not signed</span>
                  )}
                </td>
                <td className="px-4 py-3 text-muted-foreground">{row.nextSeasonSigned ? 'Signed' : '-'}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-10 text-center text-muted-foreground">{filter === 'signed' ? 'No one has signed yet.' : filter === 'unsigned' ? 'Everyone has signed.' : 'No active accounts.'}</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default ContractsPanel;
