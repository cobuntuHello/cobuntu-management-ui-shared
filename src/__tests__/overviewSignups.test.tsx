/**
 * An event counts its SIGN-UPS, free and paid (Dec 2026).
 *
 * A free event read "Tickets sold 0" and drew "No tickets sold yet" over the
 * 64 people who signed up through its page, next to a conversion rate that
 * did count them. With a backend that sends `signups` and `signupsDaily`, the
 * card reads Sign-ups and the chart plots them; an older backend keeps the
 * paid-only view. Plus the overview's look: one colour per kind of number,
 * and card titles in the body font.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { TicketSalesChart, salesBuckets } from "../overview/TicketSalesChart";
import { defaultTranslate } from "../listings/copy";
import type { OverviewListing, OverviewStats } from "../overview/types";

afterEach(cleanup);

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);
const NOW = new Date("2026-12-04T12:00:00Z");
const day = (ago: number) => new Date(NOW.getTime() - ago * 864e5).toISOString().slice(0, 10);

const listing = (over: Partial<OverviewListing>): OverviewListing => ({
  listingId: "l-fsc", communityId: "c-fsc", communityName: "Finance Social Club", communityTag: "fsc", status: "ACTIVE",
  commissionRate: null, views: 460, sold: 0, gross: 0, net: 0, ...over,
});

/** A free event: 64 sign-ups through the page, nothing paid, 2 given away. */
const freeEvent = (over: Partial<OverviewStats> = {}): OverviewStats => ({
  kind: "event",
  viewerRole: "community-leader",
  owner: { kind: "community", name: "Finance Social Club", imageUrl: null, communityId: "c-fsc" },
  money: { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" },
  sold: 0,
  given: 2,
  signups: 64,
  signupsDaily: [{ day: day(5), signups: 40 }, { day: day(1), signups: 24 }],
  views: { total: 460, unattributed: 0 },
  weekly: [],
  daily: [],
  listings: [listing({ signups: 64, signupsDaily: [{ day: day(5), signups: 40 }, { day: day(1), signups: 24 }] })],
  everPublished: true,
  ...over,
});

const figure = (label: string) => screen.getByText(label, { selector: "dt" }).closest("div")!;

describe("an event's sign-ups", () => {
  it("the card reads Sign-ups with every sign-up, not 0 tickets sold", () => {
    render(<ManageOverview stats={freeEvent()} listingHref={() => "#"} t={t} extras={{ going: 66 }} />);
    expect(screen.queryByText("Tickets sold", { selector: "dt" })).toBeNull();
    expect(within(figure("Sign-ups")).getByText("64")).toBeInTheDocument();
    expect(within(figure("Sign-ups")).getByText("plus 2 given away")).toBeInTheDocument();
  });

  it("names the paid ones under the count when some paid", () => {
    render(<ManageOverview stats={freeEvent({ sold: 12 })} listingHref={() => "#"} t={t} extras={{ going: 78 }} />);
    expect(within(figure("Sign-ups")).getByText("12 paid")).toBeInTheDocument();
  });

  it("keeps Tickets sold on an older backend that sends no sign-ups", () => {
    render(<ManageOverview stats={freeEvent({ signups: undefined, signupsDaily: undefined })} listingHref={() => "#"} t={t} extras={{ going: 66 }} />);
    expect(figure("Tickets sold")).toBeInTheDocument();
  });

  it("the chart plots sign-ups per day, so a free event is not empty", () => {
    const { buckets } = salesBuckets(freeEvent(), "30", "tickets", NOW);
    expect(buckets.reduce((n, b) => n + b.own + b.other, 0)).toBe(64);
    render(<TicketSalesChart stats={freeEvent()} extras={{ going: 66 }} t={t} locale="en" cash={(n) => `€${n}`} now={NOW} />);
    expect(screen.getByRole("heading", { name: "Sign-ups" })).toBeInTheDocument();
    expect(screen.queryByTestId("sales-chart-empty")).toBeNull();
    expect(screen.queryByText("No tickets sold yet")).toBeNull();
    expect(screen.getByText("64 signed up, 2 given")).toBeInTheDocument();
  });

  it("revenue stays the paid sales' gross", () => {
    const { buckets } = salesBuckets(freeEvent(), "30", "revenue", NOW);
    expect(buckets.every((b) => b.own + b.other === 0)).toBe(true);
  });

  it("says no sign-ups yet when nobody signed up", () => {
    render(<TicketSalesChart stats={freeEvent({ signups: 0, signupsDaily: [], listings: [listing({ signups: 0, signupsDaily: [] })] })} t={t} locale="en" cash={(n) => `€${n}`} now={NOW} />);
    expect(screen.getByText("No sign-ups yet")).toBeInTheDocument();
  });

  it("a product's chart still counts sales", () => {
    render(<TicketSalesChart stats={freeEvent({ kind: "product" } as Partial<OverviewStats>)} item="product" t={t} locale="en" cash={(n) => `€${n}`} now={NOW} />);
    expect(screen.getByRole("heading", { name: "Sales" })).toBeInTheDocument();
  });
});

describe("the overview's look (option B)", () => {
  it("names each figure's measure, with no coloured well to draw it", () => {
    render(<ManageOverview stats={freeEvent()} listingHref={() => "#"} t={t} extras={{ going: 66 }} />);
    expect(figure("Page views").getAttribute("data-icon")).toBe("views");
    expect(figure("Attending").getAttribute("data-icon")).toBe("attending");
    expect(figure("Sign-ups").getAttribute("data-icon")).toBe("tickets");
    expect(figure("Gross earnings").getAttribute("data-icon")).toBe("earnings");
    expect(figure("Page views").style.getPropertyValue("--kpi-hue")).toBe("");
  });

  it("card titles take the body font, not the community's display face", () => {
    const { container } = render(<TicketSalesChart stats={freeEvent()} t={t} locale="en" cash={(n) => `€${n}`} now={NOW} />);
    expect(screen.getByRole("heading", { name: "Sign-ups" }).className).toBe("cw2-card-h");
    expect(container.querySelector("style")?.textContent).toMatch(/\.cw2-card-h\{[^}]*font-family:inherit/);
  });
});
