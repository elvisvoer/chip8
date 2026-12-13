import type { PluginContext } from "../types.ts";
import { compileSource } from "./run.ts";

export function compileForCommand(context: PluginContext) {
  context.closeMenus();
  let result: ReturnType<typeof compileSource>;
  try {
    result = compileSource(context.source());
  } catch (error) {
    context.showError(error);
    return null;
  }
  context.clearError();
  return result;
}
