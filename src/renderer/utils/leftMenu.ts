export const DIVIDER_PREFIX = 'divider:';

export const isDivider = (id: string): boolean => id.startsWith(DIVIDER_PREFIX);

export const newDividerId = (): string => `${DIVIDER_PREFIX}${Date.now().toString(36)}`;

/**
 * The saved order minus ids this version doesn't know (added separators stay), with items
 * the save predates placed after their default neighbour. A removed default separator
 * comes back here and stays out of sight through the hidden list.
 */
export function arrangeMenu(defaults: readonly string[], saved: readonly string[]): string[] {
  const known = new Set(defaults);
  const out = saved.filter((id, i) => (known.has(id) || isDivider(id)) && saved.indexOf(id) === i);
  defaults.forEach((id, i) => {
    if (out.includes(id)) return;
    const before = defaults
      .slice(0, i)
      .reverse()
      .find(d => out.includes(d));
    out.splice(before ? out.indexOf(before) + 1 : 0, 0, id);
  });
  return out;
}

/** What the sidebar shows: hidden items out, and no separator at either end or doubled. */
export function visibleMenu(order: readonly string[], hidden: readonly string[]): string[] {
  const out: string[] = [];
  for (const id of order) {
    if (hidden.includes(id)) continue;
    if (isDivider(id) && (!out.length || isDivider(out[out.length - 1]))) continue;
    out.push(id);
  }
  while (out.length && isDivider(out[out.length - 1])) out.pop();
  return out;
}
