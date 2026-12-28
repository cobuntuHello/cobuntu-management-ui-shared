import { describe, expect, it } from "vitest";
import { coverFromArticle, coverFromEvent, coverFromProduct } from "../../covers/adapters";

describe("coverFromEvent", () => {
    const row = {
        id: "e1",
        name: "Supper club",
        startDate: new Date("2027-01-09T19:00:00Z"),
        endDate: "2027-01-09T22:00:00Z",
        timezone: "Europe/Lisbon",
        bannerUrl: "https://img/banner.jpg",
        cardImageUrl: null,
        coverStyle: "seal-deep",
    };

    it("maps the event's dates, pictures and chosen style", () => {
        expect(coverFromEvent(row)).toMatchObject({
            kind: "event", id: "e1", name: "Supper club",
            startDate: "2027-01-09T19:00:00.000Z", endDate: "2027-01-09T22:00:00Z",
            timezone: "Europe/Lisbon", bannerUrl: "https://img/banner.jpg", cardImageUrl: null, coverStyle: "seal-deep",
        });
    });

    it("keeps a date that is not set yet as null", () => {
        expect(coverFromEvent({ ...row, startDate: null, endDate: null })).toMatchObject({ startDate: null, endDate: null });
    });

    it("reads the place from the locations: venue label, online, both, none", () => {
        const venue = { kind: "PHYSICAL", label: "The Long Room", isPrimary: true };
        const online = { kind: "ONLINE", label: "Zoom" };
        expect(coverFromEvent({ ...row, event_locations: [venue] })).toMatchObject({ locationFormat: "PHYSICAL", venueName: "The Long Room" });
        expect(coverFromEvent({ ...row, event_locations: [online] })).toMatchObject({ locationFormat: "ONLINE", venueName: null });
        expect(coverFromEvent({ ...row, event_locations: [venue, online] })).toMatchObject({ locationFormat: "HYBRID", venueName: "The Long Room" });
        expect(coverFromEvent({ ...row, event_locations: [] })).toMatchObject({ locationFormat: "TBA", venueName: null });
    });

    it("reads the event endpoints' locations the same way", () => {
        expect(coverFromEvent({ ...row, locations: [{ kind: "ONLINE", label: null }, { kind: "PHYSICAL", label: "The Long Room" }] }))
            .toMatchObject({ locationFormat: "HYBRID", venueName: "The Long Room" });
    });

    it("prefers the primary venue, and never takes a blank label", () => {
        const locations = [
            { kind: "PHYSICAL", label: "  " },
            { kind: "PHYSICAL", label: "Side room" },
            { kind: "PHYSICAL", label: "Main hall", isPrimary: true },
        ];
        expect(coverFromEvent({ ...row, event_locations: locations }).venueName).toBe("Main hall");
        expect(coverFromEvent({ ...row, event_locations: locations.slice(0, 2) }).venueName).toBe("Side room");
    });

    it("hides the place when the address is for attendees only", () => {
        expect(coverFromEvent({ ...row, locationVisibility: "ATTENDEES_ONLY" }).locationHidden).toBe(true);
        expect(coverFromEvent({ ...row, locationVisibility: "PUBLIC" }).locationHidden).toBe(false);
    });
});

describe("coverFromProduct", () => {
    const row = { id: "p1", name: "FDM printing", productType: "COURSE", bannerImageUrl: null, cardImageUrl: null };

    it("maps the product type onto the cover's kind", () => {
        expect(coverFromProduct(row).kind).toBe("course");
        expect(coverFromProduct({ ...row, productType: "PHYSICAL" }).kind).toBe("physical");
        expect(coverFromProduct({ ...row, productType: "DIGITAL" }).kind).toBe("digital");
        expect(coverFromProduct({ ...row, productType: null }).kind).toBe("digital");
    });

    it("keeps the gallery's images only, the banner photo first, then by order", () => {
        const media = [
            { url: "https://img/b.jpg", mimeType: "image/jpeg", order: 2 },
            { url: "https://vid/a.mp4", mimeType: "video/mp4", order: 0 },
            { url: "https://img/c.jpg", mimeType: "image/png", order: 1 },
            { url: "https://img/banner.jpg", mimeType: "image/jpeg", order: 3, isBanner: true },
            { url: null, order: 4 },
        ];
        expect(coverFromProduct({ ...row, product_media: media }).media?.map((m) => (typeof m === "string" ? m : m.url)))
            .toEqual(["https://img/banner.jpg", "https://img/c.jpg", "https://img/b.jpg"]);
    });

    it("reads the product endpoints' media the same way", () => {
        expect(coverFromProduct({ ...row, media: [{ url: "https://img/a.jpg", mimeType: "image/jpeg" }] }).media)
            .toEqual([{ url: "https://img/a.jpg", type: "image" }]);
    });

    it("carries what the caller knows about the seller", () => {
        expect(coverFromProduct(row, { sellerName: "BARDAC", moduleCount: 2 })).toMatchObject({ sellerName: "BARDAC", moduleCount: 2 });
    });
});

describe("coverFromArticle", () => {
    it("maps the blog's article: title, image, author and read time", () => {
        expect(coverFromArticle({
            id: "a1", title: "Welcome!", bannerUrl: null, readTimeMinutes: 2,
            author: { name: "Stella Marie Viereck", profileImage: "s.jpg" },
        })).toEqual({
            kind: "article", id: "a1", name: "Welcome!", bannerUrl: null,
            authorName: "Stella Marie Viereck", authorAvatarUrl: "s.jpg", readTimeMinutes: 2,
        });
    });

    it("copes with an article with no author", () => {
        const c = coverFromArticle({ id: "a2", title: "Notes", author: null });
        expect(c.authorName).toBeNull();
        expect(c.authorAvatarUrl).toBeNull();
    });
});
