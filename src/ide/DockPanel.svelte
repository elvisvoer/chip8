<script lang="ts">
  import type { ComponentProps, Snippet } from "svelte";
  import type { createDockLayout } from "./dock-layout.svelte.ts";
  import type { PanelName } from "./utils/workspace-state.ts";
  import Panel from "./ui/Panel.svelte";

  let {
    panel,
    dock,
    label,
    closeLabel,
    onClose,
    tabs,
    role,
    children,
  }: {
    panel: PanelName;
    dock: ReturnType<typeof createDockLayout>;
    label: string;
    closeLabel: string;
    onClose: () => void;
    tabs?: NonNullable<ComponentProps<typeof Panel>["header"]>["tabs"];
    role?: "alert";
    children: Snippet;
  } = $props();
</script>

<Panel
  variant="standard"
  {label}
  id={`${panel}-panel`}
  hidden={dock.panelHidden(panel)}
  target={dock.dockTarget(panel)}
  floating={dock.locations[panel] === "floating"}
  style={dock.panelStyle(panel)}
  {role}
  onMoveStart={(event) => dock.startPanelDrag(panel, event)}
  onMoveKey={(event) => dock.handlePanelMoveKey(panel, event)}
  onActivate={() => dock.activatePanel(panel)}
  onFloatingResize={(width, height) =>
    dock.resizeFloatingPanel(panel, width, height)}
  header={{ title: label, closeLabel, onClose, tabs }}
>
  {@render children()}
</Panel>
