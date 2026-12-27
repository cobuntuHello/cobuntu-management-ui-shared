import { describe, expect, it } from "vitest";
import { COVER_STYLES, coverStyleFor, isCoverStyle, splitCoverStyle } from "../../covers";
import { stableHash } from "../../lib/stableHash";
import { bannerPlaceholderHash } from "../../ui/BannerPlaceholder";

describe("cover styles", () => {
    it("lists the nine, compositions first", () => {
        expect(COVER_STYLES).toEqual([
            "seal-brand", "seal-deep", "seal-page",
            "masthead-brand", "masthead-deep", "masthead-page",
            "plate-brand", "plate-deep", "plate-page",
        ]);
    });

    it("recognises only the nine", () => {
        expect(isCoverStyle("plate-page")).toBe(true);
        expect(isCoverStyle("plate-blue")).toBe(false);
        expect(isCoverStyle(null)).toBe(false);
        expect(isCoverStyle(3)).toBe(false);
    });

    it("splits a style into its composition and ground", () => {
        expect(splitCoverStyle("masthead-deep")).toEqual({ composition: "masthead", ground: "deep" });
    });

    it("uses the host's choice when it is one of the nine", () => {
        expect(coverStyleFor({ id: "evt-1", coverStyle: "plate-brand" })).toBe("plate-brand");
    });

    it("falls back to the id's pick when the stored value is missing or unknown", () => {
        const auto = coverStyleFor({ id: "evt-1" });
        expect(coverStyleFor({ id: "evt-1", coverStyle: null })).toBe(auto);
        expect(coverStyleFor({ id: "evt-1", coverStyle: "neon-pink" })).toBe(auto);
    });

    it("picks from the id alone, so a listing looks the same everywhere", () => {
        // The exact mapping is load-bearing: changing it changes every listing's cover at once.
        const h = stableHash("0887f4c1-e8cd-432a-b940-0ad072e65a07");
        const expected = `${["seal", "masthead", "plate"][h % 3]}-${["brand", "deep", "page"][(h >>> 3) % 3]}`;
        expect(coverStyleFor({ id: "0887f4c1-e8cd-432a-b940-0ad072e65a07" })).toBe(expected);
    });

    it("spreads listings over all nine", () => {
        const picks = new Set(Array.from({ length: 400 }, (_, i) => coverStyleFor({ id: `listing-${i}` })));
        expect(picks.size).toBe(9);
    });

    it("keeps the old placeholder hash identical", () => {
        expect(bannerPlaceholderHash("Positioning teardown")).toBe(stableHash("Positioning teardown"));
    });
});
