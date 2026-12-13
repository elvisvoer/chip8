import { vi } from "vitest";

export function createTestContext(
  source: () => string,
  initialVisibility: (panel: string) => boolean = () => false,
) {
  return {
    source,
    closeMenus: vi.fn(),
    showPanel: vi.fn(),
    clearError: vi.fn(),
    showError: vi.fn(),
    showErrorMessage: vi.fn(),
    translate: vi.fn((key: string) => key),
    initialVisibility,
  };
}
