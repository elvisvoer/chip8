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
      visible: { emulator: false, errors: false },
      locations: { emulator: "right", errors: "bottom" },
      dockSizes: { left: 25, right: 25, top: 25, bottom: 25 },
      floatingRects: {
        emulator: { x: 0, y: 0, width: 480, height: 360 },
        errors: { x: 0, y: 0, width: 480, height: 240 },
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

    expect(state.visible).toEqual({ emulator: false, errors: false });
    expect(state.locations).toEqual({ emulator: "right", errors: "bottom" });
    expect(warn).toHaveBeenCalledWith(
      "Ignoring invalid values in saved workspace state.",
    );
  });
});
