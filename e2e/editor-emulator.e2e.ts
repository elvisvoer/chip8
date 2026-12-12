import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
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
