import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("panel visibility, docking, and size persist across reloads", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 700 });
  await page.keyboard.press("Control+Shift+F7");
  const emulator = page.getByRole("region", { name: "Emulator" });
  await expect(emulator).toBeVisible();
  const emulatorTitle = emulator.getByRole("button", {
    name: "Move Emulator panel",
  });
  await emulatorTitle.focus();
  await emulatorTitle.press("Shift+ArrowUp");
  const divider = page.getByRole("separator", {
    name: /Resize docked panel Emulator/,
  });
  const originalHeight = (await emulator.boundingBox())!.height;
  await divider.focus();
  await divider.press("Shift+ArrowDown");
  const resizedHeight = (await emulator.boundingBox())!.height;
  expect(resizedHeight).toBeGreaterThan(originalHeight);

  await page.keyboard.press("Control+Shift+F8");
  const errors = page.getByRole("region", { name: "Errors" });
  await expect(errors).toBeVisible();
  await errors.getByRole("button", { name: "Move Errors panel" }).focus();
  await page.keyboard.press("Shift+ArrowUp");
  await expect(errors).toBeVisible();
  await expect(emulator).toBeHidden();

  await expect
    .poll(() =>
      page.evaluate(() => {
        const state = JSON.parse(localStorage.getItem("tinyc8-workspace")!) as {
          visible: { emulator: boolean; errors: boolean };
          locations: { emulator: string; errors: string };
          dockSizes: { top: number };
          activeTabs: { top: string };
        };
        return state;
      }),
    )
    .toMatchObject({
      visible: { emulator: true, errors: true },
      locations: { emulator: "top", errors: "top" },
      activeTabs: { top: "errors" },
    });

  await page.reload();
  const restoredEmulator = page.getByRole("region", { name: "Emulator" });
  const restoredErrors = page.getByRole("region", { name: "Errors" });
  await expect(restoredErrors).toBeVisible();
  await expect(restoredEmulator).toBeHidden();
  await expect(
    page.getByRole("separator", { name: /Resize docked panel Emulator/ }),
  ).toBeVisible();
  expect((await restoredErrors.boundingBox())!.height).toBeCloseTo(
    resizedHeight,
    0,
  );

  await restoredErrors.getByRole("button", { name: "Close errors" }).click();
  await page.reload();
  await expect(page.getByRole("region", { name: "Errors" })).toBeHidden();
  await expect(page.getByRole("region", { name: "Emulator" })).toBeVisible();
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
