import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("menu and dialog button variants use the active theme", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.evaluate(() => {
    document.documentElement.style.setProperty(
      "--theme-accent",
      "rgb(11, 22, 33)",
    );
    document.documentElement.style.setProperty(
      "--theme-accent-bright",
      "rgb(44, 55, 66)",
    );
  });

  const file = page.getByRole("button", { name: "File" });
  await expect(file).toHaveCSS("color", "rgb(11, 22, 33)");
  await file.click();
  await expect(file).toHaveCSS("color", "rgb(44, 55, 66)");
  const preferences = page.getByRole("menuitem", { name: /Preferences/ });
  await expect(preferences).toHaveCSS("color", "rgb(11, 22, 33)");
  await preferences.hover();
  await expect(preferences).toHaveCSS("color", "rgb(44, 55, 66)");
  const themeItem = page.getByRole("menuitem", { name: /^Theme/ });
  await themeItem.hover();
  await expect(themeItem).toHaveCSS("color", "rgb(44, 55, 66)");

  await page.keyboard.press("Control+Shift+Period");
  const close = page
    .getByRole("dialog", { name: "TinyC8 IDE" })
    .getByRole("button", { name: "Close" });
  await expect(close).toHaveCSS("color", "rgb(11, 22, 33)");
  await expect(close).toHaveCSS("border-color", "rgb(11, 22, 33)");
  await close.hover();
  await expect(close).toHaveCSS("color", "rgb(44, 55, 66)");
  await expect(close).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(close).toHaveCSS("border-color", "rgb(44, 55, 66)");
  await close.click();
});

test("System theme follows the operating system color scheme", async ({
  page,
}) => {
  const root = page.locator("html");
  await page.emulateMedia({ colorScheme: "light" });
  await page.keyboard.press("Control+Alt+Shift+S");
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("tinyc8-theme")))
    .toBe("system");

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.locator('[aria-controls="preferences-menu"]').hover();
  await page.locator('[aria-controls="theme-menu"]').hover();
  const choices = page.locator("#theme-menu [role=menuitemradio]");
  await expect(choices.first()).toContainText("System");
  await expect(choices.first()).toHaveAttribute("aria-checked", "true");
  await page.keyboard.press("Escape");

  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Control+Alt+Shift+L");
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-theme", "light");

  await page.keyboard.press("Control+Alt+Shift+S");
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("tinyc8-theme")))
    .toBe("system");
});

test("light panel headers use the main menu colors", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.keyboard.press("Control+Shift+F7");
  await page.keyboard.press("Control+Shift+F8");

  const emulator = page.locator("#emulator-panel");
  const errors = page.locator("#errors-panel");
  const heading = (panel: typeof emulator) => panel.locator(".panel-heading");
  const colors = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return {
      color: style.color,
      background: style.backgroundColor,
      border: style.borderBottomColor,
    };
  };
  await expect(emulator).toBeVisible();
  await expect(errors).toBeVisible();
  const darkColors = await heading(errors).evaluate(colors);

  await page.keyboard.press("Control+Alt+Shift+L");
  const menu = page.locator(".menu-bar");
  const file = page.getByRole("button", { name: "File", exact: true });
  await page.mouse.move(0, 0);
  const menuColors = await menu.evaluate(colors);
  const menuText = await file.evaluate(
    (element) => getComputedStyle(element).color,
  );
  for (const panel of [emulator, errors]) {
    await expect(heading(panel)).toHaveCSS(
      "background-color",
      menuColors.background,
    );
    await expect(heading(panel)).toHaveCSS(
      "border-bottom-color",
      menuColors.border,
    );
    await expect(panel.locator(".panel-title")).toHaveCSS("color", menuText);
    await expect(panel.locator(".panel-heading button")).toHaveCSS(
      "color",
      menuText,
    );
  }

  await page.keyboard.press("Control+Alt+Shift+A");
  const assembly = page.locator("#asm-panel");
  await expect(assembly).toBeVisible();
  await expect(heading(assembly)).toHaveCSS(
    "background-color",
    menuColors.background,
  );
  const emulatorTab = assembly.getByRole("tab", { name: "Emulator" });
  const assemblyTab = assembly.getByRole("tab", {
    name: "Move Assembly panel",
  });
  await expect(emulatorTab).toHaveCSS("color", menuText);
  await expect(assemblyTab).toHaveCSS("color", menuText);

  await file.hover();
  const hoveredMenu = await file.evaluate(colors);
  await assemblyTab.hover();
  await expect(assemblyTab).toHaveCSS("color", hoveredMenu.color);
  await emulatorTab.hover();
  await expect(emulatorTab).toHaveCSS("color", hoveredMenu.color);
  await expect(emulatorTab).toHaveCSS(
    "background-color",
    hoveredMenu.background,
  );
  const close = assembly.getByRole("button", { name: "Close assembly" });
  await close.hover();
  await expect(close).toHaveCSS("color", hoveredMenu.color);
  await expect(close).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");

  await page.mouse.move(0, 0);
  await page.keyboard.press("Control+Alt+Shift+D");
  expect(await heading(errors).evaluate(colors)).toEqual(darkColors);
  await expect(emulatorTab).toHaveCSS("color", darkColors.color);
  await expect(assemblyTab).toHaveCSS("color", darkColors.color);
});

test("embedded emulator uses the panel background in both themes", async ({
  page,
  context,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+Enter");
  await page.keyboard.press("Control+Shift+F8");
  const emulator = page.locator("#emulator-panel .emulator-view");
  const errors = page.locator("#errors-panel");
  await expect(emulator).toBeVisible();
  await expect(errors).toBeVisible();

  const newTab = context.waitForEvent("page");
  await editor.press("Control+Shift+Enter");
  const standalone = await newTab;
  const standaloneView = standalone.locator("main.emulator-view");
  await expect(standaloneView).toBeVisible();

  for (const [theme, shortcut] of [
    ["dark", "Control+Alt+Shift+D"],
    ["light", "Control+Alt+Shift+L"],
  ] as const) {
    await page.keyboard.press(shortcut);
    await expect(standalone.locator("html")).toHaveAttribute(
      "data-theme",
      theme,
    );
    const panelBackground = await errors.evaluate(
      (element) => getComputedStyle(element).backgroundColor,
    );
    const menuBackground = await page
      .locator(".menu-bar")
      .evaluate((element) => getComputedStyle(element).backgroundColor);
    await expect(emulator).toHaveCSS("background-color", panelBackground);
    await expect(standaloneView).toHaveCSS("background-color", menuBackground);
    await expect(emulator.getByLabel("CHIP-8 display")).toHaveCSS(
      "background-color",
      "rgb(26, 26, 26)",
    );
  }
});

test("theme preferences apply without resetting the editor or emulator", async ({
  page,
}) => {
  const root = page.locator("html");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "dark");
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+Enter");
  const canvas = page.getByLabel("CHIP-8 display");
  await canvas.evaluate((element) => {
    element.dataset.original = "yes";
  });

  await page.getByRole("button", { name: "File", exact: true }).click();
  const preferences = page.locator('[aria-controls="preferences-menu"]');
  await preferences.hover();
  await expect(preferences).toHaveAttribute("aria-expanded", "true");
  const themeMenu = page.locator('[aria-controls="theme-menu"]');
  await themeMenu.hover();
  await expect(themeMenu).toHaveAttribute("aria-expanded", "true");
  const system = page.getByRole("menuitemradio", { name: /^System/ });
  const dark = page.getByRole("menuitemradio", { name: /^Dark/ });
  const light = page.getByRole("menuitemradio", { name: /^Light/ });
  await expect(system).toHaveAttribute("aria-checked", "true");
  await expect(dark).toHaveAttribute("aria-checked", "false");
  await expect(light).toHaveAttribute("aria-checked", "false");
  await light.click();
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(editor).toHaveValue("clear();\nfor (;;) {}");
  await expect(canvas).toHaveAttribute("data-original", "yes");
  await expect(page.locator(".menu-bar")).toHaveCSS(
    "background-color",
    "rgb(234, 240, 246)",
  );
  await expect(page.locator(".editor-container")).toHaveCSS(
    "background-color",
    "rgb(255, 255, 255)",
  );
  await expect(page.locator("#highlighted-code .syntax-builtin")).toHaveCSS(
    "color",
    "rgb(0, 73, 65)",
  );
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
});

test("light theme maintains contrast across the IDE", async ({ page }) => {
  await page.keyboard.press("Control+Alt+Shift+L");
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+Enter");
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /Preferences/ }).hover();
  const contrast = await page.evaluate(() => {
    const styles = getComputedStyle(document.documentElement);
    const color = (value: string) => {
      if (value.startsWith("#")) {
        return [1, 3, 5].map((index) =>
          parseInt(value.slice(index, index + 2), 16),
        );
      }
      const channels = value.match(/^rgb\((\d+), (\d+), (\d+)\)$/);
      if (!channels) {
        throw new Error(`Unexpected color: ${value}`);
      }
      return channels.slice(1).map(Number);
    };
    const luminance = (value: string) => {
      const channels = color(value).map((channel) => {
        const value = channel / 255;
        return value <= 0.04045
          ? value / 12.92
          : ((value + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
    };
    const ratio = (foreground: string, background: string) => {
      const [low, high] = [luminance(foreground), luminance(background)].sort(
        (a, b) => a - b,
      );
      return (high + 0.05) / (low + 0.05);
    };
    const variable = (name: string) => styles.getPropertyValue(name).trim();
    const elementStyle = (selector: string, pseudo?: string) => {
      const element = document.querySelector(selector);
      if (!element) {
        throw new Error(`Missing element: ${selector}`);
      }
      return getComputedStyle(element, pseudo);
    };
    const menu = elementStyle("#file-menu");
    const menuBar = elementStyle(".menu-bar");
    const hovered = elementStyle(
      '#file-menu [aria-controls="preferences-menu"]',
    );
    const shortcut = elementStyle(
      '#file-menu [aria-controls="preferences-menu"] kbd',
    );
    const heading = elementStyle(".panel-heading");
    const selection = elementStyle("#code-editor", "::selection");
    const foregrounds = [
      "--theme-text",
      "--theme-text-muted",
      "--theme-accent",
      "--theme-accent-bright",
      "--theme-status",
      "--theme-key-mapping",
      "--theme-status-muted",
      "--theme-error",
      "--theme-syntax-text",
      "--theme-syntax-keyword",
      "--theme-syntax-builtin",
      "--theme-syntax-comment",
      "--theme-syntax-register",
      "--theme-syntax-number",
      "--theme-syntax-string",
      "--theme-syntax-label",
      "--theme-syntax-operator",
      "--theme-syntax-punctuation",
    ];
    return {
      text: foregrounds.flatMap((foreground) =>
        [
          "--theme-background",
          "--theme-panel-background",
          "--theme-hover-background",
        ].map((background) =>
          ratio(variable(foreground), variable(background)),
        ),
      ),
      menuText: ratio(hovered.color, hovered.backgroundColor),
      shortcutText: ratio(shortcut.color, hovered.backgroundColor),
      menuBorder: ratio(menu.borderTopColor, menu.backgroundColor),
      panelBorder: ratio(heading.borderBottomColor, heading.backgroundColor),
      controlBorder: ratio(
        variable("--theme-control-border"),
        variable("--theme-panel-background"),
      ),
      disabledText: [
        "--theme-background",
        "--theme-panel-background",
        "--theme-hover-background",
      ].map((background) =>
        ratio(variable("--theme-disabled-text"), variable(background)),
      ),
      syntaxColors: new Set(
        [
          "--theme-syntax-keyword",
          "--theme-syntax-builtin",
          "--theme-syntax-register",
          "--theme-syntax-number",
          "--theme-syntax-string",
          "--theme-syntax-comment",
        ].map(variable),
      ).size,
      hoverOnMenu: ratio(hovered.backgroundColor, menu.backgroundColor),
      hoverOnBar: ratio(hovered.backgroundColor, menuBar.backgroundColor),
      selectionBackground: ratio(
        selection.backgroundColor,
        variable("--theme-panel-background"),
      ),
      selectionText: ratio(
        selection.getPropertyValue("-webkit-text-fill-color"),
        selection.backgroundColor,
      ),
    };
  });
  expect(Math.min(...contrast.text)).toBeGreaterThanOrEqual(7);
  expect(contrast.menuText).toBeGreaterThanOrEqual(7);
  expect(contrast.shortcutText).toBeGreaterThanOrEqual(7);
  expect(contrast.menuBorder).toBeGreaterThanOrEqual(3);
  expect(contrast.panelBorder).toBeGreaterThanOrEqual(3);
  expect(contrast.controlBorder).toBeGreaterThanOrEqual(3);
  expect(Math.min(...contrast.disabledText)).toBeGreaterThanOrEqual(4.5);
  expect(contrast.syntaxColors).toBe(6);
  expect(contrast.hoverOnMenu).toBeGreaterThanOrEqual(1.4);
  expect(contrast.hoverOnBar).toBeGreaterThanOrEqual(1.18);
  expect(contrast.selectionBackground).toBeGreaterThanOrEqual(1.8);
  expect(contrast.selectionText).toBeGreaterThanOrEqual(7);
});

test("theme preferences persist and synchronize across emulator tabs", async ({
  page,
  context,
}) => {
  const root = page.locator("html");
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const preferences = page.locator('[aria-controls="preferences-menu"]');
  const dark = page.getByRole("menuitemradio", { name: /^Dark/ });
  const light = page.getByRole("menuitemradio", { name: /^Light/ });
  await page.keyboard.press("Control+Alt+Shift+L");
  await page.reload();
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.keyboard.press("Control+Alt+Shift+P");
  await expect(preferences).toHaveAttribute("aria-expanded", "true");
  await page.keyboard.press("Control+Alt+Shift+T");
  await expect(light).toHaveAttribute("aria-checked", "true");
  await expect(dark).toHaveAttribute("aria-checked", "false");
  await expect(light).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Alt+Shift+L Meta+Alt+Shift+L",
  );

  await editor.fill("clear();\nfor (;;) {}");
  const tab = context.waitForEvent("page");
  await editor.press("Control+Shift+Enter");
  const standalone = await tab;
  await expect(standalone.locator("html")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await expect(standalone.getByLabel("CHIP-8 display")).toBeVisible();
  await expect(standalone.getByLabel("CHIP-8 display")).toHaveCSS(
    "background-color",
    "rgb(26, 26, 26)",
  );
  const secondIde = await context.newPage();
  await secondIde.goto(page.url());
  await expect(secondIde.locator("html")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await secondIde.keyboard.press("Control+Alt+Shift+D");
  await expect(root).toHaveAttribute("data-theme", "dark");
  await expect(standalone.locator("html")).toHaveAttribute(
    "data-theme",
    "dark",
  );
  await page.keyboard.press("Control+Alt+Shift+L");
  await expect(root).toHaveAttribute("data-theme", "light");
  await expect(standalone.locator("html")).toHaveAttribute(
    "data-theme",
    "light",
  );
  await expect(secondIde.locator("html")).toHaveAttribute(
    "data-theme",
    "light",
  );
});

test("theme switching works and reports storage failures", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(message.text());
    }
  });
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      configurable: true,
      get() {
        throw new DOMException("Storage blocked", "SecurityError");
      },
    });
  });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.keyboard.press("Control+Alt+Shift+L");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  expect(
    errors.some((message) =>
      message.includes("Could not load the theme preference."),
    ),
  ).toBe(true);
  expect(
    errors.some((message) =>
      message.includes("Could not save the theme preference."),
    ),
  ).toBe(true);
});

test("nested theme preferences remain usable on a narrow touch screen", async ({
  browser,
  page,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    isMobile: true,
    viewport: { width: 320, height: 700 },
  });
  try {
    const mobile = await context.newPage();
    await mobile.goto(page.url());
    await mobile.getByRole("button", { name: "File", exact: true }).tap();
    await mobile.getByRole("button", { name: "Edit", exact: true }).tap();
    await expect(mobile.locator("#edit-menu")).toBeVisible();
    await mobile.getByRole("button", { name: "File", exact: true }).tap();
    await mobile.locator('[aria-controls="preferences-menu"]').tap();
    await mobile.locator('[aria-controls="theme-menu"]').tap();
    const light = mobile.getByRole("menuitemradio", { name: /^Light/ });
    const bounds = (await light.boundingBox())!;
    expect(bounds.x).toBeGreaterThanOrEqual(0);
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(320);
    await light.tap();
    await expect(mobile.locator("html")).toHaveAttribute("data-theme", "light");
  } finally {
    await context.close();
  }
});

test("theme choices stay within the viewport at desktop widths", async ({
  page,
}) => {
  for (const width of [701, 768, 900, 1024]) {
    await page.setViewportSize({ width, height: 700 });
    await page.keyboard.press("Control+Alt+Shift+T");
    const light = page.getByRole("menuitemradio", { name: "Light" });
    const bounds = (await light.boundingBox())!;
    expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    await page.keyboard.press("Escape");
  }
});
