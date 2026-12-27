/**
 * The merged listing page (design="merged"; the canvas' boards 13b to 15c,
 * approved 3 Dec 2026; cobuntu-backend-monorepo docs/features/listing-page-merged.md).
 *
 * The example is the canvas' own: Impact Hub Porto's "Food for Thought #2"
 * listed on PBN on Co-run (15%), a EUR 30 ticket, and PBN's add-ons (a post in
 * the members' group, a story on Instagram, a feature in the weekly email).
 *
 * What each test pins is a way the page could mislead a real person: an
 * add-on drawn as bookable that cannot be, a payment sent without saying it is
 * one, a footer that hides what Submit will send, a community answer sent
 * half-made.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { ListingPageV2 } from "../listings/v2/ListingPageV2";
import { addonCards, addonsSummary, footerAddons, imageOf, paymentsDue, pickedTotal, platformOf } from "../listings/v2/addons";
import { trackSteps } from "../listings/v2/merged";
import { firstOpen, logisticsDone, marketingDone } from "../listings/v2/bookingRows";
import { LISTING_PAGE_COPY, makeSay } from "../listings/v2/copy";
import { MERGED_CSS } from "../listings/v2/mergedStyles";
import type { ListingTransport } from "../listings/v2/transport";
import type { AddonSelection, BookingView, CatalogAddon, ListingMoney } from "../listings/v2/types";

const say = makeSay();

const cat = (id: string, name: string, cents: number, extra: Partial<CatalogAddon> = {}): CatalogAddon => ({
    id, name, description: `${name}, described`, slot: null, media: [], isFromPrice: false, perGuest: false,
    unitCents: cents, priceCents: cents, vatRate: 0, vatCents: 0, required: false, included: false, ...extra,
});
const sel = (id: string, addonId: string, status: string, extra: Partial<AddonSelection> = {}): AddonSelection => ({
    id, addonId, name: addonId, slot: null, status, required: false, quantity: 1, currency: "EUR",
    priceCents: 500, listedPriceCents: 500, proposedPriceCents: null, vatRate: null, vatCents: null, declineReason: null, ...extra,
});

const PAY = "https://invoice.stripe.com/i/acct_1/test_inv_1";

const CATALOG = [
    cat("wa", "A post in the members' WhatsApp group", 500),
    cat("ig", "A story on PBN's Instagram", 1000, { media: [{ url: "https://cdn.example/ig.jpg", kind: "image" }] }),
    cat("nl", "A feature in the weekly newsletter", 1500),
];

describe("the add-on model", () => {
    it("reads the platform from the slot or the name, and only an https image", () => {
        expect(platformOf("A post in the members' WhatsApp group")).toBe("whatsapp");
        expect(platformOf("Story", "instagram")).toBe("instagram");
        expect(platformOf("A feature in the weekly newsletter")).toBe("email");
        expect(platformOf("Photographer")).toBeNull();
        expect(imageOf([{ url: "https://x/y.jpg", kind: "image" }])).toBe("https://x/y.jpg");
        expect(imageOf([{ url: "javascript:alert(1)", kind: "image" }])).toBeNull();
        expect(imageOf([{ url: "https://x/v.mp4", kind: "video" }])).toBeNull();
        expect(imageOf(null)).toBeNull();
    });

    it("gives every card its state; a declined request is offered again", () => {
        const cards = addonCards(
            [...CATALOG, cat("sec", "Security", 30000), cat("tab", "Tables and chairs", 0, { included: true })],
            [sel("s1", "ig", "REQUESTED"), sel("s2", "nl", "PAID", { paidAt: "2026-11-28T10:05:00Z" }), sel("s3", "wa", "DECLINED"), sel("s4", "sec", "PRICE_PROPOSED", { proposedPriceCents: 25000 })],
            new Set(["wa"]),
        );
        const by = Object.fromEntries(cards.map((c) => [c.addonId, c]));
        expect(by.wa.state).toBe("picked");
        expect(by.ig.state).toBe("requested");
        expect(by.ig.image).toBe("https://cdn.example/ig.jpg");
        expect(by.nl.state).toBe("booked");
        expect(by.sec.state).toBe("price");
        expect(by.sec.proposedCents).toBe(25000);
        expect(by.tab.state).toBe("included");
    });

    it("keeps a request whose add-on is no longer offered: it still costs", () => {
        const cards = addonCards(CATALOG, [sel("s9", "gone", "APPROVED", { name: "Old banner" })], new Set());
        expect(cards.map((c) => c.addonId)).toContain("gone");
        expect(cards.find((c) => c.addonId === "gone")!.state).toBe("due");
    });

    it("folds the footer from two add-ons on: one token, up to three marks, the count and the total", () => {
        const none = addonCards(CATALOG, [], new Set());
        expect(footerAddons(none)).toEqual({ kind: "none" });
        const one = addonCards(CATALOG, [], new Set(["wa"]));
        expect(footerAddons(one).kind).toBe("one");
        const many = [...CATALOG, cat("li", "LinkedIn post", 1500), cat("x", "Homepage spotlight", 2000)];
        const all = addonCards(many, [], new Set(many.map((c) => c.id)));
        const f = footerAddons(all);
        expect(f.kind).toBe("many");
        if (f.kind === "many") {
            expect(f.count).toBe(5);
            expect(f.marks).toHaveLength(3);
            expect(f.total).toBe(6500);
        }
        expect(pickedTotal(all)).toBe(6500);
    });

    it("says what is waiting in the strip, picked first", () => {
        expect(addonsSummary(addonCards(CATALOG, [], new Set(["wa"])))).toEqual({ key: "ready", count: 1 });
        expect(addonsSummary(addonCards(CATALOG, [sel("s1", "ig", "REQUESTED")], new Set()))).toEqual({ key: "requested", count: 1 });
        expect(addonsSummary(addonCards(CATALOG, [], new Set()))).toEqual({ key: "offered", count: 3 });
        expect(addonsSummary([])).toEqual({ key: "none", count: 0 });
    });

    it("a charge that failed is a payment due, with Stripe's page only when it is https (board 16c)", () => {
        const failed = sel("s1", "wa", "CHARGE_FAILED", { vatCents: 115, payUrl: PAY, decidedAt: "2026-12-03T10:00:00Z" });
        const cards = addonCards(CATALOG, [failed], new Set());
        const wa = cards.find((c) => c.addonId === "wa")!;
        expect(wa).toMatchObject({ state: "due", failed: true, payUrl: PAY, dueCents: 615, decidedAt: "2026-12-03T10:00:00Z" });
        expect(paymentsDue(cards).map((c) => c.selectionId)).toEqual(["s1"]);
        // The strip says so before anything else waiting (what is picked still leads).
        expect(addonsSummary(cards)).toEqual({ key: "unpaid", count: 1 });
        expect(addonsSummary(addonCards(CATALOG, [failed, sel("s2", "ig", "REQUESTED")], new Set()))).toEqual({ key: "unpaid", count: 1 });

        const http = addonCards(CATALOG, [{ ...failed, payUrl: "http://invoice.stripe.com/x" }], new Set());
        expect(http.find((c) => c.addonId === "wa")!.payUrl).toBeNull();
        expect(paymentsDue(http)).toEqual([]);
        // Only a failed charge has a page to pay: a confirmed one still charging has none.
        expect(paymentsDue(addonCards(CATALOG, [{ ...failed, status: "APPROVED" }], new Set()))).toEqual([]);
    });
});

describe("where it is now, per kind", () => {
    const base = {
        status: "ACTIVE", isHidden: false, createdAt: "2026-11-05T16:58:00Z", approvedAt: "2026-11-05T18:20:00Z",
        packageName: "Co-run", community: "PBN", sold: 10, capacity: 40, startDate: "2026-12-18T12:30:00Z", now: Date.parse("2026-12-03T12:00:00Z"),
    };
    it("an event: Sent, Approved on its package, Selling now, Event day next", () => {
        const s = trackSteps(say, { ...base, kind: "event", course: false });
        expect(s.map((x) => x.label)).toEqual(["Sent", "Approved", "Selling", "Event day"]);
        expect(s.map((x) => x.state)).toEqual(["done", "done", "now", "next"]);
        expect(s[1].sub).toBe("On Co-run");
        expect(s[2].sub).toBe("Now: 10 of 40 sold");
    });
    it("a product ends at Selling", () => {
        const s = trackSteps(say, { ...base, kind: "product", course: false, capacity: null, startDate: null, sold: 7 });
        expect(s.map((x) => x.label)).toEqual(["Sent", "Approved", "Selling"]);
        expect(s[2].sub).toBe("Now: 7 sold");
    });
    it("a course enrols, then starts", () => {
        const s = trackSteps(say, { ...base, kind: "product", course: true, sold: 12, capacity: 20 });
        expect(s.map((x) => x.label)).toEqual(["Sent", "Approved", "Enrolling", "Starts"]);
        expect(s[2].sub).toBe("Now: 12 of 20 seats");
    });
    it("waits on the community while pending", () => {
        const s = trackSteps(say, { ...base, kind: "event", course: false, status: "PENDING", approvedAt: null });
        expect(s[1]).toMatchObject({ state: "now", sub: "Waiting for PBN" });
        expect(s[2].state).toBe("next");
    });
    it("moves to the day once the event has started", () => {
        const s = trackSteps(say, { ...base, kind: "event", course: false, now: Date.parse("2026-12-18T13:00:00Z") });
        expect(s.map((x) => x.state)).toEqual(["done", "done", "done", "now"]);
    });
});

describe("the merged copy and styles", () => {
    it("keeps the house rules: no em dashes, and Submit is just Submit", () => {
        expect(LISTING_PAGE_COPY.mfSubmit).toBe("Submit");
        for (const [k, v] of Object.entries(LISTING_PAGE_COPY)) if (k.startsWith("m")) expect(v, k).not.toMatch(/—/);
    });
    it("gives every tap target at least 44px and keeps motion off for reduced motion", () => {
        for (const cls of [".cbtm-submit", ".cbtm-chat", ".cbtm-tok", ".cbtm-x", ".cbtm-ao-acts .cbtl-hbtn", ".cbtm-ao-acts .cbtm-link", ".cbtm-ch-b", ".cbtm-step button", ".cbtm-step input", ".cbtm-bk-body .cbtl-choice"]) {
            const rule = MERGED_CSS.slice(MERGED_CSS.indexOf(cls + "{"));
            expect(rule.slice(0, rule.indexOf("}")), cls).toMatch(/(height|min-height):44px/);
        }
        expect(MERGED_CSS).toContain("prefers-reduced-motion:reduce");
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// Rendered
// ─────────────────────────────────────────────────────────────────────────────

const L = (k: string, a: number) => ({ key: k, amount: a });
function pbnMoney(seat: "seller" | "community", rate: number, keep: number): ListingMoney {
    const commission = Math.round(3000 * rate / 100);
    return {
        kind: "event", listingId: "lst", seat, status: "ACTIVE", live: true, currency: "EUR",
        oneSale: {
            gross: 3690, vat: 690, commissionRate: rate, rateSource: "agreed", platformFeeRate: 0.1, memberSale: false, sellerPremium: false,
            lines: seat === "seller"
                ? [L("price", 3690), L("stripe", 80), L("commission", commission), L("cobuntu", 74), L("keep", keep)] as any
                : [L("price", 3690), L("stripe", 80), L("seller", 3690 - 80 - commission), L("commission", commission), L("cobuntu", 45), L("keep", commission - 45)] as any,
        },
        soldSoFar: { count: 10, lines: [L("price", 36900), L("stripe", 800), L("commission", 4500), L("cobuntu", 740), L("keep", 23960)] as any },
        upfront: null, result: null,
        rates: { cobuntuPct: 10, stream: "events", commissionPct: rate, commissionSource: "agreed", ownedByListingCommunity: false, sellerFeePct: 2.5, sellerFeeFixed: 0 },
    };
}

function pbn(seat: "seller" | "community", opts: { packages?: boolean; addons?: "none" | "catalog"; selections?: AddonSelection[]; proposals?: any[] } = {}) {
    const keepAt: Record<string, number> = { self: 2606, co: 2396, pbn: 2186 };
    const rateAt: Record<string, number> = { self: 8, co: 15, pbn: 22 };
    const t: ListingTransport & Record<string, any> = {
        listing: vi.fn(async () => ({
            id: "lst", status: "ACTIVE", isHidden: false, commissionRate: 15, isPaid: true, listingPrice: { amount: 30, currency: "EUR" },
            createdAt: "2026-11-05T16:58:00Z", approvedAt: "2026-11-05T18:20:00Z", packageId: "co", package: { id: "co", name: "Co-run" },
            community: { id: "pbn", name: "PBN", communityTag: "pbn", iconUrl: null },
            requestedBy: { id: "hub", name: "Impact Hub Porto", usertag: "impacthub", profileImage: null },
            event: { id: "evt", name: "Food for Thought #2", slug: "fft-2", startDate: "2026-12-18T12:30:00Z", endDate: "2026-12-18T14:00:00Z", capacity: 40, images: [] },
        })),
        proposals: vi.fn(async () => opts.proposals ?? []),
        topics: vi.fn(async () => []),
        money: vi.fn(async (o?: { packageId?: string }) => pbnMoney(seat, rateAt[o?.packageId ?? "co"], keepAt[o?.packageId ?? "co"])),
        packages: vi.fn(async () => opts.packages === false ? [] : [
            { id: "self", name: "Self-run", rate: 8, description: "We list it on the PBN calendar and open it to members. You run your event and its logistics." },
            { id: "co", name: "Co-run", rate: 15, description: "Venue, sign-ups and reminders. You lead the room." },
            { id: "pbn", name: "PBN-run", rate: 22, description: "End to end: venue, promotion, ticketing, hosts. You show up and deliver." },
        ]),
        setStatus: vi.fn(async () => {}),
        setHidden: vi.fn(async () => {}),
        propose: vi.fn(async () => {}),
        respond: vi.fn(async () => {}),
        openTopic: vi.fn(async () => {}),
        comment: vi.fn(async () => {}),
        setTopicDone: vi.fn(async () => {}),
        switchPackage: vi.fn(async () => ({ status: "ACTIVE", sentBackToReview: false })),
        listingAddons: vi.fn(async () => opts.addons === "none" ? { currency: "EUR", catalog: [], selections: [] } : { currency: "EUR", catalog: CATALOG, selections: opts.selections ?? [] }),
    };
    if (seat === "seller") {
        t.requestListingAddons = vi.fn(async () => ({ checkoutUrl: "https://checkout.stripe.com/c/pay/hold" }));
        t.cancelListingAddon = vi.fn(async () => {});
    } else {
        t.decideListingAddon = vi.fn(async () => {});
    }
    return t;
}

const mountSeller = (t: ListingTransport, extra: Record<string, unknown> = {}) =>
    render(<ListingPageV2 transport={t} seat="seller" kind="event" backHref="/back" design="merged" {...extra} />);

describe("the seller's merged page", () => {
    it("draws the banner, the tracker, the packages side by side and PBN's add-ons as cards", async () => {
        mountSeller(pbn("seller"));
        await screen.findByRole("heading", { level: 1, name: "Food for Thought #2" });
        expect(screen.getByText("Live on PBN")).toBeTruthy();
        expect(document.querySelectorAll(".cbtm-track-row li")).toHaveLength(4);
        await screen.findByRole("table", { name: "Your package" });
        expect(screen.getByRole("button", { name: "Ask for Self-run" })).toBeTruthy();
        expect(screen.getByRole("button", { name: "Ask for PBN-run" })).toBeTruthy();
        expect(screen.queryByRole("button", { name: "Ask for Co-run" })).toBeNull();
        // What Impact Hub keeps on each, against now.
        await screen.findByText("€26.06");
        expect(screen.getByText("€2.10 more than now")).toBeTruthy();
        expect(screen.getByText("€2.10 less than now")).toBeTruthy();
        expect(screen.getByRole("heading", { name: "Add-ons from PBN" })).toBeTruthy();
        expect(screen.getAllByRole("button", { name: /Add$/ })).toHaveLength(3);
    });

    it("never draws the old tiles or the decision bar for an agreed, live listing", async () => {
        mountSeller(pbn("seller"));
        await screen.findByRole("heading", { level: 1 });
        expect(document.querySelector(".cbtl-sec")).toBeNull();
        expect(document.querySelector(".cbtl-dbar")).toBeNull();
    });

    it("carries picked add-ons in the footer, folds from two, and Submit holds the card only after saying so", async () => {
        const t = pbn("seller");
        const navigate = vi.fn();
        mountSeller(t, { navigate, chatHref: "/conversations/lst" });
        await screen.findByRole("heading", { name: "Add-ons from PBN" });
        const submit = () => screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement;
        expect(submit().disabled).toBe(true);

        fireEvent.click(screen.getByRole("button", { name: /members' WhatsApp group/ }));
        const foot = () => screen.getByRole("region", { name: "Your listing" });
        expect(within(foot()).getByRole("button", { name: /Remove A post in the members' WhatsApp group/ })).toBeTruthy();
        // The token, and the total once its count-up lands: one or both say €5.00.
        expect(within(foot()).getAllByText("€5.00").length).toBeGreaterThan(0);

        fireEvent.click(screen.getByRole("button", { name: /PBN's Instagram/ }));
        expect(within(foot()).getByRole("button", { name: /2 add-ons/ })).toBeTruthy();
        expect(within(foot()).getAllByText("€15.00").length).toBeGreaterThan(0);
        expect(within(foot()).getByText("when PBN confirms")).toBeTruthy();
        // The chat left the footer for a card of its own (board 17c, round 2: "too cluttered").
        expect(within(foot()).queryByRole("button", { name: "Write to PBN" })).toBeNull();
        expect(screen.getByText("Chat with PBN")).toBeTruthy();

        fireEvent.click(submit());
        const dialog = await screen.findByRole("dialog");
        expect(within(dialog).getByText(/you save your card on Stripe now, and each one is charged only when PBN confirms it/)).toBeTruthy();
        expect(t.requestListingAddons).not.toHaveBeenCalled();
        fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(t.requestListingAddons).toHaveBeenCalledWith(["wa", "ig"], expect.stringContaining("addons=sent")));
        expect(navigate).toHaveBeenCalledWith("https://checkout.stripe.com/c/pay/hold");
    });

    it("stages a package from the table on the footer token, and sends it as new terms (no card icon)", async () => {
        const t = pbn("seller");
        mountSeller(t);
        fireEvent.click(await screen.findByRole("button", { name: "Ask for Self-run" }, { timeout: 5000 }));
        const foot = screen.getByRole("region", { name: "Your listing" });
        expect(within(foot).getByRole("button", { name: "Asking for Self-run instead of Co-run" })).toBeTruthy();
        expect(within(foot).getByText("New terms")).toBeTruthy();
        expect(within(foot).getByText("PBN decides")).toBeTruthy();
        fireEvent.click(within(foot).getByRole("button", { name: "Submit" }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.click(within(dialog).getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ packageId: "self" }));
        expect(t.requestListingAddons).not.toHaveBeenCalled();
    });

    it("has no message button when the community has chat off", async () => {
        mountSeller(pbn("seller"));
        await screen.findByRole("heading", { name: "Add-ons from PBN" });
        expect(screen.queryByRole("button", { name: "Write to PBN" })).toBeNull();
        expect(screen.queryByText("Chat with PBN")).toBeNull();
    });

    it("keeps each empty section in its place with one line", async () => {
        mountSeller(pbn("seller", { packages: false, addons: "none" }));
        await screen.findByText("PBN has no packages");
        expect(screen.getByText("PBN has no add-ons yet")).toBeTruthy();
    });

    it("shows a sent request as waiting, and a paid one as booked, neither pickable", async () => {
        mountSeller(pbn("seller", { selections: [sel("s1", "ig", "REQUESTED"), sel("s2", "nl", "PAID", { priceCents: 1500, paidAt: "2026-11-28T10:05:00Z" })] }));
        await screen.findByRole("heading", { name: "Add-ons from PBN" });
        expect(screen.getByText("Waiting for PBN")).toBeTruthy();
        expect(screen.getByText("Booked")).toBeTruthy();
        expect(screen.queryByRole("button", { name: /PBN's Instagram/ })).toBeNull();
        expect(screen.getByText("PBN confirmed A feature in the weekly newsletter, €15.00 paid")).toBeTruthy();
    });

    describe("a confirmed add-on whose charge failed (board 16c)", () => {
        const failed = () => sel("s1", "wa", "CHARGE_FAILED", { vatCents: 115, payUrl: PAY, decidedAt: "2026-12-03T10:00:00Z" });

        it("says why on the card, pays on Stripe's page in a new tab, and can be removed", async () => {
            const t = pbn("seller", { selections: [failed()] });
            mountSeller(t);
            await screen.findByText("PBN confirmed it. Your card was declined.", undefined, { timeout: 5000 });
            expect(screen.getByText("Pay €6.15 to keep it. Your bank may ask you to approve it.")).toBeTruthy();
            const card = document.querySelector(".cbtm-ao[data-failed]") as HTMLElement;
            expect(card).toBeTruthy();
            const pay = within(card).getByRole("link", { name: "Pay €6.15" }) as HTMLAnchorElement;
            expect(pay.href).toBe(PAY);
            expect(pay.target).toBe("_blank");
            expect(pay.rel).toContain("noopener");

            fireEvent.click(within(card).getByRole("button", { name: "Remove it" }));
            const dialog = await screen.findByRole("dialog");
            expect(t.cancelListingAddon).not.toHaveBeenCalled();
            fireEvent.click(within(dialog).getByRole("button", { name: "Cancel the request" }));
            await waitFor(() => expect(t.cancelListingAddon).toHaveBeenCalledWith("s1"));
        });

        it("the footer says Payment needed and Pay takes Submit's place while nothing else is picked", async () => {
            mountSeller(pbn("seller", { selections: [failed()] }));
            await screen.findByText("PBN confirmed it. Your card was declined.", undefined, { timeout: 5000 });
            const foot = () => screen.getByRole("region", { name: "Your listing" });
            expect(within(foot()).getByRole("button", { name: /Payment needed/ })).toBeTruthy();
            expect(within(foot()).getByText("to pay")).toBeTruthy();
            expect((within(foot()).getByRole("link", { name: "Pay €6.15" }) as HTMLAnchorElement).href).toBe(PAY);
            expect(within(foot()).queryByRole("button", { name: "Submit" })).toBeNull();

            // Picking something brings Submit back; the token stays.
            fireEvent.click(screen.getByRole("button", { name: /PBN's Instagram/ }));
            expect(within(foot()).getByRole("button", { name: "Submit" })).toBeTruthy();
            expect(within(foot()).queryByRole("link", { name: "Pay €6.15" })).toBeNull();
            expect(within(foot()).getByRole("button", { name: /Payment needed/ })).toBeTruthy();
        });

        it("without Stripe's page it stays the plain failed state, with no Pay", async () => {
            mountSeller(pbn("seller", { selections: [{ ...failed(), payUrl: null }] }));
            await screen.findByRole("heading", { name: "Add-ons from PBN" });
            expect(screen.queryByRole("link", { name: /^Pay / })).toBeNull();
            expect(screen.queryByText("PBN confirmed it. Your card was declined.")).toBeNull();
            expect(within(screen.getByRole("region", { name: "Your listing" })).queryByRole("button", { name: /Payment needed/ })).toBeNull();
        });
    });
});

describe("the community's seat beside the chat", () => {
    const offer = { id: "p1", status: "PENDING", commissionRate: 8, createdAt: "2026-12-03T09:12:00Z", package: { id: "self", name: "Self-run" }, proposedByUserId: "hub" };

    it("asks each thing once, and Submit waits until every one is answered", async () => {
        const t = pbn("community", { proposals: [offer], selections: [sel("s1", "wa", "REQUESTED", { name: "A post in the members' WhatsApp group" })] });
        render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/back" layout="drawer" design="merged" />);
        await screen.findByText("Impact Hub Porto asks");
        expect(screen.getByText("2 things. Answer each, then submit.")).toBeTruthy();
        const submit = screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement;
        expect(submit.disabled).toBe(true);
        expect(screen.queryByRole("button", { name: /Write to/ })).toBeNull();

        fireEvent.click(screen.getByRole("radio", { name: "Reject, keep Co-run" }));
        expect(submit.disabled).toBe(true);
        fireEvent.click(screen.getByRole("radio", { name: "Confirm" }));
        expect(submit.disabled).toBe(false);
        // The token and the footer's total both say it.
        expect(screen.getAllByText("+€5.00").length).toBeGreaterThan(0);

        fireEvent.click(submit);
        await waitFor(() => expect(t.respond).toHaveBeenCalledWith("p1", "REJECTED"));
        expect(t.decideListingAddon).toHaveBeenCalledWith("s1", "APPROVE");
    });

    it("shows a confirmed add-on waiting on the seller's payment, with nothing to do (board 16c)", async () => {
        const t = pbn("community", { selections: [sel("s1", "wa", "CHARGE_FAILED", { decidedAt: "2026-12-03T10:00:00Z", payUrl: null })] });
        render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/back" layout="drawer" design="merged" />);
        const wait = await screen.findByRole("region", { name: "Waiting on payment" }, { timeout: 5000 });
        expect(within(wait).getByText("A post in the members' WhatsApp group")).toBeTruthy();
        expect(within(wait).getByText(/^Confirmed .+\. Waiting on Impact Hub Porto's payment\.$/)).toBeTruthy();
        expect(within(wait).getByText("Nothing to do here. It shows as paid once Impact Hub Porto pays.")).toBeTruthy();
        expect(within(wait).getByText("€5.00")).toBeTruthy();
        expect(screen.queryByText(/asks$/)).toBeNull();
        expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
        expect(screen.queryByRole("link", { name: /^Pay / })).toBeNull();
    });

    it("falls back to the classic drawer when there is nothing to answer", async () => {
        render(<ListingPageV2 transport={pbn("community")} seat="community" kind="event" backHref="/back" layout="drawer" design="merged" />);
        await screen.findByText("Food for Thought #2");
        expect(screen.queryByText(/asks$/)).toBeNull();
    });
});

/*
 * Pathseekers, 27 Dec 2026: the leader asked a member's pending product for
 * 7%. The footer said "Waiting for Jamie Joana", but the banner still said
 * "Waiting for Pathseekers" and the terms "0%", so she sent it six times.
 */
describe("the community's own terms, waiting on the seller", () => {
    const pending = (t: ReturnType<typeof pbn>) => {
        const base = t.listing;
        t.listing = vi.fn(async () => ({ ...(await base()), status: "PENDING", approvedAt: null, commissionRate: 0, packageId: null, package: null }));
        return t;
    };
    const mine = { id: "p2", status: "PENDING", commissionRate: "7.00", createdAt: "2026-12-26T11:10:46Z", package: null, proposedByUserId: "leader" };
    const theirs = { id: "p1", status: "SUPERSEDED", commissionRate: "0.00", createdAt: "2026-12-03T13:26:02Z", package: null, proposedByUserId: "hub" };

    it("says on the tracker whom it waits on", () => {
        const steps = trackSteps(say, {
            kind: "product", course: false, status: "PENDING", isHidden: false, createdAt: "2026-12-03T13:26:02Z", approvedAt: null,
            packageName: null, community: "Pathseekers", sold: 0, capacity: null, startDate: null, now: Date.parse("2026-12-27T12:00:00Z"),
            waitingOn: "Jamie Joana",
        });
        expect(steps.find((x) => x.key === "approved")?.sub).toBe("Waiting for Jamie Joana");
        const before = trackSteps(say, {
            kind: "product", course: false, status: "PENDING", isHidden: false, createdAt: "2026-12-03T13:26:02Z", approvedAt: null,
            packageName: null, community: "Pathseekers", sold: 0, capacity: null, startDate: null, now: Date.parse("2026-12-27T12:00:00Z"),
        });
        expect(before.find((x) => x.key === "approved")?.sub).toBe("Waiting for Pathseekers");
    });

    it("reads as sent everywhere on the reviewer's page, not only in the footer", async () => {
        const t = pending(pbn("community", { proposals: [mine, theirs] }));
        render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/back" design="merged" />);
        await screen.findByRole("heading", { level: 1, name: "Food for Thought #2" });
        await waitFor(() => expect(screen.getAllByText("Waiting for Impact Hub Porto").length).toBeGreaterThanOrEqual(2));
        expect(screen.queryByText("Waiting for PBN")).toBeNull();
        expect(screen.getByText("0%, you asked 7%")).toBeTruthy();
        expect(screen.getByText(/^7% a /)).toBeTruthy();
    });

    it("still waits on the community while the seller's own ask is open", async () => {
        const t = pending(pbn("community", { proposals: [{ ...theirs, status: "PENDING" }] }));
        render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/back" design="merged" />);
        await screen.findByRole("heading", { level: 1, name: "Food for Thought #2" });
        await waitFor(() => expect(screen.getAllByText("Waiting for PBN").length).toBeGreaterThanOrEqual(1));
        // The terms tile keeps today's terms alone ("What you asked for" is the card's own title).
        expect(screen.queryByText(/, you asked /)).toBeNull();
    });
});

// ─────────────────────────────────────────────────────────────────────────────
// Your booking (board 14d): a venue booking's guests, logistics and marketing
// ─────────────────────────────────────────────────────────────────────────────

describe("what a venue needs, in place", () => {
    it("counts logistics done only with a format and a running order; marketing is optional", () => {
        expect(logisticsDone({ format: "One-off", schedule: "Doors 19:00" })).toBe(true);
        expect(logisticsDone({ format: "One-off" })).toBe(false);
        expect(logisticsDone({ format: "Other", schedule: "x" })).toBe(false);
        expect(logisticsDone({ format: "Other", formatOther: "Every other Friday", schedule: "x" })).toBe(true);
        expect(marketingDone({})).toBe(false);
        expect(marketingDone({ share: "Yes" })).toBe(true);
        expect(firstOpen(null, {})).toBe("guests");
        expect(firstOpen(40, {})).toBe("logistics");
        expect(firstOpen(40, { format: "Weekly", schedule: "x" })).toBeNull();
    });
});

const tejaBooking = (details: BookingView["details"], extra: Partial<BookingView> = {}): BookingView => ({
    eventId: "evt", status: "ACCEPTED", isPriority: false, currency: "EUR", lines: [], totalAmountCents: 73800, vatAmountCents: 13800,
    firstPaymentCents: 36900, firstPaidAt: "2026-11-20T10:00:00Z", secondPaymentCents: 36900, secondChargeDueAt: "2027-01-16T10:00:00Z",
    secondPaidAt: null, decidedAt: "2026-11-19T10:00:00Z", declineReason: null, guestCount: 40, details, detailsSubmittedAt: "2026-11-18T11:00:00Z",
    card: { brand: "visa", last4: "4242" }, dateChangedAt: null, ...extra,
});

/** A host's event on TEJÁ House: a venue booking, no packages, chat off. */
function teja(opts: { details?: BookingView["details"]; locked?: boolean } = {}) {
    const t = pbn("seller", { packages: false });
    t.listing = vi.fn(async () => ({
        id: "lst", status: "ACTIVE", isHidden: false, commissionRate: 0, isPaid: true, listingPrice: { amount: 18, currency: "EUR" },
        createdAt: "2026-11-18T09:00:00Z", approvedAt: "2026-11-19T10:00:00Z",
        community: { id: "teja", name: "TEJÁ House", communityTag: "tejahouse", iconUrl: null },
        requestedBy: { id: "marta", name: "Studio Norte", usertag: "studio-norte", profileImage: null },
        event: { id: "evt", name: "Studio Norte: team listening night", slug: "sn", startDate: "2027-01-23T19:00:00Z", endDate: "2027-01-23T23:00:00Z", capacity: 30, images: [] },
    })) as any;
    t.booking = vi.fn(async () => tejaBooking(opts.details === undefined ? { logistics: { format: "One-off", schedule: "Doors 19:00" }, marketing: { plan: "Instagram" } } : opts.details));
    t.addons = vi.fn(async () => ({ guestCount: 40, locked: !!opts.locked, catalog: [], selections: [] }));
    t.setGuests = vi.fn(async () => {});
    t.setDetails = vi.fn(async () => {});
    t.startCardChange = vi.fn(async () => ({ checkoutUrl: "https://checkout.stripe.com/c/pay/x" }));
    return t;
}

describe("the merged page with a venue booking (TEJÁ, board 14d)", () => {
    it("shows Guests, Logistics and Marketing under Your booking, all closed once answered", async () => {
        mountSeller(teja());
        expect(await screen.findByRole("heading", { name: "Your booking" })).toBeTruthy();
        expect(screen.getByRole("button", { name: /Guests.*40 guests/ }).getAttribute("aria-expanded")).toBe("false");
        expect(screen.getByRole("button", { name: /Logistics.*One-off/ }).getAttribute("aria-expanded")).toBe("false");
        expect(screen.getByRole("button", { name: /Marketing.*Answered/ })).toBeTruthy();
        expect(screen.getByText("Card and date")).toBeTruthy();
        expect(screen.getByText(/Visa ending 4242 · the second payment, €369.00, on/)).toBeTruthy();
        expect(screen.getByRole("button", { name: "Change card" })).toBeTruthy();
        // Chat is off for TEJÁ: no way to write from this page.
        expect(screen.queryByRole("button", { name: /Write to|Messages/ })).toBeNull();
    });

    it("saves a new guest count from the stepper", async () => {
        const t = teja();
        mountSeller(t);
        fireEvent.click(await screen.findByRole("button", { name: /Guests.*40 guests/ }));
        expect(screen.queryByRole("button", { name: "Save guests" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "One more" }));
        fireEvent.click(screen.getByRole("button", { name: "Save guests" }));
        await waitFor(() => expect(t.setGuests).toHaveBeenCalledWith("evt", 41));
    });

    it("opens the missing logistics first and saves them with marketing untouched", async () => {
        const t = teja({ details: { marketing: { plan: "Instagram" } } });
        mountSeller(t);
        const head = await screen.findByRole("button", { name: /Logistics.*Needed for TEJÁ House to accept/ });
        expect(head.getAttribute("aria-expanded")).toBe("true");
        fireEvent.click(screen.getByRole("radio", { name: "Weekly" }));
        fireEvent.change(screen.getByRole("textbox", { name: "The running order" }), { target: { value: "Doors 19:00, close 23:00" } });
        fireEvent.click(screen.getByRole("button", { name: "Save logistics" }));
        await waitFor(() => expect(t.setDetails).toHaveBeenCalledWith("evt", {
            logistics: { format: "Weekly", schedule: "Doors 19:00, close 23:00" }, marketing: { plan: "Instagram" },
        }));
    });

    it("is read-only once the booking is locked, and says who to write to", async () => {
        mountSeller(teja({ details: {}, locked: true }));
        expect(await screen.findByText(/locked 10 days before the event. Write to TEJÁ House/)).toBeTruthy();
        // Logistics is missing, so it is open, but nothing in it can be sent.
        expect(screen.getByRole("button", { name: /Logistics/ }).getAttribute("aria-expanded")).toBe("true");
        expect((screen.getByRole("radio", { name: "Weekly" }) as HTMLButtonElement).disabled).toBe(true);
        expect(screen.queryByRole("button", { name: "Save logistics" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: /Guests/ }));
        expect((screen.getByRole("button", { name: "One more" }) as HTMLButtonElement).disabled).toBe(true);
    });
});
