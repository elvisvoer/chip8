---
name: chip8-ide
description: Work on the browser-based TinyC8 IDE, its menus, editor, and emulator views.
---

# Chip8 IDE

`src/ide/App.svelte` coordinates the IDE. `Editor.svelte`, `MenuBar.svelte`,
`IdeDialogs.svelte`, and `Workspace.svelte` contain its main UI sections;
`dock-layout.svelte.ts` manages workspace docking. The editor uses bundled TinyC8
programs from `public/`. `tinyc8.ts` handles highlighting and comment toggling;
`run.ts` compiles source and encodes ROMs for the standalone tab.

Run opens the shared `Standalone.svelte` emulator view in a side panel. Run in
a new tab opens the same view from a ROM encoded in the URL hash.
`EmulatorDisplay.svelte` runs the emulator and handles keypad input; click the
display to give it keyboard focus.

Keep UI component-specific CSS alongside the component in its Svelte file.
Keep shared theme variables and application-wide styles in `src/style.css`.

Every menu item must have a keyboard shortcut. When adding or changing a menu
action, wire its shortcut to the same behavior as the menu item, show it in the
menu, expose it with `aria-keyshortcuts`, update the README, and test it. Avoid
conflicting with existing shortcuts and preserve editor and emulator input.
Browser interaction tests live in `e2e/` and run with `npm run test:e2e`.
