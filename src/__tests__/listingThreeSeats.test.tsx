/**
 * ONE LISTING PAGE, THREE SEATS (the listing canvas, page "admin", boards 17a
 * to 17g and 15c, 7 Dec 2026; cobuntu-backend-monorepo
 * docs/features/listing-page-merged.md, "Three seats").
 *
 * The example is the canvas' own: Impact Hub Porto's "Food for Thought #2" on
 * PBN, on Co-run (15%), next to Self-run (8%) and PBN-run (22%), with PBN's
 * add-ons.
 *
 * What each test pins is a way the page could mislead a real person: a
 * reviewer that seems to pay, an answer sent half-made, a counter-offer that
 * silently applies without the requester's yes, a price picker that changes
 * nothing below it, a way out of the listing that is not marked as one.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { ListingPageV2 } from "../listings/v2/ListingPageV2";
import { MICON } from "../listings/v2/merged";
import { answerReady } from "../listings/v2/seats";
import type { ListingTransport } from "../listings/v2/transport";
import type { AddonSelection, CatalogAddon, ListingMoney } from "../listings/v2/types";

const cat = (id: string, name: string, cents: number): CatalogAddon => ({
    id, name, description: `${name}, described`, slot: null, media: [], isFromPrice: false, perGuest: false,
    unitCents: cents, priceCents: cents, vatRate: 0, vatCents: 0, required: false, included: false,
});
const sel = (id: string, addonId: string, status: string, extra: Partial<AddonSelection> = {}): AddonSelection => ({
    id, addonId, name: addonId, slot: null, status, required: false, quantity: 1, currency: "EUR",
    priceCents: 500, listedPriceCents: 500, proposedPriceCents: null, vatRate: null, vatCents: null, declineReason: null, ...extra,
});
const CATALOG = [
    cat("wa", "A post in the members' WhatsApp group", 500),
    cat("ig", "A story on PBN's Instagram", 1000),
    cat("nl", "A feature in the weekly newsletter", 1500),
];

type Pkg = "self" | "co" | "pbn";
const RATE: Record<Pkg, number> = { self: 8, co: 15, pbn: 22 };
/** What each seat keeps on each package, at each price (minor units). */
const KEEP: Record<"seller" | "community", Record<Pkg, { early: number; gen: number }>> = {
    seller: { self: { early: 1700, gen: 2606 }, co: { early: 1550, gen: 2396 }, pbn: { early: 1400, gen: 2186 } },
    community: { self: { early: 110, gen: 195 }, co: { early: 255, gen: 405 }, pbn: { early: 395, gen: 615 } },
};
const L = (key: string, amount: number) => ({ key, amount }) as any;

function moneyOf(seat: "seller" | "community", rate: number, keep: { early: number; gen: number }, twoPrices: boolean): ListingMoney {
    const lines = (gross: number, k: number) => [L("price", gross), L("stripe", 80), L("commission", Math.round(gross * rate / 100)), L("keep", k)];
    return {
        kind: "event", listingId: "lst", seat, status: "ACTIVE", live: true, currency: "EUR",
        oneSale: { gross: 3690, vat: 690, commissionRate: rate, rateSource: "agreed", platformFeeRate: 0.1, memberSale: false, sellerPremium: false, lines: lines(3690, keep.gen) },
        ...(twoPrices ? {
            prices: [
                { productId: "gen", label: "General", gross: 3000, vat: 690, free: false, lines: lines(3690, keep.gen) },
                { productId: "early", label: "Early bird", gross: 2000, vat: 460, free: false, lines: lines(2460, keep.early) },
            ],
        } : {}),
        soldSoFar: { count: 10, lines: [L("price", 36900), L("keep", 4050)] },
        upfront: null, result: null,
        rates: { cobuntuPct: 10, stream: "events", commissionPct: rate, commissionSource: "agreed", ownedByListingCommunity: false, sellerFeePct: 2.5, sellerFeeFixed: 0 },
    } as ListingMoney;
}

function pbn(seat: "seller" | "community", opts: {
    packages?: boolean; addons?: "none" | "catalog"; selections?: AddonSelection[]; proposals?: any[];
    twoPrices?: boolean; status?: string; ownedBy?: { id: string; name: string };
} = {}) {
    const t: ListingTransport & Record<string, any> = {
        listing: vi.fn(async () => ({
            id: "lst", status: opts.status ?? "ACTIVE", isHidden: false, commissionRate: 15, isPaid: true, listingPrice: { amount: 30, currency: "EUR" },
            createdAt: "2026-11-05T16:58:00Z", approvedAt: "2026-11-05T18:20:00Z", packageId: "co", package: { id: "co", name: "Co-run" },
            community: { id: "pbn", name: "PBN", communityTag: "pbn", iconUrl: null },
            requestedBy: { id: "hub", name: "Impact Hub Porto", usertag: "impacthub", profileImage: null },
            event: {
                id: "evt", name: "Food for Thought #2", slug: "fft-2", startDate: "2026-12-18T12:30:00Z", endDate: "2026-12-18T14:00:00Z", capacity: 40, images: [],
                ...(opts.ownedBy ? { communityId: opts.ownedBy.id, community: { name: opts.ownedBy.name, iconUrl: null } } : {}),
            },
        })),
        proposals: vi.fn(async () => opts.proposals ?? []),
        topics: vi.fn(async () => []),
        money: vi.fn(async (o?: { packageId?: string; rate?: number }) => {
            if (o?.rate != null) return moneyOf(seat, o.rate, { early: o.rate * 20, gen: o.rate * 30 }, !!opts.twoPrices);
            const p = (o?.packageId ?? "co") as Pkg;
            return moneyOf(seat, RATE[p], KEEP[seat][p], !!opts.twoPrices);
        }),
        packages: vi.fn(async () => opts.packages === false ? [] : [
            { id: "self", name: "Self-run", rate: 8, description: "We list it on the PBN calendar. You run your event and its logistics." },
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

/** Impact Hub asks for Self-run instead of Co-run. */
const ASK = { id: "p1", status: "PENDING", commissionRate: 8, createdAt: "2026-12-07T09:12:00Z", package: { id: "self", name: "Self-run" }, proposedByUserId: "hub" };

const mountReviewer = (t: ListingTransport, extra: Record<string, unknown> = {}) =>
    render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/requests" design="merged" {...extra} />);
const mountSeller = (t: ListingTransport, extra: Record<string, unknown> = {}) =>
    render(<ListingPageV2 transport={t} seat="seller" kind="event" backHref="/back" design="merged" {...extra} />);
const answerFoot = () => screen.getByRole("region", { name: "Your answer" });

describe("the reviewer's answer", () => {
    it("is ready only when complete: a package picked, a commission typed between 0 and 100", () => {
        expect(answerReady(null)).toBe(false);
        expect(answerReady({ kind: "yes" })).toBe(true);
        expect(answerReady({ kind: "no" })).toBe(true);
        expect(answerReady({ kind: "package", packageId: null })).toBe(false);
        expect(answerReady({ kind: "package", packageId: "pbn" })).toBe(true);
        expect(answerReady({ kind: "rate", rate: null })).toBe(false);
        expect(answerReady({ kind: "rate", rate: 12 })).toBe(true);
        expect(answerReady({ kind: "rate", rate: 140 })).toBe(false);
    });
});

describe("the reviewer's full page (boards 17a, 17e)", () => {
    it("answers new terms in place; offering another package sends it back as new terms, not as an answer", async () => {
        const t = pbn("community", { proposals: [ASK], selections: [sel("s1", "wa", "REQUESTED", { name: "A post in the members' WhatsApp group" })] });
        mountReviewer(t);
        await screen.findByText("Waiting for your answer");
        expect(screen.getByText("Impact Hub Porto sent 2 asks. Answer each, then submit.")).toBeTruthy();
        expect(screen.getByRole("radio", { name: "Accept Self-run" })).toBeTruthy();
        expect(screen.getByRole("radio", { name: "Reject, keep Co-run" })).toBeTruthy();
        expect(screen.getByRole("radio", { name: "Set a commission" })).toBeTruthy();
        const submit = within(answerFoot()).getByRole("button", { name: "Submit" }) as HTMLButtonElement;
        expect(submit.disabled).toBe(true);

        // The only package neither theirs nor asked for is picked for them.
        fireEvent.click(await screen.findByRole("radio", { name: "Offer another package" }));
        expect(within(answerFoot()).getByText("Offer PBN-run")).toBeTruthy();
        expect(screen.getByText("Impact Hub Porto approves it before it applies.")).toBeTruthy();
        expect(submit.disabled).toBe(true);
        fireEvent.click(screen.getByRole("radio", { name: "Confirm" }));
        expect(submit.disabled).toBe(false);

        fireEvent.click(submit);
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ packageId: "pbn" }));
        expect(t.respond).not.toHaveBeenCalled();
        expect(t.decideListingAddon).toHaveBeenCalledWith("s1", "APPROVE");
    });

    it("sets a commission for this listing only, says what it earns, and sends it for the requester to approve", async () => {
        const t = pbn("community", { proposals: [ASK] });
        mountReviewer(t);
        fireEvent.click(await screen.findByRole("radio", { name: "Set a commission" }));
        fireEvent.change(screen.getByRole("spinbutton", { name: "Commission for this listing" }), { target: { value: "12" } });
        await screen.findByText("PBN earns €3.60 a ticket", undefined, { timeout: 3000 });
        expect(within(answerFoot()).getByText("Special deal 12%")).toBeTruthy();
        fireEvent.click(within(answerFoot()).getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ commissionRate: 12 }));
        expect(t.respond).not.toHaveBeenCalled();
    });

    it("Accept and Reject answer the ask itself", async () => {
        const t = pbn("community", { proposals: [ASK] });
        mountReviewer(t);
        fireEvent.click(await screen.findByRole("radio", { name: "Accept Self-run" }));
        fireEvent.click(within(answerFoot()).getByRole("button", { name: "Submit" }));
        await waitFor(() => expect(t.respond).toHaveBeenCalledWith("p1", "ACCEPTED"));
        expect(t.propose).not.toHaveBeenCalled();
    });

    it("marks their package and the one they asked for in the table, and offers only the others", async () => {
        const t = pbn("community", { proposals: [ASK] });
        mountReviewer(t);
        const table = await screen.findByRole("table", undefined, { timeout: 5000 });
        expect(within(table).getByText("Their package")).toBeTruthy();
        expect(within(table).getByText("They asked for it")).toBeTruthy();
        expect(within(table).queryByRole("button", { name: "Offer Self-run" })).toBeNull();
        expect(within(table).queryByRole("button", { name: "Offer Co-run" })).toBeNull();
        // The money row is what PBN earns, not what the requester keeps.
        expect(within(table).getByText("PBN earns a ticket")).toBeTruthy();
        fireEvent.click(within(table).getByRole("button", { name: "Offer PBN-run" }));
        expect(screen.getByRole("radio", { name: "Offer another package" }).getAttribute("aria-checked")).toBe("true");
    });

    it("offers a package unasked from the table: the Counter window opens on it and sends it as new terms", async () => {
        const t = pbn("community");
        mountReviewer(t);
        const table = await screen.findByRole("table", undefined, { timeout: 5000 });
        expect(screen.queryByRole("region", { name: "Your answer" })).toBeNull();
        fireEvent.click(within(table).getByRole("button", { name: "Offer Self-run" }));
        const dlg = screen.getByRole("dialog");
        expect(within(dlg).getByRole("radio", { name: /^Self-run/ }).getAttribute("aria-checked")).toBe("true");
        fireEvent.click(within(dlg).getByRole("button", { name: "Send Self-run to Impact Hub Porto" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ packageId: "self" }));
    });

    it("never pays: Submit is a check, no Premium, nothing to pick", async () => {
        mountReviewer(pbn("community", { proposals: [ASK] }));
        await screen.findByText("Waiting for your answer");
        const submit = within(answerFoot()).getByRole("button", { name: "Submit" });
        expect(submit.querySelector("path")?.getAttribute("d")).toBe(MICON.check);
        expect(screen.queryByText(/Premium/)).toBeNull();
        expect(screen.queryAllByRole("button", { name: /Add$/ })).toHaveLength(0);
    });

    it("has the chat as a card, and Pause and Remove in the warning section", async () => {
        const t = pbn("community");
        const navigate = vi.fn();
        mountReviewer(t, { chatHref: "/conversations/lst", navigate });
        await screen.findByText("Chat with Impact Hub Porto");
        fireEvent.click(screen.getByRole("button", { name: "Chat" }));
        expect(navigate).toHaveBeenCalledWith("/conversations/lst");

        const zone = screen.getByRole("region", { name: "Need to step away?" });
        expect(within(zone).getByText("Remove from your page")).toBeTruthy();
        expect(within(zone).getByText("Pause sales")).toBeTruthy();
        fireEvent.click(within(zone).getByRole("button", { name: "Pause" }));
        const dialog = await screen.findByRole("dialog");
        fireEvent.click(within(dialog).getByRole("button", { name: "Pause sales" }));
        await waitFor(() => expect(t.setHidden).toHaveBeenCalledWith(true));
    });

    it("lists its add-ons read-only, each with where it stands on this listing", async () => {
        mountReviewer(pbn("community", { selections: [sel("s1", "ig", "REQUESTED")] }));
        await screen.findByText("Asked, answer it above", undefined, { timeout: 5000 });
        expect(screen.getAllByText("Not asked")).toHaveLength(2);
    });

    it("keeps empty sections in place, pointing to Settings (board 17g)", async () => {
        mountReviewer(pbn("community", { packages: false, addons: "none" }), { settingsLinks: { packages: "/pbn/settings/packages", addons: "/pbn/settings/addons" } });
        await screen.findByText("You have no packages", undefined, { timeout: 5000 });
        expect((screen.getByRole("link", { name: "Create packages in Settings" }) as HTMLAnchorElement).getAttribute("href")).toBe("/pbn/settings/packages");
        expect(screen.getByRole("button", { name: "Set a commission" })).toBeTruthy();
        expect(screen.getByText("You sell no add-ons yet")).toBeTruthy();
        expect((screen.getByRole("link", { name: "Add add-ons in Settings" }) as HTMLAnchorElement).getAttribute("href")).toBe("/pbn/settings/addons");
        // Nothing waiting: no footer.
        expect(screen.queryByRole("region", { name: "Your answer" })).toBeNull();
    });
});

describe("a rate agreed on the community's host link, still waiting (Gili's 25% at TEJÁ, 17 Dec 2026)", () => {
    it("the packages box names the agreed rate, never \"No rate agreed yet\"", async () => {
        const t = pbn("community", { packages: false, addons: "none", status: "PENDING" });
        const base = await (t.listing as any)();
        t.listing = vi.fn(async () => ({ ...base, commissionRate: null, approvedAt: null, packageId: null, package: null, hostAgreedRate: "25.00", approveAtRate: 25 }));
        mountReviewer(t);
        await screen.findByText("You have no packages", undefined, { timeout: 5000 });
        expect(screen.getByText("Impact Hub Porto's rate, 25%, was agreed directly. Change it for this listing with a commission of its own, or set up packages to offer everyone.")).toBeTruthy();
        expect(screen.queryByText(/No rate agreed yet/)).toBeNull();
        expect(screen.getByText("At the 25% Impact Hub Porto agreed on your host link.")).toBeTruthy();
    });
});

describe("the price picker, above the packages", () => {
    it("starts on the cheapest price, and the table's money row follows the one picked", async () => {
        mountSeller(pbn("seller", { twoPrices: true }));
        const pickBtn = await screen.findByRole("button", { name: "Price: Early bird. Pick another" }, { timeout: 5000 });
        expect(screen.getByText("Ticket price")).toBeTruthy();
        const table = screen.getByRole("table", { name: "Your package" });
        await within(table).findByText("€17.00");
        fireEvent.click(pickBtn);
        fireEvent.click(screen.getAllByRole("option")[0]);
        await within(table).findByText("€26.06");
        expect(within(table).queryByText("€17.00")).toBeNull();
    });

    it("is not drawn for an item with one price", async () => {
        mountSeller(pbn("seller"));
        await screen.findByRole("table", { name: "Your package" }, { timeout: 5000 });
        expect(screen.queryByText("Ticket price")).toBeNull();
    });
});

describe("the requester's page, round 3", () => {
    it("keeps the chat out of the footer and puts Pause and Withdraw in the warning section", async () => {
        const t = pbn("seller");
        mountSeller(t, { chatHref: "/conversations/lst", navigate: vi.fn() });
        await screen.findByText("Chat with PBN");
        const zone = screen.getByRole("region", { name: "Need to step away?" });
        expect(within(zone).getByText("Pause sales")).toBeTruthy();
        expect(within(zone).getByRole("button", { name: "Pause" })).toBeTruthy();
        expect(within(zone).getByText("Withdraw from PBN")).toBeTruthy();
        expect(within(zone).getByRole("button", { name: "Withdraw" })).toBeTruthy();
        expect(within(zone).queryByText(/Your own page keeps selling/)).toBeNull();
    });

    it("a community's own event: Withdraw ends PBN only, and it shows where the event sells (board 17d)", async () => {
        const t = pbn("seller", { ownedBy: { id: "ihp", name: "Impact Hub Porto" } });
        mountSeller(t, {
            sellsOn: [
                { key: "own", name: "Impact Hub Porto", note: "Your own page · no commission", sold: 22 },
                { key: "pbn", name: "PBN", note: "Co-run, 15% of what sells there", sold: 10 },
            ],
        });
        const list = await screen.findByRole("list", { name: "Where it sells" });
        expect(within(list).getAllByRole("listitem")).toHaveLength(2);
        const zone = await screen.findByRole("region", { name: "Need to step away?" });
        expect(within(zone).getByText("Ends the listing on PBN. Your own page keeps selling.")).toBeTruthy();
    });

    it("asks before Withdraw, says what it does, and opens over the screen, not inside the page", async () => {
        const t = pbn("seller", { ownedBy: { id: "ihp", name: "Impact Hub Porto" } });
        const { container } = mountSeller(t);
        const zone = await screen.findByRole("region", { name: "Need to step away?" });
        fireEvent.click(within(zone).getByRole("button", { name: "Withdraw" }));
        const dialog = await screen.findByRole("dialog", { name: "Withdraw it from PBN" });
        // What the move does to the listing, and that the community's own page keeps selling.
        expect(dialog.textContent).toContain("nobody can buy it any more");
        expect(dialog.textContent).toContain("Your own page keeps selling.");
        // Portalled to <body> in a themed layer: a host's containing block cannot pull it off-screen.
        expect(container.contains(dialog)).toBe(false);
        expect(dialog.closest(".cbtl-layer")).not.toBeNull();
        expect(t.setStatus).not.toHaveBeenCalled();
        fireEvent.click(within(dialog).getByRole("button", { name: "Withdraw" }));
        await waitFor(() => expect(t.setStatus).toHaveBeenCalledWith("CANCELLED"));
    });

    it("asks before Pause, and Cancel changes nothing", async () => {
        const t = pbn("seller");
        mountSeller(t);
        const zone = await screen.findByRole("region", { name: "Need to step away?" });
        fireEvent.click(within(zone).getByRole("button", { name: "Pause" }));
        const dialog = await screen.findByRole("dialog", { name: "Pause sales on PBN?" });
        expect(dialog.textContent).toContain("Nobody can buy it until you resume");
        fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
        expect(t.setStatus).not.toHaveBeenCalled();
    });

    it("staggers the tracker's entrance, one step after another", async () => {
        mountSeller(pbn("seller"));
        const track = await screen.findByRole("region", { name: "Where it is now" });
        const steps = within(track).getAllByRole("listitem");
        steps.forEach((li, i) => expect(li.style.getPropertyValue("--i")).toBe(String(i)));
    });
});

describe("the page's own CSS", () => {
    it("lets a button's class set its colour: the base reset is at element weight", async () => {
        const { LISTING_PAGE_CSS } = await import("../listings/v2/styles");
        // As ".cbtl button" the reset outweighed ".cbtm-submit{color:#fff}", and the
        // admin's Submit drew ink on ink: an empty block.
        expect(LISTING_PAGE_CSS).toContain(":where(.cbtl) button{font:inherit;color:inherit}");
        expect(LISTING_PAGE_CSS).not.toMatch(/(^|\n)\.cbtl button\{/);
    });
});

describe("the side panel's four choices (board 15c)", () => {
    it("offers the same answers as the full page, and a commission goes back as new terms", async () => {
        const t = pbn("community", { proposals: [ASK] });
        render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/back" layout="drawer" design="merged" />);
        await screen.findByText("Impact Hub Porto asks");
        await screen.findByRole("radio", { name: "Offer another package" });
        fireEvent.click(screen.getByRole("radio", { name: "Set a commission" }));
        fireEvent.change(screen.getByRole("spinbutton", { name: "Commission for this listing" }), { target: { value: "10" } });
        const submit = screen.getByRole("button", { name: "Submit" }) as HTMLButtonElement;
        await waitFor(() => expect(submit.disabled).toBe(false));
        fireEvent.click(submit);
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ commissionRate: 10 }));
        expect(t.respond).not.toHaveBeenCalled();
    });
});

/*
 * Nothing to agree (a community listing its own event, or a free event): the
 * page said "Not agreed yet" and kept an empty footer with a dead Submit, as
 * if the seller still owed an answer.
 */
describe("the seller's seat with no terms to agree", () => {
    /** The listing with no rate and no package, as an approved own listing arrives. */
    async function noTerms(over: Record<string, unknown>, ownedBy?: { id: string; name: string }) {
        const t = pbn("seller", { addons: "none", packages: false, ownedBy });
        const base = await (t.listing as any)();
        (t.listing as any).mockImplementation(async () => ({ ...base, commissionRate: null, packageId: null, package: null, ...over }));
        return t;
    }

    it("on a community's own listing: says there is no commission, and shows no footer", async () => {
        mountSeller(await noTerms({}, { id: "pbn", name: "PBN" }));
        expect((await screen.findAllByText("No commission, your own listing")).length).toBeGreaterThan(0);
        expect(screen.queryByText("Not agreed yet")).toBeNull();
        expect(screen.queryByRole("region", { name: "Your listing" })).toBeNull();
        expect(screen.queryByRole("button", { name: "Submit" })).toBeNull();
    });

    it("on a free event: says there is no commission", async () => {
        mountSeller(await noTerms({ isPaid: false, listingPrice: null }));
        expect((await screen.findAllByText("No commission, tickets cost nothing")).length).toBeGreaterThan(0);
        expect(screen.queryByText("Not agreed yet")).toBeNull();
        expect(screen.queryByRole("region", { name: "Your listing" })).toBeNull();
    });

    it("on a paid listing of someone else's community: still not agreed", async () => {
        mountSeller(await noTerms({}));
        expect((await screen.findAllByText("Not agreed yet")).length).toBeGreaterThan(0);
        expect(screen.queryByText(/^No commission,/)).toBeNull();
    });
});
