<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import MenuItem from "./MenuItem.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/Menu/Item",
    component: MenuItem,
  });
</script>

<script lang="ts">
  let checked = $state(true);
</script>

<Story name="Action" asChild>
  <MenuItem aria-keyshortcuts="Control+Enter Meta+Enter">
    <span>Run</span><kbd>Ctrl/Cmd+Enter</kbd>
  </MenuItem>
</Story>

<Story name="Checked" asChild>
  <MenuItem
    role="menuitemcheckbox"
    aria-checked={checked}
    aria-keyshortcuts="Control+Shift+F7 Meta+Shift+F7"
    onclick={() => (checked = !checked)}
  >
    <span>Emulator</span><kbd>Ctrl/Cmd+Shift+F7</kbd>
  </MenuItem>
</Story>

<Story name="Radio" asChild>
  <MenuItem
    role="menuitemradio"
    aria-checked="true"
    aria-keyshortcuts="Control+Alt+Shift+D Meta+Alt+Shift+D"
  >
    <span>Dark</span><kbd>Ctrl/Cmd+Alt+Shift+D</kbd>
  </MenuItem>
</Story>
