import type { PanelName } from "../utils/workspace-state.ts";
import { assemblyHighlightPlugin } from "./assembly-highlight.ts";

export type SyntaxToken = {
  text: string;
  kind?: "opcode" | "keyword" | "register" | "number" | "operator";
};

export type SyntaxHighlightPlugin = {
  kind: "syntax-highlight";
  panel: PanelName | "editor";
  highlight: (source: string) => SyntaxToken[];
};

const plugins: SyntaxHighlightPlugin[] = [assemblyHighlightPlugin];

export function highlightPanel(panel: PanelName | "editor", source: string) {
  const plugin = plugins.find(
    (candidate) =>
      candidate.kind === "syntax-highlight" && candidate.panel === panel,
  );
  return plugin ? plugin.highlight(source) : [{ text: source }];
}
