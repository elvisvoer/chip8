declare module "js-tokens" {
  export default function jsTokens(
    source: string,
  ): Iterable<{ type: string; value: string }>;
}
