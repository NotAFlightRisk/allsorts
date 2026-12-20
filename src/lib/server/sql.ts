import type { Filters } from '#lib/filters.js';

export interface Scope {
  sites: number[];
  from: number;
  to: number;
  tz: string;
  filters: Filters;
}

export type Table = 'sessions' | 'events';

const scopes: Record<Table, string> = {
  sessions:
    'site_id IN {sites:Array(UInt64)} AND start >= toDateTime({from:UInt32}) AND start < toDateTime({to:UInt32})',
  events:
    'site_id IN {sites:Array(UInt64)} AND timestamp >= toDateTime({from:UInt32}) AND timestamp < toDateTime({to:UInt32})'
};

const columns = {
  source: 'referrer_source',
  country: 'country_code',
  browser: 'browser',
  os: 'operating_system',
  screen: 'screen_size'
} as const;

// A bot here is a visit that saw one page, did nothing and never sent the engagement ping
const bots = `bots AS (
  SELECT session_id FROM events_v2 WHERE ${scopes.events}
  GROUP BY session_id HAVING count() = 1 AND any(name) = 'pageview'
)`;

export function where(scope: Scope, table: Table, botsOnly = false) {
  const { dims } = scope.filters;
  const conditions: string[] = [scopes[table]];
  for (const [dim, column] of Object.entries(columns)) {
    if (dims[dim as keyof typeof columns] !== undefined)
      conditions.push(`${column} = {${dim}:String}`);
  }
  if (dims.page !== undefined) {
    conditions.push(
      table === 'events'
        ? 'pathname = {page:String}'
        : `session_id IN (SELECT session_id FROM events_v2 WHERE ${scopes.events} AND name = 'pageview' AND pathname = {page:String})`
    );
  }
  if (dims.entry !== undefined) {
    conditions.push(
      table === 'sessions'
        ? 'entry_page = {entry:String}'
        : `session_id IN (SELECT session_id FROM sessions_v2 WHERE ${scopes.sessions} AND entry_page = {entry:String})`
    );
  }
  if (botsOnly) conditions.push('session_id IN bots');
  else if (!scope.filters.bots) conditions.push('session_id NOT IN bots');
  return conditions.join('\n  AND ');
}

export const withBots = (scope: Scope, botsOnly = false) =>
  botsOnly || !scope.filters.bots ? `WITH ${bots}\n` : '';

export const params = (scope: Scope) => ({
  sites: scope.sites,
  from: scope.from,
  to: scope.to,
  tz: scope.tz,
  ...scope.filters.dims
});
