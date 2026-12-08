import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { ManageOverview } from "../overview/ManageOverview";
import { defaultTranslate } from "../listings/copy";
import type { OverviewStats } from "../overview/types";

/**
 * Products and courses open on the event Overview, exactly (8 Dec 2026): the
 * figures as cards, the sales chart, and the payouts card beside it. The
 * earnings hero, the strip, the by-community chart and the listings table are
 * gone from it; the per-community numbers live on the Communities tab of
 * product-management-ui.
 */

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);

const listing = {
    listingId: "l1", communityId: "c1", communityName: "PBN", communityTag: "pbn", communityIcon: null,
    status: "ACTIVE", commissionRate: 8, views: 100, sold: 3, gross: 3000, net: 2400, communityNet: 200,
    weekly: [{ week: "2026-11-16", sold: 3, net: 2400, views: 100 }],
};

const stats = (over: Partial<OverviewStats> = {}): OverviewStats => ({
    kind: "product",
    viewerRole: "owner",
    ownership: "member",
    owner: { kind: "user", name: "Thiago Vieira", imageUrl: null },
    destination: { scope: "user", connected: false, payoutsEnabled: false, bankBrand: null, last4: null, country: null, currency: null },
    money: {
        net: 2400, gross: 3000, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR",
        breakdown: { vat: 0, stripe: 120, cobuntu: 240, community: 240, net: 2400 },
    } as any,
    sold: 3,
    views: { total: 100, unattributed: 0 },
    weekly: [{ week: "2026-11-16", sold: 3, net: 2400, views: 100 }],
    listings: [listing as any],
    ...over,
} as OverviewStats);

const renderIt = (s: OverviewStats, over: Record<string, unknown> = {}) =>
    render(<ManageOverview stats={s} listingHref={() => "#"} t={t} {...over} />);

afterEach(() => cleanup());

describe("a product's Overview is the event Overview", () => {
    it("shows three cards: page views, sales and gross earnings", () => {
        renderIt(stats());
        const cards = screen.getAllByTestId("overview-kpi");
        expect(cards.map((c) => c.querySelector("dt")?.textContent)).toEqual(["Page views", "Sales", "Gross earnings"]);
        expect(cards.map((c) => c.querySelector("svg")?.getAttribute("data-icon"))).toEqual(["views", "sold", "earnings"]);
    });

    it("sits the three cards three across, the third spanning a phone's second row", () => {
        renderIt(stats());
        const cards = screen.getAllByTestId("overview-kpi");
        expect(cards[0].parentElement?.className).toContain("sm:grid-cols-3");
        expect(cards[2].className).toContain("col-span-2");
        expect(cards[0].className).not.toContain("col-span-2");
    });

    it("has no earnings hero, no community list and no money ring", () => {
        renderIt(stats());
        expect(screen.queryByText(t("overviewYouKeep"))).not.toBeInTheDocument();
        expect(screen.queryByText(t("overviewNetEarnings"))).not.toBeInTheDocument();
        expect(screen.queryByRole("link", { name: /PBN/ })).not.toBeInTheDocument();
        expect(screen.queryByText("Sold per week, by community")).not.toBeInTheDocument();
    });

    it("draws the sales chart in a product's words", () => {
        renderIt(stats());
        expect(screen.getByRole("heading", { name: "Sales" })).toBeInTheDocument();
        expect(screen.queryByText("Ticket sales")).not.toBeInTheDocument();
        expect(screen.queryByText("Tickets sold")).not.toBeInTheDocument();
        expect(screen.queryByRole("button", { name: "Tickets" })).not.toBeInTheDocument();
    });

    it("says nothing is sold yet, and offers to share the product", () => {
        const onShare = vi.fn();
        renderIt(stats({ sold: 0, weekly: [], money: { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" } as any }), { onShare });
        expect(screen.getByTestId("sales-chart-empty")).toBeInTheDocument();
        expect(screen.getByText("Nothing sold yet")).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Share the product" }));
        expect(onShare).toHaveBeenCalledTimes(1);
    });

    it("puts the payouts card beside the chart, in a product's words", () => {
        renderIt(stats());
        const card = screen.getByTestId("overview-connect-stripe");
        expect(within(card).getByText("Sale money goes out to the account you connect.")).toBeInTheDocument();
        expect(within(card).getByText("Sales")).toBeInTheDocument();
        expect(within(card).queryByText("Ticket sales")).not.toBeInTheDocument();
    });

    it("offers the Communities tab from the chart when the host passes it", () => {
        const onSeeCommunities = vi.fn();
        renderIt(stats(), { onSeeCommunities });
        fireEvent.click(screen.getByRole("button", { name: "See each community" }));
        expect(onSeeCommunities).toHaveBeenCalledTimes(1);
    });

    it("shows no payouts card to a carrier, whose money it is not", () => {
        renderIt(stats({ viewerRole: "carrier" }));
        expect(screen.queryByTestId("overview-connect-stripe")).not.toBeInTheDocument();
        expect(screen.queryByTestId("overview-payouts")).not.toBeInTheDocument();
    });
});

describe("a course's Overview", () => {
    it("counts students, with the people glyph", () => {
        renderIt(stats(), { itemType: "course" });
        const cards = screen.getAllByTestId("overview-kpi");
        expect(cards[1].querySelector("dt")?.textContent).toBe("Students");
        expect(cards[1].querySelector("svg")?.getAttribute("data-icon")).toBe("attending");
    });

    it("says no students yet, and offers to share the course", () => {
        renderIt(stats({ sold: 0, weekly: [] }), { itemType: "course", onShare: () => {} });
        expect(screen.getByText("No students yet")).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Share the course" })).toBeInTheDocument();
        expect(screen.getByRole("button", { name: "Students" })).toBeInTheDocument();
    });
});

describe("an event keeps its own words", () => {
    it("still reads tickets", () => {
        renderIt(stats({ kind: "event" }));
        expect(screen.getByRole("heading", { name: "Ticket sales" })).toBeInTheDocument();
        expect(screen.getAllByTestId("overview-kpi").map((c) => c.querySelector("dt")?.textContent))
            .toEqual(["Page views", "Tickets sold", "Gross earnings"]);
        expect(screen.getByText("Ticket money goes out the day after the event, to the account you connect.")).toBeInTheDocument();
    });
});

describe("the source keeps one layout", () => {
    it("has no product-only branch left in ManageOverview", () => {
        const src = readFileSync(resolve(__dirname, "../overview/ManageOverview.tsx"), "utf8");
        expect(src).not.toContain("<OverviewHero");
        expect(src).not.toContain("<ListingsTable");
        expect(src).not.toContain("<ByCommunityChart");
        expect(src).not.toContain("if (isEvent) {");
    });
});
