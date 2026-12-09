/**
 * THE FOOTER AND THE COUNTER WINDOW (9 Dec 2026). Every move a seat can make
 * on the merged page sits in one bar held at the bottom of the screen: the
 * reviewer's Decline, Counter, Approve; the seller's Decline the offer,
 * Counter, Accept. The reviewer's used to sit mid-page, under the asks, so it
 * scrolled away (a reviewer on PBN's page read it as "I can't approve").
 *
 * Counter used to open a menu over the bar that sent you elsewhere (the
 * table, the terms sheet). It now opens one window that holds the whole
 * counter (canvas "Listing footer: Counter opens a gamified modal").
 *
 * What each test pins:
 *   - the footer is the page's last element and carries the moves, in order,
 *     and nothing else on the page carries them;
 *   - Counter opens the window: today's package never offered, nothing picked,
 *     Send off until a pick, the split only once something is picked;
 *   - a package or the reviewer's own commission is sent as new terms;
 *   - the table's Offer opens the same window on that package;
 *   - the seller's answer gets Counter too, asking for another package;
 *   - an ask on the table makes the reviewer's footer the answer instead.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { ListingPageV2 } from "../listings/v2/ListingPageV2";
import { COUNTER_CSS } from "../listings/v2/counterModal";
import { LISTING_PAGE_CSS } from "../listings/v2/styles";
import type { ListingTransport } from "../listings/v2/transport";
import type { ListingMoney } from "../listings/v2/types";

const L = (key: string, amount: number) => ({ key, amount }) as any;
const money = (rate: number): ListingMoney => ({
    kind: "event", listingId: "lst", seat: "community", status: "PENDING", live: false, currency: "EUR",
    oneSale: { gross: 500, vat: 0, commissionRate: rate, rateSource: "agreed", platformFeeRate: 0.025, memberSale: true, sellerPremium: false, lines: [L("price", 500), L("commission", Math.round(5 * rate)), L("keep", Math.round(5 * rate))] },
    soldSoFar: { count: 0, lines: [] }, upfront: null, result: null,
    rates: { cobuntuPct: 2.5, stream: "events", commissionPct: rate, commissionSource: "agreed", ownedByListingCommunity: false, sellerFeePct: 2.5, sellerFeeFixed: 5 },
} as ListingMoney);

/** Drew's "The Build Room" on PBN: pending, on Self-run at 8%, nothing asked. */
function buildRoom(proposals: any[] = []): ListingTransport {
    return {
        listing: vi.fn(async () => ({
            id: "lst", status: "PENDING", isHidden: false, commissionRate: 8, isPaid: true, listingPrice: { amount: 5, currency: "EUR" },
            createdAt: "2026-12-06T14:10:00Z", approvedAt: null, packageId: "self", package: { id: "self", name: "Self-run" },
            community: { id: "pbn", name: "PBN", communityTag: "pbn", iconUrl: null },
            requestedBy: { id: "drew", name: "Drew Milligan", usertag: "drew", profileImage: null },
            event: { id: "evt", name: "The Build Room", slug: "the-build-room-5", startDate: "2026-12-19T12:30:00Z", endDate: "2026-12-19T15:30:00Z", capacity: 12, images: [] },
        })),
        proposals: vi.fn(async () => proposals),
        topics: vi.fn(async () => []),
        money: vi.fn(async (o?: { packageId?: string; rate?: number }) => money(o?.rate ?? (o?.packageId === "co" ? 15 : o?.packageId === "pbn" ? 22 : 8))),
        packages: vi.fn(async () => [
            { id: "self", name: "Self-run", rate: 8, description: "Your event, your logistics." },
            { id: "co", name: "Co-run", rate: 15, description: "We help you run it." },
            { id: "pbn", name: "PBN-run", rate: 22, description: "We take it end to end." },
        ]),
        setStatus: vi.fn(async () => {}),
        setHidden: vi.fn(async () => {}),
        propose: vi.fn(async () => {}),
        respond: vi.fn(async () => {}),
        openTopic: vi.fn(async () => {}),
        comment: vi.fn(async () => {}),
        setTopicDone: vi.fn(async () => {}),
    } as unknown as ListingTransport;
}

const mount = (t: ListingTransport, seat: "community" | "seller" = "community") =>
    render(<ListingPageV2 transport={t} seat={seat} kind="event" backHref="/requests" design="merged" />);

/** Opens Counter from the footer and returns the window. */
async function openCounter(region = "Your move") {
    await screen.findByRole("button", { name: "Counter" }, { timeout: 5000 });
    fireEvent.click(within(screen.getByRole("region", { name: region })).getByRole("button", { name: "Counter" }));
    return screen.getByRole("dialog");
}
const choices = (dlg: HTMLElement) => within(dlg).getAllByRole("radio").map((r) => r.querySelector("b")?.textContent);

describe("the reviewer's footer", () => {
    it("is the page's last element and holds Decline, Counter and Approve, in that order", async () => {
        mount(buildRoom());
        // The packages load after the listing: Counter comes with them.
        await screen.findByRole("button", { name: "Counter" }, { timeout: 5000 });
        const foot = screen.getByRole("region", { name: "Your move" });
        expect(foot.hasAttribute("data-footer")).toBe(true);
        expect(foot.nextElementSibling).toBeNull();
        const moves = within(foot).getAllByRole("button").map((b) => b.textContent?.trim());
        expect(moves).toEqual(["Decline", "Counter", "Approve at 8%"]);
    });

    it("is the only place the moves live: no special-deal card, one Approve, one Decline", async () => {
        mount(buildRoom());
        await screen.findByRole("button", { name: "Counter" }, { timeout: 5000 });
        expect(screen.queryByText("A special deal instead")).toBeNull();
        expect(screen.getAllByRole("button", { name: "Approve at 8%" })).toHaveLength(1);
        expect(screen.getAllByRole("button", { name: "Decline" })).toHaveLength(1);
    });

    it("Counter opens one window: the other packages and a commission, nothing picked, Send off", async () => {
        mount(buildRoom());
        const dlg = await openCounter();
        expect(dlg.getAttribute("aria-modal")).toBe("true");
        expect(within(dlg).getByRole("heading", { name: "What do you offer Drew Milligan instead?" })).toBeTruthy();
        // Today's package (Self-run) is never one of the choices.
        expect(choices(dlg)).toEqual(["Co-run", "PBN-run", "Your own commission"]);
        expect(within(dlg).getAllByRole("radio").every((r) => r.getAttribute("aria-checked") === "false")).toBe(true);
        expect((within(dlg).getByRole("button", { name: "Send to Drew Milligan" }) as HTMLButtonElement).disabled).toBe(true);
        expect(within(dlg).queryByText(/Where one/)).toBeNull();
    });

    it("sends a package as new terms once picked, with the split shown first", async () => {
        const t = buildRoom();
        mount(t);
        const dlg = await openCounter();
        fireEvent.click(within(dlg).getByRole("radio", { name: /^Co-run/ }));
        expect(within(dlg).getByRole("radio", { name: /^Co-run/ }).getAttribute("aria-checked")).toBe("true");
        await within(dlg).findByText("Where one €5.00 ticket goes", undefined, { timeout: 3000 });
        const send = within(dlg).getByRole("button", { name: "Send Co-run to Drew Milligan" }) as HTMLButtonElement;
        expect(send.disabled).toBe(false);
        fireEvent.click(send);
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ packageId: "co" }));
        await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    });

    it("sends the reviewer's own commission: stepper and quick picks open on the card", async () => {
        const t = buildRoom();
        mount(t);
        const dlg = await openCounter();
        expect(within(dlg).queryByRole("textbox", { name: "Your own commission" })).toBeNull();
        fireEvent.click(within(dlg).getByRole("radio", { name: /^Your own commission/ }));
        // Still today's rate: nothing to send yet.
        expect((within(dlg).getByRole("button", { name: "Send to Drew Milligan" }) as HTMLButtonElement).disabled).toBe(true);
        expect(within(dlg).getByRole("button", { name: "8% now" }).getAttribute("aria-pressed")).toBe("true");
        fireEvent.click(within(dlg).getByRole("button", { name: "10%" }));
        expect((within(dlg).getByRole("textbox", { name: "Your own commission" }) as HTMLInputElement).value).toBe("10");
        fireEvent.click(within(dlg).getByRole("button", { name: "Raise by 1%" }));
        fireEvent.click(within(dlg).getByRole("button", { name: "Send 11% to Drew Milligan" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ commissionRate: 11 }));
    });

    it("Escape and Cancel close the window without sending", async () => {
        const t = buildRoom();
        mount(t);
        let dlg = await openCounter();
        fireEvent.keyDown(window, { key: "Escape" });
        expect(screen.queryByRole("dialog")).toBeNull();
        dlg = await openCounter();
        fireEvent.click(within(dlg).getAllByRole("button", { name: "Cancel" }).at(-1)!);
        expect(screen.queryByRole("dialog")).toBeNull();
        expect(t.propose).not.toHaveBeenCalled();
    });

    it("the table's Offer opens the same window on that package", async () => {
        mount(buildRoom());
        const table = await screen.findByRole("table", undefined, { timeout: 5000 });
        fireEvent.click(within(table).getByRole("button", { name: "Offer PBN-run" }));
        const dlg = screen.getByRole("dialog");
        expect(within(dlg).getByRole("radio", { name: /^PBN-run/ }).getAttribute("aria-checked")).toBe("true");
        expect((within(dlg).getByRole("button", { name: "Send PBN-run to Drew Milligan" }) as HTMLButtonElement).disabled).toBe(false);
    });

    it("an ask on the table makes the footer the answer, held at the bottom, never both bars", async () => {
        const ask = { id: "p1", status: "PENDING", commissionRate: 15, createdAt: "2026-12-07T09:12:00Z", package: { id: "co", name: "Co-run" }, proposedByUserId: "drew" };
        mount(buildRoom([ask]));
        const answer = await screen.findByRole("region", { name: "Your answer" }, { timeout: 5000 });
        expect(answer.hasAttribute("data-page")).toBe(true);
        expect(answer.nextElementSibling).toBeNull();
        expect(screen.queryByRole("region", { name: "Your move" })).toBeNull();
    });
});

describe("the seller's footer", () => {
    /** PBN offers Co-run on Drew's request (Self-run today). */
    const offer = { id: "p2", status: "PENDING", commissionRate: 15, createdAt: "2026-12-08T10:00:00Z", package: { id: "co", name: "Co-run" }, proposedByUserId: "art" };

    it("answers the community's offer at the bottom: Decline the offer, Counter, Accept", async () => {
        mount(buildRoom([offer]), "seller");
        await screen.findByRole("button", { name: "Counter" }, { timeout: 5000 });
        const foot = screen.getByRole("region", { name: "Your answer" });
        expect(foot.hasAttribute("data-footer")).toBe(true);
        expect(within(foot).getAllByRole("button").map((b) => b.textContent?.trim())).toEqual(["Decline the offer", "Counter", "Accept 15%"]);
    });

    it("Counter asks for another package: never today's, never the one offered, no commission of its own", async () => {
        const t = buildRoom([offer]);
        mount(t, "seller");
        const dlg = await openCounter("Your answer");
        expect(within(dlg).getByRole("heading", { name: "What do you ask PBN for instead?" })).toBeTruthy();
        expect(choices(dlg)).toEqual(["PBN-run"]);
        fireEvent.click(within(dlg).getByRole("radio", { name: /^PBN-run/ }));
        fireEvent.click(within(dlg).getByRole("button", { name: "Send PBN-run to PBN" }));
        await waitFor(() => expect(t.propose).toHaveBeenCalledWith({ packageId: "pbn" }));
        expect(t.respond).not.toHaveBeenCalled();
    });
});

describe("on a phone", () => {
    it("stacks the window's split, which the page's narrow rule cannot reach in the portal", () => {
        const phone = COUNTER_CSS.slice(COUNTER_CSS.indexOf("@media (max-width:639px)"));
        expect(phone).toContain(".cbtk-money .cbtl-panel-body,.cbtk-money .cbtl-panel-body[data-every]{grid-template-columns:1fr");
    });
    it("gives the header's buttons their own row, so the page is never wider than the screen", () => {
        const narrow = LISTING_PAGE_CSS.slice(LISTING_PAGE_CSS.indexOf("@container (max-width: 640px)"));
        expect(narrow).toContain(".cbtl-crumb{font-size:14px;flex-wrap:wrap");
        expect(narrow).toContain(".cbtl-tools{width:100%;margin-left:0}");
    });
});
