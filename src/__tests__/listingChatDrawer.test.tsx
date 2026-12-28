/**
 * The listing beside its chat (T-417; canvas 8YTrdyqmNdkKECpACpdd7c, page
 * "Listing chat"), with the real case: PBN asks 10% on Thiago's "Immersion to
 * Austin Texas" ($3,997.00), whose terms today are 0%.
 *
 * The drawer is ListingPageV2 with layout="drawer": the same loads, moves and
 * confirmations as the page, in one column. What each test pins is a way it
 * could mislead or misfire in the chat: a move without a confirmation, a
 * "Reply" or "Share" repeating what the chat already gives, ending moves mixed
 * in with the decision, the wrong seat's money, shelf wording.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor, within, cleanup } from "@testing-library/react";
import { ListingPageV2 } from "../listings/v2/ListingPageV2";
import type { ListingTransport } from "../listings/v2/transport";
import type { ListingMoney, MoneyLine } from "../listings/v2/types";

const SELLER_AT: Record<number, MoneyLine[]> = {
    0: [{ key: "price", amount: 399700 }, { key: "stripe", amount: 6021 }, { key: "commission", amount: 0 }, { key: "cobuntu", amount: 9998 }, { key: "keep", amount: 383681 }],
    10: [{ key: "price", amount: 399700 }, { key: "stripe", amount: 6021 }, { key: "commission", amount: 39970 }, { key: "cobuntu", amount: 9998 }, { key: "keep", amount: 343711 }],
};
const COMMUNITY_AT: Record<number, MoneyLine[]> = {
    0: [{ key: "price", amount: 399700 }, { key: "stripe", amount: 6021 }, { key: "seller", amount: 393679 }, { key: "sellerFee", amount: 9998 }, { key: "sellerNet", amount: 383681 }, { key: "commission", amount: 0 }, { key: "cobuntu", amount: 0 }, { key: "keep", amount: 0 }],
};

function moneyAt(seat: "seller" | "community", rate: number, live = false): ListingMoney {
    const lines = seat === "seller" ? (SELLER_AT[rate] ?? SELLER_AT[10]) : COMMUNITY_AT[0];
    return {
        kind: "product", listingId: "lst", seat, status: live ? "ACTIVE" : "PENDING", live, currency: "USD",
        oneSale: { gross: 399700, vat: 0, commissionRate: rate, rateSource: "agreed", platformFeeRate: 0.05, memberSale: true, sellerPremium: false, lines },
        soldSoFar: null, upfront: null, result: null, prices: [], donation: null,
        rates: { cobuntuPct: 5, stream: "products", commissionPct: rate, commissionSource: "agreed", ownedByListingCommunity: false, sellerFeePct: 2.5, sellerFeeFixed: 5 },
        previewRate: rate,
    } as ListingMoney;
}

const ASK = {
    id: "ask1", commissionRate: 10, status: "PENDING", package: null, createdAt: "2026-11-26T11:40:00Z",
    proposedByUserId: "art", proposedByUser: { id: "art", name: "Art Linkov" },
};

function transport(seat: "seller" | "community", opts: { ask?: boolean; status?: string } = {}) {
    const status = opts.status ?? "PENDING";
    const t: ListingTransport & Record<string, any> = {
        listing: vi.fn(async () => ({
            id: "lst", status, isHidden: false, commissionRate: 0, createdAt: "2026-11-17T13:25:00Z",
            approvedAt: status === "ACTIVE" ? "2026-11-25T10:00:00Z" : null,
            community: { id: "pbn", name: "PBN", communityTag: "pbn", iconUrl: "https://img/pbn.png" },
            requestedBy: { id: "thiago", name: "Thiago Vieira", usertag: "thiago-vieira", profileImage: null },
            products: { id: "p1", name: "Immersion to Austin Texas", productType: "DIGITAL", ownerId: "thiago", communityId: null, owner: { id: "thiago", name: "Thiago Vieira" } },
        })),
        proposals: vi.fn(async () => (opts.ask ? [ASK] : [])),
        topics: vi.fn(async () => []),
        money: vi.fn(async (o?: { rate?: number }) => moneyAt(seat, o?.rate ?? 0, status === "ACTIVE")),
        packages: vi.fn(async () => []),
        setStatus: vi.fn(async () => {}),
        setHidden: vi.fn(async () => {}),
        propose: vi.fn(async () => {}),
        respond: vi.fn(async () => {}),
        openTopic: vi.fn(async () => {}),
        comment: vi.fn(async () => {}),
        setTopicDone: vi.fn(async () => {}),
    };
    return t;
}

const drawer = (t: ListingTransport, seat: "seller" | "community", extra: Record<string, unknown> = {}) =>
    render(<ListingPageV2 transport={t} seat={seat} kind="product" backHref="/back" layout="drawer" {...extra} />);
const card = () => document.querySelector(".cbtl-dd") as HTMLElement;
const foot = () => document.querySelector(".cbtl-df") as HTMLElement | null;

afterEach(() => { cleanup(); window.localStorage.clear(); });

describe("the seller, while PBN asks 10%", () => {
    it("shows the item, both sides and where it stands", async () => {
        drawer(transport("seller", { ask: true }), "seller");
        expect(await screen.findByRole("heading", { name: "Immersion to Austin Texas" })).toBeTruthy();
        const head = document.querySelector(".cbtl-dh") as HTMLElement;
        expect(within(head).getByText("Pending")).toBeTruthy();
        expect(head.textContent).toContain("Thiago Vieira");
        expect(head.textContent).toContain("PBN");
        // No page chrome: no trail, no section tiles.
        expect(document.querySelector(".cbtl-crumb")).toBeNull();
        expect(document.querySelector(".cbtl-dbar")).toBeNull();
    });

    it("answers in the decision card, with no Reply: the chat's message box is the reply", async () => {
        const t = transport("seller", { ask: true });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(within(card()).getByText("PBN asks 10% for this listing")).toBeTruthy();
        const buttons = within(card()).getAllByRole("button").map((b) => b.textContent);
        expect(buttons).toEqual(["Accept 10% and go live", "Keep 0%"]);
        expect(screen.queryByRole("button", { name: "Reply" })).toBeNull();
        expect(t.respond).not.toHaveBeenCalled();
    });

    it("accepting confirms first, with the same dialog as the page", async () => {
        const t = transport("seller", { ask: true });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        fireEvent.click(within(card()).getByRole("button", { name: "Accept 10% and go live" }));
        const dlg = await screen.findByRole("dialog", { name: "Accept 10% and go live?" });
        expect(t.respond).not.toHaveBeenCalled();
        fireEvent.click(within(dlg).getByRole("button", { name: "Accept 10% and go live" }));
        await waitFor(() => expect(t.respond).toHaveBeenCalledWith("ask1", "ACCEPTED"));
    });

    it("shows one sale at the ask, and how much less it keeps than today's terms", async () => {
        const t = transport("seller", { ask: true });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(t.money).toHaveBeenCalledWith({ rate: 10 }));
        const money = document.querySelector(".cbtl-dm") as HTMLElement;
        await waitFor(() => expect(within(money).getByText(/3,437\.11/)).toBeTruthy());
        expect(within(money).getByText("You keep, each sale")).toBeTruthy();
        expect(within(money).getByText(/399\.70 less than at 0%/)).toBeTruthy();
        const terms = document.querySelector(".cbtl-dt") as HTMLElement;
        expect(within(terms).getByText("PBN asks")).toBeTruthy();
        expect(within(terms).getByText("10%")).toBeTruthy();
        expect(within(terms).getByText("this listing only")).toBeTruthy();
    });

    it("keeps withdrawing in the footer, never beside the answer", async () => {
        drawer(transport("seller", { ask: true }), "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(within(card()).queryByRole("button", { name: /withdraw/i })).toBeNull();
    });
});

describe("the community, reviewing", () => {
    it("says it is their review and approves only after the confirmation", async () => {
        const t = transport("community");
        drawer(t, "community");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(within(document.querySelector(".cbtl-dh") as HTMLElement).getByText("Your review")).toBeTruthy();
        const approve = within(card()).getAllByRole("button").find((b) => /^Approve/.test(b.textContent ?? ""))!;
        fireEvent.click(approve);
        const dlg = await screen.findByRole("dialog");
        expect(t.setStatus).not.toHaveBeenCalled();
        fireEvent.click(within(dlg).getAllByRole("button").find((b) => /Approve/.test(b.textContent ?? ""))!);
        await waitFor(() => expect(t.setStatus).toHaveBeenCalledWith("ACTIVE"));
    });

    it("never shows the community Cobuntu Premium", async () => {
        drawer(transport("community"), "community", { premiumCheckout: { start: vi.fn(), monthly: "€8", yearly: "€88" } });
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(screen.queryByText(/Premium/)).toBeNull();
    });
});

describe("a live listing", () => {
    it("pauses sales from the footer, after saying so", async () => {
        const t = transport("seller", { status: "ACTIVE" });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(within(document.querySelector(".cbtl-dh") as HTMLElement).getByText("Live")).toBeTruthy();
        fireEvent.click(within(foot()!).getByRole("button", { name: "Pause sales" }));
        const dlg = await screen.findByRole("dialog");
        expect(dlg.textContent).toContain("Pause sales on PBN?");
        expect(t.setStatus).not.toHaveBeenCalled();
        fireEvent.click(within(dlg).getByRole("button", { name: "Pause sales" }));
        await waitFor(() => expect(t.setStatus).toHaveBeenCalledWith("PAUSED"));
    });

    it("links to the live page, and nothing else in the card: no Reply, no Share", async () => {
        drawer(transport("seller", { status: "ACTIVE" }), "seller", { links: { live: "https://pbn.community/p/immersion" } });
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        const view = within(card()).getByRole("link", { name: "View on PBN" }) as HTMLAnchorElement;
        expect(view.href).toBe("https://pbn.community/p/immersion");
        expect(within(card()).queryAllByRole("button")).toHaveLength(0);
    });

    it("never says shelf", async () => {
        drawer(transport("seller", { status: "ACTIVE" }), "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(document.body.textContent).not.toMatch(/shelf/i);
    });
});

describe("the one-sale card's centre", () => {
    it("says the community's agreed rate, not its share of the price (PBN's 8% read as 6%)", async () => {
        const t = transport("community", { status: "ACTIVE" });
        const base = t.listing;
        t.listing = vi.fn(async () => ({ ...(await base()), commissionRate: 10 }));
        drawer(t, "community");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        const hole = await waitFor(() => {
            const h = document.querySelector(".cbtl-dm .cbtl-ring-hole") as HTMLElement | null;
            expect(h).not.toBeNull();
            return h!;
        });
        expect(hole.textContent).toBe("10%commission");
    });

    it("keeps the seller's own share in the seller's centre", async () => {
        drawer(transport("seller", { status: "ACTIVE" }), "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        const hole = await waitFor(() => {
            const h = document.querySelector(".cbtl-dm .cbtl-ring-hole") as HTMLElement | null;
            expect(h).not.toBeNull();
            return h!;
        });
        expect(hole.textContent).toMatch(/^\d+%$/);
    });
});

// ─── New terms on a listing already agreed (26 Nov 2026; canvas LiveTerms*) ───

const LIVE_PKGS = [
    { id: "pk0", name: "Champion listing", rate: 0, description: "Listed in the marketplace" },
    { id: "pk10", name: "Champion promoted", rate: 10, description: "Newsletter, feed and top placement" },
];

/** Thiago's listing, live on PBN at 10%, with whatever is on the table. */
function live(seat: "seller" | "community", opts: { status?: "ACTIVE" | "PAUSED"; offer?: any; packages?: any[] } = {}) {
    const t = transport(seat, { status: opts.status ?? "ACTIVE" });
    const base = t.listing;
    t.listing = vi.fn(async () => ({ ...(await base()), commissionRate: 10, approvedAt: "2026-11-25T22:53:00Z" }));
    t.proposals = vi.fn(async () => (opts.offer ? [opts.offer] : []));
    t.packages = vi.fn(async () => opts.packages ?? LIVE_PKGS);
    t.withdrawProposal = vi.fn(async () => {});
    return t;
}
const PBN_ASKS_15 = { id: "pr15", commissionRate: 15, status: "PENDING", package: null, createdAt: "2026-11-26T10:12:00Z", proposedByUserId: "art", proposedByUser: { id: "art", name: "Art Lopes" } };
const THIAGO_ASKS_0 = { id: "pr0", commissionRate: 0, status: "PENDING", package: { id: "pk0", name: "Champion listing" }, createdAt: "2026-11-26T10:12:00Z", proposedByUserId: "thiago", proposedByUser: { id: "thiago", name: "Thiago Vieira" } };
const termsCard = () => document.querySelector(".cbtl-dt") as HTMLElement;
/** The Terms card's "Propose new terms", once the drawer has drawn it. */
const proposeButton = async () => {
    const el = await waitFor(() => { const c = termsCard(); expect(c).not.toBeNull(); return c; });
    return within(el).findByRole("button", { name: /Propose new terms/ });
};

describe("new terms on a free item", () => {
    it("are never offered: the core refuses a commission on it (a US$0.00 model, seen live 26 Nov 2026)", async () => {
        const t = live("community");
        t.money = vi.fn(async () => ({ ...moneyAt("community", 0, true), oneSale: null, prices: [{ free: true }] } as any));
        drawer(t, "community");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(t.money).toHaveBeenCalled());
        await waitFor(() => expect(document.querySelector(".cbtl-dm")).not.toBeNull());
        expect(screen.queryByRole("button", { name: /Propose new terms/ })).toBeNull();
    });
});

describe("new terms on a live listing: PBN proposes", () => {
    it("offers Propose new terms in the Terms card, and the sheet says nothing changes while Thiago decides", async () => {
        const t = live("community");
        drawer(t, "community");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        fireEvent.click(await proposeButton());
        const dlg = await screen.findByRole("dialog", { name: "Change the terms for this listing" });
        expect(dlg.textContent).toContain("Thiago Vieira agreed 10%. New terms go to Thiago Vieira to accept.");
        expect(dlg.textContent).toContain("Nothing changes while Thiago Vieira decides: it stays live at 10%.");
        fireEvent.click(within(dlg).getByRole("button", { name: "15%" }));
        fireEvent.click(await within(dlg).findByRole("button", { name: "Send 15% to Thiago Vieira" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ commissionRate: 15 }));
    });

    it("while it waits: still live at 10%, with Withdraw proposal (confirmed first)", async () => {
        const t = live("community", { offer: PBN_ASKS_15 });
        drawer(t, "community");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(within(card()).getByText("Live on PBN at 10%")).toBeTruthy());
        expect(card().textContent).toContain("You proposed 15% on");
        expect(within(termsCard()).getByText("You proposed")).toBeTruthy();
        fireEvent.click(within(card()).getByRole("button", { name: "Withdraw proposal" }));
        const dlg = await screen.findByRole("dialog");
        expect(dlg.textContent).toContain("Thiago Vieira can no longer accept 15%. It stays at 10%.");
        expect(t.withdrawProposal).not.toHaveBeenCalled();
        fireEvent.click(within(dlg).getByRole("button", { name: "Withdraw proposal" }));
        await waitFor(() => expect(t.withdrawProposal).toHaveBeenCalledWith("pr15"));
    });
});

describe("new terms on a live listing: Thiago answers PBN", () => {
    it("says what is asked against today's terms, and that it stays live meanwhile", async () => {
        drawer(live("seller", { offer: PBN_ASKS_15 }), "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(within(card()).getByText("PBN proposes 15% instead of 10%")).toBeTruthy());
        expect(card().textContent).toContain("Still live at 10% while you decide.");
        const buttons = within(card()).getAllByRole("button").map((b) => b.textContent);
        expect(buttons).toEqual(["Accept 15%", "Keep 10%"]);
        expect((document.querySelector(".cbtl-dh") as HTMLElement).textContent).toContain("new terms proposed");
    });

    it("accepting confirms first, and only changes the terms", async () => {
        const t = live("seller", { offer: PBN_ASKS_15 });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        fireEvent.click(await within(card()).findByRole("button", { name: "Accept 15%" }));
        const dlg = await screen.findByRole("dialog", { name: "Accept 15%?" });
        expect(dlg.textContent).toContain("Sales from now on are at 15%. Sales already made keep 10%. It stays live on PBN.");
        expect(t.respond).not.toHaveBeenCalled();
        fireEvent.click(within(dlg).getByRole("button", { name: "Accept 15%" }));
        await waitFor(() => expect(t.respond).toHaveBeenCalledWith("pr15", "ACCEPTED"));
    });

    it("keeping 10% confirms too", async () => {
        const t = live("seller", { offer: PBN_ASKS_15 });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        fireEvent.click(await within(card()).findByRole("button", { name: "Keep 10%" }));
        const dlg = await screen.findByRole("dialog", { name: "Keep 10%?" });
        expect(dlg.textContent).toContain("PBN's proposal of 15% is declined. Nothing changes.");
        fireEvent.click(within(dlg).getByRole("button", { name: "Keep 10%" }));
        await waitFor(() => expect(t.respond).toHaveBeenCalledWith("pr15", "REJECTED"));
    });

    it("on a paused listing it says sales stay paused", async () => {
        drawer(live("seller", { status: "PAUSED", offer: PBN_ASKS_15 }), "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(card().textContent).toContain("It stays at 10% while you decide, and sales stay paused."));
    });
});

describe("new terms on a live listing: Thiago asks (replaces Change package)", () => {
    it("proposes one of PBN's packages; nothing goes back to review", async () => {
        const t = live("seller");
        t.switchPackage = vi.fn(async () => null);
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(screen.queryByRole("button", { name: /Change package/ })).toBeNull();
        fireEvent.click(await proposeButton());
        const dlg = await screen.findByRole("dialog", { name: "Ask PBN for different terms" });
        expect(dlg.textContent).toContain("Nothing changes while PBN decides: it stays at 10%.");
        fireEvent.click(await within(dlg).findByRole("radio", { name: /Champion listing/ }));
        fireEvent.click(within(dlg).getByRole("button", { name: "Send to PBN" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ packageId: "pk0" }));
        expect(t.switchPackage).not.toHaveBeenCalled();
    });

    it("types a rate where the community has no packages", async () => {
        const t = live("seller", { packages: [] });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(t.packages).toHaveBeenCalled());
        fireEvent.click(await proposeButton());
        const dlg = await screen.findByRole("dialog", { name: "Ask PBN for different terms" });
        fireEvent.click(within(dlg).getByRole("button", { name: "5%" }));
        fireEvent.click(await within(dlg).findByRole("button", { name: "Send 5% to PBN" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ commissionRate: 5 }));
    });

    it("PBN answers: Accept, Keep, or another rate of its own", async () => {
        drawer(live("community", { offer: THIAGO_ASKS_0 }), "community");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(within(card()).getByText("Thiago Vieira asks for Champion listing · 0% instead of 10%")).toBeTruthy());
        const buttons = within(card()).getAllByRole("button").map((b) => b.textContent);
        expect(buttons).toEqual(["Accept 0%", "Keep 10%", "Propose another rate"]);
    });
});

describe("the money card draws what Earnings draws (26 Nov 2026)", () => {
    /*
     * It used to say "Nothing to split" and draw nothing for a free item, while
     * the full page's Earnings drew the split empty. Both now draw the same.
     */
    it("a free item: the dashed ring says Free, every other line is 0.00, and says why", async () => {
        const t = live("seller");
        t.money = vi.fn(async () => ({ ...moneyAt("seller", 0, true), oneSale: null, prices: [{ free: true }] } as any));
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(document.querySelector(".cbtl-dm[data-empty]")).not.toBeNull());
        const card = document.querySelector(".cbtl-dm[data-empty]") as HTMLElement;
        expect(card.querySelector('circle[stroke-dasharray="6 8"]')).not.toBeNull();
        expect(within(card).getAllByText("€0.00").length).toBeGreaterThan(0);
        expect(within(card).getByText("Nothing to split")).toBeTruthy();
        expect(within(card).getByText("You keep, each sale")).toBeTruthy();
        expect(within(card).getByText("Nothing is sold, so there is nothing to split.")).toBeTruthy();
        // You keep, and each other party's line, at 0.00.
        expect(within(card).getAllByText("US$0.00").length).toBeGreaterThanOrEqual(3);
    });

    it("no terms yet: the dashed ring holds the price, the lines wait, and it says what fills them", async () => {
        const t = transport("seller");
        const base = t.listing;
        t.listing = vi.fn(async () => ({ ...(await base()), commissionRate: null }));
        t.money = vi.fn(async () => {
            const m = moneyAt("seller", 0);
            return { ...m, oneSale: { ...m.oneSale!, rateSource: "none" }, rates: { ...m.rates!, commissionPct: null, commissionSource: "none" } } as any;
        });
        drawer(t, "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(document.querySelector(".cbtl-dm[data-empty]")).not.toBeNull());
        const card = document.querySelector(".cbtl-dm[data-empty]") as HTMLElement;
        expect(within(card).getByText("No package agreed yet")).toBeTruthy();
        expect(within(card).getByText("US$3,997.00")).toBeTruthy();
        expect(card.querySelectorAll(".cbtl-ghost").length).toBeGreaterThan(0);
        expect(card.textContent).toContain("shows here once a package is agreed");
    });

    it("a community taking no commission on tickets: its split stays drawn, blurred under 0%", async () => {
        const t = transport("community", { status: "ACTIVE" });
        const base = t.listing;
        t.listing = vi.fn(async () => {
            const { products: _p, ...l } = (await base()) as any;
            return { ...l, isPaid: true, listingPrice: { amount: 3997, currency: "USD" }, event: { id: "evt", name: "Immersion to Austin Texas", slug: "immersion", startDate: "2027-03-15T18:00:00Z" } };
        });
        t.money = vi.fn(async () => ({ ...moneyAt("community", 0, true), kind: "event" } as any));
        render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/back" layout="drawer" />);
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(document.querySelector(".cbtl-dm")).not.toBeNull());
        const card = document.querySelector(".cbtl-dm") as HTMLElement;
        expect(card.className).toContain("cbtl-blur");
        expect(card.closest(".cbtl-blurwrap")?.textContent).toContain("PBN takes no commission on event ticket sales");
    });

    it("a paid listing with agreed terms keeps the full split, unblurred", async () => {
        drawer(live("seller"), "seller");
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        await waitFor(() => expect(document.querySelector(".cbtl-dm .cbtl-ring")).not.toBeNull());
        const card = document.querySelector(".cbtl-dm") as HTMLElement;
        expect(card.hasAttribute("data-empty")).toBe(false);
        expect(card.className).not.toContain("cbtl-blur");
    });
});

describe("the full page", () => {
    it("opens from the expand button beside the close, the same round disc", async () => {
        drawer(transport("seller", { ask: true }), "seller", { onClose: vi.fn(), fullPageHref: "/marketplace/immersion/manage/listing/lst" });
        const link = await screen.findByRole("link", { name: "Open full page" });
        expect(link.getAttribute("href")).toBe("/marketplace/immersion/manage/listing/lst");
        expect(link.className).toBe("cbtl-dh-x");
        // Beside the close, in the head.
        expect(link.parentElement?.querySelector('button[aria-label="Close"]')).not.toBeNull();
    });

    it("is not offered when the host has no page to open", async () => {
        drawer(transport("community"), "community", { onClose: vi.fn() });
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        expect(screen.queryByRole("link", { name: "Open full page" })).toBeNull();
    });

    it("keeps the two tap targets from overlapping", async () => {
        const { LISTING_PAGE_CSS } = await import("../listings/v2/styles");
        // Each disc's ::after reaches 6px out, so they sit 12px apart.
        expect(LISTING_PAGE_CSS).toContain(".cbtl-dh-acts{display:flex;gap:12px;flex:none}");
    });
});

describe("closing", () => {
    it("closes from the head", async () => {
        const onClose = vi.fn();
        drawer(transport("seller", { ask: true }), "seller", { onClose });
        await screen.findByRole("heading", { name: "Immersion to Austin Texas" });
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(onClose).toHaveBeenCalledTimes(1);
    });
});

describe("the listing page, once the talk lives in the chat", () => {
    it("turns the third tile into Chat, which opens the listing's chat", async () => {
        const navigate = vi.fn();
        render(<ListingPageV2 transport={transport("seller", { ask: true })} seat="seller" kind="product" backHref="/back"
            chatHref="/conversations/conv-1" navigate={navigate} />);
        await screen.findByRole("heading", { level: 1 });
        const tile = screen.getByRole("button", { name: /^Chat/ });
        expect(tile.textContent).toContain("Talk it through with PBN");
        expect(screen.queryByRole("button", { name: /^Negotiation/ })).toBeNull();
        fireEvent.click(tile);
        expect(navigate).toHaveBeenCalledWith("/conversations/conv-1");
    });

    it("keeps its own thread when the host has no chat for it", async () => {
        render(<ListingPageV2 transport={transport("seller", { ask: true })} seat="seller" kind="product" backHref="/back" />);
        await screen.findByRole("heading", { level: 1 });
        expect(screen.getByRole("button", { name: /^Negotiation/ })).toBeTruthy();
    });
});

describe("the drawer's colours", () => {
    it("keeps the primary move's label visible: its colour outranks .cbtl button{color:inherit}", async () => {
        // jsdom does not compute the cascade, so pin the selectors. A bare
        // .cbtl-dd-p lost to ".cbtl button" and inherited the card's white into
        // a white button: the primary move rendered as a blank box (26 Nov 2026).
        const { LISTING_PAGE_CSS } = await import("../listings/v2/styles");
        expect(LISTING_PAGE_CSS).toContain(".cbtl .cbtl-dd-p{");
        expect(LISTING_PAGE_CSS).not.toMatch(/(^|\n)\.cbtl-dd-p\{/);
        expect(LISTING_PAGE_CSS).toContain(".cbtl .cbtl-prem-go{");
    });

    it("lights every drawer button on hover, only where a pointer hovers, and presses on click", async () => {
        const { LISTING_PAGE_CSS } = await import("../listings/v2/styles");
        const hover = LISTING_PAGE_CSS.slice(LISTING_PAGE_CSS.indexOf("@media (hover:hover){"));
        for (const sel of [".cbtl .cbtl-dh-x:hover", ".cbtl .cbtl-dd-p:not(:disabled):hover", ".cbtl .cbtl-dd-s:not(:disabled):hover",
            ".cbtl .cbtl-df-btn:not(:disabled):hover", ".cbtl .cbtl-df-btn[data-danger]:not(:disabled):hover", ".cbtl .cbtl-dt-btn:not(:disabled):hover"]) {
            expect(hover, sel).toContain(sel + "{");
        }
        expect(LISTING_PAGE_CSS).toContain(".cbtl .cbtl-df-btn:not(:disabled):active");
    });

    it("draws the close button as the chat header's round button, with a 44px tap target", async () => {
        const { LISTING_PAGE_CSS } = await import("../listings/v2/styles");
        const rule = LISTING_PAGE_CSS.match(/\.cbtl \.cbtl-dh-x\{[^}]*\}/)?.[0] ?? "";
        expect(rule).toContain("width:32px;height:32px");
        expect(rule).toContain("border-radius:50%");
        expect(rule).toContain("background:color-mix(in srgb,var(--cbtl-ink) 4%,transparent)");
        expect(LISTING_PAGE_CSS).toContain(".cbtl .cbtl-dh-x::after{content:\"\";position:absolute;inset:-6px");
    });
});
