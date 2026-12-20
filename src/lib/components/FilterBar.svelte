<script lang="ts">
  import { addDays } from '#lib/dates.js';
  import { dims, type Dim, type Filters, type Range } from '#lib/filters.js';
  import { compact, countryName, sourceName, unknown } from '#lib/format.js';
  import { go } from '#lib/navigate.js';
  import type { Site } from '#lib/types.js';
  import Logo from './Logo.svelte';

  let {
    filters,
    sites,
    bots,
    plausible,
    period
  }: {
    filters: Filters;
    sites: Site[];
    bots: Promise<number>;
    plausible: string | null;
    period: { start: string; end: string };
  } = $props();

  const ranges: [Range, string][] = [
    ['today', 'Today'],
    ['yesterday', 'Yesterday'],
    ['7d', 'Last 7 days'],
    ['28d', 'Last 28 days'],
    ['91d', 'Last 91 days'],
    ['month', 'Month to date'],
    ['last-month', 'Last month'],
    ['12mo', 'Last 12 months'],
    ['custom', 'Custom range']
  ];

  const names: Record<Dim, string> = {
    source: 'Source',
    page: 'Page',
    entry: 'Entry page',
    country: 'Country',
    browser: 'Browser',
    os: 'OS',
    screen: 'Screen'
  };

  const values: Partial<Record<Dim, (value: string) => string>> = {
    source: sourceName,
    country: countryName,
    browser: unknown,
    os: unknown,
    screen: unknown
  };

  let picking = $state(false);
  let from = $state('');
  let to = $state('');
  const custom = $derived(picking || filters.range === 'custom');
  const domain = (id: number) => sites.find((site) => site.id === id)?.domain ?? `Site ${id}`;

  function pickRange(value: Range) {
    picking = value === 'custom';
    if (picking) {
      from = period.start;
      to = addDays(period.end, -1);
      return;
    }
    go({ ...filters, range: value, from: null, to: null });
  }

  function remove(dim: Dim) {
    const rest = { ...filters.dims };
    delete rest[dim];
    go({ ...filters, dims: rest });
  }

  const chips = $derived([
    ...(filters.sites.length
      ? [
          {
            name: 'Sites',
            value:
              filters.sites.length === 1
                ? domain(filters.sites[0])
                : `${filters.sites.length} of ${sites.length}`,
            clear: () => go({ ...filters, sites: [] })
          }
        ]
      : []),
    ...dims
      .filter((dim) => filters.dims[dim] !== undefined)
      .map((dim) => ({
        name: names[dim],
        value: (values[dim] ?? String)(filters.dims[dim]!),
        clear: () => remove(dim)
      }))
  ]);

  $effect.pre(() => {
    if (filters.range !== 'custom') return;
    from = filters.from!;
    to = filters.to!;
  });
</script>

<header class="bar">
  <div class="row">
    <div class="title">
      <a class="brand" href="?"><Logo /><span>Allsorts</span></a>
      <span class="tracked">{sites.length} {sites.length === 1 ? 'site' : 'sites'}</span>
    </div>
    <div class="controls">
      <select
        aria-label="Date range"
        value={custom ? 'custom' : filters.range}
        onchange={(event) => pickRange(event.currentTarget.value as Range)}
      >
        {#each ranges as [value, label] (value)}
          <option {value}>{label}</option>
        {/each}
      </select>
      {#if custom}
        <form
          class="dates"
          onsubmit={(event) => {
            event.preventDefault();
            picking = false;
            go({ ...filters, range: 'custom', from, to });
          }}
        >
          <input type="date" aria-label="From" bind:value={from} max={to} required />
          <input type="date" aria-label="To" bind:value={to} min={from} required />
          <button type="submit">Apply</button>
        </form>
      {/if}
      <button
        type="button"
        class="toggle"
        aria-pressed={filters.compare}
        onclick={() => go({ ...filters, compare: !filters.compare })}
      >
        Compare
      </button>
      <button
        type="button"
        class="toggle"
        aria-pressed={!filters.bots}
        onclick={() => go({ ...filters, bots: !filters.bots })}
      >
        Hide bots
        {#await bots then count}
          <span class="count" title="Bot visits in this view">{compact(count)}</span>
        {/await}
      </button>
    </div>
    {#if plausible}
      <a class="out" href={plausible} target="_blank" rel="noreferrer">Open in Plausible</a>
    {/if}
  </div>
  {#if chips.length}
    <ul class="chips">
      {#each chips as chip (chip.name)}
        <li>
          <span class="name">{chip.name}</span>
          <span class="value" title={chip.value}>{chip.value}</span>
          <button type="button" aria-label="Remove the {chip.name} filter" onclick={chip.clear}>
            <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true">
              <path
                d="M4 4l8 8M12 4l-8 8"
                stroke="currentColor"
                stroke-width="1.75"
                stroke-linecap="round"
              />
            </svg>
          </button>
        </li>
      {/each}
    </ul>
  {/if}
</header>

<style>
  .bar {
    position: sticky;
    top: 0;
    z-index: 10;
    display: grid;
    gap: var(--space-2);
    padding: var(--space-3) var(--space-4);
    background: color-mix(in srgb, var(--ground) 88%, transparent);
    backdrop-filter: blur(10px);
    border-bottom: 1px solid var(--border);
  }

  .row,
  .controls,
  .dates,
  .chips {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
  }

  .row {
    max-width: var(--page-width);
    width: 100%;
    margin: 0 auto;
    gap: var(--space-4);
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--text);
    font-size: var(--text-lg);
    font-weight: 700;
    letter-spacing: -0.02em;
    text-decoration: none;
  }

  .title {
    display: flex;
    align-items: baseline;
    gap: var(--space-2);
  }

  .tracked {
    color: var(--text-muted);
    font-size: var(--text-md);
  }

  .controls {
    flex: 1;
  }

  select,
  input,
  .toggle,
  .dates button {
    height: var(--row);
    padding: 0 var(--space-3);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-small);
    font-size: var(--text-md);
    font-weight: 500;

    &:hover {
      border-color: var(--border-strong);
    }
  }

  select {
    padding-right: var(--space-2);
  }

  .toggle {
    display: inline-flex;
    align-items: center;
    gap: var(--space-2);
    color: var(--text-muted);

    &[aria-pressed='true'] {
      color: var(--accent-text);
      background: var(--accent-wash);
      border-color: var(--accent);
    }
  }

  .count {
    padding: 0 var(--space-1);
    border-radius: var(--radius-mark);
    background: var(--accent-soft);
    color: var(--accent-text);
    font-size: var(--text-sm);
    font-variant-numeric: tabular-nums;
  }

  .dates button {
    background: var(--accent);
    border-color: var(--accent);
    color: var(--surface);
  }

  .out {
    font-size: var(--text-md);
    font-weight: 500;
  }

  .chips {
    max-width: var(--page-width);
    width: 100%;
    margin: 0 auto;
    padding: 0;
    list-style: none;

    li {
      display: inline-flex;
      align-items: center;
      gap: var(--space-1);
      max-width: 100%;
      height: var(--row-small);
      padding: 0 var(--space-1) 0 var(--space-2);
      background: var(--accent-wash);
      border: 1px solid var(--accent-soft);
      border-radius: var(--radius-pill);
      font-size: var(--text-sm);
    }

    .name {
      color: var(--text-muted);
    }

    .value {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
      font-weight: 600;
    }

    button {
      display: grid;
      place-items: center;
      width: calc(var(--row-small) - var(--space-2));
      height: calc(var(--row-small) - var(--space-2));
      padding: 0;
      border: 0;
      border-radius: 50%;
      background: none;
      color: var(--text-muted);

      &:hover {
        background: var(--accent-soft);
        color: var(--text);
      }
    }
  }

  @media (width < 44rem) {
    .bar {
      position: static;
    }

    .controls {
      flex-basis: 100%;
    }

    select,
    .toggle {
      padding: 0 var(--space-2);
    }

    .chips {
      flex-wrap: nowrap;
      overflow-x: auto;

      li {
        flex: none;
      }
    }
  }
</style>
