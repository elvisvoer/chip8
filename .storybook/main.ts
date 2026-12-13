import type { StorybookConfig } from "@storybook/svelte-vite";

const config: StorybookConfig = {
  stories: [
    "../src/ide/ui/**/*.stories.svelte",
    "../src/ide/menu/**/*.stories.svelte",
    "../src/ide/layout/**/*.stories.svelte",
  ],
  framework: {
    name: "@storybook/svelte-vite",
    options: { docgen: false },
  },
  features: { docgenServer: false },
};

export default config;
