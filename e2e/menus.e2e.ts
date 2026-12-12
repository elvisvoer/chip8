import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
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

test("dialogs stay within the viewport and scroll their content", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 240 });
  await page.keyboard.press("Control+Shift+Comma");

  const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("overflow", "hidden");
  await expect(dialog).toHaveCSS("width", "640px");
  await expect(dialog).toHaveCSS("max-height", "192px");

  const body = dialog.locator(".dialog-body");
  await expect(body).toHaveCSS("overflow-y", "auto");
  const contentGap = await body.evaluate((element: HTMLElement) => {
    const list = element.querySelector("dl")!;
    return (
      element.getBoundingClientRect().left +
      element.clientLeft +
      element.clientWidth -
      list.getBoundingClientRect().right
    );
  });
  expect(contentGap).toBeGreaterThanOrEqual(16);
  await expect(dialog.locator(".dialog-header")).toBeVisible();
  await expect(dialog.locator(".dialog-footer")).toBeVisible();

  const dimensions = await dialog.evaluate((element: HTMLDialogElement) => ({
    clientHeight: element.querySelector(".dialog-body")!.clientHeight,
    scrollHeight: element.querySelector(".dialog-body")!.scrollHeight,
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);

  const headerBefore = await dialog.locator(".dialog-header").boundingBox();
  const footerBefore = await dialog.locator(".dialog-footer").boundingBox();
  await body.evaluate((element: HTMLElement) => {
    element.scrollTop = element.scrollHeight;
  });
  expect(await body.evaluate((element: HTMLElement) => element.scrollTop)).toBeGreaterThan(0);
  expect(await dialog.locator(".dialog-header").boundingBox()).toEqual(headerBefore);
  expect(await dialog.locator(".dialog-footer").boundingBox()).toEqual(footerBefore);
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
