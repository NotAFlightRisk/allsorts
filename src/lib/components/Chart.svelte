<script lang="ts">
  import { onMount } from 'svelte';
  import type { ECharts, EChartsCoreOption } from 'echarts/core';
  import { theme, token, type Token } from '#lib/theme.svelte.js';
  import type { Pick } from '#lib/types.js';

  let {
    option,
    label,
    onpick,
    tall = false
  }: {
    option: (token: Token) => EChartsCoreOption;
    label: string;
    onpick?: (pick: Pick) => void;
    tall?: boolean;
  } = $props();

  let element: HTMLDivElement;
  let chart = $state.raw<ECharts>();

  onMount(() => {
    let gone = false;
    let observer: ResizeObserver | undefined;
    import('#lib/echarts.js').then(({ echarts }) => {
      if (gone) return;
      const instance = echarts.init(element);
      instance.on('click', (params) => onpick?.(params as unknown as Pick));
      observer = new ResizeObserver(([entry]) => {
        if (entry.contentRect.width && entry.contentRect.height) instance.resize();
      });
      observer.observe(element);
      chart = instance;
    });
    return () => {
      gone = true;
      observer?.disconnect();
      chart?.dispose();
    };
  });

  $effect(() => {
    void theme.version;
    if (!chart) return;
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    chart.setOption(
      {
        animation: !still,
        animationDuration: 300,
        animationDurationUpdate: 300,
        textStyle: { fontFamily: token('font') },
        ...option(token)
      },
      { notMerge: true }
    );
  });
</script>

<div bind:this={element} class={['chart', { tall }]} role="img" aria-label={label}></div>

<style>
  .chart {
    width: 100%;
    height: var(--chart);

    &.tall {
      height: calc(var(--chart) * 1.35);
    }
  }
</style>
