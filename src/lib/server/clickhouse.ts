import { CLICKHOUSE_URL } from '$app/env/private';

export class ClickHouseError extends Error {}

export type Row = Record<string, string | number>;

const timeout = 60_000;
const numeric = /^(Nullable\()?(U?Int\d+|Float\d+|Decimal)/;

function connection() {
  if (!CLICKHOUSE_URL) {
    throw new ClickHouseError(
      'Set CLICKHOUSE_URL to your Plausible ClickHouse, like http://plausible_events_db:8123/plausible_events_db'
    );
  }
  const url = new URL(CLICKHOUSE_URL);
  return {
    origin: url.origin,
    headers: {
      'X-ClickHouse-User': decodeURIComponent(url.username) || 'default',
      'X-ClickHouse-Key': decodeURIComponent(url.password),
      'X-ClickHouse-Database': url.pathname.slice(1) || 'plausible_events_db'
    }
  };
}

function explain(body: string) {
  const code = Number(body.match(/^Code: (\d+)/)?.[1]);
  const detail = body.replace(/^Code: \d+\. DB::Exception: /, '').split(/\. |\n/)[0];
  if (code === 516) return 'ClickHouse turned down the username or password in CLICKHOUSE_URL';
  if ([16, 47, 60, 81].includes(code)) {
    return `Plausible's ClickHouse is missing something Allsorts reads (${detail}). It needs Plausible 3.0 or newer`;
  }
  return `ClickHouse said: ${detail}`;
}

const encode = (value: unknown) => (Array.isArray(value) ? `[${value.join(',')}]` : String(value));

// GET is read-only on ClickHouse's side, so nothing here can ever write
export async function query<T extends Row = Row>(
  sql: string,
  params: Record<string, unknown> = {}
): Promise<T[]> {
  const { origin, headers } = connection();
  const url = new URL(origin);
  url.searchParams.set('query', `${sql}\nFORMAT JSONCompactEachRowWithNamesAndTypes`);
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(`param_${key}`, encode(value));
  }
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) }).catch((err) => {
    throw new ClickHouseError(
      err.name === 'TimeoutError'
        ? `ClickHouse took longer than ${timeout / 1000}s to answer`
        : `Can't reach ClickHouse at ${origin}`
    );
  });
  const body = await res.text();
  if (!res.ok) throw new ClickHouseError(explain(body));
  const [names = [], types = [], ...rows] = body
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as (string | number)[]);
  return rows.map(
    (row) =>
      Object.fromEntries(
        row.map((value, i) => [names[i], numeric.test(String(types[i])) ? Number(value) : value])
      ) as T
  );
}
