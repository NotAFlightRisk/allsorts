import { describe, expect, it } from 'vitest';
import { readFilters, writeFilters } from '../src/lib/filters';

const read = (search: string) => readFilters(new URLSearchParams(search));

describe('filters', () => {
  it('round-trips every filter through the url', () => {
    const search =
      '?sites=3,7&from=2026-01-01&to=2026-01-31&compare&bots&source=Hacker+News&page=%2Fa%26b';
    expect(writeFilters(read(search))).toBe(search);
  });

  it('defaults to the last 28 days of every site with bots hidden', () => {
    expect(read('')).toEqual({
      sites: [],
      range: '28d',
      from: null,
      to: null,
      compare: false,
      bots: false,
      dims: {}
    });
    expect(writeFilters(read(''))).toBe('?');
  });

  it('ignores junk site ids, ranges and dates', () => {
    const filters = read('sites=1,x,-2,1.5,4&range=forever&from=2026-02-30&to=2026-03-01');
    expect(filters.sites).toEqual([1, 4]);
    expect(filters.range).toBe('28d');
    expect(filters.from).toBeNull();
  });

  it("shrugs off a month that doesn't exist", () => {
    expect(read('from=2026-13-01&to=2026-13-02').range).toBe('28d');
  });

  it('refuses a custom range that ends before it starts', () => {
    expect(read('from=2026-03-02&to=2026-03-01').range).toBe('28d');
  });

  it('keeps an empty dimension value, as Direct traffic has no source', () => {
    const filters = read('source=');
    expect(filters.dims).toEqual({ source: '' });
    expect(writeFilters(filters)).toBe('?source');
  });
});
