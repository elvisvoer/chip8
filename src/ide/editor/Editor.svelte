<script lang="ts">
  import { editorLabels, highlightSource } from "../plugins/index.ts";
  import { language, translate } from "../preferences/language.ts";
  import Panel from "../layout/Panel.svelte";

  let {
    source = $bindable(),
    element = $bindable(),
    status,
    isError,
    currentFile,
    filePath,
    fileBusy,
    onActivity,
    style,
  }: {
    source: string;
    element: HTMLTextAreaElement;
    status: string;
    isError: boolean;
    currentFile: string;
    filePath: string;
    fileBusy: boolean;
    onActivity: () => void;
    style: string;
  } = $props();

  let scrollTop = $state(0);
  let scrollLeft = $state(0);
  let highlighted = $derived(highlightSource(source, filePath));
  let labels = $derived(editorLabels(filePath));
</script>

<Panel variant="editor" label={translate($language, labels.editor)} {style}>
  <div class="editor-container">
    <pre id="syntax-highlight" aria-hidden="true"><code
        id="highlighted-code"
        style={`transform: translate(${-scrollLeft}px, ${-scrollTop}px)`}
        >{#each highlighted as token}{#if token.kind}<span
              class={`syntax-${token.kind}`}>{token.text}</span
            >{:else}{token.text}{/if}{/each}</code
      ></pre>
    <textarea
      id="code-editor"
      bind:this={element}
      bind:value={source}
      aria-label={translate($language, labels.source)}
      autocomplete="off"
      autocapitalize="off"
      autocorrect="off"
      spellcheck="false"
      readonly={fileBusy}
      wrap="off"
      onscroll={(event) => {
        scrollTop = event.currentTarget.scrollTop;
        scrollLeft = event.currentTarget.scrollLeft;
      }}
      onclick={onActivity}
      oninput={onActivity}></textarea>
  </div>
  <div class="status-bar" role="status" aria-live="polite" data-error={isError}>
    <span>{status}</span>
    <span id="current-file">
      {currentFile || translate($language, "noFileOpen")}
    </span>
  </div>
</Panel>

<style>
  #current-file {
    overflow: hidden;
    color: var(--theme-status);
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .editor-container {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--theme-panel-background);
  }

  #syntax-highlight,
  #code-editor {
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    margin: 0;
    padding: 14px;
    border: 0;
    font-family: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
    font-size: 14px;
    font-weight: 400;
    line-height: 1.55;
    letter-spacing: 0;
    tab-size: 2;
    white-space: pre;
  }

  #syntax-highlight {
    position: absolute;
    inset: 0;
    overflow: hidden;
    color: var(--theme-syntax-text);
    pointer-events: none;
  }

  #highlighted-code {
    display: block;
    width: max-content;
    min-width: 100%;
  }

  #highlighted-code::after {
    content: " ";
  }

  #code-editor {
    position: absolute;
    inset: 0;
    resize: none;
    overflow: auto;
    outline: none;
    color: transparent;
    background: transparent;
    caret-color: var(--theme-accent-bright);
    -webkit-text-fill-color: transparent;
  }

  #code-editor::selection {
    background: var(--theme-selection);
  }

  :global(:root[data-theme="light"]) #code-editor::selection {
    color: var(--theme-text);
    background: var(--theme-editor-selection);
    -webkit-text-fill-color: var(--theme-text);
  }

  #highlighted-code :global(.syntax-keyword) {
    color: var(--theme-syntax-keyword);
  }

  #highlighted-code :global(.syntax-builtin),
  #highlighted-code :global(.syntax-function) {
    color: var(--theme-syntax-builtin);
  }

  #highlighted-code :global(.syntax-register),
  #highlighted-code :global(.syntax-opcode) {
    color: var(--theme-syntax-register);
  }

  #highlighted-code :global(.syntax-number) {
    color: var(--theme-syntax-number);
  }

  #highlighted-code :global(.syntax-string) {
    color: var(--theme-syntax-string);
  }

  #highlighted-code :global(.syntax-comment) {
    color: var(--theme-syntax-comment);
    font-style: italic;
  }

  #highlighted-code :global(.syntax-label) {
    color: var(--theme-syntax-label);
  }

  #highlighted-code :global(.syntax-operator) {
    color: var(--theme-syntax-operator);
  }

  #highlighted-code :global(.syntax-punctuation) {
    color: var(--theme-syntax-punctuation);
  }

  .status-bar {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    min-width: 0;
    min-height: 24px;
    padding: 3px 10px;
    color: var(--theme-status-muted);
    background: var(--theme-panel-background);
    font-size: 0.78rem;
  }

  .status-bar[data-error="true"] {
    color: var(--theme-error);
  }
</style>
