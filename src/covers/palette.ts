import { contrast, luminance, mixRgb, parseCssColor, rgbToHex, type Rgb } from "../lib/color";
import type { CoverBrand, CoverGround } from "./types";

/** The colours one made cover is printed in. */
export interface CoverPalette {
    /** The flat ground. */
    ground: string;
    /** The one ink for everything on it. Always reaches 4.5:1 on the ground. */
    ink: string;
    /** The plate's short rule: the community's accent where it reads, else the ink. */
    accent: string;
}

/** Small text sits on every cover, so ink is held to the small-text bar. */
const INK_CONTRAST = 4.5;
/** The accent is one short rule, not text: a lower bar is enough. */
const ACCENT_CONTRAST = 2.2;
/** Brands lighter than this (a yellow, a lilac) are "light": their deep ground mixes toward the text colour. */
const LIGHT_BRAND = 0.45;

const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const NEAR_BLACK: Rgb = [17, 17, 17];
/** What the app's theme falls back to (lib/theme.ts in the community app). */
const DEFAULT_BG: Rgb = WHITE;
const DEFAULT_TEXT: Rgb = [10, 10, 10];
/** For a brand colour that is not a plain colour (a gradient): a neutral dark. */
const DEFAULT_BRAND: Rgb = [31, 41, 55];

/**
 * The ground and ink for one of the three grounds, from the community's own
 * colours only:
 *   brand  its brand colour
 *   deep   the brand shaded toward black (light brands: mixed toward the text colour)
 *   page   its page colour (a dark page falls back to the page colour as it is)
 * The ink is the first of a short list of the community's colours that reads
 * on the ground, so most covers are printed in a colour the community owns.
 */
export function coverPalette(brand: CoverBrand, ground: CoverGround): CoverPalette {
    const b = parseCssColor(brand.brandColor) ?? DEFAULT_BRAND;
    const bg = parseCssColor(brand.bgColor) ?? DEFAULT_BG;
    const text = parseCssColor(brand.textColor) ?? DEFAULT_TEXT;
    const accent = parseCssColor(brand.accentColor);

    const page = luminance(bg) > 0.5 ? bg : null;
    const darkText = luminance(text) < 0.2 ? text : bg;
    const lightBrand = luminance(b) > LIGHT_BRAND;
    const deep = lightBrand ? mixRgb(b, darkText, 0.22) : mixRgb(b, BLACK, 0.58);

    const g = ground === "brand" ? b : ground === "deep" ? deep : page ?? bg;
    const preferred: Rgb[] =
        ground === "page" ? [b, text, NEAR_BLACK]
        : ground === "deep" ? [...(lightBrand ? [b] : []), page ?? WHITE, WHITE, text, NEAR_BLACK]
        : [page ?? WHITE, WHITE, text, darkText, NEAR_BLACK];
    // Every colour reaches 4.58:1 against pure white or pure black, so ending
    // the list with both means some ink always reads (a mid teal clears only
    // 4.35:1 against white and near-black, but 4.8:1 against black).
    const candidates = [...preferred, WHITE, BLACK];
    const ink = candidates.find((c) => contrast(g, c) >= INK_CONTRAST)!;
    const rule = accent && rgbToHex(accent) !== rgbToHex(b) && contrast(g, accent) >= ACCENT_CONTRAST ? accent : ink;

    return { ground: rgbToHex(g), ink: rgbToHex(ink), accent: rgbToHex(rule) };
}
