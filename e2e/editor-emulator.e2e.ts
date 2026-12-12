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
  await editor.fill(
    Array(60)
      .fill(`// ${"long line ".repeat(30)}`)
      .join("\n"),
  );
  const status = page.getByRole("status");
  const statusBefore = await status.boundingBox();
  await editor.evaluate((element: HTMLTextAreaElement) => {
    element.scrollTop = element.scrollHeight;
    element.scrollLeft = element.scrollWidth;
  });
  await expect
    .poll(() =>
      editor.evaluate((element: HTMLTextAreaElement) => element.scrollTop),
    )
    .toBeGreaterThan(0);
  expect(
    await editor.evaluate((element: HTMLTextAreaElement) => element.scrollLeft),
  ).toBeGreaterThan(0);
  expect(await status.boundingBox()).toEqual(statusBefore);
  await expect(page.locator("#highlighted-code")).not.toHaveCSS(
    "transform",
    "matrix(1, 0, 0, 1, 0, 0)",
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
  const bounds = await panel.locator(".emulator-view").evaluate((element) => {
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

test("the Run menu opens a new tab and reports a blocked popup", async ({
  page,
  context,
}) => {
  await page
    .getByRole("textbox", { name: "TinyC8 source editor" })
    .fill("clear();");
  const run = page.getByRole("button", { name: "Run", exact: true });
  await run.click();
  const item = page.getByRole("menuitem", { name: "Run in a new tab" });
  await expect(item).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Shift+Enter Meta+Shift+Enter",
  );
  const newTab = context.waitForEvent("page");
  await item.click();
  const standalone = await newTab;
  await expect(standalone.getByLabel("CHIP-8 display")).toBeVisible();
  await standalone.close();

  await page.evaluate(() => {
    window.open = () => null;
  });
  await run.click();
  await item.click();
  await expect(page.getByRole("alert", { name: "Errors" })).toContainText(
    "Could not open a new tab. Check your browser's pop-up settings.",
  );
});

test("assembly compilation shows a read-only snapshot and reuses its panel", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("V0 = 0x01;\nstatic const byte data[] = { 0x80, 0xff };");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("menuitem", { name: /Compile to Chip8 asm/ }).click();

  const panel = page.getByRole("region", { name: "Assembly" });
  const output = panel.getByLabel("Assembly", { exact: true });
  await expect(output).toHaveText("V0 := 0x01\n0x80\n0xff");
  await expect(output).not.toHaveAttribute("contenteditable", "true");
  expect((await panel.boundingBox())!.x).toBeGreaterThan(
    (await page.getByRole("region", { name: "TinyC8 editor" }).boundingBox())!
      .x,
  );

  await editor.fill("V0 = 0x02;");
  await expect(output).toContainText("0x01");
  await editor.press("Control+Shift+F9");
  await expect(output).toHaveText("V0 := 0x02");
  await panel.getByRole("button", { name: "Close assembly" }).click();
  await expect(panel).toBeHidden();
  await editor.press("Control+Shift+F9");
  await expect(panel).toBeVisible();
  await expect(page.locator("#asm-panel")).toHaveCount(1);

  await editor.fill("V0 =");
  await editor.press("Control+Shift+F9");
  await expect(page.getByRole("alert", { name: "Errors" })).toContainText(
    "Incomplete TinyC8 program.",
  );
  await expect(output).toHaveText("V0 := 0x02");

  await page.keyboard.press("Control+Alt+2");
  await expect(editor).toHaveValue(/pictureData/);
  await editor.press("Control+Shift+F9");
  await expect(panel).toBeVisible();
  await expect(panel.getByLabel("Assembly", { exact: true })).not.toHaveText(
    "V0 := 0x02",
  );
});

test("assembly content scrolls without moving the title when docked or floating", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill(
    `${Array(40).fill("V0 = 0x01;").join("\n")}\n0x200 0x${"ff".repeat(150)};`,
  );
  await editor.press("Control+Shift+F9");

  const panel = page.getByRole("region", { name: "Assembly" });
  const title = panel.getByRole("button", { name: "Move Assembly panel" });
  const body = panel.locator(".panel-content");
  for (const floating of [false, true]) {
    if (floating) {
      await title.press("ArrowUp");
      await expect(panel).toHaveAttribute("data-floating", "true");
    }
    const before = await title.boundingBox();
    await body.evaluate((element: HTMLElement) => {
      element.scrollTop = element.scrollHeight;
      element.scrollLeft = element.scrollWidth;
    });
    expect(
      await body.evaluate((element: HTMLElement) => element.scrollTop),
    ).toBeGreaterThan(0);
    expect(
      await body.evaluate((element: HTMLElement) => element.scrollLeft),
    ).toBeGreaterThan(0);
    expect(await title.boundingBox()).toEqual(before);
    await expect(
      panel.getByRole("button", { name: "Close assembly" }),
    ).toBeVisible();
  }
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
