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

<Story name="Ternary" asChild>
  <Button type="button" variant="ternary" aria-expanded="false">
    File
  </Button>
</Story>

<Story name="Inverted" asChild>
  <Button type="button" variant="inverted">Close</Button>
</Story>

<Story name="Icon button" asChild>
  <Button type="button" variant="icon-button" aria-label="Close panel">
    ×
  </Button>
</Story>
