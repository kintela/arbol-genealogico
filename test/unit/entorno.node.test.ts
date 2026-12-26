import { describe, expect, it } from "vitest";

describe("proyecto node", () => {
  it("se ejecuta sin DOM", () => {
    expect(typeof window).toBe("undefined");
  });
});
