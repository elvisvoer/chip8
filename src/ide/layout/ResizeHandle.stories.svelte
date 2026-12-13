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
  <div bind:this={verticalContainer} class="story-container">
    <div class="story-content">Main content</div>
    <ResizeHandle
      orientation="vertical"
      label="Resize panel"
      controls="storybook-panel"
      container={verticalContainer}
      bind:value={verticalSize}
    />
    <div
      id="storybook-panel"
      class="story-panel"
      style:width={`${verticalSize}%`}
    >
      Panel content
    </div>
  </div>
</Story>

<Story name="Horizontal" asChild>
  <div bind:this={horizontalContainer} class="story-container horizontal">
    <div class="story-content">Main content</div>
    <ResizeHandle
      orientation="horizontal"
      label="Resize panel"
      controls="storybook-panel"
      container={horizontalContainer}
      bind:value={horizontalSize}
    />
    <div
      id="storybook-panel"
      class="story-panel"
      style:height={`${horizontalSize}%`}
    >
      Panel content
    </div>
  </div>
</Story>

<style>
  .story-container {
    display: flex;
    width: min(100%, 700px);
    height: 200px;
    border: 1px solid var(--theme-border);
  }

  .story-container.horizontal {
    flex-direction: column;
    height: 400px;
  }

  .story-content {
    flex: 1;
    padding: 12px;
  }

  .story-panel {
    box-sizing: border-box;
    padding: 12px;
    background: var(--theme-panel-background);
  }
</style>
