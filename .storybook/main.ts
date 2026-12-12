import type { StorybookConfig } from "@storybook/svelte-vite";

const config: StorybookConfig = {
  stories: ["../src/ide/ui/**/*.stories.svelte"],
  framework: {
    name: "@storybook/svelte-vite",
    options: { docgen: false },
  },
  features: { docgenServer: false },
};

export default config;
