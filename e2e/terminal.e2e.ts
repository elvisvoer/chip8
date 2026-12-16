import { expect, test } from "@playwright/test";

test("opens globally, runs commands against the shared filesystem, and preserves its session", async ({
  page,
}) => {
  await page.goto("./");
  await page.keyboard.press("Control+Alt+Shift+N");
  const editor = page.getByRole("textbox", { name: "TinyC8 source editor" });
  await editor.fill("terminal file");
  page.once("dialog", (dialog) => dialog.accept("terminal.txt"));
  await editor.press("Control+S");
  await page.getByRole("button", { name: "View", exact: true }).click();
  const item = page.getByRole("menuitemcheckbox", { name: /^Terminal / });
  await expect(item).toHaveAttribute("aria-checked", "false");
  await expect(item).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Alt+Shift+B Meta+Alt+Shift+B",
  );
  await item.click();
  const terminal = page.getByRole("region", { name: "Terminal", exact: true });
  const input = terminal.getByRole("textbox", { name: "Terminal command" });
  const output = terminal.getByRole("log");
  await expect(terminal).toBeVisible();
  await expect(input).toBeFocused();
  await expect(output).toHaveText("");
  await expect(input).toHaveCSS("border-top-width", "0px");
  await expect(input).toHaveCSS("outline-style", "none");
  await expect(input).toHaveCSS("box-shadow", "none");
  await expect(terminal.locator("form")).toHaveCSS("border-top-width", "0px");
  await input.fill("help");
  await input.press("Enter");
  await expect(output.locator("pre").last()).toHaveText("help\necho\nls\ncd");
  await input.fill('echo "<img src=x>"');
  await input.press("Enter");
  await expect(output).toContainText("<img src=x>");
  await expect(output.locator("img")).toHaveCount(0);
  const lastLine = (await output.locator("pre").last().boundingBox())!;
  const prompt = (await terminal.locator("form").boundingBox())!;
  expect(prompt.y).toBeCloseTo(lastLine.y + lastLine.height, 0);
  await input.fill("ls");
  await input.press("Enter");
  await expect(output.locator("pre").last()).toHaveText("terminal.txt");
  await input.fill("cd /chip8");
  await input.press("Enter");
  await expect(terminal.locator(".terminal-prompt")).toHaveText("/chip8 $");
  await input.fill("ls");
  await input.press("Enter");
  await expect(output.locator("pre").last()).toContainText("pong.tc8");
  await input.fill("cd pong.tc8");
  await input.press("Enter");
  await expect(output.locator("pre").last()).toHaveClass(/\berror\b/);
  await expect(terminal.locator(".terminal-prompt")).toHaveText("/chip8 $");
  await input.fill("cd ..");
  await input.press("Enter");
  await expect(terminal.locator(".terminal-prompt")).toHaveText("/ $");
  await input.fill("cd");
  await input.press("Enter");
  await expect(terminal.locator(".terminal-prompt")).toHaveText("/home $");

  await page.keyboard.press("Control+Alt+Shift+B");
  await expect(terminal).toBeHidden();
  await page.keyboard.press("Control+Alt+Shift+B");
  await expect(input).toBeFocused();
  await expect(output).toContainText("pong.tc8");
  await expect(terminal.locator(".terminal-prompt")).toHaveText("/home $");
  await terminal.getByRole("button", { name: "Close terminal" }).click();
  await expect(terminal).toBeHidden();
  await page.keyboard.press("Control+Alt+Shift+B");
  await expect(output).toContainText("terminal.txt");
  await page.keyboard.press("Control+Shift+Comma");
  await expect(
    page.getByRole("dialog", { name: "Keyboard Shortcuts" }),
  ).toContainText("Terminal");
});

test("localizes terminal input and command errors", async ({ page }) => {
  await page.goto("./");
  await page.keyboard.press("Control+Alt+Shift+B");
  await expect(
    page.getByRole("textbox", { name: "Terminal command" }),
  ).toBeFocused();
  await page.keyboard.press("Control+Alt+Shift+R");
  const terminal = page.getByRole("region", { name: "Terminal", exact: true });
  const input = terminal.getByRole("textbox", { name: "Comandă terminal" });
  await input.fill("help echo");
  await input.press("Enter");
  await expect(terminal.getByRole("log")).toContainText("Utilizare: help");
  await input.fill("pwd");
  await input.press("Enter");
  await expect(terminal.getByRole("log")).toContainText(
    "pwd: comandă negăsită",
  );
  await expect(
    terminal.getByRole("button", { name: "Închide terminalul" }),
  ).toBeVisible();
});
