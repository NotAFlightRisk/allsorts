<script lang="ts">
  import { axisLabel, splitLine, tooltip } from '#lib/chart-style.js';
  import { addDays, monthEnd } from '#lib/dates.js';
  import type { Filters } from '#lib/filters.js';
  import { bucketName, compact } from '#lib/format.js';
  import { go } from '#lib/navigate.js';
  import { colourVar, siteColours } from '#lib/palette.js';
  import type { Token } from '#lib/theme.svelte.js';
  import type { Metric, Pick, Site, Traffic } from '#lib/types.js';
  import Card from '../Card.svelte';
  import Chart from '../Chart.svelte';
  import Delta from '../Delta.svelte';

  let {
    traffic,
    sites,
    chosen,
    filters
  }: { traffic: Promise<Traffic>; sites: Site[]; chosen: number[]; filters: Filters } = $props();

  const metrics: [Metric, string][] = [
    ['visitors', 'Visitors'],
    ['visits', 'Visits'],
    ['pageviews', 'Pageviews']
  ];

  let metric = $state<Metric>('visitors');
  let open = $state(false);
  const phoneLimit = 8;

  const sum = (t: Traffic, when: 'now' | 'before', m: Metric) =>
    chosen.reduce((total, id) => total + (t.totals[id]?.[when][m] ?? 0), 0);

  function option(t: Traffic, token: Token) {
    const colours = siteColours(t, chosen);
    const empty = t.buckets.map(() => 0);
    const lead = chosen
      .filter((id) => colours.get(id))
      .sort((a, b) => colours.get(a)! - colours.get(b)!);
    const rest = chosen.filter((id) => !colours.get(id));
    const bars = lead.map((id) => ({
      name: sites.find((site) => site.id === id)?.domain ?? String(id),
      data: t.series[id]?.[metric] ?? empty,
      colour: token(colourVar(colours.get(id)))
    }));
    if (rest.length) {
      bars.push({
        name: 'Other',
        data: empty.map((_, i) =>
          rest.reduce((total, id) => total + (t.series[id]?.[metric][i] ?? 0), 0)
        ),
        colour: token('site-other')
      });
    }
    return {
      grid: { left: 0, right: 0, top: 8, bottom: 0, containLabel: true },
      tooltip: tooltip(token, {
        trigger: 'axis',
        order: 'valueDesc',
        axisPointer: { type: 'shadow', shadowStyle: { color: token('accent-wash') } },
        valueFormatter: (value: number) => compact(value ?? 0)
      }),
      xAxis: {
        type: 'category',
        data: t.buckets.map((bucket) => bucketName(bucket, t.interval)),
        axisTick: { show: false },
        axisLine: { lineStyle: { color: token('border') } },
        axisLabel: { ...axisLabel(token), hideOverlap: true }
      },
      yAxis: {
        type: 'value',
        splitNumber: 4,
        axisLabel: { ...axisLabel(token), formatter: (value: number) => compact(value) },
        splitLine: splitLine(token)
      },
      series: [
        ...bars.map((bar) => ({
          type: 'bar',
          stack: 'sites',
          name: bar.name,
          data: bar.data,
          barMaxWidth: 36,
          itemStyle: { color: bar.colour },
          emphasis: { focus: 'series' }
        })),
        ...(t.previous
          ? [
              {
                type: 'line',
                name: 'Previous period',
                data: t.previous[metric],
                symbol: 'none',
                z: 3,
                itemStyle: { color: token('text-muted') },
                lineStyle: { type: 'dashed', width: 1.5, color: token('text-muted') }
              }
            ]
          : [])
      ]
    };
  }

  function zoom(t: Traffic, pick: Pick) {
    const bucket = t.buckets[pick.dataIndex];
    if (!bucket || t.interval === 'hour') return;
    const from = bucket.slice(0, 10);
    const to = { day: from, week: addDays(from, 6), month: monthEnd(from) }[t.interval];
    go({ ...filters, range: 'custom', from, to });
  }

  function toggle(id: number) {
    const all = !filters.sites.length;
    let next = all ? [id] : chosen.includes(id) ? chosen.filter((x) => x !== id) : [...chosen, id];
    if (next.length === sites.length) next = [];
    go({ ...filters, sites: next });
  }
</script>

<Card title="Traffic" data={traffic} span={6}>
  {#snippet children(t)}
    {const colours = $derived(siteColours(t, chosen))}
    {const order = $derived(
      [...sites].sort(
        (a, b) => (t.totals[b.id]?.now[metric] ?? 0) - (t.totals[a.id]?.now[metric] ?? 0)
      )
    )}
    <div class="metrics">
      {#each metrics as [key, label] (key)}
        <button type="button" aria-pressed={metric === key} onclick={() => (metric = key)}>
          <span class="name">{label}</span>
          <span class="figure">
            <strong>{compact(sum(t, 'now', key))}</strong>
            <Delta now={sum(t, 'now', key)} before={sum(t, 'before', key)} />
          </span>
        </button>
      {/each}
    </div>
    <Chart
      tall
      label="{metrics.find(([key]) => key === metric)?.[1]} per {t.interval}, stacked by site"
      option={(token) => option(t, token)}
      onpick={(pick) => zoom(t, pick)}
    />
    <ul class={['legend', { open }]} aria-label="Sites">
      {#each order as site (site.id)}
        {const on = $derived(chosen.includes(site.id))}
        {const now = $derived(t.totals[site.id]?.now[metric] ?? 0)}
        <li>
          <button type="button" aria-pressed={on} onclick={() => toggle(site.id)}>
            <span class="swatch" style:--swatch="var(--{colourVar(colours.get(site.id))})"></span>
            <span class="domain">{site.domain}</span>
            <span class="value">{compact(now)}</span>
            <Delta {now} before={t.totals[site.id]?.before[metric] ?? 0} />
          </button>
        </li>
      {/each}
    </ul>
    {#if sites.length > phoneLimit}
      <button type="button" class="more" onclick={() => (open = !open)}>
        {open ? 'Fewer' : `All ${sites.length}`}
      </button>
    {/if}
  {/snippet}
</Card>

<style>
  .metrics {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-1);
    margin-top: calc(var(--space-2) * -1);

    button {
      display: grid;
      gap: 2px;
      min-width: 8.5rem;
      padding: var(--space-2) var(--space-3);
      border: 0;
      border-bottom: 2px solid transparent;
      background: none;
      text-align: left;

      &:hover {
        background: var(--surface-hover);
      }

      &[aria-pressed='true'] {
        border-bottom-color: var(--accent);

        .name {
          color: var(--accent-text);
        }
      }
    }

    .name {
      color: var(--text-muted);
      font-size: var(--text-sm);
      font-weight: 600;
    }

    .figure {
      display: flex;
      align-items: baseline;
      gap: var(--space-2);
    }

    strong {
      font-size: var(--text-xl);
      font-weight: 700;
      letter-spacing: -0.02em;
      font-variant-numeric: tabular-nums;
    }
  }

  .legend {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(15rem, 1fr));
    gap: 2px var(--space-4);
    margin: 0;
    padding: var(--space-3) 0 0;
    border-top: 1px solid var(--border);
    list-style: none;

    button {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      width: 100%;
      height: var(--row-small);
      padding: 0 var(--space-2);
      border: 0;
      border-radius: var(--radius-small);
      background: none;
      font-size: var(--text-md);
      text-align: left;

      &:hover {
        background: var(--surface-hover);
      }

      &[aria-pressed='false'] {
        color: var(--text-muted);

        .swatch {
          background: none;
          box-shadow: inset 0 0 0 1.5px var(--text-muted);
        }
      }
    }

    .swatch {
      flex: none;
      width: var(--mark);
      height: var(--mark);
      border-radius: var(--radius-mark);
      background: var(--swatch);
    }

    .domain {
      flex: 1;
      min-width: 0;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .value {
      font-weight: 600;
      font-variant-numeric: tabular-nums;
    }
  }

  .more {
    display: none;
    margin-top: var(--space-2);
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent-text);
    font-size: var(--text-sm);
    font-weight: 500;
  }

  @media (width < 44rem) {
    .legend:not(.open) li:nth-child(n + 9) {
      display: none;
    }

    .more {
      display: block;
    }
  }
</style>
