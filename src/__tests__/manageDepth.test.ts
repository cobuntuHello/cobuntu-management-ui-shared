import { describe, it, expect } from "vitest";
import { MANAGE_DEPTH_CLASS, MANAGE_DEPTH_CSS } from "../manage/manageDepth";

/** Split a selector list on the commas that are NOT inside [..] or (..) (an attribute value can hold "rgba(1, 2, 3)"). */
function splitSelectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let cur = "";
  for (const ch of list) {
    if (ch === "[" || ch === "(") depth++;
    if (ch === "]" || ch === ")") depth--;
    if (ch === "," && depth === 0) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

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
      for (const part of splitSelectors(sel)) expect(part.startsWith(`.${MANAGE_DEPTH_CLASS}`)).toBe(true);
    }
  });

  it("uses greys and ink only, never the community's brand colour", () => {
    expect(MANAGE_DEPTH_CSS).not.toMatch(/--brand-color|var\(--primary/);
  });

  it("keeps the motion off for people who ask for none", () => {
    expect(MANAGE_DEPTH_CSS).toContain("prefers-reduced-motion:reduce");
  });

  // A field drawn without a ground (bg-transparent) sits inside its own box, like the attendee search
  // pill. The sunk-input rule painted a white box with a border inside that pill.
  it("leaves fields marked bg-transparent without a sunk box", () => {
    const css = MANAGE_DEPTH_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    const sunk = css.split("}").find((r) => r.includes("var(--mg-sunk)") && /\binput\b/.test(r.split("{")[0]!));
    expect(sunk).toBeTruthy();
    const fields = splitSelectors(sunk!.split("{")[0]!).filter((p) => /\b(input|textarea|select)\b/.test(p));
    expect(fields.length).toBe(3);
    for (const f of fields) expect(f).toContain(":not(.bg-transparent)");
  });
});
