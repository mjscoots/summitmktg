import { AppLayout } from '@/components/layout/AppLayout';
import { NotificationPreferences } from '@/components/notifications/NotificationPreferences';

/** Notification settings, on their own page. */
export default function NotificationsPage() {
  return (
    <AppLayout>
      <div className="mx-auto min-w-0 w-full max-w-full overflow-x-hidden px-4 py-6 sm:max-w-2xl sm:px-6 sm:py-8">
        <header className="mb-5 border-b border-white/[0.08] pb-4 [.light_&]:border-border">
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground">Notifications</h1>
          <p className="mt-1 text-[13px] text-muted-foreground">Choose what reaches you.</p>
        </header>
        <NotificationPreferences />
      </div>
    </AppLayout>
  );
}
