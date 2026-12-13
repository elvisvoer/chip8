<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import Button from "../ui/Button.svelte";
  import { language, translate } from "../preferences/language.ts";

  let {
    variant,
    label,
    role,
    header,
    children,
    id,
    style,
    hidden = false,
    target,
    floating = false,
    onMoveStart,
    onMoveKey,
    onActivate,
    onFloatingResize,
  }: {
    variant: "editor" | "standard";
    label: string;
    role?: "alert";
    header?: {
      title: string;
      closeLabel: string;
      onClose: () => void;
      tabs?: {
        label: string;
        active: boolean;
        onSelect: () => void;
        onMoveStart?: (event: PointerEvent) => void;
      }[];
    };
    children: Snippet;
    id?: string;
    style?: string;
    hidden?: boolean;
    target?: HTMLElement;
    floating?: boolean;
    onMoveStart?: (event: PointerEvent) => void;
    onMoveKey?: (event: KeyboardEvent) => void;
    onActivate?: () => void;
    onFloatingResize?: (width: number, height: number) => void;
  } = $props();

  // Moving the existing element preserves the state of projected content.
  function place(node: HTMLElement, destination: HTMLElement | undefined) {
    destination?.appendChild(node);
    return {
      update(next: HTMLElement | undefined) {
        next?.appendChild(node);
      },
    };
  }

  function observeSize(node: HTMLElement) {
    const observer = new ResizeObserver(() => {
      if (floating && !hidden) {
        const bounds = node.getBoundingClientRect();
        onFloatingResize?.(bounds.width, bounds.height);
      }
    });
    observer.observe(node);
    return { destroy: () => observer.disconnect() };
  }

  function handleMoveKey(
    event: KeyboardEvent,
    target: HTMLElement,
    selector: string,
  ) {
    onMoveKey?.(event);
    const panelId = target.closest("section")?.id;
    void tick().then(() => {
      requestAnimationFrame(() => {
        const replacement = panelId
          ? document.querySelector<HTMLElement>(
              `#${CSS.escape(panelId)} ${selector}`,
            )
          : null;
        (replacement ?? (target.isConnected ? target : null))?.focus();
      });
    });
  }
</script>

<section
  data-variant={variant}
  data-floating={floating}
  aria-label={label}
  {role}
  {id}
  {style}
  {hidden}
  use:place={target}
  use:observeSize
  onpointerdown={onActivate}
>
  {#if header}
    <div class="panel-heading" onpointerdown={onMoveStart} role="presentation">
      {#if header.tabs}
        <div class="panel-tabs" role="tablist" aria-label={header.title}>
          {#each header.tabs as tab}
            <button
              type="button"
              role="tab"
              aria-selected={tab.active}
              class:active={tab.active}
              class:panel-title={tab.label === header.title}
              aria-label={tab.active
                ? `${translate($language, "movePanel")} ${tab.label} ${translate($language, "panel")}`
                : tab.label}
              title={tab.active
                ? translate($language, "dragToMove")
                : undefined}
              tabindex={tab.active ? 0 : -1}
              onkeydown={tab.active
                ? (event) =>
                    handleMoveKey(
                      event,
                      event.currentTarget,
                      '[role="tab"][aria-selected="true"]',
                    )
                : undefined}
              onpointerdown={(event) => {
                event.stopPropagation();
                tab.onMoveStart?.(event);
              }}
              onclick={(event) => {
                event.stopPropagation();
                tab.onSelect();
              }}
            >
              {tab.label}
            </button>
          {/each}
        </div>
      {/if}
      {#if !header.tabs}
        <span
          class="panel-title"
          role="button"
          tabindex="0"
          aria-label={`${translate($language, "movePanel")} ${header.title} ${translate($language, "panel")}`}
          title={translate($language, "dragToMove")}
          onkeydown={(event) =>
            handleMoveKey(event, event.currentTarget, ".panel-title")}
        >
          {header.title}
        </span>
      {/if}
      <Button
        variant="icon-button"
        type="button"
        aria-label={header.closeLabel}
        onclick={header.onClose}
      >
        ×
      </Button>
    </div>
  {/if}
  <div class="panel-content">
    {@render children()}
  </div>
</section>

<style>
  section {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    background: var(--theme-panel-background);
  }

  section[hidden] {
    display: none;
  }

  section[data-variant="standard"] {
    border: 1px solid var(--theme-border);
  }

  .panel-content {
    display: flex;
    flex: 1 1 0;
    flex-direction: column;
    min-width: 0;
    min-height: 0;
    overflow: auto;
  }

  section[data-floating="true"] {
    position: absolute;
    box-sizing: border-box;
    pointer-events: auto;
    resize: both;
    min-width: min(180px, 100%);
    min-height: min(100px, 100%);
    max-width: 100%;
    max-height: 100%;
    border: 1px solid var(--theme-border);
    box-shadow: 0 4px 16px var(--theme-shadow);
  }

  .panel-heading {
    display: flex;
    flex: none;
    justify-content: space-between;
    gap: 12px;
    min-height: var(--ide-bar-height);
    padding: 0 12px 0 0;
    color: var(--theme-panel-heading-text);
    background: var(--theme-panel-heading-background);
    border-bottom: 1px solid var(--theme-border);
    font-size: 0.85rem;
    cursor: grab;
    touch-action: none;
  }

  .panel-heading:active {
    cursor: grabbing;
  }

  .panel-heading span {
    display: flex;
    align-items: center;
    padding-left: 12px;
    user-select: none;
    flex: 1;
  }

  .panel-tabs {
    display: flex;
    flex: 1;
    align-items: stretch;
    gap: 2px;
  }

  .panel-tabs button {
    padding: 0 8px;
    border: 0;
    border-bottom: 2px solid transparent;
    color: inherit;
    background: transparent;
    font: inherit;
    user-select: none;
    cursor: pointer;
  }

  .panel-tabs button:hover {
    color: var(--theme-panel-tab-hover-text);
    background: var(--theme-panel-tab-hover-background);
  }

  .panel-tabs button.active,
  .panel-tabs button.panel-title:active {
    border-bottom-color: var(--theme-accent-bright);
  }
</style>
