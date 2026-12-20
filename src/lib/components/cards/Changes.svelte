<script lang="ts">
  import type { Filters } from '#lib/filters.js';
  import { compact, signed, sourceName } from '#lib/format.js';
  import { drill } from '#lib/navigate.js';
  import type { Change } from '#lib/types.js';
  import Card from '../Card.svelte';
  import Switch from '../Switch.svelte';

  let {
    data,
    filters,
    single,
    span = 3,
    domain
  }: {
    data: Promise<{ pages: Change[]; sources: Change[] }>;
    filters: Filters;
    single: boolean;
    span?: 2 | 3;
    domain: (id: number) => string;
  } = $props();

  let kind = $state<'pages' | 'sources'>('pages');

  function pick(item: Change) {
    if (kind === 'sources') drill(filters, 'source', item.key);
    else drill(filters, 'page', item.key, [item.site!]);
  }
</script>

<Card title="Biggest changes" {data} {span}>
  {#snippet actions()}
    <Switch
      label="Show changes in"
      options={[
        ['pages', 'Pages'],
        ['sources', 'Sources']
      ]}
      bind:value={kind}
    />
  {/snippet}
  {#snippet children(changes)}
    {const items = $derived(changes[kind])}
    {const most = $derived(Math.max(1, ...items.map((item) => Math.abs(item.now - item.before))))}
    {#if items.length}
      <ol class="changes">
        {#each items as item (`${item.site}|${item.key}`)}
          {const diff = $derived(item.now - item.before)}
          <li>
            <button
              type="button"
              title="{compact(item.before)} to {compact(item.now)} visitors"
              onclick={() => pick(item)}
            >
              <span class="label">
                {#if kind === 'sources'}
                  <span>{sourceName(item.key)}</span>
                {:else}
                  {#if !single}<span class="site">{domain(item.site!)}</span>{/if}
                  <span>{item.key}</span>
                {/if}
              </span>
              <span
                class={['bar', diff > 0 ? 'up' : 'down']}
                style:--size="{(Math.abs(diff) / most) * 50}%"
              ></span>
              <span class="value">{signed(diff)}</span>
            </button>
          </li>
        {/each}
      </ol>
    {:else}
      <p class="empty">No change from the period before</p>
    {/if}
  {/snippet}
</Card>

<style>
  .changes {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
    font-size: var(--text-md);

    button {
      display: grid;
      grid-template-columns: minmax(0, 5fr) minmax(0, 4fr) 3.5rem;
      align-items: center;
      gap: var(--space-2);
      width: 100%;
      height: var(--row);
      padding: 0 var(--space-2);
      border: 0;
      border-radius: var(--radius-small);
      background: none;
      text-align: left;

      &:hover {
        background: var(--surface-hover);
      }
    }
  }

  .label {
    display: flex;
    gap: var(--space-1);
    min-width: 0;
    white-space: nowrap;

    span {
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .site {
      flex: none;
      max-width: 45%;
      color: var(--text-muted);
    }
  }

  .bar {
    position: relative;
    align-self: stretch;

    &::before,
    &::after {
      content: '';
      position: absolute;
    }

    &::before {
      inset: var(--space-1) auto var(--space-1) 50%;
      width: 1px;
      background: var(--border-strong);
    }

    &::after {
      top: 50%;
      width: var(--size);
      height: var(--mark);
      translate: 0 -50%;
    }

    &.up::after {
      left: 50%;
      border-radius: 0 var(--radius-mark) var(--radius-mark) 0;
      background: var(--up);
    }

    &.down::after {
      right: 50%;
      border-radius: var(--radius-mark) 0 0 var(--radius-mark);
      background: var(--down);
    }
  }

  .value {
    font-weight: 600;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .empty {
    color: var(--text-muted);
    font-size: var(--text-md);
  }
</style>
