import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("theme preference", () => {
  const root = { dataset: {} as Record<string, string> };
  const storage = {
    getItem: vi.fn<(key: string) => string | null>(),
    setItem: vi.fn<(key: string, value: string) => void>(),
  };
  let events: EventTarget;
  let mediaEvents: EventTarget;
  let systemIsDark: boolean;

  beforeEach(() => {
    vi.resetModules();
    storage.getItem.mockReset().mockReturnValue(null);
    storage.setItem.mockReset();
    root.dataset = {};
    events = new EventTarget();
    mediaEvents = new EventTarget();
    systemIsDark = false;
    const systemMedia = {
      get matches() {
        return systemIsDark;
      },
      addEventListener: (
        type: string,
        listener: EventListenerOrEventListenerObject,
      ) => mediaEvents.addEventListener(type, listener),
    };
    vi.stubGlobal("document", { documentElement: root });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal(
      "window",
      Object.assign(events, { matchMedia: () => systemMedia }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("defaults to the system preference when none is saved", async () => {
    systemIsDark = true;
    const { theme } = await import("./theme.ts");
    let selected: string | undefined;
    theme.subscribe((value) => {
      selected = value;
    });
    expect(selected).toBe("system");
    expect(root.dataset.theme).toBe("dark");

    systemIsDark = false;
    mediaEvents.dispatchEvent(new Event("change"));
    expect(root.dataset.theme).toBe("light");
  });

  it("loads the saved preference and persists subsequent changes", async () => {
    storage.getItem.mockReturnValue("light");
    const { theme } = await import("./theme.ts");
    expect(storage.getItem).toHaveBeenCalledWith("tinyc8-theme");
    expect(root.dataset.theme).toBe("light");

    theme.set("dark");
    expect(root.dataset.theme).toBe("dark");
    expect(storage.setItem).toHaveBeenCalledWith("tinyc8-theme", "dark");
  });

  it("falls back and warns for an invalid saved value", async () => {
    storage.getItem.mockReturnValue("invalid");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await import("./theme.ts");
    expect(root.dataset.theme).toBe("light");
    expect(warn).toHaveBeenCalledWith(
      "Ignoring invalid saved theme preference.",
    );
  });

  it("follows and persists the system color scheme when selected", async () => {
    const { theme } = await import("./theme.ts");
    theme.set("system");
    expect(root.dataset.theme).toBe("light");
    expect(storage.setItem).toHaveBeenCalledWith("tinyc8-theme", "system");

    systemIsDark = true;
    mediaEvents.dispatchEvent(new Event("change"));
    expect(root.dataset.theme).toBe("dark");

    theme.set("light");
    systemIsDark = false;
    mediaEvents.dispatchEvent(new Event("change"));
    expect(root.dataset.theme).toBe("light");
  });

  it("reports storage failures while still allowing changes", async () => {
    const error = new Error("storage blocked");
    storage.getItem.mockImplementation(() => {
      throw error;
    });
    storage.setItem.mockImplementation(() => {
      throw error;
    });
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const { theme } = await import("./theme.ts");
    expect(root.dataset.theme).toBe("light");
    theme.set("light");
    expect(root.dataset.theme).toBe("light");
    expect(log).toHaveBeenCalledWith(
      "Could not load the theme preference.",
      error,
    );
    expect(log).toHaveBeenCalledWith(
      "Could not save the theme preference.",
      error,
    );
  });

  it("synchronizes matching storage events and ignores unrelated events", async () => {
    await import("./theme.ts");
    const dispatch = (
      key: string | null,
      newValue: string | null,
      storageArea: object,
    ) =>
      events.dispatchEvent(
        Object.assign(new Event("storage"), { key, newValue, storageArea }),
      );

    dispatch("other", "light", storage);
    dispatch("tinyc8-theme", "light", {});
    expect(root.dataset.theme).toBe("light");
    dispatch("tinyc8-theme", "light", storage);
    expect(root.dataset.theme).toBe("light");
    dispatch(null, null, storage);
    expect(root.dataset.theme).toBe("light");
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
