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
  await expect(close).toHaveCSS("border-color", "rgb(44, 55, 66)");
  await close.evaluate((button: HTMLButtonElement) => {
    button.type = "submit";
  });
  const submitColor = await close.evaluate(
    (button) => getComputedStyle(button).color,
  );
  await expect(close).toHaveCSS("border-color", submitColor);
  await close.click();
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
  await expect(page.locator(".submenu-menu-group")).toHaveCSS(
    "position",
    "relative",
  );
  await page.getByRole("menuitem", { name: /chip8-picture\.tc8/ }).click();
  await expect(page.getByRole("status")).toContainText("chip8-picture.tc8");
  await expect(editor).toHaveValue(/pictureData/);
  await expect(editor).toBeFocused();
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
    page.getByRole("separator", { name: "Resize emulator" }),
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

  for (const edge of ["left", "top", "right", "bottom"] as const) {
    const heading = (await title.boundingBox())!;
    await page.mouse.move(
      heading.x + heading.width / 2,
      heading.y + heading.height / 2,
    );
    await page.mouse.down();
    await page.mouse.move(
      workspace.x + workspace.width / 2,
      workspace.y + workspace.height / 2,
      { steps: 4 },
    );
    await expect(panel).toHaveAttribute("data-floating", "true");
    const target = {
      left: { x: workspace.x + 2, y: workspace.y + workspace.height / 2 },
      right: {
        x: workspace.x + workspace.width - 2,
        y: workspace.y + workspace.height / 2,
      },
      top: { x: workspace.x + workspace.width / 2, y: workspace.y + 2 },
      bottom: {
        x: workspace.x + workspace.width / 2,
        y: workspace.y + workspace.height - 2,
      },
    }[edge];
    await page.mouse.move(target.x, target.y, { steps: 4 });
    await expect(page.locator(".snap-preview")).toHaveAttribute(
      "data-edge",
      edge,
    );
    const preview = (await page.locator(".snap-preview").boundingBox())!;
    await page.mouse.up();
    await expect(page.locator(".snap-preview")).toHaveCount(0);
    await expect(panel).toHaveAttribute("data-floating", "false");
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
  const title = emulator.getByRole("button", { name: "Move Emulator panel" });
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
  await expect(title).toBeFocused();
  const emulatorBox = (await emulator.boundingBox())!;
  const errorsBox = (await errors.boundingBox())!;
  expect(emulatorBox.y).toBeCloseTo(errorsBox.y, 0);
  expect(emulatorBox.x + emulatorBox.width).toBeCloseTo(errorsBox.x, 0);
  const split = page.getByRole("separator", {
    name: "Resize docked panel split",
  });
  await split.focus();
  await split.press("ArrowLeft");
  expect((await errors.boundingBox())!.width).toBeGreaterThan(errorsBox.width);
  await expect(errors).toContainText("Incomplete TinyC8 program.");

  const errorsTitle = errors.getByRole("button", {
    name: "Move Errors panel",
  });
  await errorsTitle.focus();
  await errorsTitle.press("Shift+ArrowRight");
  await title.focus();
  await title.press("Shift+ArrowRight");
  const stackedEmulator = (await emulator.boundingBox())!;
  const stackedErrors = (await errors.boundingBox())!;
  expect(stackedEmulator.x).toBeCloseTo(stackedErrors.x, 0);
  expect(stackedEmulator.y + stackedEmulator.height).toBeCloseTo(
    stackedErrors.y,
    0,
  );
  const verticalSplit = page.getByRole("separator", {
    name: "Resize docked panel split",
  });
  await expect(verticalSplit).toHaveAttribute("aria-orientation", "horizontal");
  await verticalSplit.focus();
  await verticalSplit.press("ArrowUp");
  expect((await errors.boundingBox())!.height).toBeGreaterThan(
    stackedErrors.height,
  );

  await title.focus();
  await title.press("ArrowUp");
  await expect(emulator).toHaveAttribute("data-floating", "true");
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
  const divider = page.getByRole("separator", { name: "Resize emulator" });
  await divider.focus();
  await divider.press("End");
  expect((await emulator.boundingBox())!.width).toBeGreaterThanOrEqual(99);
  expect((await errors.boundingBox())!.width).toBeGreaterThanOrEqual(99);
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
  const vertical = page.getByRole("separator", { name: "Resize emulator" });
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
  const horizontal = page.getByRole("separator", { name: "Resize errors" });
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
