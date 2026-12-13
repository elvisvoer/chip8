import type { CompileRequest, CompileResponse } from "./compile-worker.ts";
import type { compileSource } from "./compile.ts";

type CompileResult = ReturnType<typeof compileSource>;

export function createCompiler() {
  let worker: Worker | undefined;
  let nextId = 0;
  const pending = new Map<
    number,
    { resolve: (result: CompileResult) => void; reject: (error: Error) => void }
  >();

  function failWorker(error: Error) {
    worker?.terminate();
    worker = undefined;
    for (const request of pending.values()) {
      request.reject(error);
    }

    pending.clear();
  }

  function getWorker() {
    if (!worker) {
      const activeWorker = new Worker(
        new URL("./compile-worker.ts", import.meta.url),
        {
          type: "module",
        },
      );
      worker = activeWorker;
      activeWorker.onmessage = (event: MessageEvent<CompileResponse>) => {
        if (worker !== activeWorker) {
          return;
        }
        const response = event.data;
        const request = response && pending.get(response.id);
        if (
          !request ||
          !(
            ("error" in response && typeof response.error === "string") ||
            ("result" in response &&
              typeof response.result?.asm === "string" &&
              response.result.rom instanceof Uint8Array)
          )
        ) {
          failWorker(new Error("Received an unexpected compiler response."));
          return;
        }
        pending.delete(response.id);
        if ("error" in response) {
          request.reject(new Error(response.error));
        } else {
          request.resolve(response.result);
        }
      };
      activeWorker.onerror = (event) => {
        event.preventDefault();
        if (worker === activeWorker) {
          failWorker(new Error(event.message || "Compiler worker failed."));
        }
      };
      activeWorker.onmessageerror = () => {
        if (worker === activeWorker) {
          failWorker(new Error("Could not read the compiler worker response."));
        }
      };
    }
    return worker;
  }

  return (source: string): Promise<CompileResult> =>
    new Promise((resolve, reject) => {
      const id = ++nextId;
      try {
        const activeWorker = getWorker();
        pending.set(id, { resolve, reject });
        activeWorker.postMessage({ id, source } satisfies CompileRequest);
      } catch (error) {
        if (pending.has(id)) {
          failWorker(error instanceof Error ? error : new Error(String(error)));
        } else {
          reject(error);
        }
      }
    });
}

export const compile = createCompiler();
