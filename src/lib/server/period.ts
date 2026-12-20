import { addDays, addMonths, daysBetween, monthStart, utc } from '#lib/dates.js';
import type { Filters, Range } from '#lib/filters.js';

export type Interval = 'hour' | 'day' | 'week' | 'month';

export interface Span {
  from: number;
  to: number;
}

export interface Period extends Span {
  tz: string;
  start: string;
  end: string;
  interval: Interval;
  buckets: string[];
  previous: Span & { buckets: string[] };
  today: number;
}

const pad = (n: number) => String(n).padStart(2, '0');
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const monday = (date: string) => addDays(date, -((new Date(utc(date)).getUTCDay() + 6) % 7));

// The wall clock in tz at an instant, read back as if it were UTC
function wallClock(ms: number, tz: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    hourCycle: 'h23',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric'
  }).formatToParts(ms);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    get('hour'),
    get('minute'),
    get('second')
  );
}

export function midnight(date: string, tz: string) {
  const guess = utc(date);
  const first = guess - (wallClock(guess, tz) - guess);
  return (guess - (wallClock(first, tz) - first)) / 1000;
}

export const today = (tz: string, now = Date.now()) => iso(wallClock(now, tz));

const spans: Record<Range, (now: string, filters: Filters) => [string, string]> = {
  today: (now) => [now, addDays(now, 1)],
  yesterday: (now) => [addDays(now, -1), now],
  '7d': (now) => [addDays(now, -6), addDays(now, 1)],
  '28d': (now) => [addDays(now, -27), addDays(now, 1)],
  '91d': (now) => [addDays(now, -90), addDays(now, 1)],
  month: (now) => [monthStart(now), addDays(now, 1)],
  'last-month': (now) => [addMonths(monthStart(now), -1), monthStart(now)],
  '12mo': (now) => [addMonths(monthStart(now), -11), addDays(now, 1)],
  custom: (_, filters) => [filters.from!, addDays(filters.to!, 1)]
};

const monthly: Partial<Record<Range, number>> = { month: 1, 'last-month': 1, '12mo': 12 };

function before(range: Range, start: string, end: string): [string, string] {
  const months = monthly[range];
  if (months) return [addMonths(start, -months), addMonths(end, -months)];
  return [addDays(start, -daysBetween(start, end)), start];
}

const intervals: [number, Interval][] = [
  [2, 'hour'],
  [92, 'day'],
  [200, 'week']
];

export function buckets(start: string, end: string, interval: Interval) {
  const keys: string[] = [];
  if (interval === 'hour') {
    for (let date = start; date < end; date = addDays(date, 1)) {
      for (let hour = 0; hour < 24; hour++) keys.push(`${date} ${pad(hour)}:00:00`);
    }
    return keys;
  }
  const first = { day: start, week: monday(start), month: monthStart(start) }[interval];
  const next = (date: string) =>
    interval === 'month' ? addMonths(date, 1) : addDays(date, interval === 'week' ? 7 : 1);
  for (let date = first; date < end; date = next(date)) keys.push(date);
  return keys;
}

export function period(filters: Filters, tz: string, now = Date.now()): Period {
  const current = today(tz, now);
  const [start, end] = spans[filters.range](current, filters);
  const [prevStart, prevEnd] = before(filters.range, start, end);
  const days = daysBetween(start, end);
  const interval = intervals.find(([max]) => days <= max)?.[1] ?? 'month';
  return {
    tz,
    start,
    end,
    interval,
    buckets: buckets(start, end, interval),
    from: midnight(start, tz),
    to: midnight(end, tz),
    previous: {
      from: midnight(prevStart, tz),
      to: midnight(prevEnd, tz),
      buckets: buckets(prevStart, prevEnd, interval)
    },
    today: midnight(current, tz)
  };
}
