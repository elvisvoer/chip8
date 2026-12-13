<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";

  let {
    children,
    role = "menuitem",
    ...attributes
  }: Omit<HTMLButtonAttributes, "role" | "type"> & {
    role?: "menuitem" | "menuitemcheckbox" | "menuitemradio";
  } = $props();
</script>

<button type="button" {role} {...attributes}>
  {@render children?.()}
</button>

<style>
  button {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
    width: 100%;
    padding: 7px 10px;
    color: var(--theme-accent);
    background: transparent;
    border: 0;
    font: inherit;
    text-align: left;
    cursor: pointer;
  }

  button:hover:not(:disabled) {
    color: var(--theme-accent-bright);
    background: var(--theme-hover-background);
  }

  button:disabled {
    color: var(--theme-disabled-text);
    cursor: default;
  }

  button:is([role="menuitemcheckbox"], [role="menuitemradio"]) {
    position: relative;
    padding-left: 28px;
  }

  button:is(
      [role="menuitemcheckbox"],
      [role="menuitemradio"]
    )[aria-checked="true"]::before {
    position: absolute;
    left: 10px;
    content: "✓";
  }

  button :global(kbd) {
    color: var(--theme-text-muted);
    font: inherit;
    font-size: 0.75em;
    white-space: nowrap;
  }
</style>
