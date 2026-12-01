import { AppLayout } from '@/components/layout/AppLayout';
import { PageBackButton } from '@/components/shared/PageBackButton';
import { InterviewChecklist } from '@/components/interviews/InterviewChecklist';
import source from '@/data/interviews/interview-2.md?raw';

export default function Interview2Page() {
  return (
    <AppLayout>
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 print:max-w-none print:p-0">
        <PageBackButton to="/app/interviews" label="Forms" className="print:hidden" />
        <InterviewChecklist source={source} />
      </div>
    </AppLayout>
  );
}
