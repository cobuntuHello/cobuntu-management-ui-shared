/**
 * The event Overview, redesigned (feat/manage-page-redesign).
 *
 * Four figures (page views, attending, tickets sold, gross) and the sales
 * chart: places taken, sold vs given, and day-by-day bars split between the
 * owning community and every other community. The per-community table moved to
 * the Communities tab; products keep the old Overview.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, within } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { TicketSalesChart, salesBuckets, niceMax } from "../overview/TicketSalesChart";
import { defaultTranslate } from "../listings/copy";
import type { OverviewListing, OverviewStats } from "../overview/types";

afterEach(cleanup);

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);
const NOW = new Date("2026-12-04T12:00:00Z");
const day = (ago: number) => new Date(NOW.getTime() - ago * 864e5).toISOString().slice(0, 10);

const listing = (over: Partial<OverviewListing>): OverviewListing => ({
  listingId: "l", communityId: "c", communityName: "C", communityTag: "c", status: "ACTIVE",
  commissionRate: null, views: 0, sold: 0, gross: 0, net: 0, ...over,
});

const event = (over: Partial<OverviewStats> = {}): OverviewStats => ({
  kind: "event",
  viewerRole: "community-leader",
  owner: { kind: "community", name: "Impact Hub Lisboa", imageUrl: null, communityId: "c-ih" },
  money: { net: 2400, gross: 2840, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" },
  sold: 142,
  given: 9,
  views: { total: 1284, unattributed: 0 },
  weekly: [],
  daily: [
    { day: day(6), sold: 14, gross: 280 },
    { day: day(1), sold: 3, gross: 60 },
  ],
  listings: [
    listing({ listingId: "l-ih", communityId: "c-ih", communityName: "Impact Hub Lisboa", sold: 98, daily: [{ day: day(6), sold: 9, gross: 180 }, { day: day(1), sold: 3, gross: 60 }] }),
    listing({ listingId: "l-sc", communityId: "c-sc", communityName: "Surf Club Ericeira", sold: 30, commissionRate: 20, daily: [{ day: day(6), sold: 5, gross: 100 }] }),
    listing({ listingId: "l-nh", communityId: "c-nh", communityName: "Nomad House Porto", sold: 14, commissionRate: 45 }),
  ],
  everPublished: true,
  ...over,
});

describe("the event Overview", () => {
  const renderIt = (stats: OverviewStats, extra: Record<string, unknown> = {}) =>
    render(<ManageOverview stats={stats} listingHref={() => "#"} t={t} extras={{ going: 151, capacity: 200 }} {...extra} />);
  const figure = (label: string) => screen.getByText(label, { selector: "dt" }).closest("div")!;

  it("shows the four figures of the board", () => {
    renderIt(event());
    expect(within(figure("Page views")).getByText("1,284")).toBeInTheDocument();
    expect(within(figure("Page views")).getByText("from all 3 communities")).toBeInTheDocument();
    expect(within(figure("Attending")).getByText("of 200 places")).toBeInTheDocument();
    expect(within(figure("Tickets sold")).getByText("plus 9 given away")).toBeInTheDocument();
    expect(within(figure("Gross earnings")).getByText("Before commission and fees")).toBeInTheDocument();
  });

  it("no longer carries the earnings hero, the community table or the payouts card", () => {
    renderIt(event());
    expect(screen.queryByText("You keep")).toBeNull();
    expect(screen.queryByText("Community keeps")).toBeNull();
    expect(screen.queryByText("Where the money goes")).toBeNull();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("keeps the request to be carried while nobody carries it", () => {
    const onRequest = vi.fn();
    renderIt(event({ listings: [] }), { requestOn: { name: "Surf Club", onRequest } });
    fireEvent.click(screen.getByRole("button", { name: /Surf Club/ }));
    expect(onRequest).toHaveBeenCalled();
  });

  it("falls back to the package's English for a key the host does not carry", () => {
    const host = (k: string) => `misc.listingDetail.${k}`;
    render(<ManageOverview stats={event()} listingHref={() => "#"} t={host} extras={{ going: 151, capacity: 200 }} />);
    expect(screen.getByRole("heading", { name: "Ticket sales" })).toBeInTheDocument();
  });

  it("products keep the old Overview", () => {
    renderIt(event({ kind: "product" }));
    expect(screen.queryByRole("heading", { name: "Ticket sales" })).toBeNull();
  });
});

describe("the sales chart", () => {
  const chart = (stats = event(), extra: Record<string, unknown> = {}) =>
    render(<TicketSalesChart stats={stats} extras={{ going: 151, capacity: 200 }} t={t} locale="en-GB" cash={(n) => `€${n}`} now={NOW} {...extra} />);

  it("says how full it is: places taken, sold vs given, places left", () => {
    chart();
    expect(screen.getByText("151 of 200 places taken")).toBeInTheDocument();
    expect(screen.getByText("142 sold, 9 given")).toBeInTheDocument();
    expect(screen.getByText("49 left")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("aria-valuenow", "151");
  });

  it("splits each day between the owning community and the others", () => {
    const { buckets } = salesBuckets(event(), "30", "tickets", NOW);
    expect(buckets).toHaveLength(30);
    const peak = buckets.find((b) => b.key === day(6))!;
    expect(peak).toMatchObject({ own: 9, other: 5 });
    expect(buckets.find((b) => b.key === day(1))).toMatchObject({ own: 3, other: 0 });
  });

  it("names each bar for a screen reader, with the split", () => {
    chart();
    expect(screen.getByRole("button", { name: /14 \(9 at Impact Hub Lisboa, 5 via other communities\)/ })).toBeInTheDocument();
  });

  it("switches to revenue and to 7 days", () => {
    chart();
    fireEvent.click(screen.getByRole("button", { name: "Revenue" }));
    expect(screen.getByRole("button", { name: /€280 \(€180 at Impact Hub Lisboa, €100 via other communities\)/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "7 days" }));
    expect(screen.getAllByRole("button", { name: /^\w{3} \d+ \w{3}|^\w{3}, \d+/ }).length).toBeLessThanOrEqual(7);
    expect(salesBuckets(event(), "7", "revenue", NOW).buckets).toHaveLength(7);
  });

  it("draws a long 'All' week by week", () => {
    const old = event({ daily: [{ day: day(200), sold: 1, gross: 20 }] });
    const { buckets, weekly } = salesBuckets(old, "all", "tickets", NOW);
    expect(weekly).toBe(true);
    expect(buckets.length).toBeLessThanOrEqual(29);
    expect(buckets.reduce((n, b) => n + b.own + b.other, 0)).toBe(1);
  });

  it("legends the owner's and the others' totals, and opens the Communities tab", () => {
    const onSeeCommunities = vi.fn();
    chart(event(), { onSeeCommunities });
    expect(screen.getByText("98")).toBeInTheDocument();
    expect(screen.getByText("44")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "See each community" }));
    expect(onSeeCommunities).toHaveBeenCalled();
  });

  it("one series for a member's event, nobody to split from", () => {
    chart(event({ owner: { kind: "user", name: "Marta", imageUrl: null } }));
    expect(screen.queryByText("Other communities")).toBeNull();
    expect(screen.getByText("Tickets sold")).toBeInTheDocument();
  });

  it("without a capacity, says how many are attending", () => {
    chart(event(), { extras: { going: 20, capacity: null } });
    expect(screen.getByText("20 attending")).toBeInTheDocument();
    expect(screen.queryByRole("progressbar")).toBeNull();
  });

  it("says when a period has no sales", () => {
    chart(event({ daily: [] }));
    expect(screen.getByText("No sales in this period yet.")).toBeInTheDocument();
  });

  it("rounds the axis up to 1, 2 or 5 times a power of ten", () => {
    expect(niceMax(14)).toBe(20);
    expect(niceMax(3)).toBe(5);
    expect(niceMax(100)).toBe(100);
    expect(niceMax(0)).toBe(1);
  });
});

describe("getting paid on the event Overview", () => {
  const dest = (over: Record<string, unknown> = {}) => ({
    scope: "user" as const, connected: false, payoutsEnabled: false, bankBrand: null, last4: null, country: null, currency: null, ...over,
  });
  const renderPay = (stats: OverviewStats, href: string | null = "/my-payouts/onboard") =>
    render(<ManageOverview stats={stats} listingHref={() => "#"} t={t} extras={{ going: 1 }} connectStripeHref={() => href} />);

  it("asks to connect Stripe, with the link, when no account is connected", () => {
    renderPay(event({ ownership: "member", viewerRole: "owner", destination: dest() }));
    expect(screen.getByText("Connect Stripe to get paid")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect Stripe" })).toHaveAttribute("href", "/my-payouts/onboard");
  });

  it("names the community that gets paid", () => {
    renderPay(event({ ownership: "community", destination: dest({ scope: "community" }) }));
    expect(screen.getByText("Connect Stripe so Impact Hub Lisboa gets paid")).toBeInTheDocument();
  });

  it("says payouts are off on a connected account that cannot be paid", () => {
    renderPay(event({ ownership: "member", viewerRole: "owner", destination: dest({ connected: true }) }));
    expect(screen.getByText("Payouts disabled")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Connect Stripe" })).toBeNull();
  });

  it("says nothing when payouts work, or to a carrying community", () => {
    renderPay(event({ destination: dest({ connected: true, payoutsEnabled: true }) }));
    expect(screen.queryByTestId("overview-connect-stripe")).toBeNull();
    cleanup();
    renderPay(event({ viewerRole: "carrier", destination: dest() }));
    expect(screen.queryByTestId("overview-connect-stripe")).toBeNull();
  });
});

describe("a partial read", () => {
  it("renders instead of throwing when the backend sends no lists", () => {
    const partial = { kind: "event", money: { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" }, sold: 0 } as unknown as OverviewStats;
    render(<ManageOverview stats={partial} listingHref={() => "#"} t={t} />);
    expect(screen.getByRole("heading", { name: "Ticket sales" })).toBeInTheDocument();
    cleanup();
    render(<ManageOverview stats={{ ...partial, kind: "product" } as OverviewStats} listingHref={() => "#"} t={t} />);
    expect(screen.getByText("Gross earnings", { selector: "dt" })).toBeInTheDocument();
  });
});

