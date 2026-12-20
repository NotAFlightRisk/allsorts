import type { Traffic } from './types';

export const coloured = 8;

// The eight biggest of the chosen sites get a colour each, the rest share Other
export function siteColours(traffic: Traffic, chosen: number[]) {
  const ranked = [...chosen].sort(
    (a, b) => (traffic.totals[b]?.now.visitors ?? 0) - (traffic.totals[a]?.now.visitors ?? 0)
  );
  return new Map(ranked.map((id, i) => [id, i < coloured ? i + 1 : 0]));
}

export const colourVar = (slot: number | undefined) => (slot ? `site-${slot}` : 'site-other');
