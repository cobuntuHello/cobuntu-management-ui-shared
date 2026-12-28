import { describe, expect, it } from "vitest";
import { listingImage, type CoverArticle, type CoverEvent, type CoverProduct } from "../../covers";

const event = (over: Partial<CoverEvent> = {}): CoverEvent => ({ kind: "event", id: "e", name: "Dinner", startDate: null, ...over });
const product = (over: Partial<CoverProduct> = {}): CoverProduct => ({ kind: "digital", id: "p", name: "Bag", ...over });

describe("listingImage: one rule for which picture counts", () => {
    it("events: card image first, then banner", () => {
        expect(listingImage(event({ cardImageUrl: "card", bannerUrl: "banner" }))).toBe("card");
        expect(listingImage(event({ bannerUrl: "banner" }))).toBe("banner");
    });

    it("events in a wide slot: banner first, then card image", () => {
        expect(listingImage(event({ cardImageUrl: "card", bannerUrl: "banner" }), "wide")).toBe("banner");
        expect(listingImage(event({ cardImageUrl: "card" }), "wide")).toBe("card");
    });

    it("products: card image, then banner, then the first gallery image", () => {
        expect(listingImage(product({ cardImageUrl: "card", bannerImageUrl: "banner", media: ["m"] }))).toBe("card");
        expect(listingImage(product({ bannerImageUrl: "banner", media: ["m"] }))).toBe("banner");
        expect(listingImage(product({ media: [{ url: "m1" }, { url: "m2" }] }))).toBe("m1");
    });

    it("a made cover the host chose wins over every picture, in every slot", () => {
        expect(listingImage(event({ coverStyle: "seal-deep", cardImageUrl: "card", bannerUrl: "banner" }))).toBeNull();
        expect(listingImage(event({ coverStyle: "seal-deep", bannerUrl: "banner" }), "wide")).toBeNull();
        expect(listingImage(product({ coverStyle: "plate-page", media: ["m"] }))).toBeNull();
    });

    it("an unknown stored style is ignored, so a bad value never hides a picture", () => {
        expect(listingImage(event({ coverStyle: "poster-brand", cardImageUrl: "card" }))).toBe("card");
    });

    it("products in a wide slot: banner first", () => {
        expect(listingImage(product({ cardImageUrl: "card", bannerImageUrl: "banner" }), "wide")).toBe("banner");
    });

    it("never counts a video, an empty entry or a blank URL as the picture", () => {
        expect(listingImage(product({ media: [{ url: "v", type: "video" }, "", { url: "  " }, { url: "img", type: "image" }] }))).toBe("img");
        expect(listingImage(event({ cardImageUrl: "  ", bannerUrl: "" }))).toBeNull();
        expect(listingImage(product({ media: [{ url: "v", type: "video" }] }))).toBeNull();
    });

    it("returns null when the listing has no picture, so the made cover shows", () => {
        expect(listingImage(event())).toBeNull();
        expect(listingImage(product({ kind: "course" }))).toBeNull();
    });
});

describe("listingImage: articles", () => {
    const article = (over: Partial<CoverArticle> = {}): CoverArticle => ({ kind: "article", id: "a", name: "Welcome!", ...over });

    it("is the article's own image, in every slot, or none", () => {
        expect(listingImage(article({ bannerUrl: "banner" }))).toBe("banner");
        expect(listingImage(article({ bannerUrl: "banner" }), "wide")).toBe("banner");
        expect(listingImage(article({ bannerUrl: "  " }))).toBeNull();
        expect(listingImage(article())).toBeNull();
    });
});
