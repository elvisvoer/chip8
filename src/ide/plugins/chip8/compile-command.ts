import type { PluginContext } from "../types.ts";
import { compileSource } from "./run.ts";

export function compileForCommand(context: PluginContext) {
  context.closeMenus();
  let result: ReturnType<typeof compileSource>;
  try {
    result = compileSource(context.source());
  } catch (error) {
    context.showCompileError(error);
    return null;
  }
  context.clearCompileError();
  return result;
}
