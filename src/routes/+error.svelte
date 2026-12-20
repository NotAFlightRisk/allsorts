<script lang="ts">
  import { page } from '$app/state';
  import Logo from '#lib/components/Logo.svelte';
</script>

<svelte:head>
  <title>Allsorts</title>
</svelte:head>

<main>
  <Logo />
  <h1>{page.status === 503 ? "Can't read Plausible's data" : 'Something went wrong'}</h1>
  <p>{page.error?.message}</p>
  <a href="?">Try again</a>
</main>

<style>
  main {
    display: grid;
    justify-items: start;
    gap: var(--space-3);
    max-width: 36rem;
    margin: 0 auto;
    padding: 20vh var(--space-4) var(--space-6);
  }

  h1 {
    font-size: var(--text-xl);
    letter-spacing: -0.02em;
  }

  p {
    color: var(--text-muted);
  }
</style>
