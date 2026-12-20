<script lang="ts">
  import { compact } from '#lib/format.js';
  import Delta from './Delta.svelte';

  export interface Item {
    key: string;
    label: string;
    value: number;
    before?: number;
    note?: string;
  }

  let {
    items,
    column,
    metric = 'Visitors',
    onpick,
    limit = 9
  }: {
    items: Item[];
    column: string;
    metric?: string;
    onpick?: (key: string) => void;
    limit?: number;
  } = $props();

  let open = $state(false);
  const max = $derived(Math.max(1, ...items.map((item) => item.value)));
  const shown = $derived(open ? items : items.slice(0, limit));
</script>

{#snippet row(item: Item)}
  <span class="label" title={item.label}>{item.label}</span>
  {#if item.note}<span class="note">{item.note}</span>{/if}
  <span class="value">{compact(item.value)}</span>
  {#if item.before !== undefined}<Delta now={item.value} before={item.before} />{/if}
{/snippet}

{#if items.length}
  <div class="head" aria-hidden="true"><span>{column}</span><span>{metric}</span></div>
  <ol>
    {#each shown as item (item.key)}
      <li style:--share="{(item.value / max) * 100}%">
        {#if onpick}
          <button type="button" class="row" onclick={() => onpick(item.key)}>
            {@render row(item)}
          </button>
        {:else}
          <div class="row">{@render row(item)}</div>
        {/if}
      </li>
    {/each}
  </ol>
  {#if items.length > limit}
    <button type="button" class="more" onclick={() => (open = !open)}>
      {open ? 'Fewer' : `All ${items.length}`}
    </button>
  {/if}
{:else}
  <p class="empty">Nothing in this range</p>
{/if}

<style>
  .head {
    display: flex;
    justify-content: space-between;
    padding: 0 var(--space-2) var(--space-1);
    color: var(--text-muted);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.02em;
  }

  ol {
    display: grid;
    gap: 2px;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .row {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    width: 100%;
    height: var(--row);
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: linear-gradient(90deg, var(--accent-soft) var(--share), transparent var(--share));
    font-size: var(--text-md);
    text-align: left;
  }

  button.row:hover {
    background: linear-gradient(
      90deg,
      var(--accent-soft) var(--share),
      var(--accent-wash) var(--share)
    );
  }

  .label {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .note {
    color: var(--text-muted);
    font-size: var(--text-sm);
  }

  .value {
    font-weight: 600;
    font-variant-numeric: tabular-nums;
  }

  .more {
    align-self: start;
    margin-top: var(--space-2);
    padding: 0;
    border: 0;
    background: none;
    color: var(--accent-text);
    font-size: var(--text-sm);
    font-weight: 500;
  }

  .empty {
    color: var(--text-muted);
    font-size: var(--text-md);
  }
</style>
