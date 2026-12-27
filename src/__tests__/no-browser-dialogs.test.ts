/**
 * The browser's own confirm / alert / prompt never appear in a shared window:
 * they cannot be themed, they name the domain, and on a phone they read as a
 * warning from the browser. Ask with `DiscardPrompt` or `ConfirmLeaveModal`.
 */
import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";

const src = resolve(__dirname, "..");
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? files(join(dir, e.name)) : /(?<!\.test)\.tsx?$/.test(e.name) ? [join(dir, e.name)] : []);

const withoutComments = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");

/** `confirm(` alone is also what a function of that name is called; that one takes an object. */
const NATIVE = [
  /\b(?:window|globalThis)\.(?:confirm|alert|prompt)\s*\(/,
  /(?<![\w.$])(?:alert|prompt)\s*\((?!\s*\))/,
  /(?<![\w.$])confirm\s*\(\s*(?:t\(|["'`])/,
];

describe("no browser dialogs", () => {
  it("no component opens one", () => {
    const found = files(src).filter((f) => !f.includes("__tests__"))
      .filter((f) => { const s = withoutComments(readFileSync(f, "utf8")); return NATIVE.some((r) => r.test(s)); })
      .map((f) => relative(src, f));
    expect(found).toEqual([]);
  });

  it("knows one when it sees one, and leaves ours alone", () => {
    const hit = (s: string) => NATIVE.some((r) => r.test(s));
    for (const s of ['window.confirm("x")', "alert(err.message)", 'window.prompt(t("a"), b)', 'if (!confirm(t("sure"))) return;']) expect(hit(s)).toBe(true);
    for (const s of ["await confirm({ title })", "async function confirm() {", "event.prompt()"]) expect(hit(s)).toBe(false);
  });
});
