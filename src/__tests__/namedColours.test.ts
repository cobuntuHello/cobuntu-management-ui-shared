import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { MANAGE_DEPTH_CSS } from "../manage/manageDepth";
import { BRAND_COLOURS, NAMED_COLOURS, findFixedColours, lightLook } from "../theme/namedColours";

/*
 * [ENG-006] The Manage pages were unreadable on a dark community: white boxes
 * under white text, dark text on a dark page. Both came from fixed colours.
 * These tests keep fixed colours out of this package; the event, product and
 * course packages run the same scan on theirs.
 */
const SRC = resolve(process.cwd(), "src");
/** Drawings, not page furniture: made covers are the same picture everywhere. */
const NOT_THE_PAGE = new Set(["__tests__", "covers"]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return NOT_THE_PAGE.has(name) ? [] : files(p);
    return /\.(ts|tsx|css)$/.test(name) ? [p] : [];
  });
}

describe("[ENG-006] named colours", () => {
  const all = files(SRC).map((f) => ({ file: relative(SRC, f), source: readFileSync(f, "utf8") }));

  it("no fixed near-black text and no fixed near-white fill", () => {
    const hits = all.flatMap(({ file, source }) => findFixedColours(source).map((h) => `${file}:${h.line}  ${h.found}`));
    expect(hits, "Name the colour (see theme/namedColours.ts), or say why it must stay with a `fixed-colour:` comment").toEqual([]);
  });

  it("every name in use is one the community app knows, and carries its light value", () => {
    // Set by the manage root itself, from the names above (manage/manageDepth.ts).
    const local = new Set([...MANAGE_DEPTH_CSS.matchAll(/(--mg-[a-z0-9-]+):/g)].map((m) => m[1]!));
    const problems: string[] = [];
    for (const { file, source } of all) {
      if (file === "theme/namedColours.ts") continue;
      for (const m of source.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/var\((--mg-[a-z0-9-]+)\s*([,)])/g)) {
        if (local.has(m[1]!)) continue;
        if (!(m[1]! in NAMED_COLOURS || m[1]! in BRAND_COLOURS)) problems.push(`${file}: ${m[1]} is in neither list`);
        else if (m[2] !== ",") problems.push(`${file}: ${m[1]} has no light value`);
      }
    }
    expect([...new Set(problems)]).toEqual([]);
  });
});

describe("[ENG-006] findFixedColours", () => {
  it("finds the two halves of the bug, in CSS, in a style prop and in a class", () => {
    expect(findFixedColours(".a{background:#fff;color:#18181b}").map((h) => h.found)).toEqual(["background #fff", "color #18181b"]);
    expect(findFixedColours('<p style={{ color: "#151515" }} className="bg-[#fafafa]">')).toHaveLength(2);
  });

  it("lets a named colour, a mid tone and an explained exception through", () => {
    expect(findFixedColours(".a{background:var(--mg-paper,#fff);color:var(--mg-ink,#18181b)}")).toEqual([]);
    expect(findFixedColours(".a{color:#fff;background:#18181b}")).toEqual([]);
    expect(findFixedColours("/* fixed-colour: a switch knob */ .a{background:#fff}")).toEqual([]);
    expect(findFixedColours('// fixed-colour: a logo sits on white\nconst a = "bg-[#fff]";')).toEqual([]);
  });

  it("finds white text on the community's colour, which can be yellow", () => {
    expect(findFixedColours(".a{background:var(--brand-color,#18181b);color:#fff}")).toHaveLength(1);
    expect(findFixedColours('const BRAND = "var(--brand-color, #18181b)";\nconst s = {\n  background: on ? BRAND : FILL,\n  color: on ? "#fff" : INK,\n};').map((h) => h.line)).toEqual([4]);
    expect(findFixedColours(".a{background:var(--brand-color,#18181b);color:var(--brand-contrast,#fff)}")).toEqual([]);
    // [ENG-007] The same colour by the names the wizards use.
    expect(findFixedColours(".a{background:var(--mg-fill,#18181b);color:#fff}")).toHaveLength(1);
    expect(findFixedColours(".a{background:var(--mg-accent,#18181b);color:var(--mg-on-accent,#fff)}")).toEqual([]);
    // The rule beside it is another element.
    expect(findFixedColours(".a{background:var(--brand-color,#18181b)}\n.b{background:#b91c1c;color:#fff}")).toEqual([]);
  });

  it("reports the right line under a comment of several lines", () => {
    expect(findFixedColours("/*\n * why\n */\n.a{color:#111}")).toEqual([{ line: 4, found: "color #111" }]);
  });
});

describe("[ENG-006] lightLook", () => {
  it("gives back what a page without the names shows", () => {
    expect(lightLook("color:var(--mg-ink,#18181b)")).toBe("color:#18181b");
    expect(lightLook("background:var(--mg-paper,linear-gradient(180deg,#fff 0%,#fafafa 100%))")).toBe("background:linear-gradient(180deg,#fff 0%,#fafafa 100%)");
    expect(lightLook("border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)")).toBe("border:1px solid rgba(21,21,21,.08)");
    expect(lightLook("text-[color:var(--mg-ink,#151515)]")).toBe("text-[#151515]");
  });

  it("leaves the community's own variables alone", () => {
    expect(lightLook("color:var(--text-color,#18181b)")).toBe("color:var(--text-color,#18181b)");
  });
});
