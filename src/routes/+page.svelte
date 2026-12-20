<script lang="ts">
  import Busy from '#lib/components/cards/Busy.svelte';
  import Changes from '#lib/components/cards/Changes.svelte';
  import Countries from '#lib/components/cards/Countries.svelte';
  import Devices from '#lib/components/cards/Devices.svelte';
  import Engagement from '#lib/components/cards/Engagement.svelte';
  import Entries from '#lib/components/cards/Entries.svelte';
  import Goals from '#lib/components/cards/Goals.svelte';
  import Pages from '#lib/components/cards/Pages.svelte';
  import Sources from '#lib/components/cards/Sources.svelte';
  import Traffic from '#lib/components/cards/Traffic.svelte';
  import FilterBar from '#lib/components/FilterBar.svelte';
  import { siteColours } from '#lib/palette.js';

  let { data } = $props();

  const colours = $derived(data.traffic.then((traffic) => siteColours(traffic, data.chosen)));
  const domain = $derived(
    (id: number) => data.sites.find((site) => site.id === id)?.domain ?? `Site ${id}`
  );
</script>

<svelte:head>
  <title>Allsorts</title>
</svelte:head>

<FilterBar
  filters={data.filters}
  sites={data.sites}
  bots={data.bots}
  plausible={data.plausible}
  period={data.period}
/>

<main>
  {#if data.missing.length}
    <p class="warning" role="alert">
      Plausible's ClickHouse is missing {data.missing.join(', ')}. Allsorts needs Plausible 3.0 or
      newer.
    </p>
  {/if}
  {#if data.sites.length}
    <div class="grid">
      <Traffic
        traffic={data.traffic}
        sites={data.sites}
        chosen={data.chosen}
        filters={data.filters}
      />
      <Sources
        data={Promise.all([data.sources, colours])}
        filters={data.filters}
        single={data.single}
        {domain}
      />
      <Pages data={data.pages} filters={data.filters} single={data.single} {domain} />
      <Countries data={data.countries} filters={data.filters} />
      <Busy data={data.busy} tz={data.period.tz} />
      <Devices data={data.devices} filters={data.filters} />
      {#if data.goals && data.entries}
        <Goals data={data.goals} />
        <Entries data={data.entries} filters={data.filters} />
        <Changes data={data.changes} filters={data.filters} single span={2} {domain} />
      {:else}
        <Engagement
          data={Promise.all([data.engagement, colours])}
          filters={data.filters}
          {domain}
        />
        <Changes data={data.changes} filters={data.filters} single={false} {domain} />
      {/if}
    </div>
  {:else}
    <p class="empty">No visits in Plausible yet. Once a site gets some, they'll show up here.</p>
  {/if}
</main>

<style>
  main {
    max-width: var(--page-width);
    margin: 0 auto;
    padding: var(--space-4);
  }

  .grid {
    display: grid;
    gap: var(--space-3);

    @media (min-width: 44rem) {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }

    @media (min-width: 75rem) {
      grid-template-columns: repeat(6, minmax(0, 1fr));
    }
  }

  .warning {
    margin-bottom: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border: 1px solid var(--down);
    border-radius: var(--radius);
    color: var(--down);
    font-size: var(--text-md);
  }

  .empty {
    padding: var(--space-6) 0;
    color: var(--text-muted);
    text-align: center;
  }
</style>
