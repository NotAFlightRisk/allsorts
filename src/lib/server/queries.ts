import { PLAUSIBLE_URL } from '$app/env/private';
import type { Filters } from '#lib/filters.js';
import type {
  Change,
  Counts,
  Entry,
  Goal,
  Interval,
  Metric,
  Page,
  Ranked,
  Site,
  Traffic
} from '#lib/types.js';
import { cached } from './cache';
import { query, type Row } from './clickhouse';
import { period, type Period } from './period';
import { params, where, withBots, type Scope } from './sql';

const past = 86_400_000;
const live = 60_000;

const metrics: Metric[] = ['visitors', 'visits', 'pageviews'];

const bucketSql: Record<Interval, string> = {
  hour: 'toStartOfHour(start, {tz:String})',
  day: 'toDate(start, {tz:String})',
  week: 'toMonday(start, {tz:String})',
  month: 'toStartOfMonth(start, {tz:String})'
};

const columns = [
  'site_id',
  'referrer_source',
  'country_code',
  'browser',
  'operating_system',
  'screen_size',
  'entry_page',
  'weekday',
  'hour'
] as const;

type Column = (typeof columns)[number];

const sets = {
  sites: ['site_id'],
  sources: ['referrer_source'],
  flows: ['referrer_source', 'site_id'],
  countries: ['country_code'],
  browsers: ['browser'],
  systems: ['operating_system'],
  screens: ['screen_size'],
  entries: ['site_id', 'entry_page'],
  busy: ['weekday', 'hour']
} satisfies Record<string, Column[]>;

type SetName = keyof typeof sets;

// ClickHouse's grouping() sets a bit for every column a row was NOT grouped by
const masks = Object.fromEntries(
  Object.entries(sets).map(([name, set]) => [
    name,
    columns.reduce(
      (bits, column, i) =>
        (set as Column[]).includes(column) ? bits : bits | (1 << (columns.length - 1 - i)),
      0
    )
  ])
) as Record<SetName, number>;

type Breakdown = Row &
  Record<Column, string | number> & {
    set: number;
    visitors: number;
    visits: number;
    bounces: number;
    duration: number;
  };

type TrafficRow = Row & { site_id: number; bucket: string; set: number } & Counts;

type PageRow = Row & {
  site_id: number;
  pathname: string;
  visitors: number;
  views: number;
  time: number;
  engaged: number;
  scroll: number;
  scrolls: number;
};

function merge<T extends Row>(parts: T[][], dims: string[]) {
  const rows = new Map<string, T>();
  for (const row of parts.flat()) {
    const id = dims.map((dim) => row[dim]).join('|');
    const seen = rows.get(id) as Row | undefined;
    if (!seen) {
      rows.set(id, { ...row });
      continue;
    }
    for (const [field, value] of Object.entries(row)) {
      if (!dims.includes(field) && typeof value === 'number')
        seen[field] = Number(seen[field]) + value;
    }
  }
  return [...rows.values()];
}

// Finished days never change, so a range splits at midnight: the past part is cached all
// day and only today's sliver goes back to ClickHouse
function run<T extends Row>(
  scope: Scope,
  today: number,
  dims: string[],
  build: (part: Scope) => string
) {
  const parts: Scope[] = [];
  if (scope.from < today) parts.push({ ...scope, to: Math.min(scope.to, today) });
  if (scope.to > today) parts.push({ ...scope, from: Math.max(scope.from, today) });
  return Promise.all(
    parts.map((part) => {
      const sql = build(part);
      const values = params(part);
      const ttl = part.to <= today ? past : live;
      return cached(JSON.stringify([sql, values]), ttl, () => query<T>(sql, values));
    })
  ).then((results) => (results.length > 1 ? merge(results, dims) : (results[0] ?? [])));
}

export const sites = () =>
  cached('sites', 600_000, () =>
    query<Row & Site>(
      'SELECT site_id AS id, topK(1)(hostname)[1] AS domain FROM sessions_v2 GROUP BY site_id ORDER BY domain'
    )
  );

const required = {
  events_v2: [
    'timestamp',
    'name',
    'site_id',
    'user_id',
    'session_id',
    'pathname',
    'referrer_source',
    'country_code',
    'screen_size',
    'operating_system',
    'browser',
    'engagement_time',
    'scroll_depth'
  ],
  sessions_v2: [
    'session_id',
    'sign',
    'site_id',
    'user_id',
    'hostname',
    'start',
    'is_bounce',
    'entry_page',
    'pageviews',
    'duration',
    'referrer_source',
    'country_code',
    'screen_size',
    'operating_system',
    'browser'
  ]
};

export const missingColumns = () =>
  cached('schema', 300_000, async () => {
    const rows = await query<Row & { table: string; name: string }>(
      "SELECT table, name FROM system.columns WHERE database = currentDatabase() AND table IN ('events_v2', 'sessions_v2')"
    );
    const found = new Set(rows.map((row) => `${row.table}.${row.name}`));
    return Object.entries(required)
      .flatMap(([table, names]) => names.map((name) => `${table}.${name}`))
      .filter((column) => !found.has(column));
  });

const trafficRows = (scope: Scope, p: Period) =>
  run<TrafficRow>(
    scope,
    p.today,
    ['site_id', 'bucket', 'set'],
    (part) => `${withBots(part)}
SELECT site_id, ${bucketSql[p.interval]} AS bucket, grouping(site_id, bucket) AS set,
  uniq(user_id) AS visitors, sum(sign) AS visits, sum(sign * pageviews) AS pageviews
FROM sessions_v2
WHERE ${where(part, 'sessions')}
GROUP BY GROUPING SETS ((site_id, bucket), (site_id))`
  );

const breakdownRows = (scope: Scope, p: Period) =>
  run<Breakdown>(
    scope,
    p.today,
    [...columns, 'set'],
    (part) => `${withBots(part)}
SELECT ${columns.slice(0, 7).join(', ')},
  toDayOfWeek(start, 0, {tz:String}) AS weekday, toHour(start, {tz:String}) AS hour,
  grouping(${columns.join(', ')}) AS set,
  uniq(user_id) AS visitors, sum(sign) AS visits,
  sum(sign * is_bounce) AS bounces, sum(sign * duration) AS duration
FROM sessions_v2
WHERE ${where(part, 'sessions')}
GROUP BY GROUPING SETS (${Object.values(sets)
      .map((set) => `(${set.join(', ')})`)
      .join(', ')})
ORDER BY visitors DESC
LIMIT 200 BY set`
  );

const pageRows = (scope: Scope, p: Period) =>
  run<PageRow>(
    scope,
    p.today,
    ['site_id', 'pathname'],
    (part) => `${withBots(part)}
SELECT site_id, pathname,
  countIf(page_views > 0) AS visitors, sum(page_views) AS views,
  sum(page_time) AS time, countIf(has_time) AS engaged,
  sumIf(max_scroll, has_scroll) AS scroll, countIf(has_scroll) AS scrolls
FROM (
  SELECT site_id, pathname, user_id,
    countIf(name = 'pageview') AS page_views,
    sumIf(engagement_time, name = 'engagement') AS page_time,
    countIf(name = 'engagement') > 0 AS has_time,
    countIf(name = 'engagement' AND scroll_depth <= 100) > 0 AS has_scroll,
    maxIf(scroll_depth, name = 'engagement' AND scroll_depth <= 100) AS max_scroll
  FROM events_v2
  WHERE ${where(part, 'events')} AND name IN ('pageview', 'engagement')
  GROUP BY site_id, pathname, user_id
)
GROUP BY site_id, pathname
ORDER BY visitors DESC, views DESC
LIMIT 100`
  );

const goalRows = (scope: Scope, p: Period) =>
  run<Row & { name: string; visitors: number; events: number }>(
    scope,
    p.today,
    ['name'],
    (part) => `${withBots(part)}
SELECT name, uniq(user_id) AS visitors, count() AS events
FROM events_v2
WHERE ${where(part, 'events')} AND name NOT IN ('pageview', 'engagement')
GROUP BY name
ORDER BY visitors DESC
LIMIT 50`
  );

const botRows = (scope: Scope, p: Period) =>
  run<Row & { visits: number }>(
    scope,
    p.today,
    [],
    (part) => `${withBots(part, true)}
SELECT sum(sign) AS visits FROM sessions_v2 WHERE ${where(part, 'sessions', true)}`
  );

const pick = (rows: Breakdown[], set: SetName) => rows.filter((row) => row.set === masks[set]);
const key = (value: string | number) => String(value).replaceAll('\x00', '');

function ranked(
  rows: Breakdown[],
  set: SetName,
  column: Column,
  before?: Breakdown[] | null
): Ranked[] {
  const old = new Map(before && pick(before, set).map((row) => [key(row[column]), row.visitors]));
  return pick(rows, set).map((row) => ({
    key: key(row[column]),
    visitors: row.visitors,
    ...(before && { before: old.get(key(row[column])) ?? 0 })
  }));
}

function movers(now: Change[], before: Change[], count = 5) {
  const all = new Map(now.map((item) => [`${item.site}|${item.key}`, { ...item }]));
  for (const item of before) {
    const id = `${item.site}|${item.key}`;
    const seen = all.get(id);
    if (seen) seen.before = item.before;
    else all.set(id, { ...item, now: 0 });
  }
  const sorted = [...all.values()]
    .filter((item) => item.now !== item.before)
    .sort((a, b) => b.now - b.before - (a.now - a.before));
  const ups = sorted.filter((item) => item.now > item.before).slice(0, count);
  const downs = sorted.filter((item) => item.now < item.before).slice(-count);
  return [...ups, ...downs];
}

function series(rows: TrafficRow[], buckets: string[]) {
  const index = new Map(buckets.map((bucket, i) => [bucket, i]));
  const empty = () =>
    Object.fromEntries(metrics.map((m) => [m, buckets.map(() => 0)])) as Record<Metric, number[]>;
  const bySite: Record<number, Record<Metric, number[]>> = {};
  for (const row of rows.filter((row) => row.set === 0)) {
    const i = index.get(row.bucket);
    if (i === undefined) continue;
    const site = (bySite[row.site_id] ??= empty());
    for (const m of metrics) site[m][i] += row[m];
  }
  return bySite;
}

const counts = (row?: Counts): Counts => ({
  visitors: row?.visitors ?? 0,
  visits: row?.visits ?? 0,
  pageviews: row?.pageviews ?? 0
});

async function traffic(now: Scope, then: Scope, p: Period, chosen: number[]): Promise<Traffic> {
  const [rows, before] = await Promise.all([trafficRows(now, p), trafficRows(then, p)]);
  const totals = (list: TrafficRow[]) =>
    new Map(list.filter((row) => row.set === 1).map((row) => [row.site_id, row]));
  const [current, old] = [totals(rows), totals(before)];
  const ids = new Set([...current.keys(), ...old.keys()]);
  let previous: Traffic['previous'] = null;
  if (now.filters.compare) {
    const oldSeries = series(before, p.previous.buckets);
    previous = Object.fromEntries(
      metrics.map((m) => [
        m,
        p.buckets.map((_, i) => chosen.reduce((sum, id) => sum + (oldSeries[id]?.[m][i] ?? 0), 0))
      ])
    ) as Record<Metric, number[]>;
  }
  return {
    buckets: p.buckets,
    interval: p.interval,
    totals: Object.fromEntries(
      [...ids].map((id) => [id, { now: counts(current.get(id)), before: counts(old.get(id)) }])
    ),
    series: series(rows, p.buckets),
    previous
  };
}

export async function dashboard(filters: Filters) {
  const known: Site[] = await sites();
  const ids = known.map((site) => site.id);
  const chosen = filters.sites.filter((id) => ids.includes(id));
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const p = period(filters, tz);
  const now: Scope = { sites: chosen.length ? chosen : ids, from: p.from, to: p.to, tz, filters };
  const then: Scope = { ...now, from: p.previous.from, to: p.previous.to };
  const single = now.sites.length === 1;
  const domain = single ? known.find((site) => site.id === now.sites[0])?.domain : undefined;

  const breakdowns = { now: breakdownRows(now, p), then: breakdownRows(then, p) };
  const pages = { now: pageRows(now, p), then: pageRows(then, p) };
  const withBefore = <T>(current: Promise<T>, old: Promise<T>) =>
    Promise.all([current, filters.compare ? old : null]);

  return {
    sites: known,
    chosen: now.sites,
    single,
    plausible:
      domain && PLAUSIBLE_URL
        ? `${PLAUSIBLE_URL.replace(/\/$/, '')}/${encodeURIComponent(domain)}`
        : null,
    period: { start: p.start, end: p.end, interval: p.interval, tz },
    missing: await missingColumns(),
    traffic: traffic({ ...now, sites: ids }, { ...then, sites: ids }, p, now.sites),
    bots: botRows(now, p).then((rows) => rows[0]?.visits ?? 0),
    sources: withBefore(breakdowns.now, breakdowns.then).then(([rows, before]) => ({
      list: ranked(rows, 'sources', 'referrer_source', before),
      flows: pick(rows, 'flows').map((row) => ({
        source: key(row.referrer_source),
        site: Number(row.site_id),
        visitors: row.visitors
      }))
    })),
    pages: withBefore(pages.now, pages.then).then(([rows, before]) => {
      const old = new Map(before?.map((row) => [`${row.site_id}|${row.pathname}`, row.visitors]));
      return rows.map((row): Page => ({
        site: row.site_id,
        path: row.pathname,
        visitors: row.visitors,
        views: row.views,
        time: row.engaged ? row.time / row.engaged / 1000 : null,
        scroll: row.scrolls ? row.scroll / row.scrolls : null,
        ...(before && { before: old.get(`${row.site_id}|${row.pathname}`) ?? 0 })
      }));
    }),
    countries: withBefore(breakdowns.now, breakdowns.then).then(([rows, before]) =>
      ranked(rows, 'countries', 'country_code', before)
    ),
    busy: breakdowns.now.then((rows) => {
      const grid = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
      for (const row of pick(rows, 'busy'))
        grid[Number(row.weekday) - 1][Number(row.hour)] = row.visits;
      return grid;
    }),
    devices: withBefore(breakdowns.now, breakdowns.then).then(([rows, before]) => ({
      browser: ranked(rows, 'browsers', 'browser', before),
      os: ranked(rows, 'systems', 'operating_system', before),
      screen: ranked(rows, 'screens', 'screen_size', before)
    })),
    engagement: breakdowns.now.then((rows) =>
      pick(rows, 'sites')
        .filter((row) => row.visits > 0)
        .map((row) => ({
          site: Number(row.site_id),
          visits: row.visits,
          bounceRate: row.bounces / row.visits,
          duration: row.duration / row.visits
        }))
    ),
    changes: Promise.all([breakdowns.now, breakdowns.then, pages.now, pages.then]).then(
      ([rows, before, pageNow, pageBefore]) => {
        const sources = (list: Breakdown[], field: 'now' | 'before'): Change[] =>
          pick(list, 'sources').map((row) => ({
            key: key(row.referrer_source),
            now: 0,
            before: 0,
            [field]: row.visitors
          }));
        const paths = (list: PageRow[], field: 'now' | 'before'): Change[] =>
          list.map((row) => ({
            key: row.pathname,
            site: row.site_id,
            now: 0,
            before: 0,
            [field]: row.visitors
          }));
        return {
          sources: movers(sources(rows, 'now'), sources(before, 'before')),
          pages: movers(paths(pageNow, 'now'), paths(pageBefore, 'before'))
        };
      }
    ),
    goals: single
      ? Promise.all([goalRows(now, p), breakdowns.now]).then(([rows, all]) => {
          const visitors = pick(all, 'sites')[0]?.visitors ?? 0;
          return rows.map((row): Goal => ({
            name: row.name,
            visitors: row.visitors,
            events: row.events,
            rate: visitors ? row.visitors / visitors : 0
          }));
        })
      : null,
    entries: single
      ? breakdowns.now.then((rows) =>
          pick(rows, 'entries').map((row): Entry => ({
            path: String(row.entry_page),
            visits: row.visits,
            bounceRate: row.visits ? row.bounces / row.visits : 0
          }))
        )
      : null
  };
}
