import { afterEach, beforeEach, expect, vi, type MockInstance } from "vitest";

/** Fail these tests on unexpected diagnostics; expected failures must name their exact output. */
export function expectCleanConsole() {
  let errors: MockInstance<typeof console.error>;
  let warnings: MockInstance<typeof console.warn>;
  let expectedErrors: unknown[][];
  let expectedWarnings: unknown[][];

  beforeEach(() => {
    expectedErrors = [];
    expectedWarnings = [];
    errors = vi.spyOn(console, "error").mockImplementation(() => {});
    warnings = vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  afterEach(() => {
    try {
      expect(errors.mock.calls, "Unexpected console.error output").toEqual(
        expectedErrors
      );
      expect(warnings.mock.calls, "Unexpected console.warn output").toEqual(
        expectedWarnings
      );
    } finally {
      errors.mockRestore();
      warnings.mockRestore();
    }
  });

  return {
    error: (...args: unknown[]) => expectedErrors.push(args),
    warn: (...args: unknown[]) => expectedWarnings.push(args),
  };
}
