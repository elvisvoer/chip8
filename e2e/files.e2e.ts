import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

async function openExample(page: Page, name: string) {
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await dialog.getByRole("button", { name: "Up" }).click();
  await dialog.getByRole("option", { name: /^chip8/ }).click();
  await expect(dialog.getByText("/chip8", { exact: true })).toBeVisible();
  await dialog.getByRole("option", { name: new RegExp(`^${name}`) }).click();
  await dialog.getByRole("button", { name: "Open", exact: true }).click();
}

async function saveUntitledFile(
  page: Page,
  name: string,
  defaultName?: string,
) {
  page.once("dialog", (dialog) => {
    if (defaultName) {
      expect(dialog.defaultValue()).toBe(defaultName);
    }
    return dialog.accept(name);
  });
  await page.keyboard.press("Control+S");
  await expect(page.getByRole("status")).toContainText("File saved");
}

test("creates, saves, and opens files after reload", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const newFile = page.getByRole("menuitem", { name: /^New file/ });
  await expect(newFile).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Alt+Shift+N Meta+Alt+Shift+N",
  );
  await newFile.click();
  await expect(status).toContainText("File created");
  await expect(status).toContainText("untitled (1)");
  await page.keyboard.press("Control+Shift+S");
  const saveAsDialog = page.getByRole("dialog", { name: "Save as" });
  await expect(
    saveAsDialog.getByRole("textbox", { name: "File name:" }),
  ).toHaveValue("untitled (1).tc8");
  await saveAsDialog.getByRole("button", { name: "Cancel" }).click();
  await page.keyboard.press("Control+Alt+Shift+O");
  const emptyPicker = page.getByRole("dialog", { name: "Open file" });
  await expect(emptyPicker).toContainText("This folder is empty.");
  await emptyPicker.getByRole("button", { name: "Cancel" }).click();

  await editor.fill("clear();");
  await expect(status).toContainText("untitled (1) *");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const save = page.getByRole("menuitem", { name: /^Save Ctrl/ });
  await expect(save).toHaveAttribute("aria-keyshortcuts", "Control+S Meta+S");
  page.once("dialog", (dialog) => {
    expect(dialog.defaultValue()).toBe("untitled (1).tc8");
    return dialog.accept("program.tc8");
  });
  await save.click();
  await expect(status).toContainText("File saved");
  await expect(status).not.toContainText("*");
  await expect(editor).toBeFocused();

  await editor.fill("V0 = 0x01;");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  const files = dialog.getByRole("listbox", { name: "Folder contents" });
  const file = files.getByRole("option", { name: /program\.tc8/ });
  await expect(file).toBeVisible();
  page.once("dialog", (confirmation) => confirmation.accept());
  await file.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("clear();");
  await expect(editor).toBeFocused();

  await page.reload();
  await expect(editor).toHaveValue("");
  await page.keyboard.press("Control+Alt+Shift+O");
  const reloadedDialog = page.getByRole("dialog", { name: "Open file" });
  await reloadedDialog.getByRole("option", { name: /program\.tc8/ }).dblclick();
  await expect(editor).toHaveValue("clear();");
});

test("the open dialog handles an empty file list without discarding edits", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("unsaved changes");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await expect(dialog).toContainText("This folder is empty.");
  await expect(dialog.getByRole("button", { name: "Open" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("unsaved changes");
  await expect(editor).toBeFocused();
  await page.getByRole("button", { name: "File", exact: true }).click();
  await page.getByRole("menuitem", { name: /^Open file/ }).click();
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("unsaved changes");
  await expect(editor).toBeFocused();
});

test("menu shortcuts remain blocked while the file picker is open", async ({
  page,
}) => {
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Control+Shift+F7");
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status")).toContainText("No file open");
  await expect(page.locator("#emulator-panel")).toBeHidden();
  await page.keyboard.press("Control+Shift+F7");
  await expect(page.locator("#emulator-panel")).toBeVisible();
});

test("navigates folders and selects files with the keyboard", async ({
  page,
}) => {
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await expect(dialog.getByRole("navigation")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Up" }).click();
  await expect(dialog.getByText("/", { exact: true })).toBeVisible();
  await expect(dialog.getByRole("option", { name: /^examples/ })).toHaveCount(
    0,
  );
  await dialog.getByRole("option", { name: /^chip8/ }).focus();
  await page.keyboard.press("Enter");
  await expect(
    dialog.getByRole("option", { name: /^br8kout\.tc8/ }),
  ).toBeFocused();
  await expect(dialog.getByText("/chip8", { exact: true })).toBeVisible();
  const first = dialog.getByRole("option", { name: /^br8kout\.tc8/ });
  const second = dialog.getByRole("option", { name: /^chip8-picture\.tc8/ });
  await first.focus();
  await page.keyboard.press("ArrowDown");
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute("aria-selected", "true");
  await expect(dialog.locator(".selected-file")).toContainText(
    "chip8-picture.tc8",
  );
  await page.keyboard.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(
    page.getByRole("textbox", { name: "TinyC8 source editor" }),
  ).toHaveValue(/pictureData/);
});

test("retries a failed CHIP-8 volume while keeping home accessible", async ({
  page,
}) => {
  let blocked = true;
  await page.route("**/pong.tc8", (route) =>
    blocked
      ? route.fulfill({ status: 503, body: "Unavailable" })
      : route.continue(),
  );
  await page.reload();
  await expect(page.getByRole("status")).toContainText("File operation failed");
  await expect(page.getByRole("status")).toContainText(
    "Could not fetch static asset",
  );
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await expect(dialog.getByText("/home", { exact: true })).toBeVisible();
  await expect(dialog).toContainText("This folder is empty.");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  blocked = false;
  await page.keyboard.press("Control+Alt+Shift+O");
  await expect(page.getByRole("status")).not.toContainText(
    "File operation failed",
  );
  await dialog.getByRole("button", { name: "Up" }).click();
  await dialog.getByRole("option", { name: /^chip8/ }).click();
  await dialog.getByRole("option", { name: /^pong\.tc8/ }).dblclick();
  await expect(
    page.getByRole("textbox", { name: "TinyC8 source editor" }),
  ).not.toBeEmpty();
});

test("keeps folder navigation usable on a narrow screen", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await dialog.getByRole("button", { name: "Up" }).click();
  await dialog.getByRole("option", { name: /^chip8/ }).click();
  await dialog.getByRole("option", { name: /^pong\.tc8/ }).click();
  await dialog.getByRole("button", { name: "Open", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status")).toContainText("/chip8/pong.tc8");
});

test("opening a saved file confirms before discarding changes", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  for (const [index, [name, contents]] of [
    ["first.tc8", "clear();"],
    ["second.tc8", "V0 = 0x01;"],
  ].entries()) {
    await page.keyboard.press("Control+Alt+Shift+N");
    await expect(status).toContainText("File created");
    await expect(status).toContainText(`untitled (${index + 1})`);
    await editor.fill(contents);
    await saveUntitledFile(page, name, `untitled (${index + 1}).tc8`);
    await expect(status).toContainText("File saved");
  }

  await editor.fill("unsaved changes");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  const files = dialog.getByRole("listbox", { name: "Folder contents" });
  await expect(files.getByRole("option")).toHaveCount(2);
  await files.getByRole("option", { name: /first\.tc8/ }).click();
  page.once("dialog", (confirmation) => confirmation.dismiss());
  await dialog.getByRole("button", { name: "Open", exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(editor).toHaveValue("unsaved changes");

  page.once("dialog", (confirmation) => confirmation.accept());
  await dialog.getByRole("button", { name: "Open", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("clear();");
  await expect(status).toContainText("first.tc8");
  await editor.fill("V1 = 0x02;");
  await editor.press("Control+S");
  await expect(status).toContainText("File saved");

  await page.keyboard.press("Control+Alt+Shift+O");
  await page
    .getByRole("listbox", { name: "Folder contents" })
    .getByRole("option", { name: /first\.tc8/ })
    .click();
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("V1 = 0x02;");

  await page.keyboard.press("Control+Alt+Shift+O");
  await page
    .getByRole("listbox", { name: "Folder contents" })
    .getByRole("option", { name: /second\.tc8/ })
    .click();
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(editor).toHaveValue("V0 = 0x01;");
});

test("browses the root while new files stay in the storage folder", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await expect(dialog.getByText("/home")).toBeVisible();
  await dialog.getByRole("button", { name: "Up" }).click();
  await expect(dialog.getByText("/", { exact: true })).toBeVisible();
  await dialog.getByRole("option", { name: /home/ }).click();
  await expect(dialog.getByText("/home")).toBeVisible();

  page.once("dialog", (prompt) => prompt.accept("nested"));
  await dialog.getByRole("button", { name: "New folder" }).click();
  await expect(status).toContainText("Folder created");

  await dialog.getByRole("option", { name: /nested/ }).click();
  await expect(dialog.getByText("/home/nested")).toBeVisible();
  await dialog.getByRole("button", { name: "Up" }).click();
  await expect(dialog.getByText("/home")).toBeVisible();
  await dialog.getByRole("option", { name: /nested/ }).click();
  await expect(dialog.getByText("/home/nested")).toBeVisible();
  await dialog.getByRole("button", { name: "Cancel" }).click();

  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("untitled (1)");
  await editor.fill("clear();");
  await saveUntitledFile(page, "nested-program.tc8", "untitled (1).tc8");

  await page.keyboard.press("Control+Alt+Shift+O");
  await expect(dialog).toContainText("This folder is empty.");
  await dialog.getByRole("button", { name: "Up" }).click();
  await expect(
    dialog.getByRole("option", { name: /nested-program\.tc8/ }),
  ).toBeVisible();
  await dialog
    .getByRole("option", { name: /nested-program\.tc8/ })
    .press("Enter");
  await expect(editor).toHaveValue("clear();");
});

test("confirms before discarding edits or replacing an existing file", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("File created");
  await editor.fill("clear();");
  await saveUntitledFile(page, "existing.tc8");
  await expect(status).toContainText("File saved");

  const replacementDismissed = new Promise<void>((resolve) => {
    page.once("dialog", (dialog) => {
      page.once("dialog", async (replacement) => {
        await replacement.dismiss();
        resolve();
      });
      return dialog.accept("existing.tc8");
    });
  });
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("untitled (2)");
  await editor.fill("replacement content");
  await page.keyboard.press("Control+S");
  await replacementDismissed;
  await page.getByRole("button", { name: "File", exact: true }).click();
  await expect(
    page.getByRole("menuitem", { name: /^Save Ctrl/ }),
  ).toBeEnabled();
  await page.keyboard.press("Escape");
  await expect(editor).toHaveValue("replacement content");

  page.once("dialog", (dialog) => {
    page.once("dialog", (replacement) => replacement.accept());
    expect(dialog.defaultValue()).toBe("untitled (2).tc8");
    return dialog.accept("existing.tc8");
  });
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("File saved");

  await editor.fill("unsaved changes");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(editor).toHaveValue("unsaved changes");
  expect(
    await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(true);

  page.once("dialog", (dialog) => dialog.dismiss());
  await openExample(page, "chip8-picture.tc8");
  await expect(editor).toHaveValue("unsaved changes");
  await page.keyboard.press("Escape");

  page.once("dialog", (dialog) => dialog.accept());
  await openExample(page, "chip8-picture.tc8");
  await expect(editor).toHaveValue(/pictureData/);
});

test("reports an error when saving an opened read-only example", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await dialog.getByRole("button", { name: "Up" }).click();
  await dialog.getByRole("option", { name: /^chip8/ }).click();
  await dialog.getByRole("option", { name: /^pong\.tc8/ }).dblclick();
  await expect(dialog).toBeHidden();
  await expect(status).toContainText("/chip8/pong.tc8");
  await expect(editor).toBeFocused();
  const example = await editor.inputValue();
  expect(example.length).toBeGreaterThan(0);

  await editor.fill(`${example}\n// my changes`);
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("File operation failed");
  await expect(status).toContainText("EROFS");
  await expect(status).toContainText("/chip8/pong.tc8");
  await expect(status).toContainText("*");
  await expect(editor).toHaveValue(`${example}\n// my changes`);

  await page.keyboard.press("Control+Alt+Shift+O");
  await expect(dialog.getByText("/chip8", { exact: true })).toBeVisible();
  await dialog.getByRole("button", { name: "Up" }).click();
  await dialog.getByRole("option", { name: /^home/ }).click();
  await expect(dialog).toContainText("This folder is empty.");
  await dialog.getByRole("button", { name: "Up" }).click();
  await dialog.getByRole("option", { name: /^chip8/ }).click();
  await dialog.getByRole("option", { name: /^pong\.tc8/ }).click();
  page.once("dialog", (confirmation) => confirmation.accept());
  await dialog.getByRole("button", { name: "Open", exact: true }).click();
  await expect(editor).toHaveValue(example);
});

test("saves an example as a copy in a chosen folder", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await openExample(page, "pong.tc8");
  const original = await editor.inputValue();
  await editor.fill(`${original}\n// copy`);

  await page.getByRole("button", { name: "File", exact: true }).click();
  const saveAsItem = page.getByRole("menuitem", { name: /^Save as/ });
  await expect(saveAsItem).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Shift+S Meta+Shift+S",
  );
  await saveAsItem.click();
  const dialog = page.getByRole("dialog", { name: "Save as" });
  await expect(dialog.getByText("/home", { exact: true })).toBeVisible();
  const filename = dialog.getByRole("textbox", { name: "File name:" });
  await expect(filename).toHaveValue("pong.tc8");
  await filename.fill("../invalid.tc8");
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog.getByRole("alert")).toContainText("valid filename");
  await page.keyboard.press("Escape");
  await expect(status).toContainText("/chip8/pong.tc8 *");

  await page.keyboard.press("Control+Shift+S");
  await expect(dialog.getByText("/home", { exact: true })).toBeVisible();
  page.once("dialog", (prompt) => prompt.accept("copies"));
  await dialog.getByRole("button", { name: "New folder" }).click();
  await dialog.getByRole("option", { name: /^copies/ }).click();
  await filename.fill("copy.tc8");
  await filename.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(editor).toBeFocused();
  await expect(status).toContainText("copies/copy.tc8");
  await expect(status).not.toContainText("*");

  await editor.fill("changed copy");
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("File saved");
  await page.reload();
  await openExample(page, "pong.tc8");
  await expect(editor).toHaveValue(original);
  await page.keyboard.press("Control+Alt+Shift+O");
  const openDialog = page.getByRole("dialog", { name: "Open file" });
  await openDialog.getByRole("button", { name: "Up" }).click();
  await openDialog.getByRole("option", { name: /^home/ }).click();
  await openDialog.getByRole("option", { name: /^copies/ }).click();
  await openDialog.getByRole("option", { name: /^copy\.tc8/ }).dblclick();
  await expect(editor).toHaveValue("changed copy");
});

test("save as confirms replacement and preserves the original on cancellation", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.keyboard.press("Control+Alt+Shift+N");
  await editor.fill("original");
  await saveUntitledFile(page, "original.tc8");
  await page.keyboard.press("Control+Alt+Shift+N");
  await editor.fill("destination");
  await saveUntitledFile(page, "destination.tc8");

  await page.keyboard.press("Control+Shift+S");
  const dialog = page.getByRole("dialog", { name: "Save as" });
  await dialog.getByRole("option", { name: /^original\.tc8/ }).click();
  const dismissed = new Promise<void>((resolve) => {
    page.once("dialog", async (confirmation) => {
      await confirmation.dismiss();
      resolve();
    });
  });
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await dismissed;
  await expect(
    dialog.getByRole("button", { name: "Save", exact: true }),
  ).toBeEnabled();
  await expect(dialog).toBeVisible();
  await expect(status).toContainText("destination.tc8");
  page.once("dialog", (confirmation) => confirmation.accept());
  await dialog.getByRole("button", { name: "Save", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(status).toContainText("original.tc8");
  await page.keyboard.press("Control+Alt+Shift+O");
  await page.getByRole("option", { name: /^original\.tc8/ }).dblclick();
  await expect(editor).toHaveValue("destination");
});

test("reports invalid filenames", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("Create a file before saving.");
  await page.keyboard.press("Control+Alt+Shift+N");
  await editor.fill("unsaved content");
  page.once("dialog", (dialog) => dialog.accept("../invalid.tc8"));
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("Enter a valid filename");
  await expect(editor).toHaveValue("unsaved content");
});

test("shares saved files between tabs", async ({ page, context }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const otherPage = await context.newPage();
  await otherPage.goto("./");
  await page.keyboard.press("Control+Alt+Shift+N");
  await editor.fill("clear();");
  await saveUntitledFile(page, "only-here.tc8");

  await otherPage.keyboard.press("Control+Alt+Shift+O");
  const dialog = otherPage.getByRole("dialog", { name: "Open file" });
  await dialog.getByRole("option", { name: /only-here\.tc8/ }).dblclick();
  await expect(
    otherPage.getByRole("textbox", { name: "TinyC8 source editor" }),
  ).toHaveValue("clear();");
});

test("reports IndexedDB initialization failures instead of saving in memory", async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, "indexedDB", { value: undefined });
  });
  await page.reload();
  await expect(page.getByRole("status")).toContainText("File operation failed");
  await page.keyboard.press("Control+Alt+Shift+N");
  await page
    .getByRole("textbox", { name: "TinyC8 source editor" })
    .fill("clear();");
  page.once("dialog", (dialog) => dialog.accept("program.tc8"));
  await page.keyboard.press("Control+S");
  await expect(page.getByRole("status")).toContainText("File operation failed");
  await expect(page.getByRole("status")).toContainText("*");
});
