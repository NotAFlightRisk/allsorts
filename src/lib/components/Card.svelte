<script lang="ts" generics="T">
  import type { Snippet } from 'svelte';

  let {
    title,
    data,
    children,
    actions,
    span = 2
  }: {
    title: string;
    data: Promise<T> | T;
    children: Snippet<[T]>;
    actions?: Snippet;
    span?: 2 | 3 | 6;
  } = $props();

  const id = $props.id();
  let value = $state.raw<T>();
  let failure = $state<string>();
  let loading = $state(true);

  $effect(() => {
    const current = data;
    let live = true;
    loading = true;
    Promise.resolve(current).then(
      (result) => {
        if (!live) return;
        value = result;
        failure = undefined;
        loading = false;
      },
      (err) => {
        if (!live) return;
        failure = err?.message ?? 'This card could not load';
        loading = false;
      }
    );
    return () => (live = false);
  });
</script>

<section
  class={['card', { full: span === 6 }]}
  style:--span={span}
  aria-labelledby={id}
  aria-busy={loading}
>
  <header>
    <h2 {id}>{title}</h2>
    {@render actions?.()}
  </header>
  <div class={['body', { stale: loading && value !== undefined }]}>
    {#if failure}
      <p class="failure">{failure}</p>
    {:else if value === undefined}
      <div class="placeholder"></div>
    {:else}
      {@render children(value)}
    {/if}
  </div>
</section>

<style>
  .card {
    position: relative;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
    padding: var(--space-4);
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    overflow: hidden;

    @media (min-width: 75rem) {
      grid-column: span var(--span);
    }

    &.full {
      grid-column: 1 / -1;
    }

    &[aria-busy='true']::before {
      content: '';
      position: absolute;
      inset: 0 0 auto;
      height: 2px;
      background: linear-gradient(90deg, transparent, var(--accent), transparent);
      background-size: 50% 100%;
      background-repeat: no-repeat;
      animation: sweep 1.1s var(--ease) infinite;
    }
  }

  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    min-height: var(--row);
  }

  h2 {
    font-size: var(--text-lg);
    font-weight: 600;
    letter-spacing: -0.01em;
  }

  .body {
    flex: 1;
    min-height: 0;
    transition: opacity 0.2s var(--ease);

    &.stale {
      opacity: 0.55;
    }
  }

  .placeholder {
    height: var(--chart);
    border-radius: var(--radius-small);
    background: linear-gradient(
      100deg,
      var(--surface-hover) 40%,
      var(--accent-wash) 50%,
      var(--surface-hover) 60%
    );
    background-size: 300% 100%;
    animation: shimmer 1.6s linear infinite;
  }

  .failure {
    color: var(--down);
    font-size: var(--text-md);
  }

  @keyframes sweep {
    from {
      background-position: -100% 0;
    }
    to {
      background-position: 200% 0;
    }
  }

  @keyframes shimmer {
    to {
      background-position: -150% 0;
    }
  }
</style>
