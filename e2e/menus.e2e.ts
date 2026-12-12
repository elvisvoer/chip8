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
  page.once("dialog", (dialog) => dialog.accept());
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
  await expect(
    page.getByRole("menuitem", { name: /^Fișier nou/ }),
  ).toBeVisible();
  await expect(
    page.getByRole("menuitem", { name: /^Deschide fișier/ }),
  ).toBeVisible();
  await expect(page.getByRole("menuitem", { name: /^Salvează/ })).toBeVisible();
  await page.keyboard.press("Escape");
  await page
    .getByRole("textbox", { name: "Editor sursă TinyC8" })
    .fill("clear();");
  await page.getByRole("button", { name: "Rulează", exact: true }).click();
  await page.getByRole("menuitem", { name: /Compilează în asm Chip8/ }).click();
  await expect(
    page.getByRole("region", { name: "Cod de asamblare" }),
  ).toContainText("CLEAR");
  await page.keyboard.press("Control+Shift+Comma");
  const shortcuts = page.getByRole("dialog", { name: "Comenzi rapide" });
  const compileShortcut = shortcuts.locator("dl > div").filter({
    has: page.getByText("Compilează în asm Chip8", { exact: true }),
  });
  await expect(compileShortcut.locator("kbd")).toHaveText("Ctrl/Cmd+Shift+F9");
  await page.keyboard.press("Escape");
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

test("help lists each menu shortcut and opens by menu and keyboard", async ({
  page,
}) => {
  const menuShortcuts: { label: string; keys: string }[] = [];
  await test.step("Collect accessible shortcuts from each menu", async () => {
    for (const menuName of ["File", "Edit", "Run", "View", "Help"]) {
      await page.getByRole("button", { name: menuName, exact: true }).click();
      const renderedMenuItems = page.locator(
        '[role="menuitem"], [role="menuitemcheckbox"]',
      );
      if (menuName === "Run") {
        await expect(renderedMenuItems.locator("span")).toHaveText([
          "Run",
          "Run in a new tab",
          "Compile to Chip8 asm",
        ]);
      } else if (menuName === "View") {
        await expect(renderedMenuItems.locator("span")).toHaveText([
          "Emulator",
          "Errors",
          "Assembly",
        ]);
      }
      for (let index = 0; index < (await renderedMenuItems.count()); index++) {
        const menuItem = renderedMenuItems.nth(index);
        await expect(menuItem).toHaveAttribute(
          "aria-keyshortcuts",
          /Control\+.*Meta\+/,
        );
        menuShortcuts.push({
          label: await menuItem.locator("span").innerText(),
          keys: await menuItem.locator("kbd").innerText(),
        });
      }
      if (menuName !== "Help") {
        await page.keyboard.press("Escape");
      }
    }
  });

  await page.getByRole("menuitem", { name: /Keyboard Shortcuts/ }).click();
  const shortcutsDialog = page.getByRole("dialog", {
    name: "Keyboard Shortcuts",
  });
  await expect(shortcutsDialog).toBeVisible();
  await test.step("Compare menu shortcuts with the help dialog", async () => {
    for (const { label, keys } of menuShortcuts) {
      const shortcutRow = shortcutsDialog
        .locator("dl > div")
        .filter({ has: page.getByText(label, { exact: true }) });
      await expect(shortcutRow.locator("kbd")).toHaveText(keys);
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
      const shortcutRow = shortcutsDialog
        .locator("dl > div")
        .filter({ has: page.getByText(label, { exact: true }) });
      await expect(shortcutRow.locator("kbd")).toHaveText(keys);
    }
    await expect(shortcutsDialog).toContainText("Esc");
  });
  await page.keyboard.press("Escape");
  await expect(shortcutsDialog).toBeHidden();
  await page.keyboard.press("Control+Shift+Comma");
  await expect(shortcutsDialog).toBeVisible();
  await shortcutsDialog.getByRole("button", { name: "Close" }).click();
  await page.keyboard.press("Control+Shift+Period");
  await expect(page.getByRole("dialog", { name: "TinyC8 IDE" })).toBeVisible();
});
