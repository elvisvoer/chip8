import type { PluginContext } from "../types.ts";
import type { createCompiler } from "./compiler-client.ts";

export async function compileForCommand(
  context: PluginContext,
  compile: ReturnType<typeof createCompiler>,
) {
  context.closeMenus();
  let result: Awaited<ReturnType<typeof compile>>;
  try {
    result = await compile(context.source());
  } catch (error) {
    context.showError(error);
    return null;
  }
  context.clearError();
  return result;
}
