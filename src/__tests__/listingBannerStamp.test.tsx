import { render } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { contrast, hexToRgb, parseCssColor } from "../lib/color";
import { INK_CREAM, INK_DARK, INK_GOLD, pickInk, stampAlpha } from "../listings/v2/bannerInk";
import { Banner } from "../listings/v2/merged";
import { bannerFontCss, themeVars } from "../listings/v2/styles";

/**
 * The listing banner, option A ("the stamp", listing canvas board 12c): the
 * community's brand colour as a flat ground, ONE ink for every word on it, and
 * the community's logo printed in that ink. What is pinned here is what makes
 * it read like tejahouse.com's event pages and stay legible for any community.
 */

/** A w x h RGBA image filled by `px(x, y)`. */
function image(w: number, h: number, px: (x: number, y: number) => [number, number, number, number]) {
    const d = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(px(x, y), (y * w + x) * 4);
    return d;
}
const MAROON: [number, number, number, number] = [107, 35, 22, 255];
const CREAM: [number, number, number, number] = [247, 238, 222, 255];
const CLEAR: [number, number, number, number] = [0, 0, 0, 0];

describe("pickInk: one ink that reads on the community's colour", () => {
    it("keeps today's gold on dark grounds (FSC maroon, PBN navy, a black brand)", () => {
        expect(pickInk(hexToRgb("#6B2316"))).toBe(INK_GOLD);
        expect(pickInk(hexToRgb("#1b2939"))).toBe(INK_GOLD);
        expect(pickInk(hexToRgb("#18181b"))).toBe(INK_GOLD);
    });

    it("switches to the dark ink on a pale brand colour, where gold would vanish", () => {
        expect(pickInk(hexToRgb("#f5d000"))).toBe(INK_DARK);
        expect(pickInk(hexToRgb("#ffffff"))).toBe(INK_DARK);
    });

    it("uses cream on a mid-tone that gold can't clear", () => {
        expect(pickInk(hexToRgb("#c0392b"))).toBe(INK_CREAM);
    });

    it("always reaches body-text contrast (4.5:1) for these brand colours", () => {
        for (const hex of ["#6B2316", "#1b2939", "#f5d000", "#c0392b", "#2e7d32", "#7b1fa2", "#ff7043"]) {
            const ground = hexToRgb(hex)!;
            expect(contrast(ground, hexToRgb(pickInk(ground))!)).toBeGreaterThanOrEqual(4.5);
        }
    });

    it("falls back to gold when the ground can't be read", () => {
        expect(pickInk(null)).toBe(INK_GOLD);
    });
});

describe("parseCssColor: what the browser painted", () => {
    it("reads rgb(), rgba() and hex", () => {
        expect(parseCssColor("rgb(107, 35, 22)")).toEqual([107, 35, 22]);
        expect(parseCssColor("rgba(27, 41, 57, 1)")).toEqual([27, 41, 57]);
        expect(parseCssColor("#6b2316")).toEqual([107, 35, 22]);
    });

    it("treats a see-through ground as unknown", () => {
        expect(parseCssColor("rgba(0, 0, 0, 0)")).toBeNull();
        expect(parseCssColor("transparent")).toBeNull();
    });
});

describe("stampAlpha: how a logo prints in one ink", () => {
    it("PLATE: a maroon disc drops away and its cream mark becomes ink (FSC)", () => {
        const w = 80, h = 80;
        const data = image(w, h, (x, y) => {
            const r = Math.hypot(x - 39.5, y - 39.5);
            if (r > 39) return CLEAR;
            if (r > 38) return CREAM; // a thin pale rim round the disc, as FSC's has
            return x >= 28 && x < 52 && y >= 28 && y < 52 ? CREAM : MAROON;
        });
        const a = stampAlpha(data, w, h)!;
        expect(a).not.toBeNull();
        expect(a[40 * w + 40]).toBe(255); // the mark
        expect(a[15 * w + 40]).toBe(0); // the disc
        expect(a[0]).toBe(0); // outside
    });

    it("PLATE: a dark mark on a white square prints the mark only", () => {
        const w = 30, h = 30;
        const data = image(w, h, (x, y) => (x >= 10 && x < 20 && y >= 10 && y < 20 ? [20, 20, 20, 255] : [255, 255, 255, 255]));
        const a = stampAlpha(data, w, h)!;
        expect(a[15 * w + 15]).toBe(255);
        expect(a[2 * w + 2]).toBe(0);
    });

    it("SHAPE: a wordmark in two colours on a see-through background prints whole, as a silhouette", () => {
        const w = 60, h = 20;
        // Two colours of letters, neither a filled plate: both must print.
        const data = image(w, h, (x, y) => (y >= 8 && y < 12 ? (x < 30 ? [10, 10, 10, 255] : [200, 30, 30, 255]) : CLEAR));
        const a = stampAlpha(data, w, h)!;
        expect(a[10 * w + 5]).toBe(255);
        expect(a[10 * w + 45]).toBe(255);
        expect(a[2 * w + 5]).toBe(0);
    });

    it("NONE: a photo-like logo (no plate, nothing see-through) is left as it is", () => {
        const w = 24, h = 24;
        let seed = 7;
        const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return Math.floor((seed / 233280) * 256); };
        const data = image(w, h, () => [rnd(), rnd(), rnd(), 255]);
        expect(stampAlpha(data, w, h)).toBeNull();
    });

    it("NONE: a flat square with nothing on it has nothing to print", () => {
        const data = image(20, 20, () => MAROON);
        expect(stampAlpha(data, 20, 20)).toBeNull();
    });
});

describe("Banner (option A)", () => {
    const base = {
        title: "Finance Social Club - Sessão de Boas-Vindas",
        badge: "Live on Finance Social Club",
        badgeTone: "live" as const,
        dateLine: "Sunday 29 November · 17:00 to 18:00",
        foot: "Listed on Finance Social Club",
    };

    it("draws the title, status, date and where it is listed, with no cover photo", () => {
        const { container, getByText } = render(<Banner {...base} community={{ name: "Finance Social Club", icon: "https://example.com/fsc.png" }} />);
        expect(getByText(base.title)).toBeTruthy();
        expect(getByText(base.badge)).toBeTruthy();
        expect(getByText(base.dateLine)).toBeTruthy();
        expect(getByText(base.foot)).toBeTruthy();
        expect(container.querySelector(".cbtm-ban-cover")).toBeNull();
        expect(container.querySelector(".cbtm-ban-bg")).toBeNull();
    });

    it("keeps the stamp's place for the logo, and never flashes the logo in its own colours while it is printed", () => {
        const { container } = render(<Banner {...base} community={{ name: "Finance Social Club", icon: "https://example.com/fsc.png" }} />);
        expect(container.querySelector(".cbtm-ban-stamp")).not.toBeNull();
        // jsdom never loads the image, so the print is still pending: no <img> yet.
        expect(container.querySelector(".cbtm-ban-stamp img")).toBeNull();
        expect(container.querySelector(".cbtm-ban")?.hasAttribute("data-bare")).toBe(false);
    });

    it("gives the title the full width when the community has no logo", () => {
        const { container } = render(<Banner {...base} community={{ name: "No Logo", icon: null }} />);
        expect(container.querySelector(".cbtm-ban-stamp")).toBeNull();
        expect(container.querySelector(".cbtm-ban")?.hasAttribute("data-bare")).toBe(true);
    });

    it("sets one ink for everything on it", () => {
        const { container } = render(<Banner {...base} community={{ name: "x", icon: null }} />);
        expect((container.querySelector(".cbtm-ban") as HTMLElement).style.getPropertyValue("--cbtm-ink")).toBeTruthy();
    });
});

describe("theme.banner: the listing community's own colour and heading font", () => {
    it("sets the banner's ground, font and weight on the page root", () => {
        const v = themeVars({ banner: { ground: "#6B2316", font: '"Bebas Neue", Georgia, serif', weight: 400 } });
        expect(v["--cbtm-ground"]).toBe("#6B2316");
        expect(v["--cbtm-font"]).toBe('"Bebas Neue", Georgia, serif');
        expect(v["--cbtm-font-weight"]).toBe("400");
    });

    it("loads a font file the host doesn't have (the admin)", () => {
        const css = bannerFontCss({ banner: { font: '"Bebas Neue", Georgia, serif', fontUrl: "https://storage.googleapis.com/b/fonts/fsc/BebasNeue-Regular.woff2" } });
        expect(css).toContain('font-family:"Bebas Neue"');
        expect(css).toContain('format("woff2")');
    });

    it("adds nothing when the host already loads it, or the url isn't a web address", () => {
        expect(bannerFontCss({ banner: { font: "var(--heading-font), Georgia, serif" } })).toBe("");
        expect(bannerFontCss({ banner: { font: "X", fontUrl: "javascript:alert(1)" } })).toBe("");
        expect(bannerFontCss(undefined)).toBe("");
    });
});
