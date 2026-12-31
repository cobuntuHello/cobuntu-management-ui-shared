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

  // The quick actions (Share, Settings, Delete) are drawn by the events and products packages; this
  // skin repaints them on all three Manage pages.
  describe("quick actions", () => {
    const css = MANAGE_DEPTH_CSS.replace(/\/\*[\s\S]*?\*\//g, "");
    const ruleFor = (selector: string) => css.split("}").find((r) => r.split("{")[0]!.trim() === selector)?.split("{")[1] ?? "";
    const px = (value: string) => value.trim().split(/\s+/).map((v) => parseFloat(v));

    /** How far an outer shadow reaches past its box on each side. */
    function reach(shadow: string) {
      const out = { top: 0, side: 0, bottom: 0 };
      for (const layer of shadow.split(/,(?![^(]*\))/)) {
        if (layer.includes("inset")) continue;
        const [, y, blur, spread = 0] = layer.replace(/rgba\([^)]*\)/, "").trim().split(/\s+/).map((v) => parseFloat(v));
        out.top = Math.max(out.top, blur! + spread - y!);
        out.side = Math.max(out.side, blur! + spread);
        out.bottom = Math.max(out.bottom, blur! + spread + y!);
      }
      return out;
    }

    // The icon slot is 18px with no radius: a ground on it is a grey square stuck to the icon.
    it("paints no ground behind the icons", () => {
      const painted = css.split("}").filter((r) => /-(qa|hd)-ico/.test(r.split("{")[0]!) && /background|box-shadow/.test(r.split("{")[1] ?? ""));
      expect(painted).toEqual([]);
    });

    it("leaves Delete's icon red, like its label", () => {
      const inked = css.split("}").map((r) => r.split("{")[0]!.trim()).filter((sel) => /-qa-ico/.test(sel));
      expect(inked).toHaveLength(1);
      expect(inked[0]).toContain(':not([class*="-qa-del"])');
    });

    // The row scrolls sideways, so it cuts off anything outside its padding.
    it("leaves the row enough room for the whole hover shadow", () => {
      const hover = css.match(/--mg-raised-h:([^;}]*(?:\([^)]*\)[^;}]*)*)/)![1]!;
      const need = reach(hover);
      expect(need.bottom).toBeGreaterThan(8);
      const [top, side, bottom] = px(ruleFor('.mg-depth [class*="-qa-wrap"]>nav').match(/padding:([^;]+)/)![1]!);
      expect(bottom!).toBeGreaterThanOrEqual(need.bottom);
      expect(side!).toBeGreaterThanOrEqual(need.side);
      // The tile also lifts by 1px.
      expect(top!).toBeGreaterThanOrEqual(need.top + 1);
    });

    // The packages draw the row with 2px above and 8px below; what is added must be given back.
    it("gives the added room back, so nothing around the row moves", () => {
      const rule = ruleFor('.mg-depth [class*="-qa-wrap"]>nav');
      const [top, side, bottom] = px(rule.match(/padding:([^;]+)/)![1]!);
      expect(px(rule.match(/margin:([^;]+)/)![1]!)).toEqual([2 - top!, -side!, 8 - bottom!]);
    });

    it("does not lift an action that is off", () => {
      const lifts = css.split("}").map((r) => r.split("{")[0]!).filter((sel) => /-qa-tile[^,]*:hover/.test(sel));
      expect(lifts.length).toBeGreaterThan(0);
      for (const sel of lifts) expect(sel).toContain(':not(:disabled):not([aria-disabled="true"]):hover');
    });
  });
});
