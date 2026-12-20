<script lang="ts" generics="T extends string">
  let {
    options,
    value = $bindable(),
    label
  }: { options: [T, string][]; value: T; label: string } = $props();
</script>

<div class="switch" role="group" aria-label={label}>
  {#each options as [key, text] (key)}
    <button type="button" aria-pressed={value === key} onclick={() => (value = key)}>{text}</button>
  {/each}
</div>

<style>
  .switch {
    display: inline-flex;
    padding: 2px;
    gap: 2px;
    background: var(--surface-hover);
    border: 1px solid var(--border);
    border-radius: var(--radius-small);
  }

  button {
    padding: 2px var(--space-2);
    border: 0;
    border-radius: var(--radius-mark);
    background: none;
    color: var(--text-muted);
    font-size: var(--text-sm);
    font-weight: 500;

    &:hover {
      color: var(--text);
    }

    &[aria-pressed='true'] {
      background: var(--surface);
      color: var(--text);
      box-shadow: 0 1px 2px rgb(0 0 0 / 0.08);
    }
  }
</style>
