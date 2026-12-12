import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("language preference", () => {
  const root = { dataset: {} as Record<string, string>, lang: "" };
  const storage = {
    getItem: vi.fn<(key: string) => string | null>(),
    setItem: vi.fn<(key: string, value: string) => void>(),
  };
  let events: EventTarget;

  beforeEach(() => {
    vi.resetModules();
    storage.getItem.mockReset().mockReturnValue(null);
    storage.setItem.mockReset();
    root.dataset = {};
    root.lang = "";
    events = new EventTarget();
    vi.stubGlobal("document", { documentElement: root });
    vi.stubGlobal("localStorage", storage);
    vi.stubGlobal("window", events);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("loads the saved preference and persists subsequent changes", async () => {
    storage.getItem.mockReturnValue("ro");
    const { language } = await import("./language.ts");
    expect(storage.getItem).toHaveBeenCalledWith("tinyc8-language");
    expect(root.lang).toBe("ro");
    expect(root.dataset.language).toBe("ro");

    language.set("en");
    expect(root.lang).toBe("en");
    expect(root.dataset.language).toBe("en");
    expect(storage.setItem).toHaveBeenCalledWith("tinyc8-language", "en");
  });

  it("falls back and warns for an invalid saved value", async () => {
    storage.getItem.mockReturnValue("invalid");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    await import("./language.ts");
    expect(root.lang).toBe("en");
    expect(root.dataset.language).toBe("en");
    expect(warn).toHaveBeenCalledWith(
      "Ignoring invalid saved language preference.",
    );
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
    const { language } = await import("./language.ts");
    expect(root.lang).toBe("en");
    language.set("ro");
    expect(root.lang).toBe("ro");
    expect(root.dataset.language).toBe("ro");
    expect(log).toHaveBeenCalledWith(
      "Could not load the language preference.",
      error,
    );
    expect(log).toHaveBeenCalledWith(
      "Could not save the language preference.",
      error,
    );
  });

  it("synchronizes matching storage events and ignores unrelated events", async () => {
    await import("./language.ts");
    const dispatch = (
      key: string | null,
      newValue: string | null,
      storageArea: object,
    ) =>
      events.dispatchEvent(
        Object.assign(new Event("storage"), { key, newValue, storageArea }),
      );

    dispatch("other", "ro", storage);
    dispatch("tinyc8-language", "ro", {});
    expect(root.lang).toBe("en");
    dispatch("tinyc8-language", "ro", storage);
    expect(root.lang).toBe("ro");
    expect(root.dataset.language).toBe("ro");
    dispatch(null, null, storage);
    expect(root.lang).toBe("en");
    expect(root.dataset.language).toBe("en");
    expect(storage.setItem).not.toHaveBeenCalled();
  });
});
