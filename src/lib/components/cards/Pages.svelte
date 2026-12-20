<script lang="ts">
  import type { Filters } from '#lib/filters.js';
  import { compact, duration, percent } from '#lib/format.js';
  import { drill } from '#lib/navigate.js';
  import type { Page } from '#lib/types.js';
  import Card from '../Card.svelte';
  import Delta from '../Delta.svelte';

  let {
    data,
    filters,
    single,
    domain
  }: { data: Promise<Page[]>; filters: Filters; single: boolean; domain: (id: number) => string } =
    $props();

  let open = $state(false);
  const limit = 9;
</script>

<Card title="Pages" {data} span={3}>
  {#snippet children(pages)}
    {const max = $derived(Math.max(1, ...pages.map((page) => page.visitors)))}
    {#if pages.length}
      <div class="fit">
        <table>
          <thead>
            <tr>
              <th scope="col">Page</th>
              <th scope="col">Visitors</th>
              <th scope="col">Views</th>
              <th scope="col" class="extra">Time on page</th>
              <th scope="col" class="extra">Scroll</th>
            </tr>
          </thead>
          <tbody>
            {#each open ? pages : pages.slice(0, limit) as page (`${page.site}${page.path}`)}
              <tr>
                <th scope="row" style:--share="{(page.visitors / max) * 100}%">
                  <button
                    type="button"
                    title={single ? page.path : `${domain(page.site)}${page.path}`}
                    onclick={() => drill(filters, 'page', page.path, [page.site])}
                  >
                    {#if !single}<span class="site">{domain(page.site)}</span>{/if}
                    <span>{page.path}</span>
                  </button>
                </th>
                <td>
                  {compact(page.visitors)}
                  {#if page.before !== undefined}<Delta
                      now={page.visitors}
                      before={page.before}
                    />{/if}
                </td>
                <td>{compact(page.views)}</td>
                <td class="extra">{page.time === null ? '-' : duration(page.time)}</td>
                <td class="extra">{page.scroll === null ? '-' : percent(page.scroll / 100)}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
      {#if pages.length > limit}
        <button type="button" class="more" onclick={() => (open = !open)}>
          {open ? 'Fewer' : `All ${pages.length}`}
        </button>
      {/if}
    {:else}
      <p class="empty">Nothing in this range</p>
    {/if}
  {/snippet}
</Card>

<style>
  .fit {
    container-type: inline-size;
  }

  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0 2px;
    font-size: var(--text-md);
  }

  @container (width < 26rem) {
    .extra {
      display: none;
    }
  }

  thead th {
    padding: 0 var(--space-2) var(--space-1);
    color: var(--text-muted);
    font-size: var(--text-xs);
    font-weight: 600;
    letter-spacing: 0.02em;
    text-align: right;
    white-space: nowrap;

    &:first-child {
      text-align: left;
    }
  }

  tbody th {
    width: 100%;
    max-width: 0;
    padding: 0;
    font-weight: 400;
    text-align: left;
  }

  th button {
    display: flex;
    gap: var(--space-1);
    width: 100%;
    height: var(--row);
    align-items: center;
    padding: 0 var(--space-2);
    border: 0;
    border-radius: var(--radius-small);
    background: linear-gradient(90deg, var(--accent-soft) var(--share), transparent var(--share));
    text-align: left;
    overflow: hidden;
    white-space: nowrap;

    &:hover {
      background: linear-gradient(
        90deg,
        var(--accent-soft) var(--share),
        var(--accent-wash) var(--share)
      );
    }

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

  td {
    padding: 0 var(--space-2);
    text-align: right;
    white-space: nowrap;
    font-variant-numeric: tabular-nums;

    &:nth-of-type(1) {
      font-weight: 600;
    }
  }

  .more {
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
