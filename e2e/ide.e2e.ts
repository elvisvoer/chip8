import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("menu and dialog button variants use the active theme", async ({ page }) => {
  await page.evaluate(() => {
    document.documentElement.style.setProperty("--theme-accent", "rgb(11, 22, 33)");
    document.documentElement.style.setProperty("--theme-accent-bright", "rgb(44, 55, 66)");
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
  const close = page.getByRole("dialog", { name: "TinyC8 IDE" }).getByRole("button", { name: "Close" });
  await expect(close).toHaveCSS("color", "rgb(11, 22, 33)");
  await expect(close).toHaveCSS("border-color", "rgb(11, 22, 33)");
  await close.hover();
  await expect(close).toHaveCSS("color", "rgb(44, 55, 66)");
  await expect(close).toHaveCSS("border-color", "rgb(44, 55, 66)");
  await close.evaluate((button: HTMLButtonElement) => { button.type = "submit"; });
  const submitColor = await close.evaluate((button) => getComputedStyle(button).color);
  await expect(close).toHaveCSS("border-color", submitColor);
  await close.click();
});

test("the examples submenu opens a bundled program", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();");
  await page.getByRole("button", { name: "File" }).click();
  await expect(page.locator("#file-menu")).toHaveCSS("position", "absolute");
  await page.getByRole("menuitem", { name: /Examples/ }).hover();
  await expect(page.locator("#examples-menu")).toHaveCSS("position", "absolute");
  await expect(page.locator(".submenu-menu-group")).toHaveCSS("position", "relative");
  await page.getByRole("menuitem", { name: /chip8-picture\.tc8/ }).click();
  await expect(page.getByRole("status")).toContainText("chip8-picture.tc8");
  await expect(editor).toHaveValue(/pictureData/);
  await expect(editor).toBeFocused();
});

test("help lists each menu shortcut and opens by menu and keyboard", async ({ page }) => {
  const menuItems: { label: string; keys: string }[] = [];
  for (const menu of ["File", "Edit", "Run", "Help"]) {
    await page.getByRole("button", { name: menu, exact: true }).click();
    const items = page.getByRole("menuitem");
    for (let i = 0; i < await items.count(); i++) {
      const item = items.nth(i);
      await expect(item).toHaveAttribute("aria-keyshortcuts", /Control\+.*Meta\+/);
      menuItems.push({
        label: await item.locator("span").innerText(),
        keys: await item.locator("kbd").innerText(),
      });
    }
    if (menu !== "Help") await page.keyboard.press("Escape");
  }

  await page.getByRole("menuitem", { name: /Keyboard Shortcuts/ }).click();
  const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
  await expect(dialog).toBeVisible();
  for (const item of menuItems) {
    const row = dialog.locator("dl > div").filter({ has: page.getByText(item.label, { exact: true }) });
    await expect(row.locator("kbd")).toHaveText(item.keys);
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

test("editor shortcuts run the shared emulator in the panel and a new tab", async ({ page, context }) => {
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
  const bounds = await panel.locator(".standalone-display").evaluate((element) => {
    const canvas = element.querySelector("canvas")!;
    return { viewportHeight: element.clientHeight, scrollHeight: element.scrollHeight, width: canvas.clientWidth, height: canvas.clientHeight };
  });
  expect(bounds.scrollHeight).toBeLessThanOrEqual(bounds.viewportHeight);
  expect(bounds.width / bounds.height).toBeCloseTo(2, 1);

  const newTab = context.waitForEvent("page");
  await page.keyboard.press("Control+Shift+Enter");
  const standalone = await newTab;
  await standalone.waitForLoadState();
  await expect(standalone).toHaveURL(/#rom=[0-9a-f]+$/);
  await expect(standalone.getByLabel("CHIP-8 display")).toBeVisible();
  await expect(standalone.locator(".key-mapping")).toContainText("A 0 B F | z x c v");
});

test("emulator and error panels preserve their content and close actions", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();");
  await editor.press("Control+Enter");
  const emulator = page.getByRole("region", { name: "Emulator" });
  await expect(emulator.getByLabel("CHIP-8 display")).toBeVisible();

  await editor.fill("V0 =");
  await editor.press("Control+Enter");
  const errors = page.getByRole("alert", { name: "Run errors" });
  await expect(errors).toContainText("Incomplete TinyC8 program.");
  await expect(emulator).toBeVisible();
  const layout = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return {
      display: style.display, direction: style.flexDirection, overflow: style.overflow, minWidth: style.minWidth,
      borderTop: style.borderTop, borderLeft: style.borderLeft, background: style.backgroundColor,
    };
  };
  expect(await errors.evaluate(layout)).toEqual(await emulator.evaluate(layout));
  const headingStyle = (element: HTMLElement) => {
    const style = getComputedStyle(element);
    return {
      display: style.display, padding: style.padding, color: style.color, background: style.backgroundColor,
      font: style.font, border: style.borderBottom, height: style.height,
    };
  };
  expect(await errors.locator(".panel-heading").evaluate(headingStyle))
    .toEqual(await emulator.locator(".panel-heading").evaluate(headingStyle));
  await expect(errors.locator(".panel-heading span")).toHaveCSS("user-select", "none");
  await expect(emulator.locator(".panel-heading span")).toHaveCSS("user-select", "none");
  await expect(errors.locator("pre")).not.toHaveCSS("user-select", "none");
  const topBorder = await errors.evaluate((element) => getComputedStyle(element).borderTop);
  const separator = await errors.locator(".panel-heading").evaluate((element) => getComputedStyle(element).borderBottom);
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

test("standalone emulator maps the PC keyboard to CHIP-8 keys", async ({ page }) => {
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
