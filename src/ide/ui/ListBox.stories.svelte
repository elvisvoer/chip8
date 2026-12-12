<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import ListBox from "./ListBox.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/ListBox",
    component: ListBox,
  });
</script>

<Story name="Keyboard shortcuts" asChild>
  <ListBox>
    <div>
      <dt>Run</dt>
      <dd><kbd>Ctrl/Cmd+Enter</kbd></dd>
    </div>
    <div>
      <dt>Toggle comment</dt>
      <dd><kbd>Ctrl/Cmd+/</kbd></dd>
    </div>
    <div>
      <dt>Close dialog</dt>
      <dd><kbd>Esc</kbd></dd>
    </div>
  </ListBox>
</Story>
