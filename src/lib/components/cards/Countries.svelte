<script lang="ts">
  import { tooltip } from '#lib/chart-style.js';
  import type { Filters } from '#lib/filters.js';
  import { compact, countryName } from '#lib/format.js';
  import { drill } from '#lib/navigate.js';
  import type { Token } from '#lib/theme.svelte.js';
  import type { Ranked } from '#lib/types.js';
  import BarList from '../BarList.svelte';
  import Card from '../Card.svelte';
  import Chart from '../Chart.svelte';
  import Switch from '../Switch.svelte';

  let { data, filters }: { data: Promise<Ranked[]>; filters: Filters } = $props();

  let view = $state<'map' | 'list'>('map');

  const world = () => import('#lib/echarts.js').then((module) => module.loadWorld());

  function option(countries: Ranked[], token: Token) {
    const max = Math.max(1, ...countries.map((country) => country.visitors));
    return {
      tooltip: tooltip(token, {
        trigger: 'item',
        formatter: (item: { name: string; data?: { visitors: number } }) =>
          `${countryName(item.name)}: ${compact(item.data?.visitors ?? 0)}`
      }),
      visualMap: {
        show: false,
        min: 0,
        max: Math.log1p(max),
        inRange: { color: [token('accent-soft'), token('accent')] }
      },
      series: [
        {
          type: 'map',
          map: 'world',
          left: 0,
          right: 0,
          top: 0,
          bottom: 0,
          selectedMode: false,
          itemStyle: {
            areaColor: token('surface-hover'),
            borderColor: token('border'),
            borderWidth: 0.5
          },
          emphasis: { label: { show: false }, itemStyle: { areaColor: token('ramp-1') } },
          data: countries
            .filter((country) => country.key)
            .map((country) => ({
              name: country.key,
              value: Math.log1p(country.visitors),
              visitors: country.visitors
            }))
        }
      ]
    };
  }
</script>

<Card title="Countries" {data}>
  {#snippet actions()}
    <Switch
      label="Show countries as"
      options={[
        ['map', 'Map'],
        ['list', 'List']
      ]}
      bind:value={view}
    />
  {/snippet}
  {#snippet children(countries)}
    {#if view === 'map'}
      {#await world() then}
        <Chart
          label="Visitors by country on a world map"
          option={(token) => option(countries, token)}
          onpick={(item) => item.name && drill(filters, 'country', item.name)}
        />
      {/await}
    {:else}
      <BarList
        column="Country"
        items={countries.map((country) => ({
          key: country.key,
          label: countryName(country.key),
          value: country.visitors,
          before: country.before
        }))}
        onpick={(key) => drill(filters, 'country', key)}
      />
    {/if}
  {/snippet}
</Card>
