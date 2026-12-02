/** Public and nav hide-list for Life and Fiber. Routes stay reachable by URL. */
export const HIDDEN_VERTICALS = ['Fiber', 'Life'] as const;

export function isHiddenVertical(vertical: string | null | undefined): boolean {
  const v = (vertical || '').trim();
  return v === 'Fiber' || v === 'Life' || v.toLowerCase() === 'fiber' || v.toLowerCase() === 'life';
}

export function isVisibleVertical(vertical: string | null | undefined): boolean {
  return !isHiddenVertical(vertical);
}
