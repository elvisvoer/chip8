<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import DefinitionList from "./DefinitionList.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/DefinitionList",
    component: DefinitionList,
  });
</script>

<Story name="Keyboard shortcuts" asChild>
  <DefinitionList>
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
  </DefinitionList>
</Story>
