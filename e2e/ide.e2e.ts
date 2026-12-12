import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("menu and dialog button variants use the active theme", async ({
  page,
}) => {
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
  const examples = page.getByRole("menuitem", { name: /Examples/ });
  await expect(examples).toHaveCSS("color", "rgb(11, 22, 33)");
  await examples.hover();
  await expect(examples).toHaveCSS("color", "rgb(44, 55, 66)");
  const example = page.getByRole("menuitem", { name: /chip8-picture\.tc8/ });
  await example.hover();
  await expect(example).toHaveCSS("color", "rgb(44, 55, 66)");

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
  await close.evaluate((button: HTMLButtonElement) => {
    button.type = "submit";
  });
  await expect(close).toHaveCSS("color", "rgb(26, 26, 26)");
  await expect(close).toHaveCSS("background-color", "rgb(44, 55, 66)");
  await expect(close).toHaveCSS("border-color", "rgb(26, 26, 26)");
  await close.click();
});

test("inverted button hover changes text and border in both themes", async ({
  page,
}) => {
  const styles = (button: HTMLElement) => {
    const style = getComputedStyle(button);
    return {
      color: style.color,
      background: style.backgroundColor,
      border: style.borderColor,
      borderStyle: style.borderStyle,
      borderWidth: style.borderWidth,
      shadow: style.boxShadow,
    };
  };

  for (const [theme, shortcut, hoverColor] of [
    ["dark", "Control+Alt+Shift+D", "rgb(255, 215, 0)"],
    ["light", "Control+Alt+Shift+L", "rgb(128, 96, 0)"],
  ] as const) {
    await page.keyboard.press(shortcut);
    await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
    await page.keyboard.press("Control+Shift+Period");
    const close = page
      .getByRole("dialog", { name: "TinyC8 IDE" })
      .getByRole("button", { name: "Close" });
    await page.mouse.move(0, 0);
    await close.evaluate((button: HTMLButtonElement) => button.blur());
    const normal = await close.evaluate(styles);
    expect(normal.border).toBe(normal.color);
    expect(normal.borderStyle).toBe("solid");
    expect(normal.borderWidth).toBe("1px");
    await close.hover();
    const hovered = await close.evaluate(styles);
    expect(hovered.background).toBe(normal.background);
    expect(hovered.color).not.toBe(normal.color);
    expect(hovered.border).not.toBe(normal.border);
    expect(hovered.border).toBe(hovered.color);
    expect(hovered.shadow).toBe("none");
    expect(hovered.color).toBe(hoverColor);

    await page.mouse.move(0, 0);
    await close.evaluate((button: HTMLButtonElement) => {
      button.type = "submit";
      button.blur();
    });
    const submit = await close.evaluate(styles);
    await close.hover();
    const hoveredSubmit = await close.evaluate(styles);
    expect(hoveredSubmit.background).toBe(submit.background);
    expect(hoveredSubmit.color).toBe(submit.color);
    expect(hoveredSubmit.border).toBe(submit.border);
    expect(hoveredSubmit.shadow).toBe("none");
    await close.evaluate((button: HTMLButtonElement) => {
      button.type = "button";
    });
    await close.click();
  }
});

test("the examples submenu opens a bundled program", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();");
  await page.getByRole("button", { name: "File" }).click();
  await expect(page.locator("#file-menu")).toHaveCSS("position", "absolute");
  await page.getByRole("menuitem", { name: /Examples/ }).hover();
  await expect(page.locator("#examples-menu")).toHaveCSS(
    "position",
    "absolute",
  );
  await expect(
    page.locator("#file-menu > .submenu-menu-group").first(),
  ).toHaveCSS("position", "relative");
  await page.getByRole("menuitem", { name: /chip8-picture\.tc8/ }).click();
  await expect(page.getByRole("status")).toContainText("chip8-picture.tc8");
  await expect(editor).toHaveValue(/pictureData/);
  await expect(editor).toBeFocused();
});

test("language preferences apply and persist", async ({ page, context }) => {
  const root = page.locator("html");
  await expect(root).toHaveAttribute("lang", "en");
  await expect(root).toHaveAttribute("data-language", "en");

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.locator('[aria-controls="preferences-menu"]').hover();
  await page.locator('[aria-controls="language-menu"]').hover();
  await expect(page.locator("#language-menu")).toBeVisible();

  const english = page.getByRole("menuitemradio", { name: /^English/ });
  const romanian = page.getByRole("menuitemradio", { name: /^Romanian/ });
  await expect(english).toHaveAttribute("aria-checked", "true");
  await expect(romanian).toHaveAttribute("aria-checked", "false");
  await romanian.click();
  await expect(root).toHaveAttribute("lang", "ro");
  await expect(root).toHaveAttribute("data-language", "ro");
  await expect(
    page.getByRole("button", { name: "Fișier", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Fișier", exact: true }).click();
  await page.locator('[aria-controls="preferences-menu"]').hover();
  await expect(
    page.getByRole("menuitem", { name: /Preferințe/ }),
  ).toBeVisible();

  await page.reload();
  await expect(root).toHaveAttribute("lang", "ro");
  await expect(root).toHaveAttribute("data-language", "ro");

  const secondPage = await context.newPage();
  await secondPage.goto("./");
  await expect(secondPage.locator("html")).toHaveAttribute("lang", "ro");
  await secondPage.close();
});

test("desktop menus switch on hover only while a menu is open", async ({
  page,
}) => {
  const menu = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const file = menu("File");
  await file.hover();
  await expect(file).toHaveAttribute("aria-expanded", "false");

  await file.click();
  await menu("Edit").dispatchEvent("pointerenter", { pointerType: "touch" });
  await expect(file).toHaveAttribute("aria-expanded", "true");
  await expect(menu("Edit")).toHaveAttribute("aria-expanded", "false");
  await page.locator('[aria-controls="preferences-menu"]').hover();
  await page.locator('[aria-controls="theme-menu"]').hover();
  await expect(page.locator("#theme-menu")).toBeVisible();

  for (const name of ["Edit", "Run", "View", "Help", "File"]) {
    const trigger = menu(name);
    await trigger.hover();
    await expect(trigger).toHaveAttribute("aria-expanded", "true");
    await expect(
      page.locator(".menu-bar > .menu-group > button[aria-expanded=true]"),
    ).toHaveCount(1);
  }
  await expect(page.locator("#preferences-menu")).toHaveCount(0);
  await page.getByRole("menuitem", { name: /Examples/ }).hover();
  await expect(page.locator("#examples-menu")).toBeVisible();

  await page.getByRole("textbox", { name: "TinyC8 source editor" }).click();
  await menu("Run").hover();
  await expect(menu("Run")).toHaveAttribute("aria-expanded", "false");

  await file.click();
  await menu("Help").hover();
  await page.keyboard.press("Escape");
  await menu("Edit").hover();
  await expect(menu("Edit")).toHaveAttribute("aria-expanded", "false");

  await file.click();
  await file.click();
  await menu("View").hover();
  await expect(menu("View")).toHaveAttribute("aria-expanded", "false");
});

test("theme preferences apply, persist, and synchronize across emulator tabs", async ({
  page,
  context,
}) => {
  const root = page.locator("html");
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
  const dark = page.getByRole("menuitemradio", { name: /^Dark/ });
  const light = page.getByRole("menuitemradio", { name: /^Light/ });
  await expect(dark).toHaveAttribute("aria-checked", "true");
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

  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /Examples/ }).hover();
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
    const hovered = elementStyle('#file-menu [aria-controls="examples-menu"]');
    const shortcut = elementStyle(
      '#file-menu [aria-controls="examples-menu"] kbd',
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

test("help lists each menu shortcut and opens by menu and keyboard", async ({
  page,
}) => {
  const menuItems: { label: string; keys: string }[] = [];
  for (const menu of ["File", "Edit", "Run", "View", "Help"]) {
    await page.getByRole("button", { name: menu, exact: true }).click();
    const items = page.locator('[role="menuitem"], [role="menuitemcheckbox"]');
    for (let i = 0; i < (await items.count()); i++) {
      const item = items.nth(i);
      await expect(item).toHaveAttribute(
        "aria-keyshortcuts",
        /Control\+.*Meta\+/,
      );
      menuItems.push({
        label: await item.locator("span").innerText(),
        keys: await item.locator("kbd").innerText(),
      });
    }
    if (menu !== "Help") {
      await page.keyboard.press("Escape");
    }
  }

  await page.getByRole("menuitem", { name: /Keyboard Shortcuts/ }).click();
  const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
  await expect(dialog).toBeVisible();
  for (const item of menuItems) {
    const row = dialog
      .locator("dl > div")
      .filter({ has: page.getByText(item.label, { exact: true }) });
    await expect(row.locator("kbd")).toHaveText(item.keys);
  }
  for (const [label, keys] of [
    ["Preferences", "Ctrl/Cmd+Alt+Shift+P"],
    ["Theme", "Ctrl/Cmd+Alt+Shift+T"],
    ["Dark", "Ctrl/Cmd+Alt+Shift+D"],
    ["Light", "Ctrl/Cmd+Alt+Shift+L"],
    ["Language", "Ctrl/Cmd+Alt+Shift+G"],
    ["English", "Ctrl/Cmd+Alt+Shift+E"],
    ["Romanian", "Ctrl/Cmd+Alt+Shift+R"],
  ]) {
    const row = dialog
      .locator("dl > div")
      .filter({ has: page.getByText(label, { exact: true }) });
    await expect(row.locator("kbd")).toHaveText(keys);
  }
  await expect(dialog).toContainText("Esc");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await page.keyboard.press("Control+Shift+Comma");
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await page.keyboard.press("Control+Shift+Period");
  await expect(page.getByRole("dialog", { name: "TinyC8 IDE" })).toBeVisible();
});

test("View toggles panels and retains their contents", async ({ page }) => {
  await expect(page.locator(".menu-bar > .menu-group > button")).toHaveText([
    "File",
    "Edit",
    "Run",
    "View",
    "Help",
  ]);
  const view = page.getByRole("button", { name: "View", exact: true });
  const emulator = page.locator("#emulator-panel");
  await expect(emulator).toBeHidden();
  await view.click();
  const emulatorItem = page.getByRole("menuitemcheckbox", { name: /Emulator/ });
  const errorsItem = page.getByRole("menuitemcheckbox", { name: /Errors/ });
  await expect(errorsItem.locator("span")).toHaveText("Errors");
  await expect(errorsItem).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Shift+F8 Meta+Shift+F8",
  );
  await expect(emulatorItem).toHaveAttribute("aria-checked", "false");
  await expect(errorsItem).toHaveAttribute("aria-checked", "false");
  await emulatorItem.click();
  await expect(emulator).toContainText("No program running.");
  await view.click();
  await expect(emulatorItem).toHaveAttribute("aria-checked", "true");
  await errorsItem.click();
  await expect(page.getByRole("region", { name: "Errors" })).toContainText(
    "No run errors.",
  );
  await page.keyboard.press("Control+Shift+F8");
  await expect(page.getByRole("region", { name: "Errors" })).toHaveCount(0);

  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+Enter");
  const canvas = emulator.getByLabel("CHIP-8 display");
  await expect(canvas).toBeVisible();
  await canvas.evaluate((element) => {
    element.dataset.original = "yes";
  });
  await page.keyboard.press("Control+Shift+F7");
  await expect(emulator).toBeHidden();
  await expect(
    page.getByRole("separator", { name: /Resize.*Emulator/ }),
  ).toHaveCount(0);
  await view.click();
  await expect(emulatorItem).toHaveAttribute("aria-checked", "false");
  await emulatorItem.click();
  await expect(canvas).toHaveAttribute("data-original", "yes");
  await emulator.getByRole("button", { name: "Close emulator" }).click();
  await page.keyboard.press("Control+Shift+F7");
  await expect(canvas).toHaveAttribute("data-original", "yes");

  await editor.fill("V0 =");
  await editor.press("Control+Enter");
  const errors = page.getByRole("alert", { name: "Errors" });
  await expect(errors).toContainText("Incomplete TinyC8 program.");
  await page.keyboard.press("Control+Shift+F8");
  await expect(errors).toHaveCount(0);
  await view.click();
  await expect(errorsItem).toHaveAttribute("aria-checked", "false");
  await errorsItem.click();
  await expect(errors).toContainText("Incomplete TinyC8 program.");
  await errors.getByRole("button", { name: "Close errors" }).click();
  await page.keyboard.press("Control+Shift+F8");
  await expect(errors).toContainText("Incomplete TinyC8 program.");

  await editor.fill("clear();");
  await editor.press("Control+Enter");
  await expect(errors).toHaveCount(0);
});

test("the editor keeps syntax highlighting and comment shortcuts in sync", async ({
  page,
}) => {
  await page.evaluate(() => {
    document.documentElement.style.setProperty(
      "--theme-syntax-keyword",
      "rgb(11, 22, 33)",
    );
    document.documentElement.style.setProperty(
      "--theme-syntax-comment",
      "rgb(44, 55, 66)",
    );
  });
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("if (V0 == 0x01) { clear(); }");
  await expect(page.locator("#highlighted-code .syntax-keyword")).toHaveCSS(
    "color",
    "rgb(11, 22, 33)",
  );
  await editor.press("Control+/");
  await expect(editor).toHaveValue("// if (V0 == 0x01) { clear(); }");
  await expect(page.locator("#highlighted-code .syntax-comment")).toHaveCSS(
    "color",
    "rgb(44, 55, 66)",
  );
});

test("editor shortcuts run the shared emulator in the panel and a new tab", async ({
  page,
  context,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+/");
  await expect(editor).toHaveValue("clear();\n// for (;;) {}");
  await editor.press("Control+/");
  await editor.press("Control+Enter");

  const panel = page.getByRole("region", { name: "Emulator" });
  await expect(panel.getByLabel("CHIP-8 display")).toBeVisible();
  await expect(panel).toContainText("| CHIP-8 |   PC   |");
  await expect(panel).toContainText("A 0 B F | z x c v");

  await page.setViewportSize({ width: 1200, height: 400 });
  const bounds = await panel
    .locator(".standalone-display")
    .evaluate((element) => {
      const canvas = element.querySelector("canvas")!;
      return {
        viewportHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
        width: canvas.clientWidth,
        height: canvas.clientHeight,
      };
    });
  expect(bounds.scrollHeight).toBeLessThanOrEqual(bounds.viewportHeight);
  expect(bounds.width / bounds.height).toBeCloseTo(2, 1);

  const newTab = context.waitForEvent("page");
  await page.keyboard.press("Control+Shift+Enter");
  const standalone = await newTab;
  await standalone.waitForLoadState();
  await expect(standalone).toHaveURL(/#rom=[0-9a-f]+$/);
  await expect(standalone.getByLabel("CHIP-8 display")).toBeVisible();
  await expect(standalone.locator(".key-mapping")).toContainText(
    "A 0 B F | z x c v",
  );
});

test("emulator and error panels preserve their content and close actions", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();");
  await editor.press("Control+Enter");
  const emulator = page.getByRole("region", { name: "Emulator" });
  await expect(emulator.getByLabel("CHIP-8 display")).toBeVisible();

  await editor.fill("V0 =");
  await editor.press("Control+Enter");
  const errors = page.getByRole("alert", { name: "Errors" });
  await expect(errors).toContainText("Incomplete TinyC8 program.");
  await expect(emulator).toBeVisible();
  const layout = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return {
      display: style.display,
      direction: style.flexDirection,
      overflow: style.overflow,
      borderTop: style.borderTop,
      borderLeft: style.borderLeft,
      background: style.backgroundColor,
    };
  };
  expect(await errors.evaluate(layout)).toEqual(
    await emulator.evaluate(layout),
  );
  const headingStyle = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return {
      display: style.display,
      padding: style.padding,
      color: style.color,
      background: style.backgroundColor,
      font: style.font,
      border: style.borderBottom,
      height: style.height,
    };
  };
  expect(await errors.locator(".panel-heading").evaluate(headingStyle)).toEqual(
    await emulator.locator(".panel-heading").evaluate(headingStyle),
  );
  await expect(errors.locator(".panel-heading span")).toHaveCSS(
    "user-select",
    "none",
  );
  await expect(emulator.locator(".panel-heading span")).toHaveCSS(
    "user-select",
    "none",
  );
  await expect(errors.locator("pre")).not.toHaveCSS("user-select", "none");
  const topBorder = await errors.evaluate(
    (element) => getComputedStyle(element).borderTop,
  );
  const separator = await errors
    .locator(".panel-heading")
    .evaluate((element) => getComputedStyle(element).borderBottom);
  expect(topBorder).toBe(separator);
  await expect(errors).toHaveCSS("border-top-width", "1px");
  const bounds = await errors.boundingBox();
  const workArea = await page.locator(".work-area").boundingBox();
  expect(bounds!.y).toBeGreaterThanOrEqual(workArea!.y + workArea!.height);
  expect(bounds!.height).toBeGreaterThanOrEqual(100);
  await errors.getByRole("button", { name: "Close errors" }).click();
  await expect(errors).toBeHidden();
  await emulator.getByRole("button", { name: "Close emulator" }).click();
  await expect(emulator).toBeHidden();
  await expect(editor).toHaveValue("V0 =");
});

test("panels float, preview and dock at every workspace edge without restarting", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+Enter");
  const panel = page.getByRole("region", { name: "Emulator" });
  const canvas = panel.getByLabel("CHIP-8 display");
  await canvas.evaluate((element) => {
    element.dataset.original = "yes";
  });
  const title = panel.getByRole("button", { name: "Move Emulator panel" });
  const workspace = (await page.locator(".workspace").boundingBox())!;
  const borders = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return [
      style.borderTop,
      style.borderRight,
      style.borderBottom,
      style.borderLeft,
    ];
  };

  for (const edge of ["left", "top", "right", "bottom"] as const) {
    const heading = (await title.boundingBox())!;
    await page.mouse.move(
      heading.x + heading.width / 2,
      heading.y + heading.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      workspace.x + workspace.width / 2,
      workspace.y + 150,
      { steps: 4 },
    );
    await expect(panel).toHaveAttribute("data-floating", "true");
    const floatingBorders = await panel.evaluate(borders);
    expect(floatingBorders).toEqual(Array(4).fill(floatingBorders[0]));
    expect(floatingBorders[0]).toMatch(/^1px solid /);
    const floating = (await panel.boundingBox())!;
    const offsetX = workspace.x + workspace.width / 2 - floating.x;
    const offsetY = workspace.y + 150 - floating.y;
    const target = {
      left: { x: workspace.x + offsetX - 1, y: workspace.y + 150 },
      right: {
        x: workspace.x + workspace.width - floating.width + offsetX + 1,
        y: workspace.y + 150,
      },
      top: {
        x: workspace.x + workspace.width / 2,
        y: workspace.y + offsetY - 1,
      },
      bottom: {
        x: workspace.x + workspace.width / 2,
        y: workspace.y + workspace.height - floating.height + offsetY + 1,
      },
    }[edge];
    const before = {
      left: { x: target.x + 12, y: target.y },
      right: { x: target.x - 12, y: target.y },
      top: { x: target.x, y: target.y + 12 },
      bottom: { x: target.x, y: target.y - 12 },
    }[edge];
    await page.mouse.move(before.x, before.y, { steps: 4 });
    await expect(page.locator(".snap-preview")).toHaveCount(0);
    await page.mouse.move(target.x, target.y, { steps: 4 });
    await expect(page.locator(".snap-preview")).toHaveAttribute(
      "data-edge",
      edge,
    );
    if (edge === "left") {
      expect(target.x - workspace.x).toBeGreaterThan(32);
    } else if (edge === "right") {
      expect(workspace.x + workspace.width - target.x).toBeGreaterThan(32);
    } else if (edge === "bottom") {
      expect(workspace.y + workspace.height - target.y).toBeGreaterThan(32);
    }
    await page.mouse.move(before.x, before.y);
    await expect(page.locator(".snap-preview")).toHaveCount(0);
    await page.mouse.move(target.x, target.y);
    await expect(page.locator(".snap-preview")).toHaveAttribute(
      "data-edge",
      edge,
    );
    const preview = (await page.locator(".snap-preview").boundingBox())!;
    await page.mouse.up();
    await expect(page.locator(".snap-preview")).toHaveCount(0);
    await expect(panel).toHaveAttribute("data-floating", "false");
    expect(await panel.evaluate(borders)).toEqual(floatingBorders);
    const box = (await panel.boundingBox())!;
    expect(box.x).toBeCloseTo(preview.x, 0);
    expect(box.y).toBeCloseTo(preview.y, 0);
    expect(box.width).toBeCloseTo(preview.width, 0);
    expect(box.height).toBeCloseTo(preview.height, 0);
    const actual =
      edge === "left"
        ? box.x
        : edge === "right"
          ? box.x + box.width
          : edge === "top"
            ? box.y
            : box.y + box.height;
    const expected =
      edge === "left"
        ? workspace.x
        : edge === "right"
          ? workspace.x + workspace.width
          : edge === "top"
            ? workspace.y
            : workspace.y + workspace.height;
    expect(actual).toBeCloseTo(expected, 0);
    await expect(canvas).toHaveAttribute("data-original", "yes");
  }
});

test("dragging an inactive dock tab undocks that panel", async ({ page }) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("V0 =");
  await editor.press("Control+Enter");
  await page.keyboard.press("Control+Shift+F7");

  const emulator = page.getByRole("region", { name: "Emulator" });
  const emulatorTitle = emulator
    .getByRole("button", { name: "Move Emulator panel" })
    .or(emulator.getByRole("tab", { name: "Move Emulator panel" }));
  await emulatorTitle.focus();
  await emulatorTitle.press("Shift+ArrowDown");

  const inactiveErrors = emulator.getByRole("tab", { name: "Errors" });
  await expect(inactiveErrors).toBeVisible();
  const tabBounds = (await inactiveErrors.boundingBox())!;
  const workspace = (await page.locator(".workspace").boundingBox())!;
  await page.mouse.move(
    tabBounds.x + tabBounds.width / 2,
    tabBounds.y + tabBounds.height / 2,
  );
  await page.mouse.down();
  await expect(emulator).toBeVisible();
  await expect(inactiveErrors).toHaveAttribute("aria-selected", "false");
  await page.mouse.move(
    tabBounds.x + tabBounds.width / 2 + 2,
    tabBounds.y + tabBounds.height / 2,
  );
  await expect(inactiveErrors).toHaveAttribute("aria-selected", "false");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(emulator).toBeVisible();
  await expect(inactiveErrors).toHaveAttribute("aria-selected", "false");

  await inactiveErrors.click();
  const errors = page.getByRole("alert", { name: "Errors" });
  await expect(errors).toBeVisible();
  await errors.getByRole("tab", { name: "Emulator" }).click();
  await expect(emulator).toBeVisible();

  await page.mouse.move(
    tabBounds.x + tabBounds.width / 2,
    tabBounds.y + tabBounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    workspace.x + workspace.width / 2,
    workspace.y + workspace.height / 3,
    { steps: 5 },
  );
  await expect(emulator).toBeVisible();
  await expect(errors).toHaveAttribute("data-floating", "true");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(emulator).toBeVisible();
  await expect(inactiveErrors).toHaveAttribute("aria-selected", "false");

  await page.mouse.move(
    tabBounds.x + tabBounds.width / 2,
    tabBounds.y + tabBounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    workspace.x + workspace.width / 2,
    workspace.y + workspace.height - 2,
    { steps: 5 },
  );
  await expect(page.locator(".snap-preview")).toBeVisible();
  await page.mouse.up();
  await expect(emulator).toBeVisible();
  await expect(inactiveErrors).toHaveAttribute("aria-selected", "false");

  await page.mouse.move(
    tabBounds.x + tabBounds.width / 2,
    tabBounds.y + tabBounds.height / 2,
  );
  await page.mouse.down();
  await expect(inactiveErrors).toHaveAttribute("aria-selected", "false");
  await page.mouse.move(
    workspace.x + workspace.width / 2,
    workspace.y + workspace.height / 3,
    { steps: 5 },
  );
  await expect(emulator).toBeVisible();
  await expect(errors).toHaveAttribute("data-floating", "true");
  await page.mouse.up();

  await expect(errors).toHaveAttribute("data-floating", "true");
  await expect(errors).toBeVisible();
  await expect(emulator).toBeVisible();
});

test("panels share and resize a dock; floating movement and cancellation preserve state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("V0 =");
  await editor.press("Control+Enter");
  await page.keyboard.press("Control+Shift+F7");
  const errors = page.getByRole("alert", { name: "Errors" });
  const emulator = page.getByRole("region", { name: "Emulator" });
  const title = emulator
    .getByRole("tab", { name: "Move Emulator panel" })
    .or(emulator.getByRole("button", { name: "Move Emulator panel" }));
  const workspace = (await page.locator(".workspace").boundingBox())!;
  const initialHeading = (await title.boundingBox())!;
  await page.mouse.move(
    initialHeading.x + 40,
    initialHeading.y + initialHeading.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    workspace.x + workspace.width / 2,
    workspace.y + workspace.height / 2,
    { steps: 4 },
  );
  await page.mouse.move(
    workspace.x + workspace.width / 2,
    workspace.y + workspace.height - 2,
    { steps: 4 },
  );
  await expect(page.locator(".snap-preview")).toHaveAttribute(
    "data-shared",
    "true",
  );
  const preview = (await page.locator(".snap-preview").boundingBox())!;
  await page.mouse.up();
  await expect(emulator).toHaveAttribute("data-floating", "false");
  const snapped = (await emulator.boundingBox())!;
  expect(snapped.x).toBeCloseTo(preview.x, 0);
  expect(snapped.y).toBeCloseTo(preview.y, 0);
  expect(snapped.width).toBeCloseTo(preview.width, 0);
  expect(snapped.height).toBeCloseTo(preview.height, 0);
  await title.focus();
  await title.press("Shift+ArrowLeft");
  await title.press("Shift+ArrowDown");
  await title.focus();
  await expect(title).toBeFocused();
  const tabBounds = (await title.boundingBox())!;
  await page.mouse.move(
    tabBounds.x + tabBounds.width / 2,
    tabBounds.y + tabBounds.height / 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    workspace.x + workspace.width / 2,
    workspace.y + workspace.height - 2,
    { steps: 4 },
  );
  await expect(page.locator(".snap-preview")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect(emulator.getByRole("tab", { name: "Emulator" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await emulator.getByRole("tab", { name: "Errors" }).click();
  await expect(errors).toContainText("Incomplete TinyC8 program.");

  const errorsTitle = errors
    .getByRole("tab", { name: "Move Errors panel" })
    .or(errors.getByRole("button", { name: "Move Errors panel" }));
  await errorsTitle.focus();
  await errorsTitle.press("Shift+ArrowRight");
  await title.focus();
  await title.press("Shift+ArrowRight");
  await expect(emulator).toBeVisible();
  await expect(errors).toBeHidden();
  await emulator.getByRole("tab", { name: "Errors" }).click();
  await expect(errors).toBeVisible();
  await expect(emulator).toBeHidden();
  await errors.getByRole("tab", { name: "Emulator" }).click();
  await expect(emulator).toBeVisible();

  await title.focus();
  await title.press("ArrowUp");
  await expect(emulator).toHaveAttribute("data-floating", "true");
  await title.focus();
  await expect(title).toBeFocused();
  for (let i = 0; i < 5; i++) {
    await title.press("ArrowUp");
  }
  const beforeKeyboardResize = (await emulator.boundingBox())!;
  await title.press("Alt+ArrowRight");
  expect((await emulator.boundingBox())!.width).toBeGreaterThan(
    beforeKeyboardResize.width,
  );
  const before = (await emulator.boundingBox())!;
  await page.mouse.move(
    before.x + before.width - 2,
    before.y + before.height - 2,
  );
  await page.mouse.down();
  await page.mouse.move(
    before.x + before.width + 70,
    before.y + before.height + 40,
    { steps: 5 },
  );
  await page.mouse.up();
  const resized = (await emulator.boundingBox())!;
  expect(resized.width).toBeGreaterThan(before.width + 50);
  expect(resized.height).toBeGreaterThan(before.height + 20);
  await title.click();
  expect((await emulator.boundingBox())!.width).toBeCloseTo(resized.width, 0);
  await page.keyboard.press("Control+Shift+F7");
  await expect(emulator).toBeHidden();
  await page.keyboard.press("Control+Shift+F7");
  await expect(emulator).toBeVisible();
  expect((await emulator.boundingBox())!.width).toBeCloseTo(resized.width, 0);

  const heading = (await title.boundingBox())!;
  await page.mouse.move(heading.x + 40, heading.y + heading.height / 2);
  await page.mouse.down();
  await page.mouse.move(100, 150, { steps: 4 });
  await page.keyboard.press("Escape");
  await page.mouse.up();
  const restored = (await emulator.boundingBox())!;
  expect(restored.x).toBeCloseTo(resized.x, 0);
  expect(restored.y).toBeCloseTo(resized.y, 0);
  await expect(errors).toContainText("Incomplete TinyC8 program.");

  await errorsTitle.focus();
  await errorsTitle.press("Shift+ArrowLeft");
  await title.focus();
  await title.press("Shift+ArrowRight");
  await page.setViewportSize({ width: 320, height: 700 });
  const divider = page.getByRole("separator", { name: /Resize.*Emulator/ });
  await divider.focus();
  await divider.press("End");
  expect((await emulator.boundingBox())!.width).toBeGreaterThanOrEqual(99);
  expect(
    (await page.getByRole("region", { name: "TinyC8 editor" }).boundingBox())!
      .width,
  ).toBeGreaterThanOrEqual(99);
});

test("panel dividers resize with pointer and keyboard while keeping both panes usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await page.evaluate(() =>
    document.documentElement.style.setProperty(
      "--theme-accent",
      "rgb(11, 22, 33)",
    ),
  );
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();");
  await editor.press("Control+Enter");
  const emulator = page.getByRole("region", { name: "Emulator" });
  const vertical = page.getByRole("separator", { name: /Resize.*Emulator/ });
  await expect(vertical).toHaveAttribute("aria-orientation", "vertical");
  await expect(vertical).toHaveAttribute("aria-controls", "emulator-panel");
  await expect(vertical).toHaveCSS("transition-timing-function", "ease-in");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(vertical).toHaveCSS("transition-duration", "0s");
  await page.emulateMedia({ reducedMotion: "no-preference" });

  const initialWidth = (await emulator.boundingBox())!.width;
  const verticalBounds = (await vertical.boundingBox())!;
  const editorBounds = (await page
    .getByRole("region", { name: "TinyC8 editor" })
    .boundingBox())!;
  expect((await emulator.boundingBox())!.x).toBeCloseTo(
    editorBounds.x + editorBounds.width,
    0,
  );
  await page.mouse.move(0, 0);
  await expect(vertical).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(emulator).toHaveCSS("border-left-width", "1px");
  await page.mouse.move(
    verticalBounds.x + 3,
    verticalBounds.y + verticalBounds.height / 2,
  );
  await expect(vertical).toHaveCSS("background-color", "rgb(11, 22, 33)");
  expect((await emulator.boundingBox())!.width).toBe(initialWidth);
  await page.mouse.down();
  await page.mouse.move(
    verticalBounds.x - 100,
    verticalBounds.y + verticalBounds.height / 2,
    { steps: 5 },
  );
  await page.mouse.up();
  expect((await emulator.boundingBox())!.width).toBeGreaterThan(
    initialWidth + 80,
  );
  expect(Number(await vertical.getAttribute("aria-valuenow"))).toBeGreaterThan(
    50,
  );

  const draggedWidth = (await emulator.boundingBox())!.width;
  await vertical.focus();
  await vertical.press("ArrowRight");
  expect((await emulator.boundingBox())!.width).toBeLessThan(draggedWidth);
  await vertical.press("End");
  expect(
    (await page.getByRole("region", { name: "TinyC8 editor" }).boundingBox())!
      .width,
  ).toBeGreaterThanOrEqual(99);

  await editor.fill("V0 =");
  await editor.press("Control+Enter");
  const errors = page.getByRole("alert", { name: "Errors" });
  const horizontal = page.getByRole("separator", {
    name: /Resize.*Errors/,
  });
  await expect(horizontal).toHaveAttribute("aria-orientation", "horizontal");
  await expect(horizontal).toHaveAttribute("aria-controls", "errors-panel");
  const initialHeight = (await errors.boundingBox())!.height;
  const horizontalBounds = (await horizontal.boundingBox())!;
  const workAreaBounds = (await page.locator(".work-area").boundingBox())!;
  expect((await errors.boundingBox())!.y).toBeCloseTo(
    workAreaBounds.y + workAreaBounds.height,
    0,
  );
  await page.mouse.move(0, 0);
  await expect(horizontal).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  await expect(errors).toHaveCSS("border-top-width", "1px");
  await page.mouse.move(
    horizontalBounds.x + horizontalBounds.width / 2,
    horizontalBounds.y + 3,
  );
  await expect(horizontal).toHaveCSS("background-color", "rgb(11, 22, 33)");
  expect((await errors.boundingBox())!.height).toBe(initialHeight);
  await page.mouse.down();
  await page.mouse.move(
    horizontalBounds.x + horizontalBounds.width / 2,
    horizontalBounds.y - 80,
    { steps: 5 },
  );
  await page.mouse.up();
  expect((await errors.boundingBox())!.height).toBeGreaterThan(
    initialHeight + 60,
  );
  expect(
    Number(await horizontal.getAttribute("aria-valuenow")),
  ).toBeGreaterThan(25);
  const draggedHeight = (await errors.boundingBox())!.height;
  await horizontal.focus();
  await horizontal.press("ArrowDown");
  expect((await errors.boundingBox())!.height).toBeLessThan(draggedHeight);
  await horizontal.press("Home");
  expect((await errors.boundingBox())!.height).toBeGreaterThanOrEqual(99);

  await page.setViewportSize({ width: 320, height: 300 });
  await horizontal.press("End");
  expect(
    (await page.locator(".work-area").boundingBox())!.height,
  ).toBeGreaterThanOrEqual(99);
  expect(
    (await page.getByRole("region", { name: "TinyC8 editor" }).boundingBox())!
      .width,
  ).toBeGreaterThanOrEqual(99);
  expect((await emulator.boundingBox())!.width).toBeGreaterThanOrEqual(99);
  await errors.getByRole("button", { name: "Close errors" }).click();
  await expect(horizontal).toHaveCount(0);
  await emulator.getByRole("button", { name: "Close emulator" }).click();
  await expect(vertical).toHaveCount(0);
  await expect(editor).toHaveValue("V0 =");
});

test("standalone emulator maps the PC keyboard to CHIP-8 keys", async ({
  page,
}) => {
  await page.goto("./#rom=f00a61006200f029d125120a");
  await page.reload();
  const canvas = page.getByLabel("CHIP-8 display");
  await expect(canvas).toBeFocused();
  await expect(async () => {
    await canvas.press("q");
    const pixels = await canvas.evaluate((element: HTMLCanvasElement) => {
      const ctx = element.getContext("2d")!;
      return [
        ctx.getImageData(8, 8, 1, 1).data[1],
        ctx.getImageData(24, 8, 1, 1).data[1],
        ctx.getImageData(56, 8, 1, 1).data[1],
      ];
    });
    expect(pixels).toEqual([128, 0, 128]);
  }).toPass({ timeout: 5000 });
});
