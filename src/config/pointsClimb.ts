export interface ClimbTier {
  key: string;
  name: string;
  minPoints: number;
}

export const CLIMB_TIERS: ClimbTier[] = [
  { key: 'base-camp', name: 'Base Camp', minPoints: 0 },
  { key: 'trailhead', name: 'Trailhead', minPoints: 1000 },
  { key: 'switchback', name: 'Switchback', minPoints: 2500 },
  { key: 'ridge', name: 'Ridge', minPoints: 5000 },
  { key: 'ascent', name: 'Ascent', minPoints: 10000 },
  { key: 'summit', name: 'Summit', minPoints: 20000 },
];

// Placeholder point marks. Mathew sets the real numbers here.
export const CLIMB_THRESHOLDS_ARE_PLACEHOLDERS = true;

export function tierFor(points: number) {
  const safePoints = Number.isFinite(points) ? Math.max(0, points) : 0;
  const currentIndex = CLIMB_TIERS.reduce(
    (index, tier, tierIndex) => safePoints >= tier.minPoints ? tierIndex : index,
    0,
  );
  const current = CLIMB_TIERS[currentIndex];
  const next = CLIMB_TIERS[currentIndex + 1] ?? null;

  if (!next) {
    return { current, next, pointsToNext: 0, pct: 100 };
  }

  const pointsToNext = Math.max(0, Math.ceil(next.minPoints - safePoints));
  const pct = Math.min(
    100,
    Math.max(0, ((safePoints - current.minPoints) / (next.minPoints - current.minPoints)) * 100),
  );

  return { current, next, pointsToNext, pct };
}
