<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import ResizeHandle from "./ResizeHandle.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/ResizeHandle",
    component: ResizeHandle,
  });
</script>

<script lang="ts">
  let verticalContainer = $state<HTMLDivElement>();
  let horizontalContainer = $state<HTMLDivElement>();
  let verticalSize = $state(35);
  let horizontalSize = $state(35);
</script>

<Story name="Vertical" asChild>
  <div
    bind:this={verticalContainer}
    style="display: flex; width: min(100%, 700px); height: 200px; border: 1px solid var(--theme-border)"
  >
    <div style={`flex: 1; padding: 12px`}>Main content</div>
    <ResizeHandle
      orientation="vertical"
      label="Resize panel"
      controls="storybook-panel"
      container={verticalContainer}
      bind:value={verticalSize}
    />
    <div
      id="storybook-panel"
      style={`box-sizing: border-box; width: ${verticalSize}%; padding: 12px; background: var(--theme-panel-background)`}
    >
      Panel content
    </div>
  </div>
</Story>

<Story name="Horizontal" asChild>
  <div
    bind:this={horizontalContainer}
    style="display: flex; flex-direction: column; width: min(100%, 700px); height: 400px; border: 1px solid var(--theme-border)"
  >
    <div style="flex: 1; padding: 12px">Main content</div>
    <ResizeHandle
      orientation="horizontal"
      label="Resize panel"
      controls="storybook-panel"
      container={horizontalContainer}
      bind:value={horizontalSize}
    />
    <div
      id="storybook-panel"
      style={`box-sizing: border-box; height: ${horizontalSize}%; padding: 12px; background: var(--theme-panel-background)`}
    >
      Panel content
    </div>
  </div>
</Story>
