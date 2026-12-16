import { expect, it } from "vitest";
import { createPluginRegistry } from "../registry.ts";
import { createTestContext } from "../test-context.ts";
import { TerminalPanelState } from "./terminal-panel-state.svelte.ts";
import { terminalPlugin } from "./terminal.svelte.ts";

it("toggles a terminal panel and preserves its session when hidden", async () => {
  const registry = createPluginRegistry([terminalPlugin], {});
  const context = createTestContext(() => "");
  const [instance] = registry.createPlugins(context);
  const [panel] = instance.panels!;
  const [command] = instance.commands;
  expect(panel.visible).toBe(false);
  expect(command.shortcut).toBe(registry.pluginShortcuts["view-terminal"]);
  command.execute();
  expect(panel.visible).toBe(true);
  expect(command.checked?.()).toBe(true);
  expect(context.closeMenus).toHaveBeenCalledOnce();
  expect(context.showPanel).toHaveBeenCalledWith("terminal");
  const originalContent = panel.content;
  if (!(originalContent instanceof TerminalPanelState)) {
    throw new Error("Expected a terminal panel state");
  }
  await originalContent.session.submit("echo retained");
  panel.close();
  expect(command.checked?.()).toBe(false);
  command.execute();
  expect(panel.visible).toBe(true);
  expect(panel.content).toBe(originalContent);
  expect(originalContent.entries.at(-1)?.text).toBe("retained");
  command.execute();
  expect(panel.visible).toBe(false);
});
