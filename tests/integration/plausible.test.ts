import { beforeAll, describe, expect, it } from 'vitest';
import { readFilters } from '../../src/lib/filters';
import { dashboard, missingColumns } from '../../src/lib/server/queries';

// Only ever seeds the throwaway stack in tests/plausible/compose.yml, never a real one
const url = process.env.CLICKHOUSE_URL;
const throwaway = url?.startsWith('http://127.0.0.1:18123/');
const day = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
const at = (seconds: number) => `${day} 12:00:${String(seconds).padStart(2, '0')}`;

const people = [
  { site: 1, id: 1, source: 'Hacker News', pages: ['/', '/about'], engaged: true },
  { site: 1, id: 2, source: '', pages: ['/'], engaged: false },
  { site: 2, id: 3, source: 'Google', pages: ['/'], engaged: true, goal: 'Signup' }
];

async function exec(sql: string, rows: object[] = []) {
  const { origin, pathname } = new URL(url!);
  const res = await fetch(`${origin}/?query=${encodeURIComponent(sql)}`, {
    method: 'POST',
    headers: { 'X-ClickHouse-Database': pathname.slice(1) },
    body: rows.map((row) => JSON.stringify(row)).join('\n')
  });
  if (!res.ok) throw new Error(await res.text());
}

const insert = (table: string, rows: object[]) =>
  exec(`INSERT INTO ${table} FORMAT JSONEachRow`, rows);

async function seed() {
  await Promise.all(['events_v2', 'sessions_v2'].map((table) => exec(`TRUNCATE TABLE ${table}`)));
  const events = people.flatMap((person) => {
    const shared = {
      site_id: person.site,
      user_id: person.id,
      session_id: person.id,
      hostname: `site${person.site}.test`,
      referrer_source: person.source,
      country_code: 'GB',
      screen_size: 'Desktop',
      operating_system: 'Mac',
      browser: 'Firefox'
    };
    return [
      ...person.pages.flatMap((pathname, i) => [
        { ...shared, name: 'pageview', pathname, timestamp: at(i * 20) },
        ...(person.engaged
          ? [
              {
                ...shared,
                name: 'engagement',
                pathname,
                timestamp: at(i * 20 + 10),
                engagement_time: 30_000,
                scroll_depth: 80
              }
            ]
          : [])
      ]),
      ...(person.goal ? [{ ...shared, name: person.goal, pathname: '/', timestamp: at(50) }] : [])
    ];
  });
  const sessions = people.map((person) => ({
    session_id: person.id,
    sign: 1,
    site_id: person.site,
    user_id: person.id,
    hostname: `site${person.site}.test`,
    start: at(0),
    timestamp: at(50),
    is_bounce: person.pages.length === 1 ? 1 : 0,
    entry_page: person.pages[0],
    exit_page: person.pages.at(-1),
    pageviews: person.pages.length,
    events: events.filter((event) => event.session_id === person.id).length,
    duration: person.engaged ? 50 : 0,
    referrer_source: person.source,
    country_code: 'GB',
    screen_size: 'Desktop',
    operating_system: 'Mac',
    browser: 'Firefox'
  }));
  await Promise.all([insert('events_v2', events), insert('sessions_v2', sessions)]);
}

const load = (search: string) => dashboard(readFilters(new URLSearchParams(search)));

describe.skipIf(!throwaway)("against a real Plausible's ClickHouse", () => {
  beforeAll(seed);

  it('finds every column it reads', async () => {
    expect(await missingColumns()).toEqual([]);
  });

  it('hides the visit that only loaded one page and did nothing else', async () => {
    const page = await load('');
    const traffic = await page.traffic;
    expect(traffic.totals[1].now).toEqual({ visitors: 1, visits: 1, pageviews: 2 });
    expect(traffic.totals[2].now).toEqual({ visitors: 1, visits: 1, pageviews: 1 });
    expect(await page.bots).toBe(1);
    expect((await page.sources).list.map((row) => row.key).sort()).toEqual([
      'Google',
      'Hacker News'
    ]);
  });

  it('counts the bot back in when asked', async () => {
    const traffic = await (await load('bots')).traffic;
    expect(traffic.totals[1].now.visits).toBe(2);
  });

  it('reads time on page and scroll depth off the engagement events', async () => {
    const pages = await (await load('')).pages;
    expect(pages.find((page) => page.site === 1 && page.path === '/about')).toMatchObject({
      visitors: 1,
      views: 1,
      time: 30,
      scroll: 80
    });
  });

  it("shows one site's custom events with their conversion rate", async () => {
    const page = await load('sites=2');
    expect(page.single).toBe(true);
    expect(await page.goals).toEqual([{ name: 'Signup', visitors: 1, events: 1, rate: 1 }]);
  });

  it('narrows every card to one source', async () => {
    const page = await load('source=Google');
    const traffic = await page.traffic;
    expect(traffic.totals[1]).toBeUndefined();
    expect(traffic.totals[2].now.visits).toBe(1);
    expect((await page.countries).map((row) => row.key)).toEqual(['GB']);
  });
});
