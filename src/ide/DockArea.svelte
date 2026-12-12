<script lang="ts">
  import { language, translate } from "./utils/language.ts";
  import ResizeHandle from "./ui/ResizeHandle.svelte";

  let {
    edge,
    members,
    container,
    reserved,
    element = $bindable(),
    size = $bindable(),
    split = $bindable(),
  }: {
    edge: "top" | "bottom" | "left" | "right";
    members: ("emulator" | "errors")[];
    container: HTMLElement | undefined;
    reserved: number;
    element: HTMLElement | undefined;
    size: number;
    split: number;
  } = $props();

  let horizontal = $derived(edge === "top" || edge === "bottom");
</script>

{#snippet divider()}
  {#if members.length}
    <ResizeHandle
      orientation={horizontal ? "horizontal" : "vertical"}
      {edge}
      label={`${translate($language, "resizeDock")} ${translate($language, members[0] === "emulator" ? "emulator" : "errors")}`}
      controls={`${members[0]}-panel`}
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
  >
    {#if members.length === 2}
      <ResizeHandle
        orientation={horizontal ? "vertical" : "horizontal"}
        label={translate($language, "resizeDock")}
        controls="errors-panel"
        container={element}
        bind:value={split}
        style="order: 1"
      />
    {/if}
  </div>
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
