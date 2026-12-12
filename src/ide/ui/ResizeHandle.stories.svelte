<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import ResizeHandle from "./ResizeHandle.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/ResizeHandle",
    component: ResizeHandle,
  });
</script>

<script lang="ts">
  let container = $state<HTMLDivElement>();
  let value = $state(35);
  let verticalContainer = $state<HTMLDivElement>();
  let height = $state(35);
</script>

<Story name="Vertical" asChild>
  <div
    bind:this={container}
    style="display: flex; width: min(100%, 700px); height: 200px; border: 1px solid var(--theme-border)"
  >
    <div style={`flex: 1; padding: 12px`}>Editor</div>
    <ResizeHandle
      orientation="vertical"
      label="Resize emulator"
      controls="storybook-resize-panel"
      {container}
      bind:value
    />
    <div
      id="storybook-resize-panel"
      style={`box-sizing: border-box; width: ${value}%; padding: 12px; background: var(--theme-panel-background)`}
    >
      Emulator
    </div>
  </div>
</Story>

<Story name="Horizontal" asChild>
  <div
    bind:this={verticalContainer}
    style="display: flex; flex-direction: column; width: min(100%, 700px); height: 400px; border: 1px solid var(--theme-border)"
  >
    <div style="flex: 1; padding: 12px">Editor</div>
    <ResizeHandle
      orientation="horizontal"
      label="Resize errors"
      controls="storybook-errors-panel"
      container={verticalContainer}
      bind:value={height}
    />
    <div
      id="storybook-errors-panel"
      style={`box-sizing: border-box; height: ${height}%; padding: 12px; background: var(--theme-panel-background)`}
    >
      Errors
    </div>
  </div>
</Story>
