import { expect, test, type Page } from "@playwright/test";

async function setStoryTheme(page: Page, theme: "dark" | "light") {
  await page.locator("html").evaluate((element, value) => {
    element.dataset.theme = value;
  }, theme);
}

test("menu opens and closes when an item is selected", async ({ page }) => {
  await page.goto("iframe.html?id=ide-ui-menu--interactive&viewMode=story");
  const trigger = page.getByRole("button", { name: "File" });
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.click();
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.getByRole("menuitem", { name: /Examples/ }).click();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("menu")).toHaveCount(0);
});

test("checkbox menu item toggles via keyboard", async ({ page }) => {
  await page.goto("iframe.html?id=ide-ui-menu-item--checked&viewMode=story");
  const item = page.getByRole("menuitemcheckbox", { name: /Emulator/ });
  await expect(item).toHaveAttribute("aria-checked", "true");
  await expect(item).toHaveAttribute(
    "aria-keyshortcuts",
    "Control+Shift+F7 Meta+Shift+F7",
  );
  await item.focus();
  await item.press("Space");
  await expect(item).toHaveAttribute("aria-checked", "false");
  await item.press("Enter");
  await expect(item).toHaveAttribute("aria-checked", "true");
});

test("dialog keeps its title and footer visible while scrolling", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 240 });
  await page.goto("iframe.html?id=ide-ui-dialog--scrollable&viewMode=story");
  await page.getByRole("button", { name: "Open dialog" }).click();

  const dialog = page.getByRole("dialog", { name: "Keyboard Shortcuts" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("overflow", "hidden");
  await expect(dialog).toHaveCSS("width", "640px");
  await expect(dialog).toHaveCSS("max-height", "192px");
  const body = dialog.locator(".dialog-body");
  await expect(body).toHaveCSS("overflow-y", "auto");
  const dimensions = await body.evaluate((element: HTMLElement) => ({
    clientHeight: element.clientHeight,
    scrollHeight: element.scrollHeight,
    contentGap:
      element.getBoundingClientRect().left +
      element.clientLeft +
      element.clientWidth -
      element.querySelector("p")!.getBoundingClientRect().right,
  }));
  expect(dimensions.scrollHeight).toBeGreaterThan(dimensions.clientHeight);
  expect(dimensions.contentGap).toBeGreaterThanOrEqual(16);

  const header = dialog.locator(".dialog-header");
  const footer = dialog.locator(".dialog-footer");
  await expect(header).toBeVisible();
  await expect(footer).toBeVisible();
  const headerBefore = await header.boundingBox();
  const footerBefore = await footer.boundingBox();
  await body.evaluate((element: HTMLElement) => {
    element.scrollTop = element.scrollHeight;
  });
  expect(
    await body.evaluate((element: HTMLElement) => element.scrollTop),
  ).toBeGreaterThan(0);
  expect(await header.boundingBox()).toEqual(headerBefore);
  expect(await footer.boundingBox()).toEqual(footerBefore);
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toBeHidden();
});

test("compact dialog uses a responsive width independent of its class", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 600 });
  await page.goto("iframe.html?id=ide-ui-dialog--compact&viewMode=story");
  await page.getByRole("button", { name: "Open compact dialog" }).click();
  const dialog = page.getByRole("dialog", { name: "Compact dialog" });
  await expect(dialog).toHaveCSS("width", "320px");
  await page.setViewportSize({ width: 320, height: 600 });
  await expect(dialog).toHaveCSS("width", "272px");
});

for (const [theme, hoverColor] of [
  ["dark", "rgb(255, 215, 0)"],
  ["light", "rgb(128, 96, 0)"],
] as const) {
  test(`inverted button uses the ${theme} theme for button and submit types`, async ({
    page,
  }) => {
    await page.goto("iframe.html?id=ide-ui-button--inverted&viewMode=story");
    await setStoryTheme(page, theme);
    const button = page.getByRole("button", { name: "Close" });
    const styles = (element: HTMLElement) => {
      const style = getComputedStyle(element);
      return {
        color: style.color,
        background: style.backgroundColor,
        border: style.borderColor,
        borderStyle: style.borderStyle,
        borderWidth: style.borderWidth,
        shadow: style.boxShadow,
      };
    };

    await page.mouse.move(0, 0);
    const normal = await button.evaluate(styles);
    expect(normal.border).toBe(normal.color);
    expect(normal.borderStyle).toBe("solid");
    expect(normal.borderWidth).toBe("1px");
    await button.hover();
    const hovered = await button.evaluate(styles);
    expect(hovered.background).toBe(normal.background);
    expect(hovered.color).toBe(hoverColor);
    expect(hovered.border).toBe(hovered.color);
    expect(hovered.shadow).toBe("none");

    await page.mouse.move(0, 0);
    await button.evaluate((element: HTMLButtonElement) => {
      element.type = "submit";
    });
    expect(await button.evaluate(styles)).toEqual(normal);
    await button.hover();
    expect(await button.evaluate(styles)).toEqual(hovered);
  });
}

for (const theme of ["dark", "light"] as const) {
  test(`icon button has no ${theme} hover background`, async ({ page }) => {
    await page.goto("iframe.html?id=ide-ui-button--icon-button&viewMode=story");
    await setStoryTheme(page, theme);
    const button = page.getByRole("button", { name: "Close panel" });
    await page.mouse.move(0, 0);
    await expect(button).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await button.hover();
    await expect(button).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
  });
}

test("panel switches tabs and can be closed and restored", async ({ page }) => {
  await page.goto("iframe.html?id=ide-ui-panel--tabbed&viewMode=story");
  await expect(page.getByText("First panel content")).toBeVisible();
  await page.getByRole("tab", { name: "Second" }).click();
  await expect(
    page.getByRole("tab", { name: "Move Second panel" }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(page.getByText("Second panel content")).toBeVisible();
  await page.getByRole("button", { name: "Close panel" }).click();
  await expect(page.getByRole("region", { name: "Second" })).toHaveCount(0);
  await page.getByRole("button", { name: "Restore panel" }).click();
  await expect(page.getByText("Second panel content")).toBeVisible();
});

test("dark panel tabs retain their colors on hover", async ({ page }) => {
  await page.goto("iframe.html?id=ide-ui-panel--tabbed&viewMode=story");
  await setStoryTheme(page, "dark");
  const active = page.getByRole("tab", { name: "Move First panel" });
  const inactive = page.getByRole("tab", { name: "Second" });
  await page.mouse.move(0, 0);
  for (const tab of [active, inactive]) {
    const color = await tab.evaluate(
      (element) => getComputedStyle(element).color,
    );
    await tab.hover();
    await expect(tab).toHaveCSS("color", color);
    await expect(tab).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await page.mouse.move(0, 0);
  }
});

for (const [story, name] of [
  ["tabbed", "First"],
  ["editor", "Editor"],
] as const) {
  test(`${story} panel title and controls stay fixed when content scrolls`, async ({
    page,
  }) => {
    await page.goto(`iframe.html?id=ide-ui-panel--${story}&viewMode=story`);
    const panel = page.getByRole("region", { name });
    const body = panel.locator(".panel-content");
    await panel.evaluate((element: HTMLElement) => {
      element.style.flex = "none";
      element.style.width = "280px";
      element.style.height = "160px";
    });
    await body.locator("div").evaluate((element: HTMLElement) => {
      element.style.minWidth = "1200px";
      element.style.minHeight = "1200px";
    });

    const heading = panel.locator(".panel-heading");
    const before = await heading.boundingBox();
    await body.evaluate((element: HTMLElement) => {
      element.scrollTop = element.scrollHeight;
      element.scrollLeft = element.scrollWidth;
    });
    const scroll = await body.evaluate((element: HTMLElement) => ({
      top: element.scrollTop,
      left: element.scrollLeft,
    }));
    expect(scroll.top).toBeGreaterThan(0);
    expect(scroll.left).toBeGreaterThan(0);
    expect(await heading.boundingBox()).toEqual(before);
    await expect(
      panel.getByRole("button", { name: "Close panel" }),
    ).toBeVisible();
    if (story === "tabbed") {
      await panel.getByRole("tab", { name: "Second" }).click();
      await expect(page.getByText("Second panel content")).toBeVisible();
    }
    await page.getByRole("button", { name: "Close panel" }).click();
    await expect(panel).toBeHidden();
  });
}

for (const [orientation, increase, decrease] of [
  ["vertical", "ArrowLeft", "ArrowRight"],
  ["horizontal", "ArrowUp", "ArrowDown"],
] as const) {
  test(`${orientation} resize handle supports keyboard and pointer input`, async ({
    page,
  }) => {
    await page.goto(
      `iframe.html?id=ide-ui-resizehandle--${orientation}&viewMode=story`,
    );
    const handle = page.getByRole("separator", { name: "Resize panel" });
    await expect(handle).toHaveAttribute("aria-orientation", orientation);
    await expect(handle).toHaveAttribute("aria-valuenow", "35");
    await expect(handle).toHaveAttribute("aria-controls", "storybook-panel");
    await expect(handle).toHaveCSS("transition-timing-function", "ease-in");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await expect(handle).toHaveCSS("transition-duration", "0s");
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.evaluate(() => {
      document.documentElement.style.setProperty(
        "--theme-accent",
        "rgb(11, 22, 33)",
      );
    });
    await page.mouse.move(0, 0);
    await expect(handle).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    await handle.hover();
    await expect(handle).toHaveCSS("background-color", "rgb(11, 22, 33)");
    await handle.focus();
    await handle.press(increase);
    await expect(handle).toHaveAttribute("aria-valuenow", "36");
    await handle.press(`Shift+${decrease}`);
    await expect(handle).toHaveAttribute("aria-valuenow", "26");
    await handle.press("Home");
    expect(await handle.getAttribute("aria-valuenow")).toBe(
      await handle.getAttribute("aria-valuemin"),
    );
    await handle.press("End");
    expect(await handle.getAttribute("aria-valuenow")).toBe(
      await handle.getAttribute("aria-valuemax"),
    );

    const panel = page.locator("#storybook-panel");
    const before = (await panel.boundingBox())!;
    const bounds = (await handle.boundingBox())!;
    await page.mouse.move(
      bounds.x + bounds.width / 2,
      bounds.y + bounds.height / 2,
    );
    await page.mouse.down();
    if (orientation === "vertical") {
      await page.mouse.move(bounds.x + 70, bounds.y + bounds.height / 2);
    } else {
      await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 70);
    }
    await page.mouse.up();
    expect(Number(await handle.getAttribute("aria-valuenow"))).toBeLessThan(
      Number(await handle.getAttribute("aria-valuemax")),
    );
    const after = (await panel.boundingBox())!;
    expect(
      orientation === "vertical" ? after.width : after.height,
    ).toBeLessThan(orientation === "vertical" ? before.width : before.height);
  });
}
