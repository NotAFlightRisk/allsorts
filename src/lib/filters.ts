export const ranges = [
  'today',
  'yesterday',
  '7d',
  '28d',
  '91d',
  'month',
  'last-month',
  '12mo'
] as const;
export const dims = ['source', 'page', 'entry', 'country', 'browser', 'os', 'screen'] as const;

export type Range = (typeof ranges)[number] | 'custom';
export type Dim = (typeof dims)[number];

export interface Filters {
  sites: number[];
  range: Range;
  from: string | null;
  to: string | null;
  compare: boolean;
  bots: boolean;
  dims: Partial<Record<Dim, string>>;
}

const isDate = (value: string | null): value is string =>
  !!value &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  !Number.isNaN(Date.parse(value)) &&
  new Date(value).toISOString().startsWith(value);

export function readFilters(params: URLSearchParams): Filters {
  const from = params.get('from');
  const to = params.get('to');
  const custom = isDate(from) && isDate(to) && from <= to;
  const range = params.get('range') as Range;
  return {
    sites: (params.get('sites') ?? '')
      .split(',')
      .map(Number)
      .filter((id) => Number.isInteger(id) && id > 0),
    range: custom ? 'custom' : ranges.includes(range as never) ? range : '28d',
    from: custom ? from : null,
    to: custom ? to : null,
    compare: params.has('compare'),
    bots: params.has('bots'),
    dims: Object.fromEntries(
      dims.filter((dim) => params.has(dim)).map((dim) => [dim, params.get(dim)])
    )
  };
}

export function writeFilters(filters: Filters) {
  const params = new URLSearchParams();
  if (filters.sites.length) params.set('sites', filters.sites.join(','));
  if (filters.range === 'custom' && filters.from && filters.to) {
    params.set('from', filters.from);
    params.set('to', filters.to);
  } else if (filters.range !== '28d') {
    params.set('range', filters.range);
  }
  if (filters.compare) params.set('compare', '');
  if (filters.bots) params.set('bots', '');
  for (const dim of dims) if (filters.dims[dim] !== undefined) params.set(dim, filters.dims[dim]);
  const search = params
    .toString()
    .replace(/=(?=&|$)/g, '')
    .replaceAll('%2C', ',');
  return search ? `?${search}` : '?';
}
