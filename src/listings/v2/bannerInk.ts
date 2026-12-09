/**
 * THE LISTING BANNER, THE TEJAHOUSE.COM WAY (option A, "the stamp", picked
 * 9 Dec 2026 on the listing canvas, board 12c).
 *
 * tejahouse.com's event pages draw their first screen as one flat colour pair
 * under a paper grain: the ground, and ONE ink for everything on it (title,
 * date, links, and one drawing used as a stamp). No photo, blur, glow, shadow
 * or tilted card. The app's banner does the same with what every community
 * already has: its brand colour is the ground, and its logo, printed in the
 * ink, is the stamp.
 *
 * Two pure decisions live here so they can be tested without a browser:
 *   pickInk       which ink reads on the ground (gold first, as today)
 *   stampAlpha    which parts of a logo become ink when it is printed
 */

export type Rgb = [number, number, number];

/** The banner's inks, in order of preference. Gold is the one today's banner already uses. */
export const INK_GOLD = "#e0a94e";
export const INK_CREAM = "#f6efe3";
export const INK_DARK = "#191714";

export function hexToRgb(hex: string): Rgb | null {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/**
 * A computed CSS colour ("rgb(107, 35, 22)", "rgba(0, 0, 0, 0)", "#6b2316")
 * as RGB; null when it is see-through or not a colour we can read (then the
 * banner keeps its default ink).
 */
export function parseCssColor(value: string | null | undefined): Rgb | null {
    if (!value) return null;
    const v = value.trim();
    if (v.startsWith("#")) return hexToRgb(v);
    const m = /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:[\s,/]+([\d.]+%?))?\s*\)$/i.exec(v);
    if (!m) return null;
    if (m[4] != null) {
        const a = m[4].endsWith("%") ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
        if (a < 0.5) return null;
    }
    return [Math.round(+m[1]), Math.round(+m[2]), Math.round(+m[3])];
}

function luminance([r, g, b]: Rgb): number {
    const ch = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

export function contrast(a: Rgb, b: Rgb): number {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/**
 * The one ink for a ground: gold whenever it reads (4.5:1, body-text
 * contrast, since the date and the "Listed on" line are small), else whichever
 * of cream and near-black reads best. A pale brand colour (a yellow, a white)
 * gets the dark ink; a mid-tone that gold can't clear gets cream. Where
 * neither reaches 4.5:1, pure white or black.
 */
export function pickInk(ground: Rgb | null): string {
    if (!ground) return INK_GOLD;
    const gold = hexToRgb(INK_GOLD)!;
    if (contrast(ground, gold) >= 4.5) return INK_GOLD;
    const cream = hexToRgb(INK_CREAM)!, dark = hexToRgb(INK_DARK)!;
    const soft = contrast(ground, cream) >= contrast(ground, dark) ? INK_CREAM : INK_DARK;
    if (contrast(ground, hexToRgb(soft)!) >= 4.5) return soft;
    // A few mid-tones (a bright green, an orange) sit where neither cream nor
    // near-black reaches 4.5:1; pure white or black always does.
    return contrast(ground, [255, 255, 255]) >= contrast(ground, [0, 0, 0]) ? "#ffffff" : "#000000";
}

/** Solid enough to count as part of the logo (soft antialiased fringes don't). */
const OPAQUE = 200;
/** Colour distance under which two pixels count as the same colour (RGB, 0 to 441). */
const SAME = 48;
/** Distance over which a pixel goes from no ink to full ink (antialiased edges stay smooth). */
const RAMP = 96;

function dist(d: ArrayLike<number>, i: number, c: Rgb): number {
    const dr = d[i] - c[0], dg = d[i + 1] - c[1], db = d[i + 2] - c[2];
    return Math.sqrt(dr * dr + dg * dg + db * db);
}

/**
 * How a logo prints in one ink: the alpha of each pixel (0 to 255), or null
 * when it can't be printed honestly (then the banner shows the logo as it is).
 *
 *   PLATE   the logo's commonest colour is a plate its mark sits ON: FSC's
 *           maroon disc, a white square behind a JPG mark. "On" means the
 *           mark has the plate on all four sides (a rim outside the plate,
 *           like FSC's thin white one, is allowed). The plate drops away into
 *           the banner's ground and everything else becomes ink: FSC's cream
 *           letters and rings print gold on maroon, like a TEJÁ stamp.
 *   SHAPE   no plate (a wordmark on a see-through background, in one colour
 *           or several): the whole shape becomes ink, a silhouette.
 *   NONE    no plate and nothing see-through (a photo used as a logo): a
 *           silhouette would be a solid square, so it is left as it is.
 */
export function stampAlpha(data: ArrayLike<number>, width: number, height: number): Uint8ClampedArray | null {
    const n = width * height;
    if (!n || data.length < n * 4) return null;
    const solid = (p: number) => data[p * 4 + 3] >= OPAQUE;

    // The commonest solid colour (4 bits a channel).
    let opaqueCount = 0;
    const buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
    for (let p = 0; p < n; p++) {
        if (!solid(p)) continue;
        opaqueCount++;
        const i = p * 4;
        const key = ((data[i] >> 4) << 8) | ((data[i + 1] >> 4) << 4) | (data[i + 2] >> 4);
        const bk = buckets.get(key) ?? { n: 0, r: 0, g: 0, b: 0 };
        bk.n++; bk.r += data[i]; bk.g += data[i + 1]; bk.b += data[i + 2];
        buckets.set(key, bk);
    }
    if (!opaqueCount) return null;
    let top = { n: 0, r: 0, g: 0, b: 0 };
    for (const bk of buckets.values()) if (bk.n > top.n) top = bk;

    // One colour spreads over neighbouring buckets (noise, a soft gradient):
    // the plate is every solid pixel close to it.
    const seed: Rgb = [top.r / top.n, top.g / top.n, top.b / top.n];
    let near = 0, r = 0, g = 0, b = 0;
    for (let p = 0; p < n; p++) {
        if (!solid(p) || dist(data, p * 4, seed) >= SAME) continue;
        near++; r += data[p * 4]; g += data[p * 4 + 1]; b += data[p * 4 + 2];
    }
    const plate: Rgb = [r / near, g / near, b / near];
    const onPlate = (p: number) => solid(p) && dist(data, p * 4, plate) < SAME;

    // Is the rest ON the plate? Walk from a sample of the other solid pixels in
    // the four directions: each must meet the plate before the background.
    const others: number[] = [];
    for (let p = 0; p < n; p++) if (solid(p) && !onPlate(p)) others.push(p);
    const meets = (p: number, dx: number, dy: number) => {
        let x = p % width, y = (p - x) / width;
        for (;;) {
            x += dx; y += dy;
            if (x < 0 || y < 0 || x >= width || y >= height) return false;
            const q = y * width + x;
            if (!solid(q)) return false;
            if (onPlate(q)) return true;
        }
    };
    const step = Math.max(1, Math.floor(others.length / 2000));
    let sampled = 0, enclosed = 0;
    for (let k = 0; k < others.length; k += step) {
        const p = others[k];
        sampled++;
        if (meets(p, 1, 0) && meets(p, -1, 0) && meets(p, 0, 1) && meets(p, 0, -1)) enclosed++;
    }
    const hasPlate = near / opaqueCount >= 0.3 && others.length / n >= 0.005 && enclosed / sampled >= 0.6;

    const out = new Uint8ClampedArray(n);
    if (hasPlate) {
        for (let p = 0; p < n; p++) {
            const a = data[p * 4 + 3];
            if (!a) continue;
            const t = Math.max(0, Math.min(1, (dist(data, p * 4, plate) - SAME) / RAMP));
            out[p] = Math.round(a * t);
        }
        return out;
    }
    if (opaqueCount / n >= 0.95) return null;
    for (let p = 0; p < n; p++) out[p] = data[p * 4 + 3];
    return out;
}
