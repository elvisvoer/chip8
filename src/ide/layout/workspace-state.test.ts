import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadWorkspaceState, saveWorkspaceState } from "./workspace-state.ts";

describe("workspace state", () => {
  const storage = {
    getItem: vi.fn<(key: string) => string | null>(),
    setItem: vi.fn<(key: string, value: string) => void>(),
  };

  beforeEach(() => {
    storage.getItem.mockReset().mockReturnValue(null);
    storage.setItem.mockReset();
    vi.stubGlobal("localStorage", storage);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("uses the default panel layout when nothing has been saved", () => {
    expect(loadWorkspaceState()).toEqual({
      visible: {
        emulator: false,
        errors: false,
        asm: false,
        "js-console": false,
      },
      locations: {
        emulator: "right",
        errors: "bottom",
        asm: "right",
        "js-console": "bottom",
      },
      dockSizes: { left: 25, right: 25, top: 25, bottom: 25 },
      floatingRects: {
        emulator: { x: 0, y: 0, width: 480, height: 360 },
        errors: { x: 0, y: 0, width: 480, height: 240 },
        asm: { x: 0, y: 0, width: 480, height: 360 },
        "js-console": { x: 0, y: 0, width: 480, height: 240 },
      },
      activeTabs: {
        left: "emulator",
        right: "emulator",
        top: "emulator",
        bottom: "emulator",
      },
    });
  });

  it("persists panel visibility, position, size, and selected tab", () => {
    const state = loadWorkspaceState();
    state.visible.emulator = true;
    state.locations.emulator = "floating";
    state.dockSizes.top = 40;
    state.floatingRects.emulator = { x: 12, y: 24, width: 600, height: 400 };
    state.activeTabs.bottom = "errors";
    state.locations.asm = "bottom";
    state.activeTabs.left = "asm";
    saveWorkspaceState(state);

    expect(storage.setItem).toHaveBeenCalledWith(
      "tinyc8-workspace",
      JSON.stringify(state),
    );
    storage.getItem.mockReturnValue(JSON.stringify(state));
    expect(loadWorkspaceState()).toEqual(state);
  });

  it("falls back safely when saved workspace data is malformed", () => {
    storage.getItem.mockReturnValue('{"visible":{"emulator":"yes"}}');
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const state = loadWorkspaceState();

    expect(state.visible).toEqual({
      emulator: false,
      errors: false,
      asm: false,
      "js-console": false,
    });
    expect(state.locations).toEqual({
      emulator: "right",
      errors: "bottom",
      asm: "right",
      "js-console": "bottom",
    });
    expect(warn).toHaveBeenCalledWith(
      "Ignoring invalid values in saved workspace state.",
    );
  });

  it("preserves old saved layouts without warning", () => {
    const state = loadWorkspaceState();
    const oldState = {
      ...state,
      visible: { emulator: true, errors: false },
      locations: { emulator: "left", errors: "bottom" },
      floatingRects: {
        emulator: state.floatingRects.emulator,
        errors: state.floatingRects.errors,
      },
    };
    storage.getItem.mockReturnValue(JSON.stringify(oldState));
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

    const restored = loadWorkspaceState();
    expect(restored.visible.emulator).toBe(true);
    expect(restored.locations.emulator).toBe("left");
    expect(restored.locations.asm).toBe("right");
    expect(restored.visible.asm).toBe(false);
    expect(restored.locations["js-console"]).toBe("bottom");
    expect(restored.visible["js-console"]).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });
});
