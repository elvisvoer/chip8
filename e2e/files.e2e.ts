import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("creates, saves, and opens files for the lifetime of the page", async ({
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

  await editor.fill("clear();");
  await expect(status).toContainText("program.tc8 *");
  await page.getByRole("button", { name: "File", exact: true }).click();
  const save = page.getByRole("menuitem", { name: /^Save/ });
  await expect(save).toHaveAttribute("aria-keyshortcuts", "Control+S Meta+S");
  await save.click();
  await expect(status).toContainText("File saved");
  await expect(status).not.toContainText("*");
  await expect(editor).toBeFocused();

  await editor.fill("V0 = 0x01;");
  await page.keyboard.press("Control+Alt+Shift+O");
  const dialog = page.getByRole("dialog", { name: "Open file" });
  const files = dialog.getByRole("listbox", { name: "Saved files" });
  await expect(files.locator("option")).toHaveText(["program.tc8"]);
  page.once("dialog", (confirmation) => confirmation.accept());
  await files.press("Enter");
  await expect(dialog).toBeHidden();
  await expect(editor).toHaveValue("clear();");
  await expect(editor).toBeFocused();

  await page.reload();
  await expect(editor).toHaveValue("");
  await page.keyboard.press("Control+Alt+Shift+O");
  await expect(page.getByRole("dialog", { name: "Open file" })).toContainText(
    "No saved files.",
  );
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

  await page.keyboard.press("Control+Alt+Shift+O");
  await page
    .getByRole("listbox", { name: "Saved files" })
    .selectOption("second.tc8");
  await page.getByRole("button", { name: "Open", exact: true }).click();
  await expect(editor).toHaveValue("V0 = 0x01;");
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

  page.once("dialog", (dialog) => {
    page.once("dialog", (replacement) => replacement.accept());
    return dialog.accept("existing.tc8");
  });
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(editor).toHaveValue("");
  await expect(status).toContainText("File created");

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
  await page.keyboard.press("Control+Alt+2");
  await expect(editor).toHaveValue("unsaved changes");

  page.once("dialog", (dialog) => dialog.accept());
  await page.keyboard.press("Control+Alt+2");
  await expect(editor).toHaveValue(/pictureData/);
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("Create a file before saving.");
});

test("reports invalid filenames", async ({ page }) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const status = page.getByRole("status");
  await page.keyboard.press("Control+S");
  await expect(status).toContainText("Create a file before saving.");
  page.once("dialog", (dialog) => dialog.accept("../invalid.tc8"));
  await page.keyboard.press("Control+Alt+Shift+N");
  await expect(status).toContainText("Enter a valid filename");
  await expect(editor).toHaveValue("");
});

test("keeps in-memory files isolated between tabs", async ({
  page,
  context,
}) => {
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  page.once("dialog", (dialog) => dialog.accept("only-here.tc8"));
  await page.keyboard.press("Control+Alt+Shift+N");
  await editor.fill("clear();");
  await editor.press("Control+S");

  const otherPage = await context.newPage();
  await otherPage.goto("./");
  await otherPage.keyboard.press("Control+Alt+Shift+O");
  await expect(
    otherPage.getByRole("dialog", { name: "Open file" }),
  ).toContainText("No saved files.");
});
