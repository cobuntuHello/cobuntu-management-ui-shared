import { describe, expect, it } from "vitest";
import { coverFacts, coverFromEvent, type CoverArticle, type CoverCopy, type CoverEvent, type CoverProduct } from "../../covers";

const copy: CoverCopy = {
    dateTba: "Date to be announced",
    online: "Online",
    venueAndOnline: (venue) => `${venue} and online`,
    by: (name) => `by ${name}`,
    modules: (n) => `${n} module${n === 1 ? "" : "s"}`,
    minRead: (n) => `${n} min read`,
};

const event = (over: Partial<CoverEvent> = {}): CoverEvent => ({
    kind: "event",
    id: "evt",
    name: "Long Table Community Dinner",
    startDate: "2026-12-12T20:30:00Z",
    timezone: "Europe/Lisbon",
    locationFormat: "PHYSICAL",
    venueName: "The Long Room",
    ...over,
});
const facts = (e: Partial<CoverEvent>, locale = "en-GB") => coverFacts(event(e), locale, copy);

describe("coverFacts: events", () => {
    it("prints the date in the device, the date line, the time and the venue", () => {
        const f = facts({});
        expect(f.isEvent).toBe(true);
        expect(f.title).toBe("Long Table Community Dinner");
        expect(f.device).toEqual({ type: "date", day: "12", month: "DEC" });
        expect(f.line).toMatch(/Sat.*12.*Dec.*20:30/);
        expect(f.time).toBe("20:30");
        expect(f.detail).toBe("The Long Room");
    });

    it("shows the date in the event's own time zone", () => {
        expect(facts({ startDate: "2026-12-12T23:30:00Z", timezone: "Asia/Tokyo" }).device).toEqual({ type: "date", day: "13", month: "DEC" });
    });

    it("ignores a time zone Intl does not know instead of throwing", () => {
        expect(() => facts({ timezone: "Mars/Olympus" })).not.toThrow();
    });

    it("date to be announced: a calendar mark, no number, and the line says so", () => {
        const f = facts({ startDate: null });
        expect(f.device).toEqual({ type: "mark", mark: "calendar" });
        expect(f.line).toBe("Date to be announced");
        expect(f.time).toBeNull();
        expect(JSON.stringify(f)).not.toMatch(/\d/);
    });

    it("[ENG-011] time to be announced: the day alone, with no hour", () => {
        const f = facts({ startDate: "2026-12-12T00:00:00Z", endDate: "2026-12-12T23:59:00Z", timeToBeAnnounced: true });
        expect(f.device).toEqual({ type: "date", day: "12", month: "DEC" });
        expect(f.line).toMatch(/Sat.*12.*Dec/);
        expect(f.line).not.toMatch(/:/);
        expect(f.time).toBeNull();
    });

    it("[ENG-011] an event carries the missing hour to its cover, and one with an hour is unchanged", () => {
        const row = { id: "evt", name: "Dinner", startDate: "2026-12-12T00:00:00Z", timezone: "Europe/Lisbon" };
        expect(coverFromEvent({ ...row, timeToBeAnnounced: true }).timeToBeAnnounced).toBe(true);
        expect(coverFromEvent({ ...row, timeToBeAnnounced: false })).not.toHaveProperty("timeToBeAnnounced");
    });

    it("an unreadable start date counts as not announced", () => {
        expect(facts({ startDate: "soon" }).device).toEqual({ type: "mark", mark: "calendar" });
    });

    it("place to be announced: the place is left out", () => {
        expect(facts({ locationFormat: "TBA", venueName: null }).detail).toBeNull();
        expect(facts({ locationFormat: null }).detail).toBeNull();
    });

    it("online: 'Online', never a link", () => {
        expect(facts({ locationFormat: "ONLINE", venueName: null }).detail).toBe("Online");
    });

    it("in person and online: the venue, then 'and online'", () => {
        expect(facts({ locationFormat: "HYBRID" }).detail).toBe("The Long Room and online");
        expect(facts({ locationFormat: "HYBRID", venueName: " " }).detail).toBe("Online");
    });

    it("a place shown to attendees only: no place at all, not even the venue", () => {
        expect(facts({ locationHidden: true }).detail).toBeNull();
        expect(facts({ locationHidden: true, locationFormat: "ONLINE" }).detail).toBeNull();
    });

    it("several days in one month: the day range, one month, both ends on the line", () => {
        const f = facts({ startDate: "2026-12-12T10:00:00Z", endDate: "2026-12-14T18:00:00Z" });
        expect(f.device).toEqual({ type: "date", day: "12–14", month: "DEC" });
        expect(f.line).toMatch(/12.*14/);
        expect(f.time).toBeNull();
    });

    it("several days across months: both months", () => {
        expect(facts({ startDate: "2026-12-30T10:00:00Z", endDate: "2027-01-02T18:00:00Z" }).device)
            .toEqual({ type: "date", day: "30–2", month: "DEC – JAN" });
    });

    it("an end on the same day, or before the start, is one day", () => {
        expect(facts({ endDate: "2026-12-12T23:00:00Z" }).device).toEqual({ type: "date", day: "12", month: "DEC" });
        expect(facts({ endDate: "2026-12-10T23:00:00Z" }).device).toEqual({ type: "date", day: "12", month: "DEC" });
    });

    it("writes the month in the reader's language, without an abbreviation dot", () => {
        expect(facts({}, "pt-PT").device).toEqual({ type: "date", day: "12", month: "DEZ" });
    });
});

describe("coverFacts: products and courses", () => {
    const product = (over: Partial<CoverProduct>): CoverProduct => ({ kind: "digital", id: "p", name: "Orbital Bag", ...over });

    it("a product: its kind's mark, 'by <seller>', its detail and the seller's picture", () => {
        const f = coverFacts(product({ sellerName: "seer AG", detail: "STL file", sellerAvatarUrl: "a.jpg" }), "en-GB", copy);
        expect(f).toEqual({
            isEvent: false,
            title: "Orbital Bag",
            device: { type: "mark", mark: "digital" },
            line: "by seer AG",
            detail: "STL file",
            time: null,
            avatarUrl: "a.jpg",
        });
    });

    it("a physical product gets the parcel mark", () => {
        expect(coverFacts(product({ kind: "physical" }), "en-GB", copy).device).toEqual({ type: "mark", mark: "physical" });
    });

    it("a course: the course mark and its module count", () => {
        const f = coverFacts(product({ kind: "course", moduleCount: 2, detail: "ignored" }), "en-GB", copy);
        expect(f.device).toEqual({ type: "mark", mark: "course" });
        expect(f.detail).toBe("2 modules");
    });

    it("leaves out what the listing doesn't have", () => {
        const f = coverFacts(product({ kind: "course", moduleCount: 0, sellerName: "  " }), "en-GB", copy);
        expect(f.line).toBeNull();
        expect(f.detail).toBeNull();
        expect(f.avatarUrl).toBeNull();
    });
});

describe("coverFacts: articles", () => {
    const article = (over: Partial<CoverArticle> = {}): CoverArticle => ({ kind: "article", id: "a", name: "Welcome!", ...over });

    it("an article: its own mark, 'by <author>', its read time and the author's picture", () => {
        const f = coverFacts(article({ authorName: "Stella Marie Viereck", readTimeMinutes: 2, authorAvatarUrl: "s.jpg" }), "en-GB", copy);
        expect(f).toEqual({
            isEvent: false,
            title: "Welcome!",
            device: { type: "mark", mark: "article" },
            line: "by Stella Marie Viereck",
            detail: "2 min read",
            time: null,
            avatarUrl: "s.jpg",
        });
    });

    it("leaves out what the article doesn't have", () => {
        const f = coverFacts(article({ authorName: " ", readTimeMinutes: 0 }), "en-GB", copy);
        expect(f.line).toBeNull();
        expect(f.detail).toBeNull();
        expect(f.avatarUrl).toBeNull();
    });
});
