import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("three panels share a dock and recompiling selects and restores assembly", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("V0 = 0x01;");
  await editor.press("Control+Shift+F9");
  const asm = page.getByRole("region", { name: "Assembly" });
  await asm
    .getByRole("button", { name: "Move Assembly panel" })
    .press("Shift+ArrowDown");

  await page.keyboard.press("Control+Shift+F8");
  await page.keyboard.press("Control+Shift+F7");
  const emulator = page.getByRole("region", { name: "Emulator" });
  await emulator
    .getByRole("button", { name: "Move Emulator panel" })
    .press("Shift+ArrowDown");
  await expect(emulator.getByRole("tab")).toHaveCount(3);
  await emulator.getByRole("tab", { name: "Errors" }).click();
  const errors = page.locator("#errors-panel");
  await expect(errors).toBeVisible();
  await expect(
    page.getByRole("separator", { name: /Resize.*Errors/ }),
  ).toHaveAttribute("aria-controls", "errors-panel");
  await errors.getByRole("tab", { name: "Emulator" }).click();

  await editor.fill("V0 =");
  await editor.press("Control+Shift+F9");
  await expect(errors).toBeVisible();
  await expect(errors).toContainText("Incomplete TinyC8 program.");
  await editor.fill("V0 = 0x02;");
  await editor.press("Control+Shift+F9");
  await expect(asm).toBeVisible();
  await expect(asm.locator("pre")).toHaveText("V0 := 0x02");
  await expect(asm.getByRole("tab")).toHaveCount(2);
  await asm.getByRole("button", { name: "Close assembly" }).click();
  await editor.press("Control+Shift+F9");
  await expect(asm).toBeVisible();
  await expect(asm.getByRole("tab")).toHaveCount(2);

  await page.reload();
  await expect(page.locator("#asm-panel")).toBeHidden();
  await editor.fill("V0 = 0x03;");
  await editor.press("Control+Shift+F9");
  await expect(asm).toBeVisible();
  await expect(asm.locator("pre")).toHaveText("V0 := 0x03");
  await expect(asm.getByRole("tab")).toHaveCount(2);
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

test("panels share a dock and preserve selection when dragging is cancelled", async ({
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
});

test("floating panel movement, resizing and cancellation preserve state", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("V0 =");
  await editor.press("Control+Enter");
  await page.keyboard.press("Control+Shift+F7");
  const errors = page.getByRole("alert", { name: "Errors" });
  const emulator = page.getByRole("region", { name: "Emulator" });
  const errorsTitle = errors
    .getByRole("tab", { name: "Move Errors panel" })
    .or(errors.getByRole("button", { name: "Move Errors panel" }));
  const title = emulator
    .getByRole("tab", { name: "Move Emulator panel" })
    .or(emulator.getByRole("button", { name: "Move Emulator panel" }));
  await errorsTitle.focus();
  await errorsTitle.press("Shift+ArrowRight");
  await errors.getByRole("tab", { name: "Emulator" }).click();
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
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("clear();");
  await editor.press("Control+Enter");
  const emulator = page.getByRole("region", { name: "Emulator" });
  const vertical = page.getByRole("separator", { name: /Resize.*Emulator/ });
  await expect(vertical).toHaveAttribute("aria-orientation", "vertical");
  await expect(vertical).toHaveAttribute("aria-controls", "emulator-panel");
  const initialWidth = (await emulator.boundingBox())!.width;
  const verticalBounds = (await vertical.boundingBox())!;
  const editorBounds = (await page
    .getByRole("region", { name: "TinyC8 editor" })
    .boundingBox())!;
  expect((await emulator.boundingBox())!.x).toBeCloseTo(
    editorBounds.x + editorBounds.width,
    0,
  );
  await expect(emulator).toHaveCSS("border-left-width", "1px");
  await page.mouse.move(
    verticalBounds.x + 3,
    verticalBounds.y + verticalBounds.height / 2,
  );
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
  await expect(errors).toHaveCSS("border-top-width", "1px");
  await page.mouse.move(
    horizontalBounds.x + horizontalBounds.width / 2,
    horizontalBounds.y + 3,
  );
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
