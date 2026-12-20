<script lang="ts">
  import { axisLabel, tooltip } from '#lib/chart-style.js';
  import { compact } from '#lib/format.js';
  import type { Token } from '#lib/theme.svelte.js';
  import Card from '../Card.svelte';
  import Chart from '../Chart.svelte';

  let { data, tz }: { data: Promise<number[][]>; tz: string } = $props();

  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const hours = Array.from({ length: 24 }, (_, hour) => String(hour).padStart(2, '0'));

  function option(grid: number[][], token: Token) {
    const max = Math.max(1, ...grid.flat());
    return {
      grid: { left: 0, right: 0, top: 0, bottom: 0, containLabel: true },
      tooltip: tooltip(token, {
        formatter: (item: { value: [number, number, number, number] }) =>
          `${days[item.value[1]]} ${hours[item.value[0]]}:00, ${compact(item.value[3])} visits`
      }),
      xAxis: {
        type: 'category',
        data: hours,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: { ...axisLabel(token), interval: 2 }
      },
      yAxis: {
        type: 'category',
        data: days,
        inverse: true,
        axisTick: { show: false },
        axisLine: { show: false },
        axisLabel: axisLabel(token)
      },
      visualMap: {
        show: false,
        min: 0,
        max: Math.sqrt(max),
        inRange: { color: [token('surface-hover'), token('accent')] }
      },
      series: [
        {
          type: 'heatmap',
          data: grid.flatMap((row, day) =>
            row.map((visits, hour) => [hour, day, Math.sqrt(visits), visits])
          ),
          itemStyle: { borderColor: token('surface'), borderWidth: 2, borderRadius: 3 },
          emphasis: { itemStyle: { borderColor: token('text'), borderWidth: 1 } }
        }
      ]
    };
  }
</script>

<Card title="Busy times" {data}>
  {#snippet children(grid)}
    <Chart label="Visits by weekday and hour, {tz}" option={(token) => option(grid, token)} />
  {/snippet}
</Card>
