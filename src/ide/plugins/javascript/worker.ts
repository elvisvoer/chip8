/// <reference lib="webworker" />

declare const self: DedicatedWorkerGlobalScope;

function format(value: unknown): string {
  if (typeof value === "string") {
    return value;
  }
  if (value instanceof Error) {
    return String(value);
  }
  if (typeof value === "object" && value !== null) {
    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return String(value);
    }
  }
  return String(value);
}

for (const method of ["log", "info", "warn", "error", "debug"] as const) {
  console[method] = (...values: unknown[]) => {
    self.postMessage(values.map(format).join(" "));
  };
}

self.addEventListener("error", (event) => {
  self.postMessage(format(event.error ?? event.message));
  event.preventDefault();
});

self.addEventListener("unhandledrejection", (event) => {
  self.postMessage(format(event.reason));
  event.preventDefault();
});

self.addEventListener("message", (event: MessageEvent<string>) => {
  try {
    const result: unknown = globalThis.eval(event.data);
    if (result instanceof Promise) {
      void result.then(
        (value: unknown) => {
          if (value !== undefined) {
            self.postMessage(format(value));
          }
        },
        (error: unknown) => self.postMessage(format(error)),
      );
    } else if (result !== undefined) {
      self.postMessage(format(result));
    }
  } catch (error) {
    self.postMessage(format(error));
  }
});

export {};
