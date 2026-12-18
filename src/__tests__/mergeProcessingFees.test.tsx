/**
 * Fees on one line (`mergeProcessingFees`), for a partner site whose copy calls
 * the platform fee and Stripe's card fee together "Payment processing" and
 * never names the platform.
 *
 * Off (the default, and what the Cobuntu apps use): the two lines exactly as
 * before. On: one line under the platform fee's key whose amount is the sum,
 * no Stripe line, and every total unchanged.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { ManageLedger } from "../ledger/ManageLedger";
import { defaultTranslate } from "../listings/copy";
import { formatMoney } from "../overview/format";
import type { OverviewStats } from "../overview/types";
import type { ItemLedger, LedgerMovement } from "../ledger/types";

afterEach(cleanup);

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);
const eur = (cents: number) => formatMoney(cents, "EUR", "en-GB");

const breakdown = { vat: 0, stripe: 140, cobuntu: 142, community: 284, net: 2274 };
const stats: OverviewStats = {
  kind: "event",
  viewerRole: "community-leader",
  ownership: "community",
  owner: { kind: "community", name: "TEJÁ House", imageUrl: null, communityId: "c-teja" },
  destination: { scope: "community", connected: true, payoutsEnabled: true, bankBrand: "Millennium", last4: "4821", country: "PT", currency: "eur" },
  money: { net: 2274, gross: 2840, held: 2274, due: 0, paid: 0, nextPayoutAt: "2026-12-14T09:00:00Z", currency: "EUR", breakdown },
  sold: 4,
  views: { total: 40, unattributed: 0 },
  weekly: [],
  daily: [],
  listings: [{ listingId: "l", communityId: "c-teja", communityName: "TEJÁ House", communityTag: "teja", status: "ACTIVE", commissionRate: null, views: 40, sold: 4, gross: 2840, net: 2274 }],
  everPublished: true,
} as OverviewStats;

const renderOverview = (extra: Record<string, unknown> = {}) =>
  render(<ManageOverview stats={stats} listingHref={() => "#"} t={t} locale="en-GB" extras={{ going: 4 }} {...extra} />);
const line = (key: string) => document.querySelector(`[data-line="${key}"]`) as HTMLElement | null;

describe("Overview payouts card", () => {
  it("off by default: the platform fee and Stripe's fee are two lines, as before", () => {
    renderOverview();
    expect(line("cobuntu")!.textContent).toContain("Cobuntu fees");
    expect(line("cobuntu")!.textContent).toContain(eur(142));
    expect(line("stripe")!.textContent).toContain("Card processing (Stripe)");
    expect(line("stripe")!.textContent).toContain(eur(140));
    expect(line("net")!.textContent).toContain(eur(2274));
  });

  it("on: one line whose amount is the sum, no Stripe line, the same net", () => {
    renderOverview({ mergeProcessingFees: true });
    expect(line("cobuntu")!.textContent).toContain("Cobuntu fees");
    expect(line("cobuntu")!.textContent).toContain(eur(282));
    expect(line("stripe")).toBeNull();
    expect(screen.queryByText("Card processing (Stripe)")).toBeNull();
    // The commission line and what the owner receives are untouched.
    expect(line("community")!.textContent).toContain(eur(284));
    expect(line("net")!.textContent).toContain(eur(2274));
    expect(screen.getAllByText(eur(2840)).length).toBeGreaterThan(0);
  });

  it("on: the line takes whatever the host calls the platform fee", () => {
    const partnerT = (k: string, v?: Record<string, string | number>) => (k === "overviewCobuntuFees" ? "Payment processing" : defaultTranslate(k, v));
    renderOverview({ mergeProcessingFees: true, t: partnerT });
    expect(line("cobuntu")!.textContent).toContain("Payment processing");
    expect(document.body.textContent).not.toContain("Stripe)");
  });
});

const sale = (over: Partial<LedgerMovement> = {}): LedgerMovement => ({
  key: "sale:s1", kind: "sale", at: "2026-08-12T10:00:00.000Z", currency: "EUR", sign: 1,
  gross: 4500, communityCut: 328, sellerNet: 3930, status: "ESCROW",
  vat: 0, stripeFee: 40, cobuntuFee: 170, communityFee: 360, buyerName: "Ana Neto",
  ...over,
});
const ledger: ItemLedger = { kind: "product", currency: "EUR", ownership: "member", movements: [sale()] } as ItemLedger;

describe("Ledger breakdown", () => {
  it("off by default: Stripe fee and Cobuntu fee are separate lines", () => {
    render(<ManageLedger ledger={ledger} t={defaultTranslate} />);
    fireEvent.click(screen.getByText("Ana Neto"));
    expect(screen.getByText("Stripe fee")).toBeInTheDocument();
    expect(screen.getByText("Cobuntu fee")).toBeInTheDocument();
    expect(screen.getByText(`-${eur(40)}`)).toBeInTheDocument();
    expect(screen.getByText(`-${eur(170)}`)).toBeInTheDocument();
    expect(document.querySelector('[data-line="fees"]')).toBeNull();
  });

  it("on: one line, the sum, under the platform fee's label; the seller's net is unchanged", () => {
    render(<ManageLedger ledger={ledger} t={defaultTranslate} mergeProcessingFees />);
    fireEvent.click(screen.getByText("Ana Neto"));
    expect(screen.queryByText("Stripe fee")).toBeNull();
    expect(screen.queryByText(`-${eur(40)}`)).toBeNull();
    const fees = document.querySelector('[data-line="fees"]') as HTMLElement;
    expect(fees.textContent).toContain("Cobuntu fee");
    expect(fees.textContent).toContain(`-${eur(210)}`);
    // The commission keeps its own line, and the net is what it was.
    expect(screen.getByText(`-${eur(360)}`)).toBeInTheDocument();
    expect(screen.getAllByText(eur(3930)).length).toBeGreaterThan(0);
  });

  it("on: a host that calls the platform fee 'Payment processing' gets that word", () => {
    const partnerT = (k: string, v?: Record<string, string | number>) => (k === "ledgerFeeCobuntu" ? "Payment processing" : defaultTranslate(k, v));
    render(<ManageLedger ledger={ledger} t={partnerT} mergeProcessingFees />);
    fireEvent.click(screen.getByText("Ana Neto"));
    expect((document.querySelector('[data-line="fees"]') as HTMLElement).textContent).toContain("Payment processing");
  });
});
