import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("syntax highlighting follows the comment shortcut", async ({ page }) => {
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
  const markup = '<img src=x onerror="alert(1)"> & text';
  await editor.fill(markup);
  await expect(page.locator("#highlighted-code")).toHaveText(markup);
  await expect(page.locator("#highlighted-code img")).toHaveCount(0);
});

test("editor scrolling keeps the highlight aligned and status bar fixed", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill(
    Array(60)
      .fill(`// ${"long line ".repeat(30)}`)
      .join("\n"),
  );
  const statusBar = page.getByRole("status");
  const statusBoundsBeforeScroll = await statusBar.boundingBox();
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
  expect(await statusBar.boundingBox()).toEqual(statusBoundsBeforeScroll);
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

  const emulatorPanel = page.getByRole("region", { name: "Emulator" });
  await expect(emulatorPanel.getByLabel("CHIP-8 display")).toBeVisible();
  await expect(emulatorPanel).toContainText("| CHIP-8 |   PC   |");
  await expect(emulatorPanel).toContainText("A 0 B F | z x c v");

  await page.setViewportSize({ width: 1200, height: 400 });
  const emulatorDimensions = await emulatorPanel
    .locator(".emulator-view")
    .evaluate((element) => {
      const canvas = element.querySelector("canvas")!;
      return {
        viewportHeight: element.clientHeight,
        scrollHeight: element.scrollHeight,
        canvasWidth: canvas.clientWidth,
        canvasHeight: canvas.clientHeight,
      };
    });
  expect(emulatorDimensions.scrollHeight).toBeLessThanOrEqual(
    emulatorDimensions.viewportHeight,
  );
  expect(
    emulatorDimensions.canvasWidth / emulatorDimensions.canvasHeight,
  ).toBeCloseTo(2, 1);

  const standalonePagePromise = context.waitForEvent("page");
  await page.keyboard.press("Control+Shift+Enter");
  const standalonePage = await standalonePagePromise;
  await standalonePage.waitForLoadState();
  await expect(standalonePage).toHaveURL(/#rom=[0-9a-f]+$/);
  await expect(standalonePage.getByLabel("CHIP-8 display")).toBeVisible();
  await expect(standalonePage.locator(".key-mapping")).toContainText(
    "A 0 B F | z x c v",
  );
});

test("running the same program again restarts the emulator panel", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+Enter");
  const canvas = page
    .getByRole("region", { name: "Emulator" })
    .getByLabel("CHIP-8 display");
  await expect(canvas).toBeVisible();
  await canvas.evaluate((element) => {
    element.dataset.previousRun = "true";
  });

  await editor.press("Control+Enter");
  await expect(canvas).toBeVisible();
  await expect(canvas).not.toHaveAttribute("data-previous-run", "true");
});

test("compilation and emulator sessions use separate workers", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();\nfor (;;) {}");
  await editor.press("Control+Shift+F9");
  await expect(page.getByRole("region", { name: "Assembly" })).toBeVisible();
  await expect
    .poll(
      () =>
        page
          .workers()
          .filter((worker) => worker.url().includes("compile-worker")).length,
    )
    .toBe(1);
  const compiler = page
    .workers()
    .find((worker) => worker.url().includes("compile-worker"))!;

  await editor.press("Control+Enter");
  await expect(page.getByLabel("CHIP-8 display")).toBeVisible();
  await expect
    .poll(
      () =>
        page
          .workers()
          .filter((worker) => worker.url().includes("emulator-worker")).length,
    )
    .toBe(1);
  const emulator = page
    .workers()
    .find((worker) => worker.url().includes("emulator-worker"))!;
  const closed = emulator.waitForEvent("close");
  await editor.press("Control+Enter");
  await closed;
  await expect
    .poll(
      () =>
        page
          .workers()
          .filter((worker) => worker.url().includes("emulator-worker")).length,
    )
    .toBe(1);
  expect(page.workers()).toContain(compiler);
  expect(page.workers()).not.toContain(emulator);
});

test("the editor stays usable while a compilation is pending", async ({
  page,
}) => {
  let markWorkerRequested!: () => void;
  let releaseWorker!: () => void;
  const workerRequested = new Promise<void>((resolve) => {
    markWorkerRequested = resolve;
  });
  const workerReleased = new Promise<void>((resolve) => {
    releaseWorker = resolve;
  });
  await page.route("**/compile-worker.ts?*", async (route) => {
    markWorkerRequested();
    await workerReleased;
    await route.continue();
  });
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("V0 = 0x01;");
  await editor.press("Control+Shift+F9");
  await workerRequested;
  try {
    await editor.fill("V0 = 0x02;");
    await expect(editor).toHaveValue("V0 = 0x02;");
  } finally {
    releaseWorker();
  }
  await expect(
    page
      .getByRole("region", { name: "Assembly" })
      .getByLabel("Assembly", { exact: true }),
  ).toHaveText("V0 := 0x01");
});

test("a reserved emulator tab closes on compilation failure", async ({
  page,
  context,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("V0 =");
  const tabPromise = context.waitForEvent("page");
  await editor.press("Control+Shift+Enter");
  const tab = await tabPromise;
  if (!tab.isClosed()) {
    await tab.waitForEvent("close");
  }
  await expect(page.getByRole("alert", { name: "Errors" })).toContainText(
    "Incomplete TinyC8 program.",
  );
});

test("the Run menu opens a new emulator tab", async ({ page, context }) => {
  await page
    .getByRole("textbox", { name: "TinyC8 source editor" })
    .fill("clear();");
  const runMenuButton = page.getByRole("button", { name: "Run", exact: true });
  await runMenuButton.click();
  const runInNewTabItem = page.getByRole("menuitem", {
    name: "Run in a new tab",
  });
  await expect(runInNewTabItem).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Shift+Enter Meta+Shift+Enter",
  );
  const standalonePagePromise = context.waitForEvent("page");
  await runInNewTabItem.click();
  const standalonePage = await standalonePagePromise;
  await expect(standalonePage.getByLabel("CHIP-8 display")).toBeVisible();
  await standalonePage.close();
});

test("the Run menu reports a blocked popup", async ({ page }) => {
  await page
    .getByRole("textbox", { name: "TinyC8 source editor" })
    .fill("clear();");
  await page.evaluate(() => {
    window.open = () => null;
  });
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await page.getByRole("menuitem", { name: "Run in a new tab" }).click();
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

  const assemblyPanel = page.getByRole("region", { name: "Assembly" });
  const assemblyOutput = assemblyPanel.getByLabel("Assembly", { exact: true });
  await expect(assemblyOutput).toHaveText("V0 := 0x01\n0x80\n0xff");
  await expect(assemblyOutput).not.toHaveAttribute("contenteditable", "true");
  expect((await assemblyPanel.boundingBox())!.x).toBeGreaterThan(
    (await page.getByRole("region", { name: "TinyC8 editor" }).boundingBox())!
      .x,
  );

  await test.step("Recompiling updates and reopens the same panel", async () => {
    await editor.fill("V0 = 0x02;");
    await expect(assemblyOutput).toContainText("0x01");
    await editor.press("Control+Shift+F9");
    await expect(assemblyOutput).toHaveText("V0 := 0x02");
    await assemblyPanel.getByRole("button", { name: "Close assembly" }).click();
    await expect(assemblyPanel).toBeHidden();
    await editor.press("Control+Shift+F9");
    await expect(assemblyPanel).toBeVisible();
    await expect(page.locator("#asm-panel")).toHaveCount(1);
  });

  await test.step("A compilation error preserves the previous snapshot", async () => {
    await editor.fill("V0 =");
    await editor.press("Control+Shift+F9");
    await expect(page.getByRole("alert", { name: "Errors" })).toContainText(
      "Incomplete TinyC8 program.",
    );
    await expect(assemblyOutput).toHaveText("V0 := 0x02");
  });

  await test.step("Compiling an example replaces the snapshot", async () => {
    await page.keyboard.press("Control+Alt+Shift+O");
    const dialog = page.getByRole("dialog", { name: "Open file" });
    await dialog.getByRole("button", { name: "Up" }).click();
    await dialog.getByRole("option", { name: /^chip8/ }).click();
    await dialog.getByRole("option", { name: /chip8-picture\.tc8/ }).click();
    page.once("dialog", (confirmation) => confirmation.accept());
    await dialog.getByRole("button", { name: "Open", exact: true }).click();
    await expect(editor).toHaveValue(/pictureData/);
    await editor.press("Control+Shift+F9");
    await expect(assemblyPanel).toBeVisible();
    await expect(assemblyOutput).not.toHaveText("V0 := 0x02");
  });
});

test("assembly content scrolls without moving the title when docked or floating", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill(
    `${Array(40).fill("V0 = 0x01;").join("\n")}\n0x200 0x${"ff".repeat(150)};`,
  );
  await editor.press("Control+Shift+F9");

  const assemblyPanel = page.getByRole("region", { name: "Assembly" });
  const panelTitle = assemblyPanel.getByRole("button", {
    name: "Move Assembly panel",
  });
  const panelContent = assemblyPanel.locator(".panel-content");
  for (const isFloating of [false, true]) {
    if (isFloating) {
      await panelTitle.press("ArrowUp");
      await expect(assemblyPanel).toHaveAttribute("data-floating", "true");
    }
    const titleBoundsBeforeScroll = await panelTitle.boundingBox();
    await panelContent.evaluate((element: HTMLElement) => {
      element.scrollTop = element.scrollHeight;
      element.scrollLeft = element.scrollWidth;
    });
    expect(
      await panelContent.evaluate((element: HTMLElement) => element.scrollTop),
    ).toBeGreaterThan(0);
    expect(
      await panelContent.evaluate((element: HTMLElement) => element.scrollLeft),
    ).toBeGreaterThan(0);
    expect(await panelTitle.boundingBox()).toEqual(titleBoundsBeforeScroll);
    await expect(
      assemblyPanel.getByRole("button", { name: "Close assembly" }),
    ).toBeVisible();
  }
});

test("standalone emulator reports invalid ROM URLs", async ({ page }) => {
  await page.goto("./#rom=invalid");
  await page.reload();
  await expect(page.getByRole("alert")).toContainText(
    "Invalid ROM in the tab URL.",
  );
  await expect(
    page.getByRole("textbox", { name: "TinyC8 source editor" }),
  ).toHaveCount(0);
});

test("standalone view reports loading failures", async ({ page }) => {
  await page.route("**/src/ide/plugins/chip8/EmulatorView.svelte*", (route) =>
    route.abort(),
  );
  await page.goto("./#rom=00e0");
  await page.reload();
  const alert = page.locator("#app[role=alert]");
  await expect(alert).toBeVisible();
  await expect(alert).not.toBeEmpty();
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
      const drawingContext = element.getContext("2d")!;
      return [
        drawingContext.getImageData(8, 8, 1, 1).data[1],
        drawingContext.getImageData(24, 8, 1, 1).data[1],
        drawingContext.getImageData(56, 8, 1, 1).data[1],
      ];
    });
    expect(pixels).toEqual([128, 0, 128]);
  }).toPass({ timeout: 5000 });
});
