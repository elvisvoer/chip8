import type { Preview } from "@storybook/svelte-vite";
import "../src/style.css";

const preview: Preview = {
  parameters: {
    layout: "padded",
  },
};

export default preview;
