import { Link } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { isManagerOrAbove } from '@/lib/roles';

type Item = { to: string; label: string; sub?: string };
const ROOKIE: Item[] = [
  { to: '/app/training/summer-sales-manual', label: 'Rookie Manual', sub: 'Summer Sales Manual' },
  { to: '/app/training/learn-your-pitch', label: 'Learn Your Pitch' },
  { to: '/app/training/videos', label: 'Training videos' },
  { to: '/summer-checklist', label: 'Bootcamp' },
];
const MANAGER: Item[] = [
  { to: '/app/training/manager-manual', label: 'Manager Manual' },
  { to: '/app/training/management-basics', label: 'Recruiting Resources' },
  // Dec 16: hidden, these videos live in the main Videos library.
  // { to: '/app/training/manager-videos', label: 'Manager videos' },
  { to: '/app/training/videos', label: 'Training videos', sub: 'Rookie training videos' },
];

function Section({ title, items }: { title: string; items: Item[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{title}</h2>
      <ul className="space-y-3">
        {items.map((i) => (
          <li key={i.to}>
            <Link to={i.to} className="flex min-h-11 flex-col justify-center rounded-lg border border-border bg-card p-4 hover:border-primary transition-colors">
              <span className="font-medium">{i.label}</span>
              {i.sub && <span className="text-sm text-muted-foreground">{i.sub}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function PortalTraining() {
  const { role } = useAuth();
  return (
    <div className="space-y-8">
      <h1 className="text-3xl font-bold">Training</h1>
      <Section title="Library" items={[{ to: '/portal/training/library', label: 'Materials library', sub: 'Every training material, with source, type and audience' }]} />
      <Section title="Start here" items={[{ to: '/portal/training/onboarding', label: 'Rep onboarding' }]} />
      <Section title="Door sales" items={[{ to: '/portal/training/sales-outline', label: 'Rookie sales outline' }]} />
      <Section title="Weekly 1:1s" items={[
        { to: '/portal/training/one-on-one', label: 'Running a 1:1' },
        { to: '/portal/one-on-ones', label: 'Weekly 1:1 forms' },
      ]} />
      <Section title="Recruiting" items={[
        { to: '/portal/training/outline', label: 'Recruiting training outline (2 hours)' },
        { to: '/portal/training/script', label: 'Recruiting training script (2 hours)' },
        ...(isManagerOrAbove(role) ? [{ to: '/portal/training/cold-leads', label: 'Cold lead texts' }] : []),
      ]} />
      <Section title="Rookie training" items={ROOKIE} />
      {isManagerOrAbove(role) && <Section title="Manager training" items={MANAGER} />}
    </div>
  );
}
