/// <reference lib="webworker" />

import { compileSource } from "./compile.ts";

declare const self: DedicatedWorkerGlobalScope;

export type CompileRequest = { id: number; source: string };
export type CompileResponse =
  | { id: number; result: ReturnType<typeof compileSource> }
  | { id: number; error: string };

self.addEventListener("message", (event: MessageEvent<CompileRequest>) => {
  const { id, source } = event.data;
  try {
    self.postMessage({
      id,
      result: compileSource(source),
    } satisfies CompileResponse);
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    } satisfies CompileResponse);
  }
});
