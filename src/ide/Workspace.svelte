<script lang="ts">
  import { untrack } from "svelte";
  import { createDockLayout } from "./dock-layout.svelte.ts";
  import { highlightPanel } from "./plugins/index.ts";
  import { language, translate } from "./utils/language.ts";
  import {
    saveWorkspaceState,
    type PanelName,
    type WorkspaceState,
  } from "./utils/workspace-state.ts";
  import EmulatorView from "./EmulatorView.svelte";
  import Editor from "./Editor.svelte";
  import DockArea from "./DockArea.svelte";
  import DockPanel from "./DockPanel.svelte";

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
    activeTab,
    selectTab,
    activatePanel,
    startPanelDrag,
    movePanelDrag,
    finishPanelDrag,
    cancelPanelDrag,
    snapPreviewStyle,
  } = dock;

  const panelLabels = $derived({
    emulator: translate($language, "emulator"),
    errors: translate($language, "errors"),
    asm: translate($language, "assembly"),
  });
  let highlightedAsm = $derived(highlightPanel("asm", asm));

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
  <DockPanel
    panel="emulator"
    {dock}
    label={panelLabels.emulator}
    closeLabel={translate($language, "closeEmulator")}
    onClose={() => (emulatorVisible = false)}
    tabs={panelTabs("emulator")}
  >
    {#if runningRom}
      {#key runningRom}
        <EmulatorView rom={runningRom} />
      {/key}
    {:else}
      <p class="panel-empty">{translate($language, "noProgramRunning")}</p>
    {/if}
  </DockPanel>
  <DockPanel
    panel="errors"
    {dock}
    label={panelLabels.errors}
    closeLabel={translate($language, "closeErrors")}
    onClose={() => (errorsVisible = false)}
    tabs={panelTabs("errors")}
    role={compileError ? "alert" : undefined}
  >
    {#if compileError}
      <pre class="compile-error">{compileError}</pre>
    {:else}
      <p class="panel-empty">{translate($language, "noRunErrors")}</p>
    {/if}
  </DockPanel>
  <DockPanel
    panel="asm"
    {dock}
    label={panelLabels.asm}
    closeLabel={translate($language, "closeAsm")}
    onClose={() => (asmVisible = false)}
    tabs={panelTabs("asm")}
  >
    {#if asm}
      <pre
        class="assembly-output"
        aria-label={translate(
          $language,
          "assembly",
        )}>{#each highlightedAsm as token}<span
            class={token.kind ? `syntax-${token.kind}` : undefined}
            >{token.text}</span
          >{/each}</pre>
    {:else}
      <p class="panel-empty">{translate($language, "noAssembly")}</p>
    {/if}
  </DockPanel>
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
    color: var(--theme-syntax-text);
    font-family: monospace;
    white-space: pre;
  }

  .assembly-output :global(.syntax-opcode),
  .assembly-output :global(.syntax-register) {
    color: var(--theme-syntax-register);
  }

  .assembly-output :global(.syntax-keyword) {
    color: var(--theme-syntax-keyword);
  }

  .assembly-output :global(.syntax-number) {
    color: var(--theme-syntax-number);
  }

  .assembly-output :global(.syntax-operator) {
    color: var(--theme-syntax-operator);
  }

  .panel-empty {
    margin: 0;
    padding: 12px;
    color: var(--theme-text-muted);
  }
</style>
