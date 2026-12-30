/**
 * Windows on a dark community (ENG-007).
 *
 * WHY THIS EXISTS. A popup, a sheet and a side drawer are drawn in the page's
 * own colour, over a see-through black layer. On a black page both disappear:
 * the layer is black over black and the window is the same black again, so
 * nothing said a window had opened.
 *
 * THE RULE. The layer and the window each carry a marker:
 *
 *     <div data-window-dim="" className="fixed inset-0 bg-black/40" />
 *     <div data-window="" style={{ background: "var(--bg-color)" }}>
 *
 * The community app says what the markers look like, in ONE place
 * (app/managed-surface.css) and on a dark community only: the window is lifted,
 * gets a thin edge, and the page behind it goes darker. The admin app and light
 * communities have no rule for them, so nothing changes there.
 *
 * `data-window="sm"` is a drawer that fills the screen on a phone. It is a page
 * of its own there, so it is lifted from 640px up only.
 *
 * WHAT IS NOT A WINDOW. A photo viewer, a camera, a strip over a photo, a
 * loader over a preview, a step that fills the whole screen. Say so where it is
 * drawn, with a `not-a-window:` comment and the reason.
 */
export interface UnmarkedWindow { line: number; found: string }

/** Black, or nearly, at 30% and up: enough to say "this covers the page". */
const DIM = /\bbg-(?:black|(?:zinc|gray|slate|neutral|stone)-9[05]0)\/(?:[3-9]\d|\[0?\.[3-9]\d*\])|\bbg-black(?=[ "'`])(?=[^\n]*opacity-)|rgba\(\s*\d{1,2}\s*,\s*\d{1,2}\s*,\s*\d{1,2}\s*,\s*0?\.[3-9]\d*\s*\)/g;
const COVERS = /\binset-0\b|\binset:\s*["'`]?0/;
/** The same thing written as a CSS rule inside a component's own <style>. */
const CSS_COVERS = /\binset:\s*0\s*;/;
const EXEMPT = "not-a-window:";

/**
 * What a source file draws as a window without saying so. Three things: a layer
 * that dims the page with no `data-window-dim`, a file that dims the page and
 * marks no window, and a file with an `aria-modal` that marks no window.
 */
export function findUnmarkedWindows(source: string): UnmarkedWindow[] {
  // Comments go, line numbers stay, and so does the one comment that matters.
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => (m.includes(EXEMPT) ? EXEMPT : "") + "\n".repeat(m.split("\n").length - 1))
    .replace(/(^|\s)\/\/[^\n]*/g, (m, lead: string) => lead + (m.includes(EXEMPT) ? EXEMPT : ""));
  const lineOf = (at: number) => code.slice(0, at).split("\n").length;
  const window = /\bdata-window\s*=/.test(code);
  const out: UnmarkedWindow[] = [];
  let dims = 0;

  for (const m of code.matchAll(DIM)) {
    // A CSS rule in a component's own style: one brace pair, with semicolons and no tag.
    const end = code.indexOf("}", m.index);
    const rule = code.slice(code.lastIndexOf("{", m.index), end < 0 ? undefined : end);
    if (rule.includes(";") && !/<[A-Za-z]/.test(rule)) {
      if (!CSS_COVERS.test(rule + ";")) continue;
      dims++;
      if (!/\bdata-window-dim\s*=/.test(code)) out.push({ line: lineOf(m.index), found: "dims the page without data-window-dim" });
      continue;
    }
    // The tag this class or style belongs to: from its `<` to the next one.
    const from = Math.max(...[...code.slice(0, m.index).matchAll(/<[A-Za-z][\w.]*(?=[\s>])/g)].slice(-1).map((t) => t.index), 0);
    const rest = code.slice(m.index).search(/<[A-Za-z/]/);
    const tag = code.slice(from, rest < 0 ? undefined : m.index + rest);
    if (!COVERS.test(tag) || tag.includes(EXEMPT) || /\bhover:$/.test(code.slice(0, m.index))) continue;
    dims++;
    if (!/\bdata-window-dim\s*=/.test(tag)) out.push({ line: lineOf(m.index), found: "dims the page without data-window-dim" });
  }
  if (dims > 0 && !window && out.length === 0) out.push({ line: 1, found: "dims the page and marks no window" });

  const modal = code.search(/(?<!\[)\baria-modal(?:\s*=(?!["'{]*false)|(?=[\s>]))/);
  if (dims === 0 && modal >= 0 && !window && !code.includes(EXEMPT)) out.push({ line: lineOf(modal), found: "is a dialog and marks no window" });
  return out;
}
