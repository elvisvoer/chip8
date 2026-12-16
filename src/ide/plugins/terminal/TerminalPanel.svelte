<script lang="ts">
  import { tick } from "svelte";
  import { TerminalPanelState } from "./terminal-panel-state.svelte.ts";

  let {
    content,
    label,
  }: { content: unknown; label: string; emptyLabel: string } = $props();
  let terminal = $derived.by(() => {
    if (!(content instanceof TerminalPanelState)) {
      throw new Error("Terminal content must be a TerminalPanelState.");
    }
    return content;
  });
  let command = $state("");
  let input: HTMLInputElement;
  let container: HTMLDivElement;

  $effect(() => {
    if (terminal.focusRequest) {
      void tick().then(() => input.focus());
    }
  });

  $effect(() => {
    terminal.entries.length;
    void tick().then(() => {
      container.scrollTop = container.scrollHeight;
    });
  });

  async function submit(event: SubmitEvent) {
    event.preventDefault();
    const source = command;
    command = "";
    await terminal.session.submit(source);
    await tick();
    input.focus();
  }
</script>

<div class="terminal" bind:this={container}>
  <div class="terminal-output" role="log" aria-label={label}>
    {#each terminal.entries as entry}
      <pre class:error={entry.kind === "error"}>{entry.text}</pre>
    {/each}
  </div>
  <form onsubmit={submit}>
    <span class="terminal-prompt" aria-hidden="true">
      {terminal.currentDirectory} $
    </span>
    <input
      bind:this={input}
      bind:value={command}
      aria-label={terminal.commandLabel}
      autocomplete="off"
      autocapitalize="off"
      spellcheck="false"
      disabled={terminal.busy}
    />
  </form>
</div>

<style>
  .terminal {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    overflow: auto;
    padding: 12px;
    color: var(--theme-syntax-text);
    font-family: monospace;
  }

  .terminal-output {
    flex: none;
  }

  pre {
    margin: 0;
    min-height: 1em;
    font: inherit;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }

  .error {
    color: var(--theme-error);
  }

  form {
    display: flex;
    flex: none;
    align-items: baseline;
    gap: 1ch;
  }

  .terminal-prompt {
    overflow-wrap: anywhere;
    max-width: 50%;
  }

  input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: none;
    border-radius: 0;
    outline: none;
    box-shadow: none;
    appearance: none;
    background: transparent;
    color: inherit;
    caret-color: currentColor;
    font: inherit;
  }
</style>
