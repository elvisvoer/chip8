<script lang="ts">
  import type { HTMLButtonAttributes } from "svelte/elements";

  type Variant =
    "default" | "menu-trigger" | "menu-item" | "inverted" | "panel-close";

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

  button:is(
    [data-variant="menu-trigger"],
    [data-variant="menu-item"],
    [data-variant="inverted"]
  ) {
    color: var(--theme-accent);
  }

  button[data-variant="menu-trigger"] {
    padding: 0 12px;
  }

  button:not([data-variant="default"]):hover,
  button[data-variant="menu-trigger"][aria-expanded="true"] {
    color: var(--theme-accent-bright);
  }

  button[data-variant="inverted"]:hover {
    color: var(--theme-inverted-hover, var(--theme-accent-bright));
  }

  button[data-variant="menu-trigger"]:hover,
  button[data-variant="menu-trigger"][aria-expanded="true"],
  button[data-variant="menu-item"]:hover {
    background: var(--theme-hover-background);
  }

  button[data-variant="menu-trigger"]:disabled {
    color: var(--theme-disabled-text);
    cursor: default;
  }

  button[data-variant="menu-item"] {
    display: flex;
    justify-content: space-between;
    align-items: center;
    gap: 24px;
    width: 100%;
    padding: 7px 10px;
    text-align: left;
  }

  button[data-variant="menu-item"]:is(
      [role="menuitemcheckbox"],
      [role="menuitemradio"]
    ) {
    position: relative;
    padding-left: 28px;
  }

  button[data-variant="menu-item"]:is(
      [role="menuitemcheckbox"],
      [role="menuitemradio"]
    )[aria-checked="true"]::before {
    position: absolute;
    left: 10px;
    content: "✓";
  }

  button[data-variant="menu-item"] :global(kbd) {
    color: var(--theme-text-muted);
    font: inherit;
    font-size: 0.75em;
    white-space: nowrap;
  }

  button[data-variant="panel-close"] {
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
