<script lang="ts">
  import { tick } from "svelte";
  import { highlightTinyC8, programs, toggleComment } from "./tinyc8.ts";
  import { compileProgram, romToHash } from "./run.ts";
  import {
    exampleProgramAction,
    exampleProgramShortcut,
    shortcutAction,
    shortcuts,
  } from "./shortcuts.ts";
  import Standalone from "./Standalone.svelte";
  import Button from "./ui/Button.svelte";
  import Dialog from "./ui/Dialog.svelte";
  import ListBox from "./ui/ListBox.svelte";
  import Menu from "./ui/Menu.svelte";
  import Panel from "./ui/Panel.svelte";
  import ResizeHandle from "./ui/ResizeHandle.svelte";

  type MenuName = "file" | "edit" | "run" | "view" | "help";
  type PanelName = "emulator" | "errors";
  type DockEdge = "top" | "bottom" | "left" | "right";
  type PanelLocation = DockEdge | "floating";
  type FloatingRect = { x: number; y: number; width: number; height: number };

  let source = $state("");
  let currentFile = $state("");
  let status = $state("Ready");
  let isError = $state(false);
  let activeMenu = $state<MenuName | null>(null);
  let scrollTop = $state(0);
  let scrollLeft = $state(0);
  let highlighted = $derived(highlightTinyC8(source));
  let runningRom = $state<Uint8Array | null>(null);
  let compileError = $state("");
  let emulatorVisible = $state(false);
  let errorsVisible = $state(false);
  let examplesOpen = $state(false);
  let locations = $state<Record<PanelName, PanelLocation>>({
    emulator: "right",
    errors: "bottom",
  });
  let dockSizes = $state<Record<DockEdge, number>>({
    left: 25,
    right: 50,
    top: 25,
    bottom: 25,
  });
  let splits = $state<Record<DockEdge, number>>({
    left: 50,
    right: 50,
    top: 50,
    bottom: 50,
  });
  let dockElements = $state<Record<DockEdge, HTMLElement | undefined>>({
    left: undefined,
    right: undefined,
    top: undefined,
    bottom: undefined,
  });
  let floatingRects = $state<Record<PanelName, FloatingRect>>({
    emulator: { x: 0, y: 0, width: 480, height: 360 },
    errors: { x: 0, y: 0, width: 480, height: 240 },
  });
  let zOrder = $state<Record<PanelName, number>>({ emulator: 2, errors: 2 });
  let nextZ = 2;
  let floatingLayer = $state<HTMLElement>();
  let snapEdge = $state<DockEdge | null>(null);
  let workspace = $state<HTMLElement>();
  let workArea = $state<HTMLElement>();

  let drag:
    | {
        panel: PanelName;
        pointerId: number;
        startX: number;
        startY: number;
        offsetX: number;
        offsetY: number;
        rect: FloatingRect;
        originalLocation: PanelLocation;
        originalRect: FloatingRect;
        moved: boolean;
      }
    | undefined;

  let editor: HTMLTextAreaElement;
  let aboutDialog = $state<HTMLDialogElement>(undefined!);
  let shortcutsDialog = $state<HTMLDialogElement>(undefined!);

  function isPanelVisible(panel: PanelName) {
    return panel === "emulator" ? emulatorVisible : errorsVisible;
  }

  function panelsAt(edge: DockEdge): PanelName[] {
    return (["emulator", "errors"] as const).filter(
      (panel) => isPanelVisible(panel) && locations[panel] === edge,
    );
  }

  function dockTarget(panel: PanelName) {
    const location = locations[panel];
    return location === "floating" ? floatingLayer : dockElements[location];
  }

  function panelStyle(panel: PanelName) {
    const location = locations[panel];
    if (location === "floating") {
      const { x, y, width, height } = floatingRects[panel];
      return `left: ${x}px; top: ${y}px; width: ${width}px; height: ${height}px; z-index: ${zOrder[panel]}`;
    }
    const members = panelsAt(location);
    const size =
      members.length === 2
        ? panel === "emulator"
          ? 100 - splits[location]
          : splits[location]
        : 100;
    return `order: ${panel === "emulator" ? 0 : 2}; flex: ${size} 1 0%; min-width: 0; min-height: 0`;
  }

  function activatePanel(panel: PanelName) {
    zOrder[panel] = ++nextZ;
  }

  function resizeFloatingPanel(
    panel: PanelName,
    width: number,
    height: number,
  ) {
    if (!workspace) {
      return;
    }
    const previous = floatingRects[panel];
    if (
      Math.abs(previous.width - width) < 1 &&
      Math.abs(previous.height - height) < 1
    ) {
      return;
    }
    floatingRects[panel] = clampRect(
      { ...previous, width, height },
      workspace.getBoundingClientRect(),
    );
  }

  function clampRect(rect: FloatingRect, bounds: DOMRect): FloatingRect {
    const width = Math.min(rect.width, bounds.width);
    const height = Math.min(rect.height, bounds.height);
    return {
      width,
      height,
      x: Math.max(0, Math.min(rect.x, bounds.width - width)),
      y: Math.max(0, Math.min(rect.y, bounds.height - height)),
    };
  }

  function startPanelDrag(panel: PanelName, event: PointerEvent) {
    if (
      event.button !== 0 ||
      drag ||
      !(event.target instanceof Element) ||
      event.target.closest("button")
    ) {
      return;
    }
    const section =
      event.currentTarget instanceof Element
        ? event.currentTarget.closest("section")
        : null;
    if (!workspace || !section) {
      return;
    }
    const bounds = workspace.getBoundingClientRect();
    const panelBounds = section.getBoundingClientRect();
    const floating = locations[panel] === "floating";
    const width = Math.min(floating ? panelBounds.width : 480, bounds.width);
    const height = Math.min(
      floating
        ? panelBounds.height
        : Math.max(180, Math.min(panelBounds.height, 360)),
      bounds.height,
    );
    drag = {
      panel,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: ((event.clientX - panelBounds.left) / panelBounds.width) * width,
      offsetY: event.clientY - panelBounds.top,
      rect: {
        x: panelBounds.left - bounds.left,
        y: panelBounds.top - bounds.top,
        width,
        height,
      },
      originalLocation: locations[panel],
      originalRect: { ...floatingRects[panel] },
      moved: false,
    };
    workspace.setPointerCapture(event.pointerId);
    activatePanel(panel);
    event.preventDefault();
  }

  function edgeAt(
    clientX: number,
    clientY: number,
    bounds: DOMRect,
  ): DockEdge | null {
    const distances: [DockEdge, number][] = [
      ["left", clientX - bounds.left],
      ["right", bounds.right - clientX],
      ["top", clientY - bounds.top],
      ["bottom", bounds.bottom - clientY],
    ];
    if (distances.some(([, distance]) => distance < 0)) {
      return null;
    }
    distances.sort((a, b) => a[1] - b[1]);
    return distances[0][1] <= 32 ? distances[0][0] : null;
  }

  function movePanelDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId || !workspace) {
      return;
    }
    if (
      !drag.moved &&
      Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) < 5
    ) {
      return;
    }
    drag.moved = true;
    const bounds = workspace.getBoundingClientRect();
    floatingRects[drag.panel] = clampRect(
      {
        ...drag.rect,
        x: event.clientX - bounds.left - drag.offsetX,
        y: event.clientY - bounds.top - drag.offsetY,
      },
      bounds,
    );
    locations[drag.panel] = "floating";
    snapEdge = edgeAt(event.clientX, event.clientY, bounds);
  }

  function releasePanelCapture(pointerId: number) {
    if (workspace?.hasPointerCapture(pointerId)) {
      workspace.releasePointerCapture(pointerId);
    }
  }

  function finishPanelDrag(event: PointerEvent) {
    if (!drag || event.pointerId !== drag.pointerId) {
      return;
    }
    if (drag.moved && snapEdge) {
      locations[drag.panel] = snapEdge;
    }
    const pointerId = drag.pointerId;
    drag = undefined;
    snapEdge = null;
    releasePanelCapture(pointerId);
  }

  function cancelPanelDrag(event?: PointerEvent) {
    if (event && drag?.pointerId !== event.pointerId) {
      return;
    }
    const pointerId = drag?.pointerId;
    if (drag?.moved) {
      locations[drag.panel] = drag.originalLocation;
      floatingRects[drag.panel] = drag.originalRect;
    }
    drag = undefined;
    snapEdge = null;
    if (pointerId !== undefined) {
      releasePanelCapture(pointerId);
    }
  }

  function snapPreviewStyle(edge: DockEdge) {
    if (!workspace || !workArea || !drag) {
      return "";
    }
    const workspaceBounds = workspace.getBoundingClientRect();
    const region = panelsAt(edge).length
      ? dockElements[edge]?.getBoundingClientRect()
      : undefined;
    const workBounds = workArea.getBoundingClientRect();
    let x = region ? region.left - workspaceBounds.left : 0;
    let y = region ? region.top - workspaceBounds.top : 0;
    let width = region?.width ?? workspaceBounds.width;
    let height = region?.height ?? workspaceBounds.height;
    if (!region && (edge === "left" || edge === "right")) {
      y = workBounds.top - workspaceBounds.top;
      height = workBounds.height;
      width = (workBounds.width * dockSizes[edge]) / 100;
      x = edge === "left" ? 0 : workspaceBounds.width - width;
    } else if (!region) {
      height = (workspaceBounds.height * dockSizes[edge]) / 100;
      y = edge === "top" ? 0 : workspaceBounds.height - height;
    } else if (edge === "left" || edge === "right") {
      const firstHeight = (height * (100 - splits[edge])) / 100;
      if (drag.panel === "emulator") {
        height = firstHeight;
      } else {
        y += firstHeight;
        height -= firstHeight;
      }
    } else {
      const firstWidth = (width * (100 - splits[edge])) / 100;
      if (drag.panel === "emulator") {
        width = firstWidth;
      } else {
        x += firstWidth;
        width -= firstWidth;
      }
    }
    return `left: ${x}px; top: ${y}px; width: ${width}px; height: ${height}px`;
  }

  function handlePanelMoveKey(panel: PanelName, event: KeyboardEvent) {
    const edges: Record<string, DockEdge> = {
      ArrowLeft: "left",
      ArrowRight: "right",
      ArrowUp: "top",
      ArrowDown: "bottom",
    };
    const edge = edges[event.key];
    if (
      !edge ||
      event.ctrlKey ||
      event.metaKey ||
      (event.altKey && (event.shiftKey || locations[panel] !== "floating")) ||
      !workspace ||
      !(event.currentTarget instanceof HTMLElement)
    ) {
      return;
    }
    event.preventDefault();
    const title = event.currentTarget;
    const section = title.closest("section");
    if (!section) {
      return;
    }
    const bounds = workspace.getBoundingClientRect();
    const panelBounds = section.getBoundingClientRect();
    if (event.altKey) {
      const rect = {
        x: panelBounds.left - bounds.left,
        y: panelBounds.top - bounds.top,
        width: panelBounds.width,
        height: panelBounds.height,
      };
      rect.width = Math.max(
        Math.min(180, bounds.width),
        rect.width + (edge === "left" ? -20 : edge === "right" ? 20 : 0),
      );
      rect.height = Math.max(
        Math.min(100, bounds.height),
        rect.height + (edge === "top" ? -20 : edge === "bottom" ? 20 : 0),
      );
      floatingRects[panel] = clampRect(rect, bounds);
    } else if (event.shiftKey) {
      locations[panel] = edge;
    } else {
      const rect =
        locations[panel] === "floating"
          ? {
              x: panelBounds.left - bounds.left,
              y: panelBounds.top - bounds.top,
              width: panelBounds.width,
              height: panelBounds.height,
            }
          : {
              x: panelBounds.left - bounds.left,
              y: panelBounds.top - bounds.top,
              width: Math.min(480, bounds.width),
              height: Math.min(360, bounds.height),
            };
      rect.x += edge === "left" ? -20 : edge === "right" ? 20 : 0;
      rect.y += edge === "top" ? -20 : edge === "bottom" ? 20 : 0;
      floatingRects[panel] = clampRect(rect, bounds);
      locations[panel] = "floating";
      activatePanel(panel);
    }
    void tick().then(() => title.focus());
  }

  $effect(() => {
    if (!workspace) {
      return;
    }
    const observer = new ResizeObserver(() => {
      if (!workspace) {
        return;
      }
      const bounds = workspace.getBoundingClientRect();
      for (const panel of ["emulator", "errors"] as const) {
        if (locations[panel] === "floating") {
          floatingRects[panel] = clampRect(floatingRects[panel], bounds);
        }
      }
    });
    observer.observe(workspace);
    return () => observer.disconnect();
  });

  function toggleMenu(menu: MenuName) {
    if (activeMenu === menu) {
      activeMenu = null;
      examplesOpen = false;
    } else {
      activeMenu = menu;
      examplesOpen = false;
    }
  }

  function closeMenus() {
    activeMenu = null;
    examplesOpen = false;
  }

  function handleDocumentClick(event: MouseEvent) {
    if (
      !(event.target instanceof Element) ||
      !event.target.closest(".menu-group")
    ) {
      closeMenus();
    }
  }

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === "Escape") {
      if (drag) {
        cancelPanelDrag();
        event.preventDefault();
        return;
      }
      closeMenus();
      const target = event.target;
      if (target instanceof Node) {
        const dialog = [shortcutsDialog, aboutDialog].find(
          (element) => element.open && element.contains(target),
        );
        if (dialog) {
          event.preventDefault();
          dialog.close();
        }
      }
      return;
    }

    const exampleIndex = exampleProgramAction(event, programs.length);
    if (exampleIndex !== undefined) {
      event.preventDefault();
      void openProgram(programs[exampleIndex]);
      return;
    }

    const action = shortcutAction(event);
    if (!action) {
      return;
    }
    event.preventDefault();

    switch (action) {
      case "examples":
        showExamplesMenu();
        break;
      case "comment":
        closeMenus();
        void applyToggleComment();
        break;
      case "run":
        runProgram(false);
        break;
      case "run-tab":
        runProgram(true);
        break;
      case "view-emulator":
        toggleEmulator();
        break;
      case "view-errors":
        toggleErrors();
        break;
      case "keyboard-shortcuts":
        showShortcutsDialog();
        break;
      case "about":
        showAboutDialog();
        break;
    }
  }

  function showExamplesMenu() {
    activeMenu = "file";
    examplesOpen = true;
  }

  function toggleEmulator() {
    closeMenus();
    emulatorVisible = !emulatorVisible;
  }

  function toggleErrors() {
    closeMenus();
    errorsVisible = !errorsVisible;
  }

  function toggleSubmenuForTouch() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      examplesOpen = true;
    } else {
      examplesOpen = !examplesOpen;
    }
  }

  function openSubmenuOnDesktop() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      examplesOpen = true;
    }
  }

  function closeSubmenuOnDesktop() {
    if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
      examplesOpen = false;
    }
  }

  function showAboutDialog() {
    closeMenus();
    if (!aboutDialog.open) {
      aboutDialog.showModal();
    }
  }

  function showShortcutsDialog() {
    closeMenus();
    if (!shortcutsDialog.open) {
      shortcutsDialog.showModal();
    }
  }

  async function applyToggleComment() {
    const result = toggleComment(
      source,
      editor.selectionStart,
      editor.selectionEnd,
    );
    source = result.text;
    isError = false;
    status = "Ready";
    await tick();
    editor.setSelectionRange(result.selectionStart, result.selectionEnd);
    editor.focus();
  }

  async function openProgram(filename: string) {
    closeMenus();
    try {
      const response = await fetch(
        `${import.meta.env.BASE_URL}${encodeURIComponent(filename)}`,
      );
      if (!response.ok) {
        throw new Error(`Could not open ${filename} (HTTP ${response.status})`);
      }

      source = await response.text();
      currentFile = filename;
      isError = false;
      status = "Opened";
      await tick();
      editor.focus();
    } catch (error) {
      console.error(error);
      status = error instanceof Error ? error.message : String(error);
      isError = true;
    }
  }

  function editorActivity() {
    status = "Ready";
    isError = false;
  }

  function runProgram(newTab: boolean) {
    closeMenus();
    let rom: Uint8Array;
    try {
      rom = compileProgram(source);
    } catch (error) {
      console.error(error);
      compileError = error instanceof Error ? error.message : String(error);
      errorsVisible = true;
      return;
    }

    if (compileError) {
      compileError = "";
      errorsVisible = false;
    }
    if (newTab) {
      const url = new URL(import.meta.env.BASE_URL, window.location.origin);
      url.hash = romToHash(rom);
      const tab = window.open(url.href, "_blank");
      if (!tab) {
        compileError =
          "Could not open a new tab. Check your browser's pop-up settings.";
        errorsVisible = true;
      } else {
        tab.opener = null;
      }
    } else {
      runningRom = rom;
      emulatorVisible = true;
    }
  }
</script>

<svelte:document onclick={handleDocumentClick} onkeydown={handleKeydown} />
<svelte:window
  onpointermove={movePanelDrag}
  onpointerup={finishPanelDrag}
  onpointercancel={cancelPanelDrag}
  onblur={() => cancelPanelDrag()}
/>

<div class="page">
  <header class="menu-bar" aria-label="Main menu">
    <Menu
      label="File"
      id="file-menu"
      open={activeMenu === "file"}
      onToggle={() => toggleMenu("file")}
    >
      <div
        class="submenu-menu-group"
        role="presentation"
        onpointerenter={openSubmenuOnDesktop}
        onpointerleave={closeSubmenuOnDesktop}
      >
        <Button
          variant="menu-item"
          type="button"
          role="menuitem"
          aria-haspopup="menu"
          aria-expanded={examplesOpen}
          aria-controls="examples-menu"
          aria-keyshortcuts={shortcuts.examples.aria}
          onclick={toggleSubmenuForTouch}
        >
          <span>{shortcuts.examples.label}</span><kbd>
            {shortcuts.examples.keys}
          </kbd>
        </Button>
        {#if examplesOpen}
          <div class="submenu-dropdown" id="examples-menu" role="menu">
            {#each programs as program, index}
              {@const shortcut = exampleProgramShortcut(index)}
              <Button
                variant="menu-item"
                type="button"
                role="menuitem"
                aria-keyshortcuts={shortcut.aria}
                onclick={() => void openProgram(program)}
              >
                <span>{program}</span><kbd>{shortcut.keys}</kbd>
              </Button>
            {/each}
          </div>
        {/if}
      </div>
    </Menu>
    <Menu
      label="Edit"
      id="edit-menu"
      open={activeMenu === "edit"}
      onToggle={() => toggleMenu("edit")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts.comment.aria}
        onclick={() => void applyToggleComment()}
      >
        <span>{shortcuts.comment.label}</span><kbd>
          {shortcuts.comment.keys}
        </kbd>
      </Button>
    </Menu>
    <Menu
      label="Run"
      id="run-menu"
      open={activeMenu === "run"}
      onToggle={() => toggleMenu("run")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts.run.aria}
        onclick={() => runProgram(false)}
      >
        <span>{shortcuts.run.label}</span><kbd>{shortcuts.run.keys}</kbd>
      </Button>
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts["run-tab"].aria}
        onclick={() => runProgram(true)}
      >
        <span>{shortcuts["run-tab"].label}</span><kbd>
          {shortcuts["run-tab"].keys}
        </kbd>
      </Button>
    </Menu>
    <Menu
      label="View"
      id="view-menu"
      open={activeMenu === "view"}
      onToggle={() => toggleMenu("view")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitemcheckbox"
        aria-checked={emulatorVisible}
        aria-keyshortcuts={shortcuts["view-emulator"].aria}
        onclick={toggleEmulator}
      >
        <span>{shortcuts["view-emulator"].label}</span><kbd>
          {shortcuts["view-emulator"].keys}
        </kbd>
      </Button>
      <Button
        variant="menu-item"
        type="button"
        role="menuitemcheckbox"
        aria-checked={errorsVisible}
        aria-keyshortcuts={shortcuts["view-errors"].aria}
        onclick={toggleErrors}
      >
        <span>{shortcuts["view-errors"].label}</span><kbd>
          {shortcuts["view-errors"].keys}
        </kbd>
      </Button>
    </Menu>
    <Menu
      label="Help"
      id="help-menu"
      open={activeMenu === "help"}
      onToggle={() => toggleMenu("help")}
    >
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts["keyboard-shortcuts"].aria}
        onclick={showShortcutsDialog}
      >
        <span>{shortcuts["keyboard-shortcuts"].label}</span><kbd>
          {shortcuts["keyboard-shortcuts"].keys}
        </kbd>
      </Button>
      <Button
        variant="menu-item"
        type="button"
        role="menuitem"
        aria-keyshortcuts={shortcuts.about.aria}
        onclick={showAboutDialog}
      >
        <span>{shortcuts.about.label}</span><kbd>{shortcuts.about.keys}</kbd>
      </Button>
    </Menu>
  </header>

  <main
    class="workspace"
    bind:this={workspace}
    onlostpointercapture={cancelPanelDrag}
  >
    <div
      class="dock horizontal"
      class:empty={panelsAt("top").length === 0}
      bind:this={dockElements.top}
      style:flex={`${dockSizes.top} 1 0%`}
    >
      {#if panelsAt("top").length === 2}
        <ResizeHandle
          orientation="vertical"
          label="Resize docked panel split"
          controls="errors-panel"
          container={dockElements.top}
          bind:value={splits.top}
          style="order: 1"
        />
      {/if}
    </div>
    {#if panelsAt("top").length}
      <ResizeHandle
        orientation="horizontal"
        edge="top"
        label={`Resize ${panelsAt("top")[0]}`}
        controls={`${panelsAt("top")[0]}-panel`}
        container={workspace}
        reserved={panelsAt("bottom").length ? dockSizes.bottom : 0}
        bind:value={dockSizes.top}
      />
    {/if}
    <div
      class="work-area"
      bind:this={workArea}
      style:flex={`${100 - (panelsAt("top").length ? dockSizes.top : 0) - (panelsAt("bottom").length ? dockSizes.bottom : 0)} 1 0%`}
      style:min-height={panelsAt("top").length || panelsAt("bottom").length
        ? "min(100px, 50%)"
        : undefined}
    >
      <div
        class="dock vertical"
        class:empty={panelsAt("left").length === 0}
        bind:this={dockElements.left}
        style:flex={`${dockSizes.left} 1 0%`}
      >
        {#if panelsAt("left").length === 2}
          <ResizeHandle
            orientation="horizontal"
            label="Resize docked panel split"
            controls="errors-panel"
            container={dockElements.left}
            bind:value={splits.left}
            style="order: 1"
          />
        {/if}
      </div>
      {#if panelsAt("left").length}
        <ResizeHandle
          orientation="vertical"
          edge="left"
          label={`Resize ${panelsAt("left")[0]}`}
          controls={`${panelsAt("left")[0]}-panel`}
          container={workArea}
          reserved={panelsAt("right").length ? dockSizes.right : 0}
          bind:value={dockSizes.left}
        />
      {/if}
      <Panel
        variant="editor"
        label="TinyC8 editor"
        style={`flex: ${100 - (panelsAt("left").length ? dockSizes.left : 0) - (panelsAt("right").length ? dockSizes.right : 0)} 1 0%; min-width: min(100px, 50%)`}
      >
        <div class="editor-container">
          <pre id="syntax-highlight" aria-hidden="true"><code
              id="highlighted-code"
              style={`transform: translate(${-scrollLeft}px, ${-scrollTop}px)`}
              >{@html highlighted}</code
            ></pre>
          <textarea
            id="code-editor"
            bind:this={editor}
            bind:value={source}
            aria-label="TinyC8 source editor"
            autocomplete="off"
            autocapitalize="off"
            autocorrect="off"
            spellcheck="false"
            wrap="off"
            onscroll={(event) => {
              scrollTop = event.currentTarget.scrollTop;
              scrollLeft = event.currentTarget.scrollLeft;
            }}
            onclick={editorActivity}
            onkeyup={editorActivity}></textarea>
        </div>
        <div
          class="status-bar"
          role="status"
          aria-live="polite"
          data-error={isError}
        >
          <span>{status}</span>
          <span id="current-file">{currentFile || "No file open"}</span>
        </div>
      </Panel>
      {#if panelsAt("right").length}
        <ResizeHandle
          orientation="vertical"
          label={`Resize ${panelsAt("right")[0]}`}
          controls={`${panelsAt("right")[0]}-panel`}
          container={workArea}
          reserved={panelsAt("left").length ? dockSizes.left : 0}
          bind:value={dockSizes.right}
        />
      {/if}
      <div
        class="dock vertical"
        class:empty={panelsAt("right").length === 0}
        bind:this={dockElements.right}
        style:flex={`${dockSizes.right} 1 0%`}
      >
        {#if panelsAt("right").length === 2}
          <ResizeHandle
            orientation="horizontal"
            label="Resize docked panel split"
            controls="errors-panel"
            container={dockElements.right}
            bind:value={splits.right}
            style="order: 1"
          />
        {/if}
      </div>
    </div>
    {#if panelsAt("bottom").length}
      <ResizeHandle
        orientation="horizontal"
        label={`Resize ${panelsAt("bottom")[0]}`}
        controls={`${panelsAt("bottom")[0]}-panel`}
        container={workspace}
        reserved={panelsAt("top").length ? dockSizes.top : 0}
        bind:value={dockSizes.bottom}
      />
    {/if}
    <div
      class="dock horizontal"
      class:empty={panelsAt("bottom").length === 0}
      bind:this={dockElements.bottom}
      style:flex={`${dockSizes.bottom} 1 0%`}
    >
      {#if panelsAt("bottom").length === 2}
        <ResizeHandle
          orientation="vertical"
          label="Resize docked panel split"
          controls="errors-panel"
          container={dockElements.bottom}
          bind:value={splits.bottom}
          style="order: 1"
        />
      {/if}
    </div>
    <div class="floating-layer" bind:this={floatingLayer}></div>
    {#if snapEdge}
      <div
        class="snap-preview"
        data-edge={snapEdge}
        data-shared={panelsAt(snapEdge).length > 0}
        style={snapPreviewStyle(snapEdge)}
        aria-hidden="true"
      ></div>
    {/if}
    <Panel
      variant="standard"
      label="Emulator"
      id="emulator-panel"
      hidden={!emulatorVisible}
      target={dockTarget("emulator")}
      floating={locations.emulator === "floating"}
      style={panelStyle("emulator")}
      onMoveStart={(event) => startPanelDrag("emulator", event)}
      onMoveKey={(event) => handlePanelMoveKey("emulator", event)}
      onActivate={() => activatePanel("emulator")}
      onFloatingResize={(width, height) =>
        resizeFloatingPanel("emulator", width, height)}
      header={{
        title: "Emulator",
        closeLabel: "Close emulator",
        onClose: () => (emulatorVisible = false),
      }}
    >
      {#if runningRom}
        {#key runningRom}
          <Standalone rom={runningRom} />
        {/key}
      {:else}
        <p class="panel-empty">No program running.</p>
      {/if}
    </Panel>
    <Panel
      variant="standard"
      label="Run errors"
      id="errors-panel"
      hidden={!errorsVisible}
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
        title: "Run errors",
        closeLabel: "Close errors",
        onClose: () => (errorsVisible = false),
      }}
    >
      {#if compileError}
        <pre class="compile-error">{compileError}</pre>
      {:else}
        <p class="panel-empty">No run errors.</p>
      {/if}
    </Panel>
  </main>
</div>

<Dialog
  className="about-dialog"
  labelledBy="about-dialog-title"
  bind:element={aboutDialog}
>
  <div>
    <h2 id="about-dialog-title">TinyC8 IDE</h2>
    <div class="dialog-actions">
      <Button
        variant="inverted"
        type="button"
        onclick={() => aboutDialog.close()}
      >
        Close
      </Button>
    </div>
  </div>
</Dialog>

<Dialog
  className="shortcuts-dialog"
  labelledBy="shortcuts-dialog-title"
  bind:element={shortcutsDialog}
>
  <h2 id="shortcuts-dialog-title">Keyboard Shortcuts</h2>
  <ListBox>
    {#each Object.values(shortcuts) as shortcut}
      <div>
        <dt>{shortcut.label}</dt>
        <dd><kbd>{shortcut.keys}</kbd></dd>
      </div>
    {/each}
    {#each programs as program, index}
      {@const shortcut = exampleProgramShortcut(index)}
      <div>
        <dt>{program}</dt>
        <dd><kbd>{shortcut.keys}</kbd></dd>
      </div>
    {/each}
    <div>
      <dt>Close menus or this dialog</dt>
      <dd><kbd>Esc</kbd></dd>
    </div>
  </ListBox>
  <div class="dialog-actions">
    <Button
      variant="inverted"
      type="button"
      onclick={() => shortcutsDialog.close()}
    >
      Close
    </Button>
  </div>
</Dialog>

<style>
  .menu-bar {
    z-index: 1;
    display: flex;
    align-items: stretch;
    gap: 2px;
    min-height: 42px;
    padding: 0 10px;
    background: var(--theme-background);
    border-bottom: 1px solid var(--theme-border);
  }

  .dock {
    display: flex;
    min-width: 0;
    min-height: 0;
  }

  .dock.horizontal {
    min-height: min(100px, 50%);
  }

  .dock.vertical {
    flex-direction: column;
    min-width: min(100px, 50%);
  }

  .dock.empty {
    display: none;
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

  .panel-empty {
    margin: 0;
    padding: 12px;
    color: var(--theme-text-muted);
  }
</style>
