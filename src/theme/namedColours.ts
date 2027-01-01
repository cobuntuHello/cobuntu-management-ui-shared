/**
 * The named colours of the Manage pages and the create wizards (ENG-006).
 *
 * WHY THIS EXISTS. The Manage pages were drawn light: white cards, near-black
 * text, grey hairlines, written as plain CSS. A community picks its own
 * colours, and on a black one that gave white cards under white text. Tailwind
 * classes were already re-pointed by the community app (its
 * app/managed-surface.css), but nothing can re-point a literal `#fff`.
 *
 * THE RULE. In a file a member or a host sees on a community's own page, a
 * neutral, a hairline, or a red, amber, green or blue note is written as a NAME
 * with its light value as the fallback:
 *
 *     color: var(--mg-ink, #18181b)
 *     className="bg-[color:var(--mg-paper,#fff)]"
 *     border: 1px solid color-mix(in srgb, var(--mg-ink,#151515) 8%, transparent)
 *
 * The community app sets the names, in ONE place, on a dark community only.
 * Everyone else (light communities, the admin app, partner sites) sets none
 * and gets the fallback, so the light look is exactly what is written here.
 *
 * WHAT STAYS A LITERAL. Colour that is not the page's: a brand mark (Stripe,
 * WhatsApp, Cobuntu's own cards), a switch's knob, text on the dark strip over
 * a photo, a QR code, an email preview.
 *
 * THE COMMUNITY'S OWN COLOUR has its own list, BRAND_COLOURS below.
 *
 * PAIRS. Text and the fill under it always move together. Never name one half:
 * `--mg-warn` belongs on `--mg-warn-wash`, `--mg-on-ink` on `--mg-ink`.
 */
export const NAMED_COLOURS = {
  "--mg-ink": "Main text, and the fill of a neutral solid button",
  "--mg-ink2": "Second text: icons, labels",
  "--mg-ink3": "Third text: hints",
  "--mg-on-ink": "Text on a fill of --mg-ink",
  "--mg-on-brand": "Text on a fill of the brand colour",
  "--mg-brand-ink": "The community's colour as text or an outline on --mg-paper: a link, an outlined button",
  "--mg-paper": "A card, a window, a row",
  "--mg-wash": "A faint panel behind cards",
  "--mg-well-flat": "An icon's tile, a segmented control, a quiet button",
  "--mg-line": "A hairline",
  "--mg-shine": "The highlight along a raised card's top edge",
  "--mg-track": "A switch that is off, a drag handle, an empty bar",
  "--mg-danger": "Red text",
  "--mg-danger-wash": "The fill under it",
  "--mg-warn": "Amber text",
  "--mg-warn-wash": "The fill under it",
  "--mg-ok": "Green text",
  "--mg-ok-wash": "The fill under it",
  "--mg-info": "Blue text",
  "--mg-info-wash": "The fill under it",
  "--mg-violet": "Violet text",
  "--mg-violet-wash": "The fill under it (Stripe's notice)",
} as const;

/**
 * Where a page or a wizard shows the COMMUNITY'S colour, and the neutral tile
 * an icon sits on. The community app sets these for EVERY community, light or
 * dark. The admin app and partner sites set none and keep the fallback.
 *
 * An icon that only decorates never gets a colour of its own: a teal or a pink
 * that belongs to no one's brand reads as a mistake beside the others. Red,
 * amber and green are left for what they mean (delete, waiting, live).
 */
export const BRAND_COLOURS = {
  "--mg-fill": "The fill of a main button: Next, Save, Create",
  "--mg-on-fill": "What is written on it",
  "--mg-accent": "The fill of what is on or done: a switch, the progress bar, a check",
  "--mg-on-accent": "The knob or the check on it",
  "--mg-edge": "The border of what is picked: the accent, pulled towards the text colour so a pale brand still shows",
  "--mg-tile": "The tile of an icon that only decorates",
  "--mg-tile-ink": "The icon on it",
} as const;

const NAMED = /var\(--mg-[a-z0-9-]+,\s*((?:[^()]|\((?:[^()]|\((?:[^()]|\([^()]*\))*\))*\))*)\)/g;
const share = (percent: string) => String(Math.round(Number(percent) * 100) / 10000).replace(/^0(?=\.)/, "");

/**
 * The styles as a page that sets no name reads them: every name replaced by its
 * fallback, and a tint of the ink written the short way. Tests use it to say
 * what the light look is without repeating the names.
 */
export function lightLook(css: string): string {
  let out = css;
  for (let before = ""; before !== out; ) {
    before = out;
    out = out.replace(NAMED, "$1");
  }
  return out
    .replace(/color-mix\(in[ _]srgb,[ _]?#151515[ _]([\d.]+)%,[ _]?transparent\)/g, (_m, p: string) => `rgba(21,21,21,${share(p)})`)
    .replace(/color-mix\(in[ _]srgb,[ _]?#18181b[ _]([\d.]+)%,[ _]?transparent\)/g, (_m, p: string) => `rgba(24,24,27,${share(p)})`)
    .replace(/\[color:(#[0-9a-fA-F]{3,8}|rgba\([^\]]*\))\]/g, "[$1]");
}

function luminance(hex: string): number {
  const h = hex.slice(1);
  const full = h.length === 3 ? [...h].map((c) => c + c).join("") : h;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(full.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

const LITERAL = /(?<![-\w])(background|backgroundColor|background-color|color|bg|text)(: ?["'`]?|-\[)(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})\b/g;

/** The community's own colour, which can be as light as yellow. */
const BRAND_FILL = "--brand-color|--primary-btn-bg|--accent-color|--cw2-accent|--mg-fill|--mg-accent";
const WHITE_TEXT = /(?<![-\w])color"?\s*:\s*[^;,}]*?["'`]?(#fff(?:fff)?|white)\b/i;

/**
 * White text on the community's colour. It reads on most brands and vanishes on
 * a yellow one; `var(--brand-contrast,#fff)` is white or black, whichever reads.
 * A complete CSS rule is judged alone, a style object by the lines around it.
 */
function whiteOnBrand(lines: string[], i: number, constants: string[]): boolean {
  const line = lines[i]!;
  if (!WHITE_TEXT.test(line)) return false;
  const fill = new RegExp(`background(?:Color|-color)?"?\\s*:[^;}]*(?:${[BRAND_FILL, ...constants.map((c) => `\\b${c}\\b`)].join("|")})`);
  const around = /\{[^{}]*:[^{}]*\}/.test(line) ? [line] : lines.slice(Math.max(0, i - 2), i + 3);
  return around.some((l) => fill.test(l));
}

export interface FixedColour { line: number; found: string }

/**
 * The fixed near-black text and near-white fills in a source file: the two
 * halves of ENG-006. A literal that sits inside a name's fallback is fine, and
 * so is one on a line that says `fixed-colour:` and why.
 */
export function findFixedColours(source: string): FixedColour[] {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, (m) => (/fixed-colour:/.test(m) ? "fixed-colour:" : "") + "\n".repeat(m.split("\n").length - 1))
    .split("\n");
  // `const BRAND = "var(--brand-color, …)"`, used by name further down.
  const constants = [...source.matchAll(new RegExp(`const (\\w+) = ["'\`]var\\((?:${BRAND_FILL})[^"'\`]*["'\`]`, "g"))].map((m) => m[1]!);
  const out: FixedColour[] = [];
  code.forEach((line, i) => {
    if (/^\s*\/\//.test(line) || line.includes("fixed-colour:") || code[i - 1]?.includes("fixed-colour:")) return;
    if (whiteOnBrand(code, i, constants)) out.push({ line: i + 1, found: "white text on the brand colour" });
    for (const m of line.matchAll(LITERAL)) {
      const fill = /^(background|bg)/.test(m[1]!);
      const y = luminance(m[3]!);
      if (fill ? y > 0.8 : y < 0.12) out.push({ line: i + 1, found: `${m[1]} ${m[3]}` });
    }
  });
  return out;
}
