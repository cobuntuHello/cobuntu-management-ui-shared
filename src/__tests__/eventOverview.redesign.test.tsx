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

  it("spaces the figures from the chart with a gap, not margins the cards reset", () => {
    renderIt(event());
    const stack = screen.getByText("Page views", { selector: "dt" }).closest("dl")!.parentElement!;
    expect(stack.className).toMatch(/\bflex-col\b/);
    expect(stack.className).toMatch(/\bgap-5\b/);
    expect(stack.className).not.toMatch(/space-y/);
  });

  it("shows the four figures of the board", () => {
    renderIt(event());
    expect(within(figure("Page views")).getByText("1,284")).toBeInTheDocument();
    expect(within(figure("Page views")).getByText("from all 3 communities")).toBeInTheDocument();
    expect(within(figure("Attending")).getByText("of 200 places")).toBeInTheDocument();
    expect(within(figure("Tickets sold")).getByText("plus 9 given away")).toBeInTheDocument();
    expect(within(figure("Gross earnings")).getByText("Before commission and fees")).toBeInTheDocument();
  });

  it("draws each figure bare: no box, no icon, nothing that looks clickable", () => {
    const { container } = renderIt(event());
    const figures = screen.getAllByTestId("overview-kpi");
    expect(figures.map((w) => w.getAttribute("data-icon"))).toEqual(["views", "attending", "tickets", "conversion", "earnings"]);
    for (const w of figures) {
      expect(w.className).toMatch(/^cw2-kpi( col-span-2)?$/);
      expect(w.querySelector("svg")).toBeNull();
      expect(w.firstElementChild?.tagName.toLowerCase()).toBe("dt");
    }
    const css = Array.from(container.querySelectorAll("style")).map((s) => s.textContent).join("");
    expect(css).toMatch(/\.cw2-kpi\{display:flex;flex-direction:column;min-width:0\}/);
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

  it("a period with no sales gets the same card, pointing at a longer period, and keeps the legend", () => {
    chart(event({ daily: [] }), { onShare: vi.fn() });
    const empty = within(screen.getByTestId("sales-chart-empty"));
    expect(empty.getByText("No sales in this period")).toBeInTheDocument();
    expect(empty.getByText("Earlier sales show under a longer period.")).toBeInTheDocument();
    expect(empty.getByRole("button", { name: "Share the event" })).toBeInTheDocument();
    expect(document.querySelector(".cw2-sales-legend")).not.toBeNull();
  });

  it("before the first sale: ghost bars, a card that says so, and Share", () => {
    const onShare = vi.fn();
    chart(event({ sold: 0, given: 0, daily: [], listings: [] }), { onShare });
    const empty = within(screen.getByTestId("sales-chart-empty"));
    expect(empty.getByText("No tickets sold yet")).toBeInTheDocument();
    expect(empty.getByText("Each day’s sales show up here as they come in.")).toBeInTheDocument();
    fireEvent.click(empty.getByRole("button", { name: "Share the event" }));
    expect(onShare).toHaveBeenCalled();
    // Nothing has sold at all: its own words, and no legend.
    expect(screen.queryByText("No sales in this period")).toBeNull();
    expect(screen.queryByText("Tickets sold")).toBeNull();
  });

  it("before the first sale, without a share action, still shows the card but no button", () => {
    chart(event({ sold: 0, given: 0, daily: [], listings: [] }));
    expect(screen.getByText("No tickets sold yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share the event" })).toBeNull();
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
    expect(screen.getByText("Not connected")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Connect Stripe" })).toHaveAttribute("href", "/my-payouts/onboard");
  });

  it("names the community that will receive the money", () => {
    renderPay(event({
      ownership: "community",
      destination: dest({ scope: "community" }),
      money: { net: 2400, gross: 2840, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR", breakdown: { vat: 0, stripe: 0, cobuntu: 440, community: 0, net: 2400 } },
    }));
    expect(document.querySelector('[data-line="net"]')!.textContent).toContain("Impact Hub Lisboa will receive");
    expect(screen.getByRole("link", { name: "Connect Stripe" })).toBeInTheDocument();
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

describe("the payouts card beside the chart", () => {
  const connected = {
    scope: "community" as const, connected: true, payoutsEnabled: true, bankBrand: "Millennium", last4: "4821", country: "PT", currency: "eur",
  };
  const money = {
    net: 2274.4, gross: 2840, held: 2274.4, due: 0, paid: 0, nextPayoutAt: "2026-12-14T09:00:00Z", currency: "EUR",
    breakdown: { vat: 0, stripe: 139.6, cobuntu: 142, community: 284, net: 2274.4 },
  };
  const renderIt = (stats: OverviewStats) =>
    render(<ManageOverview stats={stats} listingHref={() => "#"} t={t} locale="en-GB" extras={{ going: 151 }} connectStripeHref={() => "/onboard"} />);

  it("sits in a two-column row with the chart", () => {
    renderIt(event({ ownership: "community", destination: connected, money }));
    const card = screen.getByTestId("overview-payouts");
    const row = card.parentElement!;
    expect(row.className).toMatch(/md:grid-cols-2/);
    expect(within(row).getByRole("heading", { name: "Ticket sales" })).toBeInTheDocument();
  });

  it("shows Stripe's mark, the account, the next payout and every fee down to what the owner receives", () => {
    renderIt(event({ ownership: "community", destination: connected, money }));
    const card = within(screen.getByTestId("overview-payouts"));
    expect(card.getByRole("img", { name: "Stripe" })).toBeInTheDocument();
    expect(card.getByText("Stripe connected")).toBeInTheDocument();
    expect(card.getByText("Community Stripe account · Millennium •••• 4821")).toBeInTheDocument();
    expect(card.getByText("Next payout")).toBeInTheDocument();
    expect(card.getByText(/Mon,? 14 Dec/)).toBeInTheDocument();
    const line = (key: string) => document.querySelector(`[data-line="${key}"]`) as HTMLElement;
    expect(line("community").textContent).toContain("Commission to other communities");
    expect(line("cobuntu").textContent).toContain("Cobuntu fees");
    expect(line("stripe").textContent).toContain("Card processing (Stripe)");
    expect(line("net").textContent).toContain("Impact Hub Lisboa receives");
  });

  it("leaves out lines nobody was charged, but always names Cobuntu's", () => {
    renderIt(event({
      ownership: "member", viewerRole: "owner", destination: { ...connected, scope: "user" },
      money: { ...money, breakdown: { vat: 0, stripe: 0, cobuntu: 142, community: 0, net: 2698 } },
    }));
    expect(document.querySelector('[data-line="community"]')).toBeNull();
    expect(document.querySelector('[data-line="stripe"]')).toBeNull();
    expect(document.querySelector('[data-line="cobuntu"]')).not.toBeNull();
    expect(document.querySelector('[data-line="net"]')!.textContent).toContain("You receive");
  });

  it("without an account: the same card, what is waiting, Connect Stripe, and still the lines", () => {
    renderIt(event({ ownership: "member", viewerRole: "owner", destination: { ...connected, scope: "user", connected: false, payoutsEnabled: false }, money }));
    const card = within(screen.getByTestId("overview-connect-stripe"));
    expect(card.getByRole("img", { name: "Stripe" })).toBeInTheDocument();
    expect(card.getByRole("heading", { name: "Payouts" })).toBeInTheDocument();
    expect(card.getByText("Not connected")).toBeInTheDocument();
    const box = within(screen.getByTestId("overview-connect-box"));
    expect(box.getByText("You’ll receive")).toBeInTheDocument();
    expect(box.queryByText("Connect Stripe to get paid")).toBeNull();
    const link = card.getByRole("link", { name: "Connect Stripe" });
    expect(link).toHaveAttribute("href", "/onboard");
    // At the foot of the card, after the lines.
    expect(document.querySelector('[data-line="net"]')!.compareDocumentPosition(link) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The fees were taken at the sale, so they show before any account exists.
    const line = (key: string) => document.querySelector(`[data-line="${key}"]`) as HTMLElement;
    expect(line("cobuntu")).not.toBeNull();
    expect(line("stripe").textContent).toContain("Card processing (Stripe)");
    expect(line("net").textContent).toContain("You’ll receive");
    expect(screen.queryByTestId("overview-payouts")).toBeNull();
  });

  it("offers Premium on a member's own event, with what Cobuntu took, only when the host passes where to buy it", () => {
    const mine = { ownership: "member" as const, viewerRole: "owner" as const, destination: { ...connected, scope: "user" as const } };
    render(<ManageOverview stats={event({ ...mine, money })} listingHref={() => "#"} t={t} locale="en-GB" extras={{ going: 151 }} premiumHref="/premium" />);
    const prem = within(screen.getByTestId("overview-premium"));
    expect(prem.getByText("Premium")).toBeInTheDocument();
    expect(prem.getByText(/you’d have kept/).textContent).toContain("€1.42");
    expect(prem.getByRole("link", { name: "Go Premium" })).toHaveAttribute("href", "/premium");
    cleanup();
    // No link from the host (already Premium, or not offered here): no block.
    renderIt(event({ ...mine, money }));
    expect(screen.queryByTestId("overview-premium")).toBeNull();
  });

  it("a Premium seller: Cobuntu's fee reads €0.00, no Premium offer, and no Premium tag", () => {
    const mine = { ownership: "member" as const, viewerRole: "owner" as const, destination: { ...connected, scope: "user" as const } };
    const premiumMoney = { ...money, breakdown: { vat: 0, stripe: 139.6, cobuntu: 0, community: 0, net: 2700.4 } };
    // The host passes no premiumHref to a Premium viewer.
    render(<ManageOverview stats={event({ ...mine, money: premiumMoney })} listingHref={() => "#"} t={t} locale="en-GB" extras={{ going: 151 }} />);
    const fee = document.querySelector('[data-line="cobuntu"]') as HTMLElement;
    expect(fee.textContent).toContain("Cobuntu fees");
    expect(fee.textContent).not.toContain("−");
    expect(screen.queryByTestId("overview-premium")).toBeNull();
    expect(within(screen.getByTestId("overview-payouts")).queryByText("Premium")).toBeNull();
  });

  it("never offers Premium on a community's event", () => {
    render(<ManageOverview stats={event({ ownership: "community", destination: connected, money })} listingHref={() => "#"} t={t} locale="en-GB" extras={{ going: 151 }} premiumHref="/premium" />);
    expect(screen.queryByTestId("overview-premium")).toBeNull();
  });

  it("gives the chart the whole row when the backend names no destination", () => {
    renderIt(event({ money }));
    expect(screen.queryByTestId("overview-payouts")).toBeNull();
    expect(screen.queryByTestId("overview-connect-stripe")).toBeNull();
    expect(screen.getByRole("heading", { name: "Ticket sales" }).closest("section")!.parentElement!.className).not.toMatch(/grid-cols-2/);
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

