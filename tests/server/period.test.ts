import { describe, expect, it } from 'vitest';
import { readFilters } from '../../src/lib/filters';
import { midnight, period } from '../../src/lib/server/period';

const at = (search: string, now: string, tz = 'Europe/London') =>
  period(readFilters(new URLSearchParams(search)), tz, Date.parse(now));
const iso = (seconds: number) => new Date(seconds * 1000).toISOString();

describe('period', () => {
  it('finds local midnight either side of a clock change', () => {
    expect(iso(midnight('2026-03-29', 'Europe/London'))).toBe('2026-03-29T00:00:00.000Z');
    expect(iso(midnight('2026-03-30', 'Europe/London'))).toBe('2026-03-29T23:00:00.000Z');
    expect(iso(midnight('2026-07-01', 'America/New_York'))).toBe('2026-07-01T04:00:00.000Z');
  });

  it('uses the local date, not the UTC one', () => {
    const span = at('range=today', '2026-07-01T23:30:00Z');
    expect(span.start).toBe('2026-07-02');
    expect(span.interval).toBe('hour');
    expect(span.buckets).toHaveLength(24);
  });

  it('compares last month with the whole month before it', () => {
    const span = at('range=last-month', '2026-03-31T12:00:00Z');
    expect([span.start, span.end]).toEqual(['2026-02-01', '2026-03-01']);
    expect(iso(span.previous.from)).toBe('2026-01-01T00:00:00.000Z');
    expect(iso(span.previous.to)).toBe('2026-02-01T00:00:00.000Z');
  });

  it('compares a day count with the same number of days just before', () => {
    const span = at('range=7d', '2026-05-10T12:00:00Z', 'UTC');
    expect([span.start, span.end]).toEqual(['2026-05-04', '2026-05-11']);
    expect(iso(span.previous.from)).toBe('2026-04-27T00:00:00.000Z');
    expect(span.previous.buckets).toHaveLength(7);
  });

  it('includes the last day of a custom range', () => {
    const span = at('from=2026-01-01&to=2026-01-01', '2026-05-10T12:00:00Z', 'UTC');
    expect(span.end).toBe('2026-01-02');
    expect(span.interval).toBe('hour');
  });

  it('picks bigger buckets for longer ranges', () => {
    const now = '2026-05-10T12:00:00Z';
    expect(at('range=91d', now).interval).toBe('day');
    expect(at('from=2025-11-01&to=2026-05-01', now).interval).toBe('week');
    const year = at('range=12mo', now);
    expect(year.interval).toBe('month');
    expect(year.buckets).toEqual(expect.arrayContaining(['2025-06-01', '2026-05-01']));
    expect(year.buckets).toHaveLength(12);
  });
});
