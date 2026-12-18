import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { LoadingList } from '@/components/shared/LoadingList';
import PlacePersonSheet from '@/components/onboarding/PlacePersonSheet';

interface ConnectManagerRow {
  user_id: string;
  full_name: string | null;
  email: string | null;
  recruiter: string | null;
  direct_manager: string | null;
  created_at: string;
}

/** Reps who picked a manager and still need the owner to connect them. */
export default function ConnectManagersPanel() {
  const [rows, setRows] = useState<ConnectManagerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [placing, setPlacing] = useState<ConnectManagerRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    const { data, error } = await supabase
      .from('profiles')
      .select('user_id, full_name, email, recruiter, direct_manager, created_at')
      .eq('archived', false)
      .is('manager_id', null)
      .not('recruiter', 'is', null)
      .order('created_at', { ascending: false });

    if (error) {
      setLoadError(true);
    } else {
      setRows(((data as unknown as ConnectManagerRow[] | null) || []).filter(
        (row) => Boolean(row.recruiter?.trim())
      ));
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) return <LoadingList rows={4} />;

  if (loadError) {
    return (
      <div className="rounded-xl border border-border/40 bg-card/50 p-6 text-center text-sm text-muted-foreground">
        Could not load manager selections.
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {rows.length === 0 ? (
        <div className="rounded-xl border border-border/40 bg-card/50 p-8 text-center text-sm text-muted-foreground">
          Everyone who picked a manager is connected.
        </div>
      ) : (
        rows.map((row) => (
          <div
            key={row.user_id}
            className="flex flex-col gap-3 rounded-xl border border-border/40 bg-card/50 p-4 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-foreground">
                {row.full_name || 'Unnamed'}
              </p>
              <p className="truncate text-xs text-muted-foreground">{row.email || 'No email'}</p>
              <p className="mt-1 text-sm text-foreground">
                Selected manager: {row.recruiter?.trim()}
              </p>
            </div>
            <Button type="button" className="min-h-11 shrink-0" onClick={() => setPlacing(row)}>
              Connect
            </Button>
          </div>
        ))
      )}

      {placing && (
        <PlacePersonSheet
          userId={placing.user_id}
          fullName={placing.full_name || 'This person'}
          open
          onOpenChange={(open) => {
            if (!open) setPlacing(null);
          }}
          onPlaced={load}
        />
      )}
    </div>
  );
}
