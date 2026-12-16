# Chip8 IDE

Development requires Node.js 22.18 or later in the 22.x series, or 24.11 or
later.

The Node-style filesystem module is in `src/lib/fs/`. Import its
default `fs` instance or call `createFileSystem()` for an isolated filesystem
in tests. Each instance starts with only `/`; relative paths resolve from `/`.
The `FileSystem` API depends on the `FsBackend` interface, with
`InMemoryFsBackend` from `src/lib/fs/in-memory-backend.ts` as the default storage
implementation. File contents are
returned as `Uint8Array` values in this browser-compatible implementation.

`StaticFsBackend` creates a read-only filesystem from a flat JSON manifest
mapping absolute virtual paths to static asset URLs. `createStaticFileSystem`
fetches all listed assets before returning a `FileSystem`; afterward both
synchronous and promise reads return the asset contents, while mutations fail
with `EROFS`.

`MountBackend` routes paths to backends mounted at directory mount points and
sends everything else to its root backend. The default `fs` instance uses it,
so `mount(mountPoint, backend)` and `unmount(mountPoint)` attach or detach
another backend (for example a `StaticFsBackend`). Renames and hard links across
mounts fail with `EXDEV`; removing a mount point fails with `EBUSY`.

The browser IDE mounts `IndexedDbFsBackend` at `/home`. Its contents persist
across reloads and are shared between tabs on the same origin. Each supported
promise operation uses an IndexedDB transaction, and writes resolve only after
the transaction commits. Storage can still be cleared or evicted by the
browser. Synchronous and callback operations, file descriptors, streams,
watching, `cp`, `glob`, `opendir`, `mkdtempDisposable`, and recursive listings
spanning mount points are not supported on this backend. Use the promise-based path operations
instead. Renames and hard links across mounts fail with `EXDEV`; `copyFile`
can copy between mounts.

```ts
const staticFs = await createStaticFileSystem({
  "/samples/hello.tc8": "/assets/hello.tc8",
});
const source = staticFs.readFileSync("/samples/hello.tc8", "utf8");
```

The browser app includes a TinyC8 editor. The CHIP-8 plugin mounts its bundled
`.tc8` programs, listed in `src/ide/plugins/chip8/chip8-volume.json`, read-only at
`/chip8` through `StaticFsBackend`; open them with **File > Open file**.
Saving an opened example reports an error because `/chip8` is read-only;
use **File > Save as** to save an editable copy.
Use
**File > New file** to create an untitled buffer (`untitled (1)`, `untitled (2)`,
and so on), **File > Open file** to browse folders from `/` and choose a file,
and **File > Save** to save changes. Saving an untitled buffer prompts for a
filename and creates it in `/home`, regardless of the folder currently being
browsed. **File > Save as** opens a picker at `/home` to choose a filename and
destination for a copy, which becomes the current file. `/home` is browser
storage, not the host computer's home directory. The picker can create folders.
Existing files are replaced only after
confirmation; unsaved changes prompt for confirmation before switching files.
Files outside `/home` are held in memory unless another backend is mounted.
Use **Edit > Toggle Comment** to
comment or uncomment the current line or selected lines. Keyboard shortcuts are
**Ctrl/Cmd+Alt+Shift+N** for a new file, **Ctrl/Cmd+Alt+Shift+O** to open a
saved file, **Ctrl/Cmd+S** to save, **Ctrl/Cmd+Shift+S** to save as,
**Ctrl/Cmd+/** to toggle comments,
**Ctrl/Cmd+Enter** to run, **Ctrl/Cmd+Shift+Enter** to run in a new tab,
**Ctrl/Cmd+Shift+F9** to compile to Chip8 assembly,
**Ctrl/Cmd+Shift+F7** to toggle the emulator panel,
**Ctrl/Cmd+Shift+F8** to toggle the Errors panel,
**Ctrl/Cmd+Alt+Shift+A** to toggle the Assembly panel,
**Ctrl/Cmd+Alt+Shift+J** to toggle the JS Console,
**Ctrl/Cmd+Alt+Shift+B** to toggle the Terminal,
**Ctrl/Cmd+Shift+.** to open About, and **Ctrl/Cmd+Shift+,** to open the
keyboard shortcuts dialog.
Shortcuts are also shown in the menus and under
**Help > Keyboard Shortcuts**.
The Run and View menus and their plugin shortcuts follow the current file's
plugin; the shortcuts dialog lists the currently available plugin commands.
Errors and Terminal are always available.
On desktop, click a menu to open it, then hover over other menus or submenus
to switch between them.
In the file selection dialog, use folders and Up to browse,
the arrow keys to select a file, Enter to open it, and Escape to cancel.

Use **File > Preferences > Theme** to choose System, Dark, or Light. System is
the default and follows your operating system's color theme. The choice is
remembered across reloads and tabs. Shortcuts are **Ctrl/Cmd+Alt+Shift+P** for Preferences,
**Ctrl/Cmd+Alt+Shift+T** for Theme, **Ctrl/Cmd+Alt+Shift+S** for System,
**Ctrl/Cmd+Alt+Shift+D** for Dark, and **Ctrl/Cmd+Alt+Shift+L** for Light.

Use **File > Preferences > Language** to choose English or Romanian. The choice is
remembered across reloads and tabs. Shortcuts are **Ctrl/Cmd+Alt+Shift+G** for
Language, **Ctrl/Cmd+Alt+Shift+E** for English, and
**Ctrl/Cmd+Alt+Shift+R** for Romanian.

Use **Run > Run** to compile and run the current editor contents in the
side panel, or **Run > Run in a new tab** to open the compiled program in a
separate tab. Compilation errors appear in the bottom panel. Click the CHIP-8
display to give it keyboard focus; the keypad is mapped to `1 2 3 4`,
`Q W E R`, `A S D F`, and `Z X C V`.
CHIP-8 compilation runs in a shared web worker, and each emulator runs in a
separate worker. Running in a new tab briefly opens a blank tab while compiling;
it closes automatically if compilation fails.

Save or open a `.js` file to work with JavaScript. **Run > Run** executes the
current editor contents in a fresh web worker and opens the JS Console. Console
messages, errors, and the final expression value appear there; asynchronous
output continues until the next JavaScript run or the page closes. Running again
stops the previous worker and clears its output. Workers have no DOM access and
are not a security sandbox: run only trusted code. JavaScript source is syntax
highlighted; Run in a new tab and assembly compilation are available for
CHIP-8 files.
JavaScript runs as a classic script, not a module, so static imports and
top-level `await` are not supported.
Files with an unregistered extension (or no extension) use the text editor and
cannot be run with **Run > Run**. Untitled buffers use the default `.tc8`
extension until they are saved.

Use **View > Terminal** to open a terminal docked at the bottom. It starts in
`/home` and uses the IDE's virtual filesystem, not the host filesystem.
Type a command and press Enter:

- `help` lists all available commands.
- `echo [text ...]` prints its arguments.
- `ls [directory]` lists the current or specified directory, marking folders
  with `/`.
- `cd [directory]` changes the working directory; without an argument it returns
  to `/home`.

Paths can be absolute or relative, including `.` and `..`; `~` refers to `/home`.
Use quotes or backslash escapes for paths containing spaces. The terminal does
not execute host commands, expand variables, or implement shell operators.
Command errors appear in its output. Hiding the panel preserves its output and
working directory until the page reloads.

Use **Run > Compile to Chip8 asm** to show the generated assembly in a
read-only Assembly panel, docked on the right by default. Recompiling updates
and reopens the same panel. Its dock position is remembered, but generated
output is not saved across reloads.
The Assembly panel uses syntax highlighting for instructions, registers, values,
and operators.

Use **View > Emulator** and **View > Assembly** with CHIP-8 files,
**View > JS Console** with JavaScript files, and **View > Errors** with any file
to show or hide panels. Open panels remain visible when switching file types
and can still be closed from their headers.
Hiding a panel retains its contents; the emulator keeps running while hidden.
Emulator and Errors visibility, docking positions, tab selection, and sizes
are restored when you reopen the IDE.

Drag a panel divider to resize it, or focus the divider and use the arrow keys
(Shift+arrow for larger steps). Home and End move it to its limits.
Drag a panel title to move it as a floating window. Move the panel to a
workspace edge and release when the highlighted preview appears to dock it;
panels can share an edge.
Panels on the same edge are shown as tabs in the shared title bar.
Floating windows can be resized from their bottom-right corner. Alternatively,
focus a panel title and use the arrow keys to move it or Shift+arrow to dock it.
Use Alt+arrow to resize a floating window. Press Escape during a drag to cancel
it.

The IDE is composed in `src/ide/App.svelte`; its menu, file picker, About and
shortcuts dialogs, editor, and workspace live in separate components. Workspace
docking and panel layout code lives in `src/ide/layout/`. Menu components and
their stories live in `src/ide/menu/`, and preference settings live in
`src/ide/preferences/`. The menu bar dispatches menu shortcuts; the app
coordinates file operations, dialogs, and workspace actions. File management and
editor components live in `src/ide/files/` and `src/ide/editor/`, respectively.
The file-session controller in `src/ide/files/` owns the current document and
file-picker workflows.

IDE plugins live in `src/ide/plugins/` and are registered in `plugins/index.ts`.
Each plugin provides a `manifest.json` with a name, semantic version,
description, and `permissions` object; registration rejects invalid manifests.
Permission names use kebab-case.
A plugin can request `"static-fs": true` in `permissions`. The editor reads
`<name>/<name>-volume.json` from the plugin directory and mounts its asset
mapping read-only at `/<name>` before initializing the plugin. The JSON maps
absolute paths within the volume to asset URLs relative to the application
base URL. Names for static volumes must use lowercase letters, digits, and
single hyphens between segments; `home` is reserved for user storage. An empty
permissions object requests no permissions. These declarations control volume
mounting; plugins are bundled application code, not sandboxed.
A plugin contributes Run or View menu commands and shortcuts, and may provide
dockable panels, their own state, and initialization for resources such as
volumes. Declare shortcuts once in the plugin's `shortcuts` map; command
instances refer to them by ID. Plugins can also provide a standalone URL-matched
view and a default file extension. A plugin registers its
`fileExtensions` (lowercase, including the leading dot) to associate those
files with its commands, editor labels, and `runFile` handler.
Matching is case-insensitive. Multiple plugins can support an extension, but
at most one may provide its editor labels or Run handler. A plugin's
`defaultFileExtension`, if provided, must be one it registered; untitled
buffers use that plugin. Files without a Run handler cannot be run.
Run and View commands from file-specific plugins are available only for matching
files. Existing panels remain open when the file type changes.
Plugins without `fileExtensions` contribute commands globally, regardless of
the current file type.

Plugins register syntax highlighting through `languages`:

```ts
languages: [
  { id: "example", fileExtensions: [".ex"], highlight: highlightExample },
];
```

Each language has a unique lowercase kebab-case ID, a highlighter, and optional
lowercase file extensions. Language extensions are independent of plugin
`fileExtensions`; each extension can have only one language. File matching is
case-insensitive, untitled buffers use the default file extension, and unknown
extensions remain plain text. A highlighter receives the source and returns
`SyntaxToken[]`; token text must reproduce the input exactly, in order, and
optional token kinds select existing theme colors. Tokens are rendered as text,
not HTML. Available kinds are `opcode`, `keyword`, `register`, `number`,
`operator`, `comment`, `string`, `builtin`, `label`, `function`, and
`punctuation`. Use `highlightLanguage(source, id)` from `plugins/index.ts` to reuse
a registered language by ID; unknown IDs throw an error. For example, the
assembly panel's language is registered as `chip8-asm` without claiming a file
extension.

If plugin initialization fails, opening a
file picker retries it while keeping `/home` accessible. The CHIP-8 plugin in
`src/ide/plugins/chip8/` provides the Run and Run in a new tab actions and the
emulator panel. The `tinyc8-to-asm` plugin provides assembly compilation and
the Assembly panel. TinyC8 syntax highlighting is provided independently by
the `tinyc8-language-support` plugin.
The JavaScript plugin provides `.js` execution and the JS Console panel.
The `terminal` plugin provides a global Terminal panel with `help`, `echo`, `ls`,
and `cd` commands backed by the IDE filesystem.
Its framework-independent `Terminal` class lives in
`src/lib/terminal.ts`; the plugin owns reactive panel state, focus, and
filesystem initialization.
Assembly highlighting uses text tokens rather than
HTML; the standalone tab uses the plugin's shared emulator view. Plugins are
registered statically and bundled with the IDE. Panel layout is persisted;
plugins choose whether each panel's visibility is persisted.

Run `npm run storybook` to explore the shared IDE UI components, or
`npm run build-storybook` to build the static component catalog.
Automatic Storybook prop documentation is disabled because this project uses
TypeScript 7.0.

Run unit tests with `npm test -- --run`. For browser tests, install Chromium
with `npx playwright install chromium`. Run isolated UI component tests with
`npm run test:components` and full-app tests with `npm run test:e2e`.
Run `npm run format` to format the project and `npm run format:check` to check
formatting without changing files.
Run `npm run lint` to check that JavaScript, TypeScript, and Svelte control-flow
statements use curly braces, or `npm run lint -- --fix` to fix them automatically.
Run `npx tsc --noEmit` to type-check the TypeScript files.
Generated parsers and JavaScript embedded in Nearley grammar files are not linted.
