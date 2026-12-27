import { describe, expect, it } from "vitest";
import { COVER_GROUNDS, coverPalette } from "../../covers";
import { contrast, hexToRgb } from "../../lib/color";
import { LIVE_BRANDS } from "./liveBrands";

const ratio = (a: string, b: string) => contrast(hexToRgb(a)!, hexToRgb(b)!);

describe("coverPalette", () => {
    it.each(LIVE_BRANDS.flatMap((brand) => COVER_GROUNDS.map((ground) => [brand.brandColor, ground, brand] as const)))(
        "%s on the %s ground prints ink that reads (4.5:1)",
        (_brand, ground, brand) => {
            const p = coverPalette(brand, ground);
            expect(ratio(p.ground, p.ink)).toBeGreaterThanOrEqual(4.5);
        },
    );

    it("uses the brand colour as the brand ground and the page colour as the page ground", () => {
        const p = { brandColor: "#6E1A2B", bgColor: "#F4F4F2", textColor: "#0A0A0B" };
        expect(coverPalette(p, "brand").ground).toBe("#6e1a2b");
        expect(coverPalette(p, "page").ground).toBe("#f4f4f2");
    });

    it("prints a light page's colour on a dark brand, and the brand on the page", () => {
        const p = { brandColor: "#6E1A2B", bgColor: "#F4F4F2", textColor: "#0A0A0B" };
        expect(coverPalette(p, "brand").ink).toBe("#f4f4f2");
        expect(coverPalette(p, "page").ink).toBe("#6e1a2b");
    });

    it("shades a dark brand toward black for the deep ground (58% brand)", () => {
        expect(coverPalette({ brandColor: "#6E1A2B" }, "deep").ground).toBe("#400f19");
    });

    it("mixes a light brand toward the text colour, and can print in the brand itself", () => {
        const p = { brandColor: "#ffff00", bgColor: "#000000", textColor: "#ffffff" };
        const deep = coverPalette(p, "deep");
        expect(deep.ground).not.toBe("#ffff00");
        expect(deep.ink).toBe("#ffff00");
    });

    it("uses the accent for the rule only when it differs from the brand and shows", () => {
        const same = coverPalette({ brandColor: "#6B2316", accentColor: "#6B2316" }, "page");
        expect(same.accent).toBe(same.ink);
        expect(coverPalette({ brandColor: "#060633", accentColor: "#FFB522", bgColor: "#F9F9F9" }, "brand").accent).toBe("#ffb522");
    });

    it("falls back to a neutral dark brand when the brand colour is not a plain colour", () => {
        const p = coverPalette({ brandColor: "linear-gradient(90deg, red, blue)" }, "brand");
        expect(p.ground).toBe("#1f2937");
        expect(ratio(p.ground, p.ink)).toBeGreaterThanOrEqual(4.5);
    });
});
