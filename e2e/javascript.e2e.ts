import { expect, test } from "@playwright/test";

test("highlights JavaScript safely and switches back to plain text", async ({
  page,
}) => {
  await page.goto("./");
  await page.keyboard.press("Control+Alt+Shift+N");
  await page.evaluate(() => {
    document.documentElement.style.setProperty(
      "--theme-syntax-keyword",
      "rgb(11, 22, 33)",
    );
    document.documentElement.style.setProperty(
      "--theme-syntax-string",
      "rgb(44, 55, 66)",
    );
  });
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  const source = 'const value = 42;\nconsole.log("hello"); // <img src=x>';
  await editor.fill(source);
  page.once("dialog", (dialog) => dialog.accept("highlight.JS"));
  await editor.press("Control+S");
  const jsEditor = page.getByRole("textbox", {
    name: "JavaScript source editor",
  });
  await expect(jsEditor).toHaveValue(source);
  const code = page.locator("#highlighted-code");
  await expect(code).toHaveText(source);
  await expect(code.locator(".syntax-keyword")).toHaveText("const");
  await expect(code.locator(".syntax-number")).toHaveText("42");
  await expect(code.locator(".syntax-string")).toHaveText('"hello"');
  await expect(code.locator(".syntax-keyword")).toHaveCSS(
    "color",
    "rgb(11, 22, 33)",
  );
  await expect(code.locator(".syntax-string")).toHaveCSS(
    "color",
    "rgb(44, 55, 66)",
  );
  await expect(code.locator(".syntax-comment")).toHaveText("// <img src=x>");
  await expect(code.locator("img")).toHaveCount(0);

  await jsEditor.fill("let updated = `value ${42}`;");
  await expect(code.locator(".syntax-keyword")).toHaveText("let");
  await expect(code.locator(".syntax-number")).toHaveText("42");
  await jsEditor.press("Control+Shift+S");
  const saveAs = page.getByRole("dialog", { name: "Save as" });
  await saveAs
    .getByRole("textbox", { name: "File name:" })
    .fill("highlight.txt");
  await saveAs.getByRole("button", { name: "Save", exact: true }).click();
  await expect(
    page.getByRole("textbox", { name: "Text source editor" }),
  ).toHaveValue("let updated = `value ${42}`;");
  await expect(code.locator("span")).toHaveCount(0);
});

test("runs JavaScript files in the console and restores CHIP-8 routing", async ({
  page,
}) => {
  await page.goto("./");
  await page.keyboard.press("Control+Alt+Shift+N");
  let editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill('console.log("hello", { answer: 42 });\n6 * 7');
  page.once("dialog", (dialog) => dialog.accept("example.JS"));
  await editor.press("Control+S");
  editor = page.getByRole("textbox", { name: "JavaScript source editor" });
  await expect(editor).toBeVisible();
  await editor.press("Control+Enter");
  const panel = page.getByRole("region", { name: "JS Console" });
  await expect(panel.locator(".console-output")).toHaveText(
    'hello {"answer":42}\n42',
  );
  await expect(page.locator("#emulator-panel")).toBeHidden();

  await page.keyboard.press("Control+Alt+Shift+J");
  await expect(panel).toBeHidden();
  await page.getByRole("button", { name: "View", exact: true }).click();
  const item = page.getByRole("menuitemcheckbox", { name: /JS Console/ });
  await expect(item).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Alt+Shift+J Meta+Alt+Shift+J",
  );
  await item.click();
  await expect(panel).toContainText("hello");

  await page.keyboard.press("Control+Alt+Shift+N");
  editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Close JS Console" }).click();
  await expect(panel).toBeHidden();
  await editor.fill("clear();");
  await editor.press("Control+Enter");
  await expect(page.getByLabel("CHIP-8 display")).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.keyboard.press("Control+Alt+Shift+O");
  await page.getByRole("option", { name: /example\.JS/ }).dblclick();
  editor = page.getByRole("textbox", { name: "JavaScript source editor" });
  await expect(editor).toHaveValue(/console\.log/);
  await page.getByRole("button", { name: "View", exact: true }).click();
  await item.click();
  await expect(panel).toContainText('hello {"answer":42}');
  await editor.press("Control+Enter");
  await expect(panel).toContainText('hello {"answer":42}');
});

test("reports asynchronous output and errors, and stops the previous run", async ({
  page,
}) => {
  await page.goto("./");
  await page.keyboard.press("Control+Alt+Shift+N");
  let editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill(
    'setTimeout(() => console.log("late"), 50); Promise.resolve(7)',
  );
  page.once("dialog", (dialog) => dialog.accept("async.js"));
  await editor.press("Control+S");
  editor = page.getByRole("textbox", { name: "JavaScript source editor" });
  await editor.press("Control+Enter");
  const panel = page.getByRole("region", { name: "JS Console" });
  await expect(panel).toContainText("7");
  await expect(panel).toContainText("late");
  await editor.fill('throw new Error("broken")');
  await editor.press("Control+Enter");
  await expect(panel).toContainText("Error: broken");
  await expect(panel).not.toContainText("late");
  await editor.fill('Promise.reject(new Error("rejected"))');
  await editor.press("Control+Enter");
  await expect(panel).toContainText("Error: rejected");
  await editor.fill("const =");
  await editor.press("Control+Enter");
  await expect(panel).toContainText("SyntaxError");
  await editor.fill('console.log("loop started"); while (true) {}');
  const workerCreated = page.waitForEvent("worker");
  await editor.press("Control+Enter");
  const runningWorker = await workerCreated;
  await expect(panel).toContainText("loop started");
  const workerClosed = runningWorker.waitForEvent("close");
  await editor.fill('console.warn("restarted"); 2 + 3');
  await editor.press("Control+Enter");
  await workerClosed;
  await expect(panel).toContainText("restarted");
  await expect(panel).toContainText("5");
});

test("selects the file plugin on save as and disables Run for unknown files", async ({
  page,
}) => {
  await page.goto("./");
  await page.keyboard.press("Control+Alt+Shift+N");
  const tinyEditor = page.getByRole("textbox", {
    name: "TinyC8 source editor",
  });
  await tinyEditor.fill("clear();");
  page.once("dialog", (dialog) => dialog.accept("notes.txt"));
  await tinyEditor.press("Control+S");

  const textEditor = page.getByRole("textbox", { name: "Text source editor" });
  await expect(textEditor).toBeVisible();
  await expect(page.locator("#highlighted-code span")).toHaveCount(0);
  await page.getByRole("button", { name: "Run", exact: true }).click();
  const run = page.getByRole("menuitem", { name: /^Run Ctrl/ });
  await expect(run).toBeDisabled();
  await expect(page.locator("#run-menu [role=menuitem] span")).toHaveText([
    "Run",
  ]);
  await page.keyboard.press("Escape");
  await textEditor.press("Control+Enter");
  await textEditor.press("Control+Shift+F9");
  await expect(page.locator("#emulator-panel")).toBeHidden();
  await expect(page.locator("#js-console-panel")).toBeHidden();
  await expect(page.locator("#asm-panel")).toBeHidden();
  await expect(page.locator("#errors-panel")).toBeHidden();
  await page.getByRole("button", { name: "View", exact: true }).click();
  await expect(
    page.locator("#view-menu [role=menuitemcheckbox] span"),
  ).toHaveText(["Errors", "Terminal"]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Alt+Shift+J");
  await page.keyboard.press("Control+Shift+F7");
  await expect(page.locator("#emulator-panel")).toBeHidden();
  await expect(page.locator("#js-console-panel")).toBeHidden();
  await page.keyboard.press("Control+Shift+F8");
  await expect(page.getByRole("region", { name: "Errors" })).toBeVisible();
  await page.keyboard.press("Control+Shift+F8");

  await textEditor.fill('console.log("extension changed")');
  await textEditor.press("Control+Shift+S");
  const saveAs = page.getByRole("dialog", { name: "Save as" });
  await saveAs.getByRole("textbox", { name: "File name:" }).fill("script.js");
  await saveAs.getByRole("button", { name: "Save", exact: true }).click();
  const jsEditor = page.getByRole("textbox", {
    name: "JavaScript source editor",
  });
  await expect(jsEditor).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(run).toBeEnabled();
  await expect(page.locator("#run-menu [role=menuitem] span")).toHaveText([
    "Run",
  ]);
  await run.click();
  await expect(page.getByRole("region", { name: "JS Console" })).toContainText(
    "extension changed",
  );
  await page.evaluate(() => {
    window.open = () => {
      document.body.dataset.popupAttempted = "true";
      return null;
    };
  });
  await jsEditor.press("Control+Shift+F9");
  await jsEditor.press("Control+Shift+Enter");
  await expect(page.locator("body")).not.toHaveAttribute(
    "data-popup-attempted",
  );
  await expect(page.locator("#asm-panel")).toBeHidden();
  await expect(page.locator("#errors-panel")).toBeHidden();
  await page.getByRole("button", { name: "View", exact: true }).click();
  await expect(
    page.locator("#view-menu [role=menuitemcheckbox] span"),
  ).toHaveText(["Errors", "JS Console", "Terminal"]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Alt+Shift+A");
  await page.keyboard.press("Control+Shift+F7");
  await expect(page.locator("#asm-panel")).toBeHidden();
  await expect(page.locator("#emulator-panel")).toBeHidden();
  await page.keyboard.press("Control+Shift+Comma");
  const shortcuts = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
  await expect(shortcuts).not.toContainText("Compile to Chip8 asm");
  await expect(shortcuts).not.toContainText("Run in a new tab");
  await expect(shortcuts).not.toContainText("Assembly");
  await expect(shortcuts).not.toContainText("Emulator");
  await expect(shortcuts).toContainText("JS Console");
  await expect(shortcuts).toContainText("Errors");
  await page.keyboard.press("Escape");

  await jsEditor.fill("clear();");
  await jsEditor.press("Control+Shift+S");
  await saveAs.getByRole("textbox", { name: "File name:" }).fill("script");
  await saveAs.getByRole("button", { name: "Save", exact: true }).click();
  await expect(textEditor).toBeVisible();
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(run).toBeDisabled();

  await textEditor.press("Control+Shift+S");
  await saveAs.getByRole("textbox", { name: "File name:" }).fill("script.tc8");
  await saveAs.getByRole("button", { name: "Save", exact: true }).click();
  await expect(tinyEditor).toBeVisible();
  await expect(page.getByRole("region", { name: "JS Console" })).toContainText(
    "extension changed",
  );
  await page.keyboard.press("Control+Alt+Shift+J");
  await expect(page.getByRole("region", { name: "JS Console" })).toBeVisible();
  await page.getByRole("button", { name: "View", exact: true }).click();
  await expect(
    page.locator("#view-menu [role=menuitemcheckbox] span"),
  ).toHaveText(["Emulator", "Errors", "Assembly", "Terminal"]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Run", exact: true }).click();
  await expect(page.locator("#run-menu [role=menuitem] span")).toHaveText([
    "Run",
    "Run in a new tab",
    "Compile to Chip8 asm",
  ]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Control+Shift+Comma");
  await expect(shortcuts).toContainText("Run in a new tab");
  await expect(shortcuts).toContainText("Compile to Chip8 asm");
  await expect(shortcuts).toContainText("Assembly");
  await expect(shortcuts).not.toContainText("JS Console");
  await page.keyboard.press("Escape");
  await tinyEditor.press("Control+Enter");
  await expect(page.getByLabel("CHIP-8 display")).toBeVisible();
});
