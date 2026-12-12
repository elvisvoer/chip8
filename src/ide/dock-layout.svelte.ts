import { tick } from "svelte";

type PanelName = "emulator" | "errors";
type DockEdge = "top" | "bottom" | "left" | "right";
type PanelLocation = DockEdge | "floating";
type FloatingRect = { x: number; y: number; width: number; height: number };

export function createDockLayout(isVisible: (panel: PanelName) => boolean) {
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
  let activeTabs = $state<Record<DockEdge, PanelName>>({
    left: "emulator",
    right: "emulator",
    top: "emulator",
    bottom: "emulator",
  });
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

  function panelsAt(edge: DockEdge): PanelName[] {
    return (["emulator", "errors"] as const).filter(
      (panel) => isVisible(panel) && locations[panel] === edge,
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
    return `order: ${panel === "emulator" ? 0 : 2}; flex: 100 1 0%; min-width: 0; min-height: 0`;
  }

  function activeTab(edge: DockEdge): PanelName {
    const members = panelsAt(edge);
    return members.includes(activeTabs[edge]) ? activeTabs[edge] : members[0];
  }

  function selectTab(edge: DockEdge, panel: PanelName) {
    activeTabs[edge] = panel;
  }

  function panelHidden(panel: PanelName) {
    if (!isVisible(panel)) {
      return true;
    }
    const location = locations[panel];
    return (
      location !== "floating" &&
      panelsAt(location).length === 2 &&
      activeTab(location) !== panel
    );
  }

  function activatePanel(panel: PanelName) {
    zOrder[panel] = ++nextZ;
    const location = locations[panel];
    if (location !== "floating") {
      activeTabs[location] = panel;
    }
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
      event.target.closest('[data-variant="panel-close"]')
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
    if (!event.target.closest('[role="tab"]')) {
      event.preventDefault();
    }
  }

  function edgeAt(rect: FloatingRect, bounds: DOMRect): DockEdge | null {
    const distances: [DockEdge, number][] = [
      ["left", -rect.x],
      ["right", rect.x + rect.width - bounds.width],
      ["top", -rect.y],
      ["bottom", rect.y + rect.height - bounds.height],
    ];
    const reached = distances.filter(
      ([edge, distance]) =>
        distance >= 0 &&
        !(
          distance === 0 &&
          (edge === "left" || edge === "right"
            ? rect.width === bounds.width
            : rect.height === bounds.height)
        ),
    );
    reached.sort((a, b) => b[1] - a[1]);
    return reached[0]?.[0] ?? null;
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
    if (!drag.moved) {
      drag.moved = true;
      workspace.setPointerCapture(event.pointerId);
      zOrder[drag.panel] = ++nextZ;
    }
    const bounds = workspace.getBoundingClientRect();
    const rect = {
      ...drag.rect,
      x: event.clientX - bounds.left - drag.offsetX,
      y: event.clientY - bounds.top - drag.offsetY,
    };
    floatingRects[drag.panel] = clampRect(rect, bounds);
    locations[drag.panel] = "floating";
    snapEdge = edgeAt(rect, bounds);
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
      if (drag.originalLocation !== snapEdge) {
        activeTabs[snapEdge] = drag.panel;
      }
    }
    const pointerId = drag.pointerId;
    drag = undefined;
    snapEdge = null;
    releasePanelCapture(pointerId);
  }

  function cancelPanelDrag(event?: PointerEvent, retainCapture = false) {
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
    if (pointerId !== undefined && !retainCapture) {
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
      activatePanel(panel);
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

  function cancelDrag() {
    if (!drag) {
      return false;
    }
    workspace?.setPointerCapture(drag.pointerId);
    cancelPanelDrag(undefined, true);
    return true;
  }

  return {
    locations,
    dockSizes,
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
    cancelDrag,
    get workspace() {
      return workspace;
    },
    set workspace(value: HTMLElement | undefined) {
      workspace = value;
    },
    get workArea() {
      return workArea;
    },
    set workArea(value: HTMLElement | undefined) {
      workArea = value;
    },
    get floatingLayer() {
      return floatingLayer;
    },
    set floatingLayer(value: HTMLElement | undefined) {
      floatingLayer = value;
    },
    get snapEdge() {
      return snapEdge;
    },
  };
}
