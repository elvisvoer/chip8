import type { DockEdge, FloatingRect } from "../dock-geometry.ts";

export const panels = ["emulator", "errors", "asm"] as const;
export type PanelName = (typeof panels)[number];
export type PanelLocation = DockEdge | "floating";

export type WorkspaceState = {
  visible: Record<PanelName, boolean>;
  locations: Record<PanelName, PanelLocation>;
  dockSizes: Record<DockEdge, number>;
  floatingRects: Record<PanelName, FloatingRect>;
  activeTabs: Record<DockEdge, PanelName>;
};

const storageKey = "tinyc8-workspace";
const edges: DockEdge[] = ["top", "bottom", "left", "right"];
const locations: PanelLocation[] = [...edges, "floating"];

function defaultWorkspaceState(): WorkspaceState {
  return {
    visible: { emulator: false, errors: false, asm: false },
    locations: { emulator: "right", errors: "bottom", asm: "right" },
    dockSizes: { left: 25, right: 25, top: 25, bottom: 25 },
    floatingRects: {
      emulator: { x: 0, y: 0, width: 480, height: 360 },
      errors: { x: 0, y: 0, width: 480, height: 240 },
      asm: { x: 0, y: 0, width: 480, height: 360 },
    },
    activeTabs: {
      left: "emulator",
      right: "emulator",
      top: "emulator",
      bottom: "emulator",
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isPanelName(value: unknown): value is PanelName {
  return typeof value === "string" && panels.some((panel) => panel === value);
}

function isPanelLocation(value: unknown): value is PanelLocation {
  return locations.includes(value as PanelLocation);
}

function parseWorkspaceState(value: unknown): WorkspaceState {
  const defaults = defaultWorkspaceState();
  if (!isRecord(value)) {
    console.warn("Ignoring invalid saved workspace state.");
    return defaults;
  }

  let invalid = false;
  const readRecord = (key: string) => {
    const record = value[key];
    if (!isRecord(record)) {
      invalid = true;
      return {};
    }
    return record;
  };
  const visible = readRecord("visible");
  const savedLocations = readRecord("locations");
  const dockSizes = readRecord("dockSizes");
  const floatingRects = readRecord("floatingRects");
  const activeTabs = readRecord("activeTabs");

  const readPanelValue = <T>(
    record: Record<string, unknown>,
    panel: PanelName,
    isValid: (value: unknown) => value is T,
    fallback: T,
  ): T => {
    const item = record[panel];
    if (panel === "asm" && item === undefined) {
      return fallback;
    }
    if (!isValid(item)) {
      invalid = true;
      return fallback;
    }
    return item;
  };
  const readDockSize = (edge: DockEdge) => {
    const value = dockSizes[edge];
    if (typeof value !== "number" || !Number.isFinite(value)) {
      invalid = true;
      return defaults.dockSizes[edge];
    }
    return Math.max(0, Math.min(100, value));
  };
  const readFloatingRect = (panel: PanelName): FloatingRect => {
    const rect = floatingRects[panel];
    if (panel === "asm" && rect === undefined) {
      return { ...defaults.floatingRects.asm };
    }
    if (
      !isRecord(rect) ||
      typeof rect.x !== "number" ||
      typeof rect.y !== "number" ||
      typeof rect.width !== "number" ||
      typeof rect.height !== "number" ||
      !Number.isFinite(rect.x) ||
      !Number.isFinite(rect.y) ||
      !Number.isFinite(rect.width) ||
      !Number.isFinite(rect.height) ||
      rect.x < 0 ||
      rect.y < 0 ||
      rect.width <= 0 ||
      rect.height <= 0
    ) {
      invalid = true;
      return { ...defaults.floatingRects[panel] };
    }
    return {
      x: Math.min(rect.x, 10000),
      y: Math.min(rect.y, 10000),
      width: Math.min(rect.width, 10000),
      height: Math.min(rect.height, 10000),
    };
  };

  const savedTabs = {} as Record<DockEdge, PanelName>;
  for (const edge of edges) {
    const panel = activeTabs[edge];
    if (isPanelName(panel)) {
      savedTabs[edge] = panel;
    } else {
      invalid = true;
      savedTabs[edge] = defaults.activeTabs[edge];
    }
  }

  const state: WorkspaceState = {
    visible: {
      emulator: readPanelValue(
        visible,
        "emulator",
        (item): item is boolean => typeof item === "boolean",
        defaults.visible.emulator,
      ),
      errors: readPanelValue(
        visible,
        "errors",
        (item): item is boolean => typeof item === "boolean",
        defaults.visible.errors,
      ),
      asm: readPanelValue(
        visible,
        "asm",
        (item): item is boolean => typeof item === "boolean",
        defaults.visible.asm,
      ),
    },
    locations: {
      emulator: readPanelValue(
        savedLocations,
        "emulator",
        isPanelLocation,
        defaults.locations.emulator,
      ),
      errors: readPanelValue(
        savedLocations,
        "errors",
        isPanelLocation,
        defaults.locations.errors,
      ),
      asm: readPanelValue(
        savedLocations,
        "asm",
        isPanelLocation,
        defaults.locations.asm,
      ),
    },
    dockSizes: {
      left: readDockSize("left"),
      right: readDockSize("right"),
      top: readDockSize("top"),
      bottom: readDockSize("bottom"),
    },
    floatingRects: {
      emulator: readFloatingRect("emulator"),
      errors: readFloatingRect("errors"),
      asm: readFloatingRect("asm"),
    },
    activeTabs: savedTabs,
  };

  if (invalid) {
    console.warn("Ignoring invalid values in saved workspace state.");
  }
  return state;
}

export function loadWorkspaceState(): WorkspaceState {
  let saved: string | null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch (error) {
    console.error("Could not load the workspace state.", error);
    return defaultWorkspaceState();
  }

  if (saved === null) {
    return defaultWorkspaceState();
  }
  try {
    return parseWorkspaceState(JSON.parse(saved));
  } catch (error) {
    console.error("Could not parse the saved workspace state.", error);
    return defaultWorkspaceState();
  }
}

export function saveWorkspaceState(state: WorkspaceState) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch (error) {
    console.error("Could not save the workspace state.", error);
  }
}
