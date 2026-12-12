<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import Button from "./Button.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/Button",
    component: Button,
  });
</script>

<Story name="Default" asChild>
  <Button type="button">Button</Button>
</Story>

<Story name="Menu trigger" asChild>
  <Button type="button" variant="menu-trigger" aria-expanded="false">
    File
  </Button>
</Story>

<Story name="Menu item" asChild>
  <Button type="button" variant="menu-item" role="menuitem">
    <span>Run</span><kbd>Ctrl/Cmd+Enter</kbd>
  </Button>
</Story>

<Story name="Checked menu item" asChild>
  <Button
    type="button"
    variant="menu-item"
    role="menuitemcheckbox"
    aria-checked="true"
  >
    <span>Emulator</span><kbd>Ctrl/Cmd+Shift+F7</kbd>
  </Button>
</Story>

<Story name="Inverted" asChild>
  <Button type="button" variant="inverted">Close</Button>
</Story>

<Story name="Panel close" asChild>
  <Button type="button" variant="panel-close" aria-label="Close panel">
    ×
  </Button>
</Story>
