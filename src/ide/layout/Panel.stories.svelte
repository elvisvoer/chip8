<script module lang="ts">
  import { defineMeta } from "@storybook/svelte";
  import Panel from "./Panel.svelte";

  const { Story } = defineMeta({
    title: "IDE UI/Panel",
    component: Panel,
  });
</script>

<script lang="ts">
  let activeTab = $state("First");
  let visible = $state(true);
</script>

<Story name="Tabbed" asChild>
  {#if visible}
    <Panel
      variant="standard"
      label={activeTab}
      header={{
        title: activeTab,
        closeLabel: "Close panel",
        onClose: () => (visible = false),
        tabs: ["First", "Second"].map((label) => ({
          label,
          active: label === activeTab,
          onSelect: () => (activeTab = label),
        })),
      }}
    >
      <div style="padding: 12px">
        {activeTab === "First" ? "First panel content" : "Second panel content"}
      </div>
    </Panel>
  {:else}
    <button type="button" onclick={() => (visible = true)}>
      Restore panel
    </button>
  {/if}
</Story>

<Story name="Editor" asChild>
  {#if visible}
    <Panel
      variant="editor"
      label="Editor"
      header={{
        title: "Editor",
        closeLabel: "Close panel",
        onClose: () => (visible = false),
      }}
    >
      <div style="padding: 12px">Editor content</div>
    </Panel>
  {:else}
    <button type="button" onclick={() => (visible = true)}>
      Restore panel
    </button>
  {/if}
</Story>
