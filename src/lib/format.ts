import type { Interval } from './types';

const compactNumber = new Intl.NumberFormat('en', {
  notation: 'compact',
  maximumFractionDigits: 1
});
const signedPercent = new Intl.NumberFormat('en', {
  style: 'percent',
  signDisplay: 'exceptZero',
  maximumFractionDigits: 0
});
const plainPercent = new Intl.NumberFormat('en', { style: 'percent', maximumFractionDigits: 0 });
const regions = new Intl.DisplayNames(['en'], { type: 'region' });

export const compact = (value: number) => compactNumber.format(value);
export const percent = (ratio: number) => plainPercent.format(ratio);
export const change = (ratio: number) => signedPercent.format(ratio);
export const signed = (value: number) => (value > 0 ? '+' : '') + compact(value);

export function duration(seconds: number) {
  const total = Math.round(seconds);
  const [minutes, rest] = [Math.floor(total / 60), total % 60];
  if (!minutes) return `${rest}s`;
  return rest ? `${minutes}m ${rest}s` : `${minutes}m`;
}

export const sourceName = (key: string) => key || 'Direct / None';
export const unknown = (key: string) => key || 'Unknown';

export function countryName(code: string) {
  if (!code) return 'Unknown';
  try {
    return regions.of(code) ?? code;
  } catch {
    return code;
  }
}

const formats: Record<Interval, Intl.DateTimeFormatOptions> = {
  hour: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' },
  day: { day: 'numeric', month: 'short' },
  week: { day: 'numeric', month: 'short' },
  month: { month: 'short', year: '2-digit' }
};

export function bucketName(bucket: string, interval: Interval) {
  const instant = Date.parse(
    `${bucket.replace(' ', 'T')}${bucket.length > 10 ? '' : 'T00:00:00'}Z`
  );
  return new Intl.DateTimeFormat('en-GB', { ...formats[interval], timeZone: 'UTC' }).format(
    instant
  );
}
