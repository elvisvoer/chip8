<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";

  type Variant = "default" | "ternary" | "inverted" | "icon-button";

  let {
    children,
    variant = "default",
    ...attributes
  }: HTMLButtonAttributes & {
    variant?: Variant;
  } = $props();
</script>

<button {...attributes} data-variant={variant}>
  {@render children?.()}
</button>

<style>
  button {
    font: inherit;
  }

  button:not([data-variant="default"]) {
    color: inherit;
    background: transparent;
    border: 0;
    cursor: pointer;
  }

  button:is([data-variant="ternary"], [data-variant="inverted"]) {
    color: var(--theme-accent);
  }

  button[data-variant="ternary"] {
    padding: 0 12px;
  }

  button:not([data-variant="default"]):hover,
  button[data-variant="ternary"][aria-expanded="true"] {
    color: var(--theme-accent-bright);
  }

  button[data-variant="inverted"]:hover {
    color: var(--theme-inverted-hover, var(--theme-accent-bright));
  }

  button[data-variant="ternary"]:hover,
  button[data-variant="ternary"][aria-expanded="true"] {
    background: var(--theme-hover-background);
  }

  button[data-variant="ternary"]:disabled {
    color: var(--theme-disabled-text);
    cursor: default;
  }

  button[data-variant="icon-button"] {
    padding: 0 4px;
    font-size: 1.1rem;
    line-height: 1;
  }

  button[data-variant="inverted"] {
    padding: 7px 12px;
    border: 1px solid currentColor;
    border-radius: 4px;
  }

  button[data-variant="inverted"][type="submit"] {
    color: var(--theme-panel-background);
    background: var(--theme-accent-bright);
  }
</style>
