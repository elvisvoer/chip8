<script lang="ts">
  import { tick, type Snippet } from "svelte";
  import Button from "./Button.svelte";
  import { language, translate } from "../utils/language.ts";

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
                ? (event) => {
                    onMoveKey?.(event);
                    const target = event.currentTarget;
                    const panelId = target.closest("section")?.id;
                    void tick().then(() => {
                      requestAnimationFrame(() => {
                        const replacement = panelId
                          ? document.querySelector<HTMLElement>(
                              `#${CSS.escape(panelId)} [role="tab"][aria-selected="true"]`,
                            )
                          : null;
                        (
                          replacement ?? (target.isConnected ? target : null)
                        )?.focus();
                      });
                    });
                  }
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
          onkeydown={(event) => {
            onMoveKey?.(event);
            const target = event.currentTarget;
            const panelId = target.closest("section")?.id;
            void tick().then(() => {
              requestAnimationFrame(() => {
                const replacement = panelId
                  ? document.querySelector<HTMLElement>(
                      `#${CSS.escape(panelId)} .panel-title`,
                    )
                  : null;
                (replacement ?? (target.isConnected ? target : null))?.focus();
              });
            });
          }}
        >
          {header.title}
        </span>
      {/if}
      <Button
        variant="panel-close"
        type="button"
        aria-label={header.closeLabel}
        onclick={header.onClose}
      >
        ×
      </Button>
    </div>
  {/if}
  {@render children()}
</section>

<style>
  section {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    background: var(--theme-panel-background);
  }

  section[hidden] {
    display: none;
  }

  section[data-variant="standard"] {
    overflow: auto;
    border-left: 1px solid var(--theme-border);
    border-top: 1px solid var(--theme-border);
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
    justify-content: space-between;
    gap: 12px;
    padding: 8px 12px;
    color: var(--theme-accent-bright);
    background: var(--theme-panel-background);
    border-bottom: 1px solid var(--theme-border);
    font-size: 0.85rem;
    cursor: grab;
    touch-action: none;
  }

  .panel-heading:active {
    cursor: grabbing;
  }

  .panel-heading span {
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
    min-height: 24px;
    border: 0;
    border-bottom: 2px solid transparent;
    color: var(--theme-text-muted);
    background: transparent;
    font: inherit;
    user-select: none;
    cursor: pointer;
  }

  .panel-tabs button.active,
  .panel-tabs button.panel-title:active {
    border-bottom-color: var(--theme-accent-bright);
    color: var(--theme-accent-bright);
  }
</style>
