import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("the program dialog supports keyboard navigation, cancel, and opening", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();");
  await page.keyboard.press("Control+o");

  const dialog = page.getByRole("dialog", { name: "Open TinyC8 program" });
  const picker = dialog.getByRole("combobox", { name: "Program" });
  const cancel = dialog.getByRole("button", { name: "Cancel" });
  const open = dialog.getByRole("button", { name: "Open", exact: true });

  await expect(picker).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(cancel).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(open).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(picker).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(open).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("clear();");

  await page.getByRole("button", { name: "File" }).click();
  await page.getByRole("menuitem", { name: /Open\.\.\./ }).click();
  await page.keyboard.press("ArrowDown");
  await expect(picker).toHaveValue("chip8-picture.tc8");
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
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
