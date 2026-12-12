<script lang="ts">
  import { untrack } from "svelte";
  import { createDockLayout } from "./dock-layout.svelte.ts";
  import { language, translate } from "./utils/language.ts";
  import {
    saveWorkspaceState,
    type PanelName,
    type WorkspaceState,
  } from "./utils/workspace-state.ts";
  import EmulatorView from "./EmulatorView.svelte";
  import Editor from "./Editor.svelte";
  import DockArea from "./DockArea.svelte";
  import Panel from "./ui/Panel.svelte";

  let {
    source = $bindable(),
    editor = $bindable(),
    status,
    isError,
    currentFile,
    runningRom,
    compileError,
    asm,
    asmVisible = $bindable(),
    emulatorVisible = $bindable(),
    errorsVisible = $bindable(),
    initialState,
    onEditorActivity,
  }: {
    source: string;
    editor: HTMLTextAreaElement;
    status: string;
    isError: boolean;
    currentFile: string;
    runningRom: Uint8Array | null;
    compileError: string;
    asm: string;
    asmVisible: boolean;
    emulatorVisible: boolean;
    errorsVisible: boolean;
    initialState: WorkspaceState;
    onEditorActivity: () => void;
  } = $props();

  const dock = createDockLayout(
    (panel) =>
      panel === "emulator"
        ? emulatorVisible
        : panel === "errors"
          ? errorsVisible
          : asmVisible,
    untrack(() => initialState),
  );
  const {
    locations,
    dockSizes,
    floatingRects,
    activeTabs,
    dockElements,
    panelsAt,
    dockTarget,
    panelStyle,
    activeTab,
    selectTab,
    panelHidden,
    activatePanel,
    resizeFloatingPanel,
    startPanelDrag,
    movePanelDrag,
    finishPanelDrag,
    cancelPanelDrag,
    snapPreviewStyle,
    handlePanelMoveKey,
  } = dock;

  const panelLabels = $derived({
    emulator: translate($language, "emulator"),
    errors: translate($language, "errors"),
    asm: translate($language, "assembly"),
  });

  function panelTabs(panel: PanelName) {
    const edge = locations[panel];
    if (edge === "floating" || panelsAt(edge).length < 2) {
      return undefined;
    }
    return panelsAt(edge).map((member) => ({
      label: panelLabels[member],
      active: activeTab(edge) === member,
      onSelect: () => selectTab(edge, member),
      onMoveStart: (event: PointerEvent) => startPanelDrag(member, event),
    }));
  }

  export function cancelDrag() {
    return dock.cancelDrag();
  }

  export function showPanel(panel: PanelName) {
    activatePanel(panel);
  }

  $effect(() => {
    saveWorkspaceState({
      visible: { emulator: emulatorVisible, errors: errorsVisible, asm: false },
      locations: { ...locations },
      dockSizes: { ...dockSizes },
      floatingRects: {
        emulator: { ...floatingRects.emulator },
        errors: { ...floatingRects.errors },
        asm: { ...floatingRects.asm },
      },
      activeTabs: { ...activeTabs },
    });
  });
</script>

<svelte:window
  onpointermove={movePanelDrag}
  onpointerup={finishPanelDrag}
  onpointercancel={cancelPanelDrag}
  onblur={() => cancelPanelDrag()}
/>

<main
  class="workspace"
  bind:this={dock.workspace}
  onlostpointercapture={cancelPanelDrag}
>
  <DockArea
    edge="top"
    members={panelsAt("top")}
    labels={panelLabels}
    active={panelsAt("top").length ? activeTab("top") : undefined}
    container={dock.workspace}
    reserved={panelsAt("bottom").length ? dockSizes.bottom : 0}
    bind:element={dockElements.top}
    bind:size={dockSizes.top}
  />
  <div
    class="work-area"
    bind:this={dock.workArea}
    style:flex={`${100 - (panelsAt("top").length ? dockSizes.top : 0) - (panelsAt("bottom").length ? dockSizes.bottom : 0)} 1 0%`}
    style:min-height={panelsAt("top").length || panelsAt("bottom").length
      ? "min(100px, 50%)"
      : undefined}
  >
    <DockArea
      edge="left"
      members={panelsAt("left")}
      labels={panelLabels}
      active={panelsAt("left").length ? activeTab("left") : undefined}
      container={dock.workArea}
      reserved={panelsAt("right").length ? dockSizes.right : 0}
      bind:element={dockElements.left}
      bind:size={dockSizes.left}
    />
    <Editor
      bind:source
      bind:element={editor}
      {status}
      {isError}
      {currentFile}
      onActivity={onEditorActivity}
      style={`flex: ${100 - (panelsAt("left").length ? dockSizes.left : 0) - (panelsAt("right").length ? dockSizes.right : 0)} 1 0%; min-width: min(100px, 50%)`}
    />
    <DockArea
      edge="right"
      members={panelsAt("right")}
      labels={panelLabels}
      active={panelsAt("right").length ? activeTab("right") : undefined}
      container={dock.workArea}
      reserved={panelsAt("left").length ? dockSizes.left : 0}
      bind:element={dockElements.right}
      bind:size={dockSizes.right}
    />
  </div>
  <DockArea
    edge="bottom"
    members={panelsAt("bottom")}
    labels={panelLabels}
    active={panelsAt("bottom").length ? activeTab("bottom") : undefined}
    container={dock.workspace}
    reserved={panelsAt("top").length ? dockSizes.top : 0}
    bind:element={dockElements.bottom}
    bind:size={dockSizes.bottom}
  />
  <div class="floating-layer" bind:this={dock.floatingLayer}></div>
  {#if dock.snapEdge}
    <div
      class="snap-preview"
      data-edge={dock.snapEdge}
      data-shared={panelsAt(dock.snapEdge).length > 0}
      style={snapPreviewStyle(dock.snapEdge)}
      aria-hidden="true"
    ></div>
  {/if}
  <Panel
    variant="standard"
    label={translate($language, "emulator")}
    id="emulator-panel"
    hidden={panelHidden("emulator")}
    target={dockTarget("emulator")}
    floating={locations.emulator === "floating"}
    style={panelStyle("emulator")}
    onMoveStart={(event) => startPanelDrag("emulator", event)}
    onMoveKey={(event) => handlePanelMoveKey("emulator", event)}
    onActivate={() => activatePanel("emulator")}
    onFloatingResize={(width, height) =>
      resizeFloatingPanel("emulator", width, height)}
    header={{
      title: translate($language, "emulator"),
      closeLabel: translate($language, "closeEmulator"),
      onClose: () => (emulatorVisible = false),
      tabs: panelTabs("emulator"),
    }}
  >
    {#if runningRom}
      {#key runningRom}
        <EmulatorView rom={runningRom} />
      {/key}
    {:else}
      <p class="panel-empty">{translate($language, "noProgramRunning")}</p>
    {/if}
  </Panel>
  <Panel
    variant="standard"
    label={translate($language, "errors")}
    id="errors-panel"
    hidden={panelHidden("errors")}
    target={dockTarget("errors")}
    floating={locations.errors === "floating"}
    style={panelStyle("errors")}
    role={compileError ? "alert" : undefined}
    onMoveStart={(event) => startPanelDrag("errors", event)}
    onMoveKey={(event) => handlePanelMoveKey("errors", event)}
    onActivate={() => activatePanel("errors")}
    onFloatingResize={(width, height) =>
      resizeFloatingPanel("errors", width, height)}
    header={{
      title: translate($language, "errors"),
      closeLabel: translate($language, "closeErrors"),
      onClose: () => (errorsVisible = false),
      tabs: panelTabs("errors"),
    }}
  >
    {#if compileError}
      <pre class="compile-error">{compileError}</pre>
    {:else}
      <p class="panel-empty">{translate($language, "noRunErrors")}</p>
    {/if}
  </Panel>
  <Panel
    variant="standard"
    label={panelLabels.asm}
    id="asm-panel"
    hidden={panelHidden("asm")}
    target={dockTarget("asm")}
    floating={locations.asm === "floating"}
    style={panelStyle("asm")}
    onMoveStart={(event) => startPanelDrag("asm", event)}
    onMoveKey={(event) => handlePanelMoveKey("asm", event)}
    onActivate={() => activatePanel("asm")}
    onFloatingResize={(width, height) =>
      resizeFloatingPanel("asm", width, height)}
    header={{
      title: panelLabels.asm,
      closeLabel: translate($language, "closeAsm"),
      onClose: () => (asmVisible = false),
      tabs: panelTabs("asm"),
    }}
  >
    {#if asm}
      <pre
        class="assembly-output"
        aria-label={translate($language, "assembly")}>{asm}</pre>
    {:else}
      <p class="panel-empty">{translate($language, "noAssembly")}</p>
    {/if}
  </Panel>
</main>

<style>
  .workspace {
    position: relative;
    display: flex;
    flex: 1;
    min-height: 0;
    flex-direction: column;
    min-width: 0;
  }

  .work-area {
    display: flex;
    flex: 1;
    min-height: 0;
    min-width: 0;
  }

  .floating-layer {
    position: absolute;
    inset: 0;
    z-index: 3;
    pointer-events: none;
  }

  .snap-preview {
    position: absolute;
    z-index: 4;
    box-sizing: border-box;
    pointer-events: none;
    border: 2px solid var(--theme-accent);
    background: var(--theme-selection);
  }

  .compile-error {
    margin: 0;
    padding: 12px;
    color: var(--theme-error);
    font-family: monospace;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .assembly-output {
    margin: 0;
    padding: 12px;
    font-family: monospace;
    white-space: pre;
  }

  .panel-empty {
    margin: 0;
    padding: 12px;
    color: var(--theme-text-muted);
  }
</style>
