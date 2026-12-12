<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import Menu from "./Menu.svelte";
  import Button from "./Button.svelte";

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
    <Button
      type="button"
      variant="menu-item"
      role="menuitem"
      onclick={() => (open = false)}
    >
      <span>Examples</span><kbd>Ctrl/Cmd+E</kbd>
    </Button>
  </Menu>
</Story>
