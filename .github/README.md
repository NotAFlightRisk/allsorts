<h1 align="center">Allsorts</h1>
<p align="center">
<i>Better Plausible UI - every site you track, on one dashboard</i>
</p>

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="screenshot-dark.png" />
    <img src="screenshot-light.png" width="800" alt="The Allsorts dashboard with ten made-up sites: a stacked traffic chart, then sources, pages, countries, busy times, devices, engagement and the biggest changes" />
  </picture>
</p>

<details>
  <summary>Contents</summary>

- [About](#about)
- [Deployment](#deployment)
- [Configuration](#configuration)
- [Development](#development)
- [Credits](#credits)

</details>

## About

Plausible shows you one site at a time. That's lovely with one site, and a bit of a faff with twenty.

Allsorts reads your self-hosted Plausible's ClickHouse directly, so one page covers every site at once. There's a stacked chart of traffic per site, then sources, pages, countries, busy times, devices, engagement and the biggest movers. Click anything in a chart and it filters the whole page, and since the filters live in the URL, any view you land on is just a link.

A few things you'll want to know:

- It only ever reads. Queries go over ClickHouse's GET interface, which refuses writes, and you can give it a [read-only login](#a-read-only-login) on top
- Bots are hidden by default. A visit that loaded one page and sent nothing else counts as a bot, and the toggle shows how many that hides
- Pick a single site and you get its custom events, entry pages and a link to its own Plausible dashboard
- Each card loads by itself, and any range that's already over (last month, or the period you're comparing against) is cached for the day
- It needs Plausible Community Edition 3.0 or newer. Plausible's tables aren't a public API, so CI runs against real Plausible containers, and Allsorts names any column it can't find

It's not made by or affiliated with Plausible, it just sits on top of the excellent thing they built.

---

## Deployment

Whichever way you run it, Allsorts has no accounts or passwords, and anyone who can reach it can see every site's stats. Keep it on localhost, or put it behind a VPN or a reverse proxy that does auth.

### Option 1: Docker

There's a multi-arch image on DockerHub ([`notaflightrisk/allsorts`](https://hub.docker.com/r/notaflightrisk/allsorts)) and GHCR ([`ghcr.io/notaflightrisk/allsorts`](https://github.com/NotAFlightRisk/allsorts/pkgs/container/allsorts)). It has to reach Plausible's ClickHouse, and the easy way is to join the Docker network Plausible is already on. If you set up [community-edition](https://github.com/plausible/community-edition) the way its README says, that's `plausible-ce_default` (`docker network ls` will tell you if not).

```shell
docker run -d --name allsorts --network plausible-ce_default -p 127.0.0.1:3000:3000 \
  -e CLICKHOUSE_URL=http://plausible_events_db:8123/plausible_events_db \
  -e TZ=Europe/London \
  notaflightrisk/allsorts
```

Then open [localhost:3000](http://localhost:3000). Or, as a compose file:

```yaml
services:
  allsorts:
    image: notaflightrisk/allsorts
    restart: always
    ports:
      - 127.0.0.1:3000:3000
    environment:
      CLICKHOUSE_URL: http://plausible_events_db:8123/plausible_events_db
      TZ: Europe/London
    networks: [plausible]

networks:
  plausible:
    name: plausible-ce_default
    external: true
```

### Option 2: From a release

Each [release](https://github.com/NotAFlightRisk/allsorts/releases) has the built server attached as `allsorts.tar.gz`. Unpack it and start it with [Node](https://nodejs.org/) 22.18 or newer:

```shell
tar -xzf allsorts.tar.gz
CLICKHOUSE_URL=http://localhost:8123/plausible_events_db node build
```

### Option 3: Build from source

Follow the [Development](#development) steps, then run `npm run build` and `npm start`.

---

## Configuration

It's all environment variables, and only the first one is required.

| Variable          | What it's for                                                                                                                                                               |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `CLICKHOUSE_URL`  | Plausible's ClickHouse, with the database as the path. If there's a login, it goes in the URL, like `http://allsorts:password@plausible_events_db:8123/plausible_events_db` |
| `PLAUSIBLE_URL`   | Your Plausible's address, for the "Open in Plausible" link when you pick one site                                                                                           |
| `TZ`              | The time zone that days and hours are counted in, like `Europe/London`. The Docker image uses UTC unless you set it                                                         |
| `HOST` and `PORT` | Where it listens. `npm start` uses `127.0.0.1` and `3000`, and the Docker image listens on port `3000` inside the container                                                 |

### A read-only login

Plausible's ClickHouse comes with a `default` user that has no password and can write to everything. Allsorts never sends anything but reads, but it's nicer if it can't. Save this as `allsorts.xml` in ClickHouse's `/etc/clickhouse-server/users.d/` (mounted as a volume, like Plausible's own config files there):

```xml
<clickhouse>
  <profiles>
    <allsorts>
      <profile>default</profile>
      <readonly>2</readonly>
    </allsorts>
  </profiles>
  <users>
    <allsorts>
      <password_sha256_hex>the hash of your password</password_sha256_hex>
      <networks><ip>::/0</ip></networks>
      <profile>allsorts</profile>
      <quota>default</quota>
    </allsorts>
  </users>
</clickhouse>
```

Make the hash with `printf '%s' 'your password' | sha256sum`, then put the login in `CLICKHOUSE_URL`. ClickHouse picks up new users without a restart, but adding the volume means recreating the container once.

---

## Development

You'll need [Node](https://nodejs.org/) 22.18 or newer and [Git](https://git-scm.com/), plus Docker for the tests that need a real Plausible. It's a [SvelteKit](https://svelte.dev/docs/kit) app with [ECharts](https://echarts.apache.org/) for the charts.

```bash
git clone git@github.com:NotAFlightRisk/allsorts.git
cd allsorts
npm install
echo 'CLICKHOUSE_URL=http://localhost:8123/plausible_events_db' > .env
npm run dev
```

The dev server is then on [localhost:5173](http://localhost:5173), and the other scripts you'll want are `npm run check` (types), `npm test` (tests) and `npm run format`.

The tests that query ClickHouse are skipped unless there's a throwaway Plausible to seed, which `tests/plausible/compose.yml` starts for you:

```bash
docker compose -f tests/plausible/compose.yml up -d --wait
CLICKHOUSE_URL=http://127.0.0.1:18123/plausible_events_db npm test
docker compose -f tests/plausible/compose.yml down -v
```

To build the image yourself, run `docker build -f docker/Dockerfile -t allsorts .`

---

## Credits

##### Contributors

[![contributors badge](https://readme-contribs.as93.net/contributors/NotAFlightRisk/allsorts?shape=squircle)](https://github.com/NotAFlightRisk/allsorts/graphs/contributors)

---

<!-- License + Copyright -->
<p  align="center">
  <a href="https://github.com/NotAFlightRisk"><img width="64" src="https://pixelflare.cc/iain/gif/penguin-dance.gif" /></a><br>
  <sup>
    <i>Licensed under <a href="../LICENSE">MIT</a>, © <a href="https://peng.ly">NotAFlightRisk</a> 2026</i>
  </sup>
</p>

<!--
oooh, hello there! hope you're having a nice day :)
   |\__      |\___
 (:> __)X  (:o ___(
   |/        |/
-->
