<script lang="ts">
  import { language, translate } from "./utils/language.ts";
  import ResizeHandle from "./ui/ResizeHandle.svelte";
  import type { PanelName } from "./utils/workspace-state.ts";

  let {
    edge,
    members,
    labels,
    active,
    container,
    reserved,
    element = $bindable(),
    size = $bindable(),
  }: {
    edge: "top" | "bottom" | "left" | "right";
    members: PanelName[];
    labels: Record<PanelName, string>;
    active: PanelName | undefined;
    container: HTMLElement | undefined;
    reserved: number;
    element: HTMLElement | undefined;
    size: number;
  } = $props();

  let horizontal = $derived(edge === "top" || edge === "bottom");
</script>

{#snippet divider()}
  {#if active}
    <ResizeHandle
      orientation={horizontal ? "horizontal" : "vertical"}
      {edge}
      label={`${translate($language, "resizeDock")} ${labels[active]}`}
      controls={`${active}-panel`}
      {container}
      {reserved}
      bind:value={size}
    />
  {/if}
{/snippet}

{#snippet region()}
  <div
    class="dock"
    class:horizontal
    class:vertical={!horizontal}
    class:empty={members.length === 0}
    bind:this={element}
    style:flex={`${size} 1 0%`}
  ></div>
{/snippet}

{#if edge === "bottom" || edge === "right"}
  {@render divider()}
  {@render region()}
{:else}
  {@render region()}
  {@render divider()}
{/if}

<style>
  .dock {
    display: flex;
    min-width: 0;
    min-height: 0;
  }

  .dock.horizontal {
    min-height: min(100px, 50%);
  }

  .dock.vertical {
    flex-direction: column;
    min-width: min(100px, 50%);
  }

  .dock.empty {
    display: none;
  }
</style>
