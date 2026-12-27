/**
 * Colour maths shared by everything in this package that picks an ink for a
 * ground: the listing page banner (listings/v2/bannerInk.ts) and the made
 * listing covers (covers/palette.ts). Pure and framework-free, so a server
 * route can use it too.
 */

export type Rgb = [number, number, number];

/** "#abc" or "#aabbcc" (with or without the #) as RGB; null for anything else. */
export function hexToRgb(hex: string): Rgb | null {
    const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return null;
    const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

/** RGB as "#rrggbb". Channels are rounded and clamped to 0..255. */
export function rgbToHex(rgb: Rgb): string {
    return `#${rgb.map((c) => Math.max(0, Math.min(255, Math.round(c))).toString(16).padStart(2, "0")).join("")}`;
}

/**
 * A computed CSS colour ("rgb(107, 35, 22)", "rgba(0, 0, 0, 0)", "#6b2316")
 * as RGB; null when it is see-through or not a colour we can read.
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

/** WCAG relative luminance, 0 (black) to 1 (white). */
export function luminance([r, g, b]: Rgb): number {
    const ch = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4); };
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b);
}

/** WCAG contrast ratio, 1 to 21. 4.5 is the bar for small text. */
export function contrast(a: Rgb, b: Rgb): number {
    const la = luminance(a), lb = luminance(b);
    return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

/** `a` laid at `share` (0..1) over `b`: the colour CSS `color-mix(in srgb, a share, b)` gives. */
export function mixRgb(a: Rgb, b: Rgb, share: number): Rgb {
    return [0, 1, 2].map((i) => a[i] * share + b[i] * (1 - share)) as Rgb;
}
