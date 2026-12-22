import { useState } from 'react';
import { isManagerOrAbove } from '@/lib/roles';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { AppLayout } from '@/components/layout/AppLayout';
import { ExternalLink, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/layout/PageHeader';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { InterviewResponsesTable } from '@/components/interviews/InterviewResponsesTable';
import WeeklyOneOnOnesContent from './WeeklyOneOnOnesContent';
import { RecruitTextButton } from '@/components/interviews/RecruitTextButton';
import { RECRUIT_VIDEOS, type RecruitTextStep } from '@/lib/recruitTexts';

// Dec 22 2026: the Manager Meeting tab is gone from Forms. ManagerMeetingPage and its route stay in the app, unlinked.
type FormSection = 'interviews' | 'weekly-1on1s';
type InterviewSubTab = 'forms' | 'responses';

const badgeGradients = ['bg-primary/20', 'bg-primary/15', 'bg-primary/10'];

const badgeGlows = ['', '', ''];

const cardBorderAccents = [
  'hover:border-primary/20',
  'hover:border-violet-500/20',
  'hover:border-primary/20',
];

const interviewCards: {
  number: number;
  title: string;
  subtitle: string;
  path: string;
  texts: RecruitTextStep[];
}[] = [
  {
    number: 1,
    title: 'Interview 1',
    subtitle: 'Call 1: getting to know them',
    path: '/app/interviews/1',
    texts: ['before1'],
  },
  {
    number: 2,
    title: 'Interview 2',
    subtitle: 'Call 2: pay, schedule, commitment',
    path: '/app/interviews/2',
    texts: ['after1'],
  },
  {
    number: 3,
    title: 'Interview 3',
    subtitle: 'Call 3: decision and offer',
    path: '/app/interviews/3',
    texts: ['after2', 'call3Fresh', 'call3Other'],
  },
];

export default function FormsPage() {
  const { role, profile, isLoading } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  // The open tab lives in the address, so menu links and Back land on the right one: /app/forms?section=weekly-1on1s
  const activeSection: FormSection = searchParams.get('section') === 'weekly-1on1s' ? 'weekly-1on1s' : 'interviews';
  const setActiveSection = (section: FormSection) =>
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('section', section);
      return next;
    }, { replace: true });
  const [interviewSubTab, setInterviewSubTab] = useState<InterviewSubTab>('forms');

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#0D0A08] flex items-center justify-center">
        <div className="animate-pulse text-muted-foreground">Loading...</div>
      </div>
    );
  }

  // Everyone who is not a first-year rep: managers and up, and returning reps.
  if (!isManagerOrAbove(role) && profile?.experience !== 'veteran') {
    navigate('/app', { replace: true });
    return null;
  }

  return (
    <AppLayout>
      <main className="relative min-h-full bg-[#0D0A08] max-w-5xl mx-auto px-4 sm:px-6 py-8">
        <PageBackButton to="/app" label="Home" />

        <PageHeader
          title="Forms"
          context="Interview forms and weekly check-ins."
          action={
            <a
              href="https://www.gethawx.com"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden min-h-11 items-center gap-2 rounded border border-border px-4 text-sm font-medium text-muted-foreground hover:text-foreground sm:flex"
            >
              <span>Hawx portal</span>
              <ExternalLink className="h-4 w-4" />
            </a>
          }
          className="mb-8"
        />

        {/* ── Section Toggle Tabs ── */}
        <div className="relative mb-8 sm:mb-10">
          <div className="absolute inset-x-0 bottom-0 h-px bg-border/50" />
          <div className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { key: 'interviews' as FormSection, label: 'Interviews' },
              { key: 'weekly-1on1s' as FormSection, label: 'Weekly 1-on-1s' },
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setActiveSection(tab.key)}
                className={cn(
                  'relative min-h-11 shrink-0 whitespace-nowrap rounded-t-xl px-4 text-[13px] font-semibold transition-all duration-180 sm:px-5 sm:text-sm',
                  activeSection === tab.key
                    ? 'text-foreground'
                    : 'text-muted-foreground hover:text-foreground/80'
                )}
              >
                {tab.label}
                {activeSection === tab.key && (
                  <div className="absolute inset-x-2 bottom-0 h-0.5 rounded-full bg-primary" />
                )}
              </button>
            ))}
          </div>
        </div>

        {/* ── Content ── */}
        {activeSection === 'interviews' ? (
          <>
            {/* Sub-tabs */}
            <div className="mb-8 flex gap-2">
              {[
                { key: 'forms' as InterviewSubTab, label: 'Forms' },
                { key: 'responses' as InterviewSubTab, label: 'Responses' },
              ].map((sub) => (
                <button
                  key={sub.key}
                  onClick={() => setInterviewSubTab(sub.key)}
                  className={cn(
                    'micro-label min-h-10 rounded-full border px-4 transition-all duration-180',
                    interviewSubTab === sub.key
                      ? 'border-primary/25 bg-primary/10 !text-primary'
                      : 'border-border/50 hover:border-border/80 hover:text-foreground'
                  )}
                >
                  {sub.label}
                </button>
              ))}
            </div>

            {interviewSubTab === 'forms' ? (
              <>
                {/* Interview Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mb-10">
                  {interviewCards.map((card, i) => (
                    <div
                      key={card.number}
                      onClick={() => navigate(card.path)}
                      className={cn(
                        'group relative flex flex-col rounded-2xl cursor-pointer transition-all duration-300',
                        'bg-card/60 backdrop-blur-sm',
                        'border border-[rgba(255,106,0,0.18)] shadow-[0_6px_18px_rgba(0,0,0,0.28)]',
                        cardBorderAccents[i],
                        'hover:-translate-y-1',
                        'hover:shadow-[0_8px_40px_-12px_rgba(0,0,0,0.5)]'
                      )}
                    >
                      {/* Card content */}
                      <div className="p-6 pb-5">
                        <div className="flex items-center gap-3.5 mb-4">
                          <div
                            className={cn(
                              'w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0',
                              badgeGradients[i],
                              badgeGlows[i],
                              'transition-all duration-300 group-hover:scale-105'
                            )}
                          >
                            <span className="text-white font-bold text-base">{card.number}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <h3 className="font-semibold text-foreground text-[15px] leading-tight">{card.title}</h3>
                          </div>
                          <ChevronRight className="w-4.5 h-4.5 text-muted-foreground/40 group-hover:text-foreground/60 transition-all duration-200 group-hover:translate-x-0.5 flex-shrink-0" />
                        </div>
                        <p className="text-sm text-muted-foreground leading-relaxed pl-[3.25rem]">{card.subtitle}</p>
                        <div className="pl-[3.25rem] mt-3" onClick={(e) => e.stopPropagation()}>
                          <div className="flex flex-wrap gap-2">{card.texts.map((s) => <RecruitTextButton key={s} step={s} />)}</div>
                        </div>
                      </div>

                      {/* Bottom accent line */}
                      <div className={cn(
                        'h-px mx-6 mb-0 rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300',
                        badgeGradients[i]
                      )} />
                      <div className="h-4" />
                    </div>
                  ))}
                </div>

                {/* Interview Process Summary */}
                <div className="rounded-2xl border border-[rgba(255,106,0,0.18)] bg-card/40 backdrop-blur-sm overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
                  <div className="px-6 py-5 border-b border-white/[0.04]">
                    <h3 className="font-semibold text-foreground text-[15px]">Interview Process</h3>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                      Three calls, in order, a day apart. Book the next call before you hang up. Send the recruit text, never an /app link.
                    </p>
                  </div>
                  <div className="px-6 py-4 space-y-1">
                    {[
                      { num: 1, text: 'Getting to know them' },
                      { num: 2, text: 'Pay, schedule, commitment' },
                      { num: 3, text: 'Decision and offer' },
                    ].map((item, i) => (
                      <div key={item.num} className="flex items-center gap-3.5 py-2 text-sm">
                        <div
                          className={cn(
                            'w-6 h-6 rounded-md flex items-center justify-center flex-shrink-0',
                            badgeGradients[i],
                            'opacity-85'
                          )}
                        >
                          <span className="text-white font-semibold text-[10px]">{item.num}</span>
                        </div>
                        <span className="text-foreground font-medium">Call {item.num}</span>
                        <span className="hidden sm:inline text-muted-foreground/70">-</span>
                        <span className="hidden sm:inline text-muted-foreground">{item.text}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="mt-6 rounded-2xl border border-[rgba(255,106,0,0.18)] bg-card/40 p-6 shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
                  <h3 className="text-[15px] font-semibold text-foreground">Interview process guide and practice</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted-foreground">Intro call script, after-call follow-up with the IQ test, first call, and a recruiting call practice.</p>
                  <div className="mt-4 flex flex-wrap gap-3">
                    <Link to="/app/interview-process" className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 text-sm font-semibold text-foreground hover:bg-secondary">Open the guide</Link>
                    <Link to="/app/interview-process?tab=practice" className="inline-flex min-h-11 items-center rounded-xl border border-primary/25 bg-primary/10 px-4 text-sm font-semibold text-primary">Practice a recruiting call</Link>
                  </div>
                </div>

                {/* Recruit Videos */}
                <div className="mt-6 rounded-2xl border border-[rgba(255,106,0,0.18)] bg-card/40 backdrop-blur-sm overflow-hidden shadow-[0_6px_18px_rgba(0,0,0,0.28)]">
                  <div className="px-6 py-5 border-b border-white/[0.04]">
                    <h3 className="font-semibold text-foreground text-[15px]">Recruit videos</h3>
                    <p className="text-sm text-muted-foreground mt-1 leading-relaxed">
                      Which video goes in each recruit text.
                    </p>
                  </div>
                  <div className="px-6 py-4 space-y-2">
                    {[
                      {
                        label: 'V1 Intro',
                        recorded: RECRUIT_VIDEOS.v1Intro,
                        stopgap: "Stopgap in texts: Drive intro video (Drive title says 'Academy')",
                        stopgapHref: RECRUIT_VIDEOS.introDrive,
                      },
                      {
                        label: 'V2 Summer and pay',
                        recorded: RECRUIT_VIDEOS.v2Summer,
                        stopgap: "Stopgap in texts: Drive pay video (Drive title says 'Academy')",
                        stopgapHref: RECRUIT_VIDEOS.payDrive,
                      },
                      {
                        label: 'V5 Parents',
                        recorded: RECRUIT_VIDEOS.v5Parents,
                        stopgap: 'Texts send the Parents page until this is recorded.',
                        stopgapHref: null as string | null,
                      },
                    ].map((row) => (
                      <div key={row.label} className="flex flex-wrap items-center gap-2.5 py-1.5 text-sm">
                        <span className="text-foreground font-medium">{row.label}</span>
                        {row.recorded ? (
                          <a
                            href={row.recorded}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline underline-offset-4"
                          >
                            <span>Watch</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="micro-label rounded-full border border-border/50 px-2.5 py-1 text-muted-foreground">
                            Not recorded yet
                          </span>
                        )}
                        {row.recorded ? (
                          <span className="text-xs text-muted-foreground">Live · sent in recruit texts</span>
                        ) : row.stopgapHref ? (
                          <a
                            href={row.stopgapHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground underline-offset-4 hover:underline"
                          >
                            <span>{row.stopgap}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        ) : (
                          <span className="text-xs text-muted-foreground">{row.stopgap}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <InterviewResponsesTable />
            )}
          </>
        ) : (
          <WeeklyOneOnOnesContent />
        )}
      </main>
    </AppLayout>
  );
}
