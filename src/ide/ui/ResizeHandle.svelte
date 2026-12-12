<script lang="ts">
  let {
    orientation,
    label,
    controls,
    container,
    edge = orientation === "vertical" ? "right" : "bottom",
    style,
    reserved = 0,
    value = $bindable(),
  }: {
    orientation: "horizontal" | "vertical";
    label: string;
    controls: string;
    container: HTMLElement | undefined;
    edge?: "left" | "right" | "top" | "bottom";
    style?: string;
    reserved?: number;
    value: number;
  } = $props();

  const minimumPaneSize = 100;
  let containerSize = $state(0);
  let pointerId: number | undefined;
  let handle: HTMLDivElement;
  let minimum = $derived(
    containerSize === 0
      ? 0
      : Math.min(50, (minimumPaneSize / containerSize) * 100),
  );
  let maximum = $derived(Math.max(minimum, 100 - minimum - reserved));

  function clamp(size: number) {
    return Math.max(minimum, Math.min(maximum, size));
  }

  $effect(() => {
    value = clamp(value);
  });

  $effect(() => {
    if (!container) {
      return;
    }
    const observer = new ResizeObserver((entries) => {
      const rect = entries[0].contentRect;
      containerSize = orientation === "vertical" ? rect.width : rect.height;
      value = clamp(value);
    });
    observer.observe(container);
    return () => observer.disconnect();
  });

  function resizeFromPointer(event: PointerEvent) {
    if (!container || containerSize === 0) {
      return;
    }
    const bounds = container.getBoundingClientRect();
    const distance =
      orientation === "vertical"
        ? edge === "left"
          ? event.clientX - bounds.left
          : bounds.right - event.clientX
        : edge === "top"
          ? event.clientY - bounds.top
          : bounds.bottom - event.clientY;
    value = clamp((distance / containerSize) * 100);
  }

  function handlePointerDown(event: PointerEvent) {
    if (event.button !== 0 || pointerId !== undefined) {
      return;
    }
    event.preventDefault();
    pointerId = event.pointerId;
    handle.setPointerCapture(event.pointerId);
    resizeFromPointer(event);
  }

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerId === pointerId) {
      resizeFromPointer(event);
    }
  }

  function finishPointer(event: PointerEvent) {
    if (event.pointerId === pointerId) {
      pointerId = undefined;
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    const increase =
      edge === "left"
        ? "ArrowRight"
        : edge === "right"
          ? "ArrowLeft"
          : edge === "top"
            ? "ArrowDown"
            : "ArrowUp";
    const decrease =
      edge === "left"
        ? "ArrowLeft"
        : edge === "right"
          ? "ArrowRight"
          : edge === "top"
            ? "ArrowUp"
            : "ArrowDown";
    const step = event.shiftKey ? 10 : 1;
    if (event.key === increase) {
      value = clamp(value + step);
    } else if (event.key === decrease) {
      value = clamp(value - step);
    } else if (event.key === "Home") {
      value = minimum;
    } else if (event.key === "End") {
      value = maximum;
    } else {
      return;
    }
    event.preventDefault();
  }
</script>

<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions (Focusable separators are keyboard-operable window splitters.) -->
<div
  bind:this={handle}
  class="resize-handle"
  class:vertical={orientation === "vertical"}
  role="separator"
  tabindex="0"
  aria-label={label}
  aria-orientation={orientation}
  aria-controls={controls}
  aria-valuemin={minimum}
  aria-valuemax={maximum}
  aria-valuenow={value}
  {style}
  onpointerdown={handlePointerDown}
  onpointermove={handlePointerMove}
  onpointerup={finishPointer}
  onpointercancel={finishPointer}
  onlostpointercapture={finishPointer}
  onkeydown={handleKeydown}
></div>

<style>
  .resize-handle {
    /* Overlay the separator without adding space between panels. */
    position: relative;
    z-index: 1;
    top: -3px;
    flex: 0 0 6px;
    margin-bottom: -6px;
    background: transparent;
    transition: background-color 150ms ease-in;
    cursor: row-resize;
    touch-action: none;
  }

  .resize-handle.vertical {
    top: 0;
    left: -3px;
    margin-right: -6px;
    margin-bottom: 0;
    cursor: col-resize;
  }

  .resize-handle:hover,
  .resize-handle:active,
  .resize-handle:focus-visible {
    background: var(--theme-accent);
  }

  @media (prefers-reduced-motion: reduce) {
    .resize-handle {
      transition: none;
    }
  }
</style>
