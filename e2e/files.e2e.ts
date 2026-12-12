import { expect, test, type Page } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

async function fileContents(page: Page, name: string) {
  return page.evaluate(async (filename) => {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle("tinyc8");
    const handle = await directory.getFileHandle(filename);
    return (await handle.getFile()).text();
  }, name);
}

test("creates a browser file and saves edits only on request", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const newFile = page.getByRole("menuitem", { name: /^New file/ });
  await expect(newFile).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Alt+Shift+N Meta+Alt+Shift+N",
  );
  page.once("dialog", (dialog) => dialog.accept("program.tc8"));
  await newFile.click();
  await expect(status).toContainText("File created");
  await expect(status).toContainText("program.tc8");
  expect(await fileContents(page, "program.tc8")).toBe("");

  await editor.fill("clear();");
  await expect(status).toContainText("program.tc8 *");
  expect(await fileContents(page, "program.tc8")).toBe("");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const save = page.getByRole("menuitem", { name: /^Save/ });
  await expect(save).toHaveAttribute("aria-keyshortcuts", "Control+S Meta+S");
  await save.click();
  await expect(status).toContainText("File saved");
  await expect(status).not.toContainText("*");
  await expect(editor).toBeFocused();
  expect(await fileContents(page, "program.tc8")).toBe("clear();");

  await editor.fill("V0 = 0x01;");
  await editor.press("Control+S");
  await expect(status).toContainText("File saved");
  expect(await fileContents(page, "program.tc8")).toBe("V0 = 0x01;");
  await page.reload();
  await expect(editor).toHaveValue("");
  expect(await fileContents(page, "program.tc8")).toBe("V0 = 0x01;");

  await page.getByRole("button", { name: "File", exact: true }).click();
  const openFile = page.getByRole("menuitem", { name: /^Open file/ });
  await expect(openFile).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Alt+Shift+O Meta+Alt+Shift+O",
  );
  await openFile.click();
  const dialog = page.getByRole("dialog", { name: "Open file" });
  const files = dialog.getByRole("listbox", { name: "Saved files" });
  await expect(files).toBeFocused();
  await expect(files.locator("option")).toHaveText(["program.tc8"]);
  await files.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("V0 = 0x01;");
  await expect(status).toContainText("program.tc8");
  await expect(editor).toBeFocused();

  await editor.fill("clear();");
  await editor.press("Control+S");
  await expect(status).toContainText("File saved");
  expect(await fileContents(page, "program.tc8")).toBe("clear();");
});

test("the open dialog handles an empty file list without discarding edits", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("unsaved changes");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await expect(dialog).toContainText("No saved files.");
  await expect(
    dialog.getByRole("button", { name: "Open", exact: true }),
  ).toHaveCount(0);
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

test("opening a saved file confirms before discarding changes", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  for (const [name, contents] of [
    ["first.tc8", "clear();"],
    ["second.tc8", "V0 = 0x01;"],
  ] as const) {
    page.once("dialog", (dialog) => dialog.accept(name));
    await page.keyboard.press("Control+Alt+Shift+N");
    await expect(status).toContainText("File created");
    await editor.fill(contents);
    await editor.press("Control+S");
    await expect(status).toContainText("File saved");
  }

  await editor.fill("unsaved changes");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  const files = dialog.getByRole("listbox", { name: "Saved files" });
  await expect(files.locator("option")).toHaveText(["first.tc8", "second.tc8"]);
  await files.selectOption("first.tc8");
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
  expect(await fileContents(page, "first.tc8")).toBe("V1 = 0x02;");
  expect(await fileContents(page, "second.tc8")).toBe("V0 = 0x01;");
});

test("reports a removed file without losing the current editor contents", async ({
  page,
}) => {
  page.once("dialog", (dialog) => dialog.accept("removed.tc8"));
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(page.getByRole("status")).toContainText("File created");
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("unsaved changes");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  await expect(
    dialog.getByRole("listbox", { name: "Saved files" }),
  ).toBeVisible();
  await page.evaluate(async () => {
    const root = await navigator.storage.getDirectory();
    const directory = await root.getDirectoryHandle("tinyc8");
    await directory.removeEntry("removed.tc8");
  });
  page.once("dialog", (confirmation) => confirmation.accept());
  await dialog.getByRole("button", { name: "Open", exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole("status")).toContainText("File operation failed");
  await expect(editor).toHaveValue("unsaved changes");
});

test("confirms before discarding edits or replacing an existing file", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  page.once("dialog", (dialog) => dialog.accept("existing.tc8"));
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("File created");
  await editor.fill("clear();");
  await editor.press("Control+S");
  await expect(status).toContainText("File saved");

  page.once("dialog", (dialog) => {
    page.once("dialog", (replacement) => replacement.dismiss());
    return dialog.accept("existing.tc8");
  });
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(editor).toHaveValue("clear();");
  expect(await fileContents(page, "existing.tc8")).toBe("clear();");

  page.once("dialog", (dialog) => {
    page.once("dialog", (replacement) => replacement.accept());
    return dialog.accept("existing.tc8");
  });
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(editor).toHaveValue("");
  await expect(status).toContainText("File created");
  expect(await fileContents(page, "existing.tc8")).toBe("");

  await editor.fill("unsaved changes");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(editor).toHaveValue("unsaved changes");
  expect(await fileContents(page, "existing.tc8")).toBe("");
  expect(
    await page.evaluate(() => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    }),
  ).toBe(true);

  page.once("dialog", (dialog) => dialog.dismiss());
  await page.keyboard.press("Control+Alt+2");
  await expect(editor).toHaveValue("unsaved changes");

  page.once("dialog", (dialog) => dialog.accept());
  await page.keyboard.press("Control+Alt+2");
  await expect(editor).toHaveValue(/pictureData/);
  expect(await fileContents(page, "existing.tc8")).toBe("");
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("Create a file before saving.");
});

test("reports invalid filenames and unavailable browser storage", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("Create a file before saving.");
  page.once("dialog", (dialog) => dialog.accept("../invalid.tc8"));
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("Enter a valid filename");
  await expect(editor).toHaveValue("");

  await page.evaluate(() => {
    Object.defineProperty(navigator.storage, "getDirectory", {
      configurable: true,
      value: undefined,
    });
  });
  page.once("dialog", (dialog) => dialog.accept("unavailable.tc8"));
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("Browser file storage is unavailable.");
  await expect(editor).toHaveValue("");
  await page.keyboard.press("Control+Alt+Shift+O");
  await expect(status).toContainText("Browser file storage is unavailable.");
  await expect(page.getByRole("dialog", { name: "Open file" })).toBeHidden();
});

test("keeps edits and the previous file contents when saving fails", async ({
  page,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  page.once("dialog", (dialog) => dialog.accept("save-error.tc8"));
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("File created");
  await editor.fill("unsaved changes");
  await page.evaluate(() => {
    FileSystemFileHandle.prototype.createWritable = () => {
      throw new Error("Write blocked");
    };
  });
  await editor.press("Control+S");
  await expect(status).toContainText("File operation failed: Write blocked");
  await expect(status).toContainText("save-error.tc8 *");
  await expect(editor).toHaveValue("unsaved changes");
  expect(await fileContents(page, "save-error.tc8")).toBe("");
});

test("concurrent creation asks before replacing a file", async ({
  page,
  context,
}) => {
  const otherPage = await context.newPage();
  await otherPage.goto("./");
  let replacementPrompts = 0;
  for (const tab of [page, otherPage]) {
    tab.on("dialog", async (dialog) => {
      if (dialog.type() === "prompt") {
        await dialog.accept("shared.tc8");
      } else {
        replacementPrompts += 1;
        await dialog.dismiss();
      }
    });
  }

  await Promise.all([
    page.keyboard.press("Control+Alt+Shift+N"),
    otherPage.keyboard.press("Control+Alt+Shift+N"),
  ]);
  await expect.poll(() => replacementPrompts).toBe(1);
  expect(await fileContents(page, "shared.tc8")).toBe("");
  await expect
    .poll(async () => {
      const statuses = await Promise.all(
        [page, otherPage].map((tab) => tab.getByRole("status").innerText()),
      );
      return statuses.filter((text) => text.includes("File created")).length;
    })
    .toBe(1);
});
