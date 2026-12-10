import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { defaultTranslate } from "../listings/copy";
import type { OverviewStats } from "../overview/types";

/**
 * The Overview's Conversion card: of the people who opened a community's page
 * for it, the share who signed up (an event) or bought (a product, a course).
 * Read from the listings, so unattributed views and hand-added guests never
 * skew it, and a dash while nobody has looked.
 */

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);

const row = (over: Record<string, unknown> = {}) => ({
    listingId: "l1", communityId: "c1", communityName: "FSC", communityTag: "fsc", communityIcon: null,
    status: "ACTIVE", commissionRate: 0, views: 200, sold: 4, gross: 4000, net: 3600, ...over,
});

const stats = (over: Partial<OverviewStats> = {}): OverviewStats => ({
    kind: "event",
    money: { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" } as any,
    sold: 4,
    views: { total: 900, unattributed: 500 },
    weekly: [],
    listings: [row({ signups: 30 }) as any, row({ listingId: "l2", communityId: "c2", views: 200, signups: 10 }) as any],
    ...over,
} as OverviewStats);

const card = () => screen.getAllByTestId("overview-kpi").find((c) => c.querySelector("dt")?.textContent === "Conversion")!;

afterEach(() => cleanup());

describe("the Conversion card", () => {
    it("divides an event's sign-ups by its listings' views, not by every view", () => {
        render(<ManageOverview stats={stats()} listingHref={() => "#"} t={t} extras={{ going: 60 }} />);
        // 40 sign-ups over 400 listing views; the 500 unattributed and the 60 going stay out.
        expect(within(card()).getByText("10%")).toBeInTheDocument();
        expect(within(card()).getByText("of visitors signed up")).toBeInTheDocument();
        expect(card().querySelector("svg")?.getAttribute("data-icon")).toBe("conversion");
    });

    it("counts a product's sales, with a decimal under 10%", () => {
        render(<ManageOverview stats={stats({ kind: "product", listings: [row({ views: 300, sold: 7 }) as any] })} listingHref={() => "#"} t={t} />);
        expect(within(card()).getByText("2.3%")).toBeInTheDocument();
        expect(within(card()).getByText("of visitors bought it")).toBeInTheDocument();
    });

    it("says enrolled for a course", () => {
        render(<ManageOverview stats={stats({ kind: "product" })} listingHref={() => "#"} t={t} itemType="course" />);
        expect(within(card()).getByText("of visitors enrolled")).toBeInTheDocument();
    });

    it("falls back to sales on a backend that sends no sign-ups", () => {
        render(<ManageOverview stats={stats({ listings: [row({ views: 50, sold: 5 }) as any] })} listingHref={() => "#"} t={t} />);
        expect(within(card()).getByText("10%")).toBeInTheDocument();
    });

    it("shows a dash, not 0%, while nobody has looked", () => {
        render(<ManageOverview stats={stats({ listings: [row({ views: 0, sold: 0 }) as any] })} listingHref={() => "#"} t={t} />);
        expect(within(card()).getByText("–")).toBeInTheDocument();
        expect(within(card()).getByText("Nobody has looked yet")).toBeInTheDocument();
    });

    it("puts an event's five cards in one row only on a wide screen", () => {
        render(<ManageOverview stats={stats()} listingHref={() => "#"} t={t} extras={{ going: 60 }} />);
        const cards = screen.getAllByTestId("overview-kpi");
        expect(cards).toHaveLength(5);
        expect(cards[0].parentElement?.className).toContain("cw2-kpis-5");
        expect(cards[4].className).toContain("col-span-2");
    });
});
