<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import Menu from "./Menu.svelte";
  import MenuItem from "./MenuItem.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/Menu",
    component: Menu,
  });
</script>

<script lang="ts">
  let open = $state(false);
</script>

<Story name="Interactive" asChild>
  <Menu
    label="File"
    id="storybook-file-menu"
    {open}
    onToggle={() => (open = !open)}
    onHover={() => {}}
  >
    <MenuItem onclick={() => (open = false)}>
      <span>Examples</span><kbd>Ctrl/Cmd+E</kbd>
    </MenuItem>
  </Menu>
</Story>
