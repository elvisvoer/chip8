import type { DockEdge, FloatingRect } from "../dock-geometry.ts";
import { pluginPanels, type PluginPanelName } from "../plugins/index.ts";
import type { PluginPanel } from "../plugins/types.ts";

export type PanelName = "errors" | PluginPanelName;
export const panels: PanelName[] = [
  { id: "errors", order: 0 },
  ...pluginPanels.map((panel) => ({ id: panel.id, order: panel.order ?? 0 })),
]
  .sort((a, b) => a.order - b.order)
  .map((panel) => panel.id);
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

function pluginPanelRecord<T>(
  value: (panel: PluginPanel) => T,
): Record<PluginPanelName, T> {
  return Object.fromEntries(
    pluginPanels.map((panel) => [panel.id, value(panel)]),
  ) as Record<PluginPanelName, T>;
}

function defaultWorkspaceState(): WorkspaceState {
  return {
    visible: {
      errors: false,
      ...pluginPanelRecord(() => false),
    },
    locations: {
      errors: "bottom",
      ...pluginPanelRecord((panel) => panel.defaultLocation),
    },
    dockSizes: { left: 25, right: 25, top: 25, bottom: 25 },
    floatingRects: {
      errors: { x: 0, y: 0, width: 480, height: 240 },
      ...pluginPanelRecord((panel) => ({ ...panel.defaultRect })),
    },
    activeTabs: {
      left: panels[0],
      right: panels[0],
      top: panels[0],
      bottom: panels[0],
    },
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isPanelName(value: unknown): value is PanelName {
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

  let hasInvalidValues = false;
  const readRecord = (key: string) => {
    const record = value[key];
    if (!isRecord(record)) {
      hasInvalidValues = true;
      return {};
    }
    return record;
  };
  const savedVisibility = readRecord("visible");
  const savedLocations = readRecord("locations");
  const savedDockSizes = readRecord("dockSizes");
  const savedFloatingRects = readRecord("floatingRects");
  const savedActiveTabs = readRecord("activeTabs");

  const readPanelValue = <T>(
    record: Record<string, unknown>,
    panel: PanelName,
    isValid: (value: unknown) => value is T,
    fallback: T,
  ): T => {
    const savedValue = record[panel];
    if (
      pluginPanels.some((pluginPanel) => pluginPanel.id === panel) &&
      savedValue === undefined
    ) {
      return fallback;
    }
    if (!isValid(savedValue)) {
      hasInvalidValues = true;
      return fallback;
    }
    return savedValue;
  };
  const readDockSize = (edge: DockEdge) => {
    const savedSize = savedDockSizes[edge];
    if (typeof savedSize !== "number" || !Number.isFinite(savedSize)) {
      hasInvalidValues = true;
      return defaults.dockSizes[edge];
    }
    return Math.max(0, Math.min(100, savedSize));
  };
  const readFloatingRect = (panel: PanelName): FloatingRect => {
    const rect = savedFloatingRects[panel];
    if (
      pluginPanels.some((pluginPanel) => pluginPanel.id === panel) &&
      rect === undefined
    ) {
      return { ...defaults.floatingRects[panel] };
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
      hasInvalidValues = true;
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
    const panel = savedActiveTabs[edge];
    if (isPanelName(panel)) {
      savedTabs[edge] = panel;
    } else {
      hasInvalidValues = true;
      savedTabs[edge] = defaults.activeTabs[edge];
    }
  }

  const state: WorkspaceState = {
    visible: {
      errors: readPanelValue(
        savedVisibility,
        "errors",
        (item): item is boolean => typeof item === "boolean",
        defaults.visible.errors,
      ),
      ...pluginPanelRecord((panel) =>
        readPanelValue(
          savedVisibility,
          panel.id,
          (item): item is boolean => typeof item === "boolean",
          defaults.visible[panel.id],
        ),
      ),
    },
    locations: {
      errors: readPanelValue(
        savedLocations,
        "errors",
        isPanelLocation,
        defaults.locations.errors,
      ),
      ...pluginPanelRecord((panel) =>
        readPanelValue(
          savedLocations,
          panel.id,
          isPanelLocation,
          defaults.locations[panel.id],
        ),
      ),
    },
    dockSizes: {
      left: readDockSize("left"),
      right: readDockSize("right"),
      top: readDockSize("top"),
      bottom: readDockSize("bottom"),
    },
    floatingRects: {
      errors: readFloatingRect("errors"),
      ...pluginPanelRecord((panel) => readFloatingRect(panel.id)),
    },
    activeTabs: savedTabs,
  };

  if (hasInvalidValues) {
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
