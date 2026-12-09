/**
 * THE REVIEWER'S FOOTER (9 Dec 2026). Every move the reviewer can make sits in
 * one bar held at the bottom of the screen: Decline, Counter, Approve. It used
 * to sit mid-page, under the asks, so it scrolled away, and a second way to
 * counter ("A special deal instead") sat under the package table. A reviewer
 * on PBN's page (Art, Drew Milligan's "The Build Room") scrolled down, saw no
 * footer and read the page as "I can't approve".
 *
 * What each test pins:
 *   - the footer is the page's last element and carries the three moves, in
 *     that order, and nothing else on the page carries them;
 *   - Counter's two choices, and that a commission opens the terms sheet;
 *   - an ask on the table makes the footer the answer instead, also held at
 *     the bottom, never both bars at once.
 */
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ListingPageV2 } from "../listings/v2/ListingPageV2";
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

const mount = (t: ListingTransport) => render(<ListingPageV2 transport={t} seat="community" kind="event" backHref="/requests" design="merged" />);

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

    it("Counter offers another package or a commission; a commission opens the terms sheet", async () => {
        mount(buildRoom());
        // The packages load after the listing: Counter comes with them.
        await screen.findByRole("button", { name: "Counter" }, { timeout: 5000 });
        const foot = screen.getByRole("region", { name: "Your move" });
        expect(within(foot).queryByRole("menu")).toBeNull();
        fireEvent.click(within(foot).getByRole("button", { name: "Counter" }));
        const menu = within(foot).getByRole("menu", { name: "Counter" });
        expect(within(menu).getAllByRole("menuitem").map((b) => b.querySelector("b")?.textContent)).toEqual(["Offer another package", "Set a commission"]);
        fireEvent.click(within(menu).getByRole("menuitem", { name: /Set a commission/ }));
        expect(within(foot).queryByRole("menu")).toBeNull();
        expect(await screen.findByRole("dialog", { name: "Change the terms for this listing" })).toBeTruthy();
    });

    it("Escape closes the Counter menu", async () => {
        mount(buildRoom());
        // The packages load after the listing: Counter comes with them.
        await screen.findByRole("button", { name: "Counter" }, { timeout: 5000 });
        const foot = screen.getByRole("region", { name: "Your move" });
        fireEvent.click(within(foot).getByRole("button", { name: "Counter" }));
        fireEvent.keyDown(within(foot).getByRole("menu"), { key: "Escape" });
        expect(within(foot).queryByRole("menu")).toBeNull();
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
