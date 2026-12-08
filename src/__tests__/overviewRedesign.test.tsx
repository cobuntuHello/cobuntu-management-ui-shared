import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { defaultTranslate } from "../listings/copy";
import { sliceRange, sortListings, rollupOthers, countByStatus } from "../overview/format";
import type { OverviewStats } from "../overview/types";

/**
 * The redesigned Overview: who is looking, what the hero says, and how the
 * per-community section behaves from one community up to ten.
 */

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);

const listing = (i: number, over: Partial<OverviewStats["listings"][0]> = {}) => ({
    listingId: `l${i}`, communityId: `c${i}`, communityName: `Community ${i}`, communityTag: `c${i}`,
    status: "ACTIVE", commissionRate: 8, views: 100 * (10 - i), sold: 10 - i, gross: 10000 * (10 - i),
    net: 8000 * (10 - i), communityNet: 500 * (10 - i),
    weekly: [{ week: "2026-10-26", sold: 1, net: 100, views: 10 }, { week: "2026-11-02", sold: 2, net: 200, views: 20 }],
    ...over,
});

const stats = (over: Partial<OverviewStats> = {}): OverviewStats => ({
    kind: "product",
    viewerRole: "owner",
    money: { net: 128400, gross: 164000, held: 41200, due: 22000, paid: 65200, nextPayoutAt: null, currency: "EUR" },
    sold: 31,
    views: { total: 1284, unattributed: 0 },
    weekly: [{ week: "2026-10-26", sold: 4, net: 40000, views: 40 }, { week: "2026-11-02", sold: 6, net: 60000, views: 63 }],
    listings: [listing(1), listing(2)],
    ...over,
});

const renderIt = (s: OverviewStats, over: Record<string, unknown> = {}) =>
    render(<ManageOverview stats={s} listingHref={() => "#"} t={t} {...over} />);

describe("nothing to buy yet", () => {
    const empty = (over: Partial<OverviewStats> = {}) => stats({ listings: [], everPublished: false, sold: 0, ...over });

    it("offers Publish to an event that was never published", () => {
        const onPublish = vi.fn();
        renderIt(empty(), { onPublish });
        fireEvent.click(screen.getByRole("button", { name: "Publish to a community" }));
        expect(onPublish).toHaveBeenCalledTimes(1);
    });

    it("does not offer Publish to an event that was published and came down", () => {
        renderIt(empty({ everPublished: true, listings: [listing(1, { status: "PAUSED" })] }), { onPublish: vi.fn() });
        expect(screen.queryByRole("button", { name: "Publish to a community" })).not.toBeInTheDocument();
    });

    it("does not offer Publish on a product, which has no publish step", () => {
        renderIt(empty({ kind: "product", everPublished: undefined }), { onPublish: vi.fn() });
        expect(screen.queryByRole("button", { name: "Publish to a community" })).not.toBeInTheDocument();
    });
});

describe("the range control", () => {
    const weekly = (n: number) => Array.from({ length: n }, (_, i) => ({
        week: new Date(Date.UTC(2026, 0, 5 + i * 7)).toISOString().slice(0, 10), sold: 1, net: 100, views: 10,
    }));

    it("slices to the last 4 or 11 weeks, counted from the latest week", () => {
        const w = weekly(20);
        expect(sliceRange(w, "4")).toHaveLength(4);
        expect(sliceRange(w, "11")).toHaveLength(11);
        expect(sliceRange(w, "all")).toHaveLength(20);
        expect(sliceRange(w, "4")[3]).toEqual(w[19]);
    });

    it("counts a quiet gap as weeks, not as nothing", () => {
        const w = [weekly(20)[0], weekly(20)[18], weekly(20)[19]];
        expect(sliceRange(w, "4")).toHaveLength(2);
    });

});

describe("the list helpers", () => {
    const rows = [
        { sold: 5, views: 100, net: 10, gross: 50, status: "ACTIVE" },
        { sold: 9, views: 900, net: 30, gross: 90, status: "ACTIVE" },
        { sold: 5, views: 50, net: 20, gross: 60, status: "PENDING" },
    ];
    it("sorts descending and keeps ties in order", () => {
        expect(sortListings(rows, "sold").map((r) => r.sold)).toEqual([9, 5, 5]);
        expect(sortListings(rows, "sold")[1]).toBe(rows[0]);
        expect(sortListings(rows, "keep").map((r) => r.net)).toEqual([30, 20, 10]);
        // Converts: 5/50 beats 5/100; a row with no views ranks last, not first.
        expect(sortListings([...rows, { sold: 0, views: 0, net: 0, gross: 0, status: "ACTIVE" }], "converts")[3].views).toBe(0);
    });
    it("rolls the rest into one row of totals", () => {
        // signups: these rows carry none, so each one converts on its sales.
        expect(rollupOthers(rows)).toEqual({ sold: 19, views: 1050, gross: 200, net: 60, count: 3, signups: 19 });
    });
    it("counts statuses", () => {
        expect(countByStatus(rows)).toEqual([{ status: "ACTIVE", count: 2 }, { status: "PENDING", count: 1 }]);
    });
});

