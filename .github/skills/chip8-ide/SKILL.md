---
name: chip8-ide
description: Work on the browser-based TinyC8 IDE, its menus, editor, and emulator views.
---

# Chip8 IDE

`src/ide/App.svelte` coordinates the IDE. `editor/Editor.svelte`, `menu/MenuBar.svelte`,
`menu/FileMenu.svelte`, `files/FilePickerDialog.svelte`, `AboutDialog.svelte`,
`ShortcutsDialog.svelte`, and `layout/Workspace.svelte` contain its main
UI sections. `menu/PreferencesMenu.svelte` contains the File preferences submenu and
`files/FileList.svelte` contains file-picker list interaction. `layout/` groups the
workspace, docking and shared panel components: `DockPanel.svelte` connects
panels to workspace docking, `dock-layout.svelte.ts` manages dock state and
`dock-geometry.ts` contains its geometry helpers. Keep general-purpose helpers in
`src/ide/utils/`; `comments.ts` toggles line comments. IDE-specific modules live
in domain folders: `plugins/chip8/highlight.ts` supplies TinyC8 syntax tokens,
`plugins/chip8/run.ts` compiles source and encodes ROMs for the standalone
tab, and `shortcuts.ts` owns shortcut labels, metadata,
and matching. `preferences/` groups the theme and language settings,
their shared persistence helper, and tests; `language.ts` also owns UI
translations. `files/file-session.svelte.ts` owns document and picker workflows.
The editor mounts the CHIP-8 plugin's bundled TinyC8 programs
listed in `plugins/chip8/chip8-volume.json` from `public/` read-only at
`/chip8`, using its `static-fs` permission.

Place unit tests alongside the modules they test.

The CHIP-8 plugin in `plugins/chip8/` contains the assembly panel and highlighting,
as well as the shared emulator view and display.
The plugin's Run action opens its `EmulatorView.svelte` in a side panel. Its Run
in a new tab action opens the same view from a ROM encoded in the URL hash; the
plugin supplies the standalone route and default `.tc8` file extension.
`EmulatorDisplay.svelte` hosts the display, while `emulator-session.ts` runs the
emulator and handles keypad input; click the display to give it keyboard focus.

Panels docked together on the same edge are tabbed in the shared title bar.
Use `activeTab`, `selectTab`, and `panelHidden` from `layout/dock-layout.svelte.ts`
to switch and hide them; do not restore side-by-side pane split state.
The assembly panel shows the compiler-generated assembly snapshot, not ROM
disassembly. It defaults to the right dock and can be toggled from View.
Recompiling selects and reuses it; its dock location persists, but its content
and visibility do not persist across reloads.

Keep UI component-specific CSS alongside the component in its Svelte file.
Keep shared theme variables and application-wide styles in `src/style.css`.

Shared UI components and their Storybook stories live in `src/ide/ui/`, with
menu components in `src/ide/menu/` and panel components in `src/ide/layout/`.
Run `npm run storybook` to explore them. Isolated browser interaction tests
live in `component-tests/`, use the stories as fixtures, and run with
`npm run test:components`. Name these tests `*.component.ts` so Vitest does
not collect them. Keep full-app integration tests in `e2e/` and run them with
`npm run test:e2e`; both browser suites require Playwright Chromium.

English and Romanian are the supported IDE languages. When adding or changing
visible UI text, provide both translations through `preferences/language.ts` and use
`translate(...)` instead of hard-coded labels. Keep the persisted language in
sync across tabs and set `document.documentElement.lang` and
`document.documentElement.dataset.language` through the language store.

Every menu item must have a keyboard shortcut. When adding or changing a menu
action, wire its shortcut to the same behavior as the menu item, show it in the
menu, expose it with `aria-keyshortcuts`, update the README, and test it. Avoid
conflicting with existing shortcuts and preserve editor and emulator input.
