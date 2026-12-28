import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Download, Eye, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { AppLayout } from '@/components/layout/AppLayout';
import { PageHeader } from '@/components/layout/PageHeader';
import { LoadingList } from '@/components/shared/LoadingList';
import { Markdown } from '@/components/portal/Markdown';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { supabase } from '@/integrations/supabase/client';
import { useOwnerAccess } from '@/hooks/useOwnerAccess';
import { arizonaDateTime, matchesPerson, type SignedContractRow, type UnsignedRow } from '@/lib/ownerAccess';
import { OBSIDIAN } from '@/lib/obsidian';
import { cn } from '@/lib/utils';

const BUCKET = 'signed-contracts';
const loadPdfBuilder = () => import('@/lib/contractPdf');

const safeFileName = (name: string) => `Trinity-Agreement-${name.trim().replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '') || 'Signer'}.pdf`;

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30_000);
}

/** The stored PDF when there is one; otherwise the same PDF built from the saved record. */
async function downloadContract(row: SignedContractRow) {
  const path = row.acceptance.pdf_storage_path;
  if (path) {
    const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300, { download: safeFileName(row.name) });
    if (error || !data?.signedUrl) throw error ?? new Error('No link');
    window.location.assign(data.signedUrl);
    return;
  }
  if (!row.version) throw new Error('The paperwork text for this signature is missing.');
  const { generateSignedContractPdf } = await loadPdfBuilder();
  const pdf = generateSignedContractPdf({
    title: row.version.title,
    version: row.version.version,
    bodyMd: row.version.body_md,
    signerName: row.acceptance.typed_name?.trim() || row.name,
    signerEmail: row.email,
    signedAtIso: row.acceptance.accepted_at,
    signatureDataUrl: row.acceptance.signature_data_url,
    userAgent: row.acceptance.user_agent,
  });
  saveBlob(pdf.blob, pdf.filename);
}

function Badge({ children, tone = 'plain' }: { children: React.ReactNode; tone?: 'plain' | 'accent' | 'warn' }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium leading-4',
        tone === 'accent' && 'border-[#FF6A00]/40 bg-[#FF6A00]/10 text-[#FF6A00]',
        tone === 'warn' && 'border-destructive/40 bg-destructive/10 text-destructive',
        tone === 'plain' && 'border-white/[0.08] text-muted-foreground [.light_&]:border-border',
      )}
    >
      {children}
    </span>
  );
}

function emailBadge(status: string | null) {
  if (status === 'sent') return <Badge>Email sent</Badge>;
  if (status === 'failed') return <Badge tone="warn">Email failed</Badge>;
  if (status === 'skipped') return <Badge>Email not sent</Badge>;
  return null;
}

const versionLabel = (row: SignedContractRow) => (row.version ? `v${row.version.version.replace(/^v/i, '')}` : 'Unknown version');
const placement = (row: { team: string | null; manager: string | null }) =>
  [row.team ?? 'No team', row.manager ? `Manager: ${row.manager}` : 'No manager'].join(' · ');

function DownloadButton({ row, className }: { row: SignedContractRow; className?: string }) {
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      disabled={busy}
      onClick={async () => {
        setBusy(true);
        try {
          await downloadContract(row);
        } catch (error) {
          console.error('[owner-access] download failed', error);
          toast.error('Could not download this PDF. Please try again.');
        } finally {
          setBusy(false);
        }
      }}
      className={cn('inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-60', OBSIDIAN.primary, className)}
    >
      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" strokeWidth={1.75} />}
      Download PDF
    </button>
  );
}

/** Shown only when a stored PDF exists without a saved signature image. */
function StoredPdf({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;
    (async () => {
      try {
        const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path, 300);
        if (error || !data?.signedUrl) throw error ?? new Error('No link');
        const blob = await (await fetch(data.signedUrl)).blob();
        objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
        if (active) setUrl(objectUrl);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path]);
  if (failed) return <p className="text-sm text-muted-foreground">The stored PDF could not be shown here. Use Download PDF.</p>;
  if (!url) return <div className="flex h-40 items-center justify-center"><Loader2 className="h-5 w-5 animate-spin text-muted-foreground" /></div>;
  return <iframe title="Signed PDF" src={url} className="h-[420px] w-full rounded-xl bg-white" />;
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0">
      <dt className={OBSIDIAN.eyebrow}>{label}</dt>
      <dd className="mt-0.5 break-words text-sm text-foreground">{value}</dd>
    </div>
  );
}

function ContractDialog({ row, onClose }: { row: SignedContractRow | null; onClose: () => void }) {
  return (
    <Dialog open={Boolean(row)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden rounded-2xl border-white/[0.08] bg-[#111113] p-0 [.light_&]:border-border [.light_&]:bg-card">
        {row && (
          <>
            <DialogHeader className={cn('border-b px-5 py-4 pr-12 text-left', OBSIDIAN.hairline)}>
              <DialogTitle className="truncate text-base">{row.name}</DialogTitle>
              <DialogDescription className="truncate">
                {row.version?.title ?? 'Signed paperwork'} · {versionLabel(row)}
              </DialogDescription>
            </DialogHeader>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
              <dl className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Detail label="Signed" value={arizonaDateTime(row.acceptance.accepted_at)} />
                <Detail label="Name signed" value={row.acceptance.typed_name?.trim() || row.name} />
                <Detail label="Email" value={row.email ?? 'Not recorded'} />
                <Detail label="Role" value={row.role} />
                <Detail label="Team and manager" value={placement(row)} />
                <Detail label="Network address" value={row.acceptance.signer_ip ?? 'Not recorded'} />
                {row.acceptance.signed_email_status && (
                  <Detail
                    label="Copy emailed"
                    value={row.acceptance.signed_email_status === 'sent' ? `Sent ${arizonaDateTime(row.acceptance.signed_email_sent_at)}`.trim() : row.acceptance.signed_email_status === 'failed' ? 'Failed' : 'Not sent'}
                  />
                )}
                <Detail label="Device" value={row.acceptance.user_agent ?? 'Not recorded'} />
              </dl>

              <section>
                <p className={OBSIDIAN.eyebrow}>Signature</p>
                <div className="mt-2">
                  {row.acceptance.signature_data_url ? (
                    <img
                      src={row.acceptance.signature_data_url}
                      alt={`Signature of ${row.name}`}
                      className="max-h-40 w-full rounded-xl bg-white object-contain p-3"
                    />
                  ) : row.acceptance.pdf_storage_path ? (
                    <StoredPdf path={row.acceptance.pdf_storage_path} />
                  ) : (
                    <p className={cn('rounded-xl px-4 py-3 text-sm text-muted-foreground', OBSIDIAN.inset)}>
                      Legacy electronic acceptance. This person agreed by typing their full name; no drawn signature was collected.
                    </p>
                  )}
                </div>
              </section>

              <section>
                <p className={OBSIDIAN.eyebrow}>Agreement text</p>
                <div className={cn('mt-2 rounded-xl px-4 py-3', OBSIDIAN.inset)}>
                  {row.version ? <Markdown source={row.version.body_md} /> : <p className="text-sm text-muted-foreground">The text for this version is no longer available.</p>}
                </div>
              </section>
            </div>
            <div className={cn('border-t px-5 py-3', OBSIDIAN.hairline)}>
              <DownloadButton row={row} className="w-full sm:w-auto" />
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function SignedCard({ row, onView }: { row: SignedContractRow; onView: () => void }) {
  return (
    <li className={cn('min-w-0 p-4', OBSIDIAN.card)} data-signed-row={row.userId}>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[15px] font-semibold text-foreground">{row.name}</p>
          <p className="truncate text-sm text-muted-foreground">{row.email ?? 'No email on file'}</p>
          <p className="mt-1 truncate text-sm text-muted-foreground">{row.role} · {placement(row)}</p>
          <p className="mt-1 text-sm text-foreground">Signed {arizonaDateTime(row.acceptance.accepted_at)}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Badge tone={row.drawn ? 'accent' : 'plain'}>{row.drawn ? 'Drawn Signature' : 'Legacy Electronic'}</Badge>
            <Badge>{versionLabel(row)}{row.currentVersion ? '' : ' · older version'}</Badge>
            {emailBadge(row.acceptance.signed_email_status)}
            {row.archived && <Badge>Archived account</Badge>}
          </div>
        </div>
        <div className="grid shrink-0 grid-cols-2 gap-2 sm:flex">
          <button
            type="button"
            onClick={onView}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/[0.08] px-4 text-sm font-semibold text-foreground transition-colors hover:border-white/[0.16] [.light_&]:border-border"
          >
            <Eye className="h-4 w-4" strokeWidth={1.75} />
            View
          </button>
          <DownloadButton row={row} />
        </div>
      </div>
    </li>
  );
}

function UnsignedCard({ row }: { row: UnsignedRow }) {
  return (
    <li className={cn('min-w-0 p-4', OBSIDIAN.card)} data-unsigned-row={row.userId}>
      <p className="truncate text-[15px] font-semibold text-foreground">{row.name}</p>
      <p className="truncate text-sm text-muted-foreground">{row.email ?? 'No email on file'}</p>
      <p className="mt-1 truncate text-sm text-muted-foreground">{row.role} · {placement(row)}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        <Badge>{row.status}</Badge>
        <Badge>Hidden from the site</Badge>
      </div>
    </li>
  );
}

type View = 'signed' | 'unsigned';

export default function OwnerAccessPage() {
  const { data, isLoading, isError, refetch } = useOwnerAccess();
  const [params, setParams] = useSearchParams();
  const view: View = params.get('view') === 'unsigned' ? 'unsigned' : 'signed';
  const query = params.get('q') ?? '';
  const [openId, setOpenId] = useState<string | null>(null);

  // The PDF builder is fetched ahead so a download starts straight from the tap.
  useEffect(() => { void loadPdfBuilder().catch(() => undefined); }, []);

  const setParam = (key: string, value: string | null) =>
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value); else next.delete(key);
      return next;
    }, { replace: true });

  const signed = useMemo(() => (data?.signed ?? []).filter((row) => matchesPerson(row, query)), [data, query]);
  const unsigned = useMemo(() => (data?.unsigned ?? []).filter((row) => matchesPerson(row, query)), [data, query]);
  const openRow = data?.signed.find((row) => row.acceptance.id === openId) ?? null;

  const tabs: [View, string, number][] = [
    ['signed', 'Signed Contracts', data?.signed.length ?? 0],
    ['unsigned', 'Not Signed Yet', data?.unsigned.length ?? 0],
  ];

  return (
    <AppLayout>
      <div className="mx-auto w-full min-w-0 max-w-4xl space-y-5 px-4 pb-[calc(7rem+env(safe-area-inset-bottom,0px))] pt-6 md:px-8 md:pt-10 lg:pb-12">
        <PageHeader title="Owner Access" context="Every signed contract, and everyone who still has to sign. Only you can open this." />

        {isError ? (
          <div className={cn('px-4 py-10 text-center', OBSIDIAN.card)}>
            <p className="text-sm text-muted-foreground">Could not load the contracts.</p>
            <button type="button" onClick={() => refetch()} className="mt-3 min-h-11 rounded-xl border border-white/[0.08] px-4 text-sm font-semibold text-foreground [.light_&]:border-border">Try again</button>
          </div>
        ) : isLoading || !data ? (
          <LoadingList rows={6} />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="Contracts">
              {tabs.map(([key, label, count]) => (
                <button
                  key={key}
                  type="button"
                  role="tab"
                  aria-selected={view === key}
                  onClick={() => setParam('view', key === 'signed' ? null : key)}
                  className={cn('min-w-0 px-4 py-3 text-left transition-colors', OBSIDIAN.card, view === key ? 'border-[#FF6A00]/50 [.light_&]:border-[#FF6A00]/50' : OBSIDIAN.cardHover)}
                >
                  <p className={cn(OBSIDIAN.eyebrow, 'tracking-[0.08em]', view === key && 'text-[#FF6A00]')}>{label}</p>
                  <p className="mt-1 text-2xl font-bold leading-tight tabular-nums text-foreground">{count}</p>
                </button>
              ))}
            </div>

            <label className={cn('flex min-h-11 items-center gap-2 rounded-xl px-3', OBSIDIAN.inset)}>
              <Search className="h-4 w-4 shrink-0 text-muted-foreground" strokeWidth={1.75} />
              <span className="sr-only">Search people</span>
              <input
                type="search"
                value={query}
                onChange={(event) => setParam('q', event.target.value || null)}
                placeholder="Search name, email, team or manager"
                className="min-w-0 flex-1 bg-transparent text-base text-foreground outline-none placeholder:text-muted-foreground sm:text-sm"
              />
            </label>

            {view === 'signed' ? (
              <ul className="space-y-2" aria-label="Signed contracts">
                {signed.map((row) => <SignedCard key={row.acceptance.id} row={row} onView={() => setOpenId(row.acceptance.id)} />)}
                {signed.length === 0 && (
                  <li className={cn('px-4 py-10 text-center text-sm text-muted-foreground', OBSIDIAN.card)}>
                    {query ? 'No signed contract matches that search.' : 'No one has signed yet.'}
                  </li>
                )}
              </ul>
            ) : (
              <>
                <p className={cn('rounded-xl px-4 py-3 text-sm text-muted-foreground', OBSIDIAN.inset)}>
                  These people are hidden from the site. Each one must sign the next time they open the app, before they can see anything else.
                </p>
                <ul className="space-y-2" aria-label="Not signed yet">
                  {unsigned.map((row) => <UnsignedCard key={row.userId} row={row} />)}
                  {unsigned.length === 0 && (
                    <li className={cn('px-4 py-10 text-center text-sm text-muted-foreground', OBSIDIAN.card)}>
                      {query ? 'No one matches that search.' : 'Everyone has signed.'}
                    </li>
                  )}
                </ul>
              </>
            )}
          </>
        )}
      </div>
      <ContractDialog row={openRow} onClose={() => setOpenId(null)} />
    </AppLayout>
  );
}
