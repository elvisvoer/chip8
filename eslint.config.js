import babelParser from "@babel/eslint-parser";
import svelteParser from "svelte-eslint-parser";

const parserOptions = {
  requireConfigFile: false,
  babelOptions: { plugins: ["@babel/plugin-syntax-typescript"] },
};

export default [
  {
    ignores: [
      "dist/**",
      "dist-ssr/**",
      "storybook-static/**",
      "coverage/**",
      "playwright-report/**",
      "test-results/**",
      "component-test-results/**",
      "src/chip8/asm/asm.js",
      "src/chip8/tinyc8/tinyc8.js",
    ],
  },
  {
    files: ["**/*.{js,ts}"],
    languageOptions: { parser: babelParser, parserOptions },
    rules: { curly: ["error", "all"] },
  },
  {
    files: ["**/*.svelte"],
    languageOptions: {
      parser: svelteParser,
      parserOptions: { ...parserOptions, parser: "@babel/eslint-parser" },
    },
    rules: { curly: ["error", "all"] },
  },
];
