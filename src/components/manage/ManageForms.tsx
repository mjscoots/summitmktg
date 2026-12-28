import { useSearchParams } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { InterviewsSection } from '@/components/interviews/InterviewsSection';
import WeeklyOneOnOnesContent from '@/pages/app/WeeklyOneOnOnesContent';

// Dec 22 2026: the Manager Meeting tab is gone. ManagerMeetingPage and its route stay in the app, unlinked.
// The old Forms page is now the body of the Manage page: the two toggles and everything under them, unchanged.
type FormSection = 'interviews' | 'weekly-1on1s';

export function ManageForms() {
  const [searchParams, setSearchParams] = useSearchParams();
  // The open toggle lives in the address, so links and Back land on the right one: /app/manage?section=weekly-1on1s
  const activeSection: FormSection = searchParams.get('section') === 'weekly-1on1s' ? 'weekly-1on1s' : 'interviews';
  const setActiveSection = (section: FormSection) =>
    setSearchParams((previous) => {
      const next = new URLSearchParams(previous);
      next.set('section', section);
      return next;
    }, { replace: true });

  return (
    <>
        {/* ── Section Toggle Tabs ── */}
        <div className="relative mb-8 sm:mb-10" role="tablist" aria-label="Manage">
          <div className="absolute inset-x-0 bottom-0 h-px bg-border/50" />
          <div className="-mx-4 flex gap-1 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {[
              { key: 'interviews' as FormSection, label: 'Interviews' },
              { key: 'weekly-1on1s' as FormSection, label: 'Weekly 1-on-1s' },
            ].map((tab) => (
              <button
                key={tab.key}
                role="tab"
                aria-selected={activeSection === tab.key}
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
          <InterviewsSection />
        ) : (
          <WeeklyOneOnOnesContent />
        )}
    </>
  );
}
