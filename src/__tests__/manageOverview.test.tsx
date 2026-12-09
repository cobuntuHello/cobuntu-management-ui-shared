import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { defaultTranslate } from "../listings/copy";
import type { OverviewStats } from "../overview/types";

/**
 * The Overview tab.
 *
 * Two rules carry this page, and both are things a dashboard gets wrong by
 * being reasonable:
 *
 * 1. MONEY IS NOT ONE NUMBER. Held is not spendable and paid is already gone.
 *    A single "earnings" figure invites a seller to expect a transfer that has
 *    not happened — six ticket sales produced exactly that, EUR 24.72 earned
 *    and EUR 0 received, with no screen saying so.
 *
 * 2. ZEROES MEAN TWO DIFFERENT THINGS. "Nobody bought it" and "nobody COULD
 *    buy it" look identical on a dashboard, and only one of them is the
 *    seller's fault.
 */

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);

const listing = (over: Partial<OverviewStats["listings"][0]> = {}) => ({
    listingId: "l1", communityId: "c1", communityName: "Porto Business Network",
    communityTag: "pbn", status: "ACTIVE", commissionRate: 8,
    views: 861, sold: 41, gross: 20500, net: 16892,
    ...over,
});

const stats = (over: Partial<OverviewStats> = {}): OverviewStats => ({
    kind: "product",
    money: { net: 24720, gross: 30000, held: 15340, due: 5680, paid: 3700, nextPayoutAt: null, currency: "EUR" },
    sold: 60,
    views: { total: 1284, unattributed: 0 },
    weekly: [],
    listings: [listing()],
    ...over,
});

const renderIt = (s: OverviewStats, over: Record<string, unknown> = {}) =>
    render(<ManageOverview stats={s} listingHref={() => "#"} t={t} {...over} />);

describe("whether it can be sold at all", () => {
    /*
     * The most consequential state on the page, and the one a dashboard hides:
     * every tile reads zero and looks like a demand problem.
     */
    it("leads with the fact when there is no listing anywhere", () => {
        renderIt(stats({ listings: [], sold: 0, views: { total: 0, unattributed: 0 } }));
        expect(screen.getByText("Nobody can buy this yet")).toBeInTheDocument();
        expect(screen.getByText(/No community lists it yet/)).toBeInTheDocument();
    });

    it("says so too when listings exist but none is live", () => {
        renderIt(stats({ listings: [listing({ status: "PENDING" })] }));
        expect(screen.getByText("Nobody can buy this yet")).toBeInTheDocument();
        // "paused", never "off the shelf": the word says what happened.
        expect(screen.getByText(/has sales paused or is still reviewing it/)).toBeInTheDocument();
    });

    it("stays quiet when something is live", () => {
        renderIt(stats());
        expect(screen.queryByText("Nobody can buy this yet")).not.toBeInTheDocument();
    });

    it("uses the event's own words", () => {
        renderIt(stats({ kind: "event", listings: [] }));
        expect(screen.getByText("Nobody can get a ticket yet")).toBeInTheDocument();
    });

    /*
     * An unpublished event and a withdrawn one are the SAME listing row: publish
     * flips PAUSED to ACTIVE, and taking a live event down returns it to PAUSED.
     * Reading status alone, the page told a host who had never pressed Publish
     * that a community had shelved their event.
     */
    it("tells a host who never published to publish, not to wait on a community", () => {
        renderIt(stats({
            kind: "event",
            everPublished: false,
            listings: [listing({ status: "PAUSED" })],
        }));
        expect(screen.getByText(/has not been published yet/)).toBeInTheDocument();
        expect(screen.queryByText(/has sales paused or is still reviewing it/)).not.toBeInTheDocument();
    });

    it("keeps the shelf wording for an event that WAS published and came down", () => {
        // Identical row to the case above. Only everPublished separates them.
        renderIt(stats({
            kind: "event",
            everPublished: true,
            listings: [listing({ status: "PAUSED" })],
        }));
        expect(screen.getByText(/has sales paused or is still reviewing it/)).toBeInTheDocument();
        expect(screen.queryByText(/has not been published yet/)).not.toBeInTheDocument();
    });

    it("falls back to the general wording when nobody said either way", () => {
        // Undefined is a product, or a backend older than the field. Guessing
        // "not published" there would tell a seller to press a button that does
        // not exist on their page.
        renderIt(stats({ listings: [listing({ status: "PAUSED" })] }));
        expect(screen.getByText(/has sales paused or is still reviewing it/)).toBeInTheDocument();
    });

    it("still leads with no-listings when there is no listing at all", () => {
        // everPublished must not outrank the more basic problem.
        renderIt(stats({ kind: "event", everPublished: false, listings: [] }));
        expect(screen.getByText(/No community lists it yet/)).toBeInTheDocument();
        expect(screen.queryByText(/has not been published yet/)).not.toBeInTheDocument();
    });
});

describe("the event variant", () => {
    it("counts places rather than sales", () => {
        const soon = new Date(Date.now() + 3 * 86400000).toISOString();
        renderIt(
            stats({ kind: "event" }),
            { extras: { going: 6, capacity: 40, startsAt: soon } },
        );
        expect(screen.getByText("Attending")).toBeInTheDocument();
        expect(screen.getByText("of 40 places")).toBeInTheDocument();
        // No countdown TILE: four tiles is the rule, and the start date is on
        // the event's own Details tab where it can say the actual date.
        expect(screen.queryByText("Starts in")).not.toBeInTheDocument();
    });

    it("shows attending and sold as SEPARATE figures when they disagree", () => {
        // The real case this came from: 6 in the room, 1 ticket sold, because
        // five of the six were hosts. One tile could only ever tell half of it.
        renderIt(
            stats({ kind: "event", sold: 1 }),
            { extras: { going: 6, capacity: null, startsAt: null } },
        );
        // Read from the figures themselves: the sales chart below repeats
        // numbers of its own.
        const figure = (label: string) => screen.getByText(label, { selector: "dt" }).closest("div")!.querySelector("dd")!.textContent;
        expect(figure("Attending")).toBe("6");
        expect(figure("Tickets sold")).toBe("1");
    });

    it("never labels a SOLD count as attendance when the count is missing", () => {
        // The old tile said "Going" and silently rendered stats.sold whenever
        // extras.going was absent, so a sales figure was read as a headcount.
        // Since the redesign the sold figure is always "Tickets sold", and
        // Attending appears only with a real headcount.
        renderIt(stats({ kind: "event", sold: 1 }), { extras: undefined });
        expect(screen.getByText("Tickets sold", { selector: "dt" })).toBeInTheDocument();
        expect(screen.queryByText("Attending", { selector: "dt" })).not.toBeInTheDocument();
    });

    it("drops the countdown for an event that has already run", () => {
        renderIt(
            stats({ kind: "event" }),
            { extras: { going: 6, capacity: 40, startsAt: "2020-01-01T00:00:00.000Z" } },
        );
        expect(screen.queryByText("Starts in")).not.toBeInTheDocument();
    });
});

/**
 * One community, and the page says so either way.
 *
 * This replaced a picker offering every community you belong to. The picker
 * implied an item could be carried in several places, which is not true -- and
 * a control that promises what the rule forbids is worse than no control, since
 * the refusal arrives after the click.
 */
describe("asking a community to carry it", () => {
    const requestOn = { name: "Coimbra Connect", onRequest: () => {} };

    it("offers this community, once, when nothing carries it", () => {
        renderIt(stats({ listings: [] }), { requestOn });
        expect(screen.getByText("Ask Coimbra Connect to carry it")).toBeInTheDocument();
    });

    /*
     * A PAUSED or PENDING listing still occupies the slot -- the server counts
     * them -- so the page must not offer a second the API would refuse.
     */
    it.each(["PENDING", "PAUSED"])("counts a %s listing as carried", (status) => {
        renderIt(stats({ listings: [listing({ status })] }), { requestOn });
        expect(screen.queryByText(/Ask Coimbra Connect/)).not.toBeInTheDocument();
    });

    it("offers nothing when the host passes no community", () => {
        renderIt(stats({ listings: [] }));
        expect(screen.queryByText(/to carry it/)).not.toBeInTheDocument();
    });
});

/**
 * A CAPPED PRODUCT CAN SEE ITS OWN STOCK.
 *
 * The sub-line under the sold figure used to be gated on `isEvent`, so a
 * seller who had capped their variants found the cap nowhere on the one screen
 * that exists to answer "how is this doing". The tile quietly fell through to
 * the four-week figure and the cap was invisible.
 *
 * The words differ on purpose. An event sells places in a room; a product has
 * stock. "of 40 places" under a jacket is the event vocabulary leaking, and it
 * is the kind of thing nobody files a bug about and everybody notices.
 */
describe("the stock position of a capped item", () => {
    it("a product says stock, not places", () => {
        renderIt(stats({ kind: "product", sold: 12 }), { extras: { capacity: 40 } });
        expect(screen.getByText("of 40 in stock")).toBeInTheDocument();
        expect(screen.queryByText("of 40 places")).toBeNull();
    });

    it("an event still says places", () => {
        renderIt(stats({ kind: "event", sold: 9 }), { extras: { going: 9, capacity: 12 } });
        expect(screen.getByText("of 12 places")).toBeInTheDocument();
    });

    it("an uncapped product keeps the four-week figure rather than claiming a cap", () => {
        // capacity is null whenever ANY tier is uncapped: the backend sums
        // tiers and will not invent a total it cannot know. Rendering that as
        // "of 0 in stock" would read as sold out.
        renderIt(stats({ kind: "product" }), { extras: { capacity: null } });
        expect(screen.queryByText(/in stock/)).toBeNull();
    });

    it("a product with no extras at all is unchanged", () => {
        // Both apps shipped without passing extras for a product, and a bump
        // that broke that tile would be a worse bug than the one being fixed.
        renderIt(stats({ kind: "product" }));
        expect(screen.queryByText(/in stock/)).toBeNull();
    });
});

