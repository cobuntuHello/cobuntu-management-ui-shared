import { describe, it, expect } from "vitest";
import { MANAGE_DEPTH_CLASS, MANAGE_DEPTH_CSS } from "../manage/manageDepth";

// The skin is white label and must never reach outside the Manage pages' own
// root: windows, the wizard and every other page share these class names.
describe("manage depth skin", () => {
  it("scopes every rule to the manage root", () => {
    const rules = MANAGE_DEPTH_CSS
      .replace(/\/\*[\s\S]*?\*\//g, "")
      .split("}")
      .map((r) => r.trim())
      .filter((r) => r && !r.startsWith("@media"))
      .map((r) => r.split("{")[0]!.trim())
      .filter(Boolean);
    expect(rules.length).toBeGreaterThan(10);
    for (const sel of rules) {
      for (const part of sel.split(",")) expect(part.trim().startsWith(`.${MANAGE_DEPTH_CLASS}`)).toBe(true);
    }
  });

  it("uses greys and ink only, never the community's brand colour", () => {
    expect(MANAGE_DEPTH_CSS).not.toMatch(/--brand-color|var\(--primary/);
  });

  it("keeps the motion off for people who ask for none", () => {
    expect(MANAGE_DEPTH_CSS).toContain("prefers-reduced-motion:reduce");
  });
});
