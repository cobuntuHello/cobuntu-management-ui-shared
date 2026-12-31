/**
 * Stable style hooks for partner sites that restyle the app's own panels.
 *
 * A partner stylesheet used to find a card by `[class*="rounded-2xl"]` and a
 * window by its icon, which breaks on any class change. These attributes are
 * the contract instead: `data-emui="card"` on a card, `data-variant` on a
 * button (primary = the filled brand button, danger = a red destructive
 * button, quiet = the others),
 * `data-window="donations"` and `data-editor-frame`. Attributes only: nothing
 * here changes how the Cobuntu apps look.
 *
 * Plus the section header's actions on a phone: capped at the row's width so
 * they wrap instead of pushing the page wider than the screen.
 */
import * as React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { ManageSectionHeader } from "../ui/ManageSectionHeader";
import { descriptionBox, loadDescriptionEditor } from "../testing/descriptionEditor";
import { DonationsField, type DonationDraft } from "../donations";
import { MarkdownEditor } from "../editor/MarkdownEditor";
import { ManageOverview } from "../overview/ManageOverview";
import { ManageLedger } from "../ledger/ManageLedger";
import { ManageReferrals } from "../referrals/ManageReferrals";
import { InviteReferrerModal } from "../referrals/InviteReferrerModal";
import { defaultTranslate } from "../listings/copy";
import type { OverviewStats } from "../overview/types";
import type { ItemLedger } from "../ledger/types";
import type { ArtifactReferralLink } from "../referrals/types";

afterEach(cleanup);

describe("ManageSectionHeader actions", () => {
  it("keep their width when they fit and cap at the row's width on a phone, wrapping inside", () => {
    render(<ManageSectionHeader title="Ledger" actions={<button type="button">Export</button>} />);
    const actions = screen.getByRole("button", { name: "Export" }).parentElement!;
    for (const c of ["min-w-0", "max-w-full", "shrink-0", "flex-wrap"]) expect(actions.className.split(/\s+/)).toContain(c);
    // The row itself still wraps, so the actions drop under the text when they must.
    expect(screen.getByTestId("manage-section-header").className).toMatch(/\bflex-wrap\b/);
  });
});

describe("the donations window", () => {
  const TestShell = ({ children }: { onClose: () => void; width?: string; children: React.ReactNode }) => <div data-testid="shell">{children}</div>;
  const draft: DonationDraft = { enabled: false, mode: "fixed", amounts: [""], minAmount: "", label: "", currency: "EUR" } as DonationDraft;

  it("marks its content root and its footer buttons, without adding a box", async () => {
    const user = userEvent.setup();
    render(<DonationsField donation={draft} onUpdate={vi.fn()} defaultCurrency="EUR" symbolFor={() => "€"} tierNoun="variant" modalShell={TestShell} />);
    await user.click(screen.getByTestId("donations-row"));
    const root = document.querySelector('[data-window="donations"]') as HTMLElement;
    expect(root).not.toBeNull();
    expect(root.style.display).toBe("contents");
    expect(screen.getByTestId("shell").firstElementChild).toBe(root);
    expect(screen.getByRole("button", { name: "Save" }).getAttribute("data-variant")).toBe("primary");
    expect(screen.getByRole("button", { name: "Cancel" }).getAttribute("data-variant")).toBe("secondary");
  });
});

describe("the description editor", () => {
  it("marks the frame that reads as the field", async () => {
    await loadDescriptionEditor();
    const { container } = render(<MarkdownEditor value="Hello" onChange={() => {}} />);
    const frame = container.querySelector("[data-editor-frame]") as HTMLElement;
    expect(frame).not.toBeNull();
    expect(descriptionBox(frame)).toHaveTextContent("Hello");
  });
});

describe("Overview", () => {
  const stats = {
    kind: "event", viewerRole: "community-leader", ownership: "community",
    owner: { kind: "community", name: "TEJÁ House", imageUrl: null, communityId: "c" },
    destination: { scope: "community", connected: true, payoutsEnabled: true, bankBrand: null, last4: null, country: "PT", currency: "eur" },
    money: { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR", breakdown: { vat: 0, stripe: 0, cobuntu: 0, community: 0, net: 0 } },
    sold: 0, views: { total: 0, unattributed: 0 }, weekly: [], daily: [], listings: [], everPublished: false,
  } as unknown as OverviewStats;

  it("cards and buttons carry their hooks", () => {
    render(
      <ManageOverview stats={stats} listingHref={() => "#"} t={defaultTranslate} locale="en-GB" extras={{ going: 0 }}
        onPublish={() => {}} onSelfList={() => {}} onShare={() => {}}
        requestOn={{ name: "TEJÁ House", onRequest: () => {} }} />,
    );
    const cards = Array.from(document.querySelectorAll('[data-emui="card"]'));
    // Next step, the figures, the sales chart, the payouts card, the request card.
    expect(cards.length).toBeGreaterThanOrEqual(5);
    expect(screen.getByTestId("overview-payouts").getAttribute("data-emui")).toBe("card");
    expect(screen.getAllByTestId("overview-kpi")[0]!.closest("dl")!.getAttribute("data-emui")).toBe("card");
    const variants = (name: string) => screen.getByRole("button", { name }).getAttribute("data-variant");
    expect(variants(defaultTranslate("overviewPublishNow"))).toBe("primary");
    expect(variants(defaultTranslate("overviewSellItMyself"))).toBe("quiet");
    expect(variants(defaultTranslate("overviewListItHere", { community: "TEJÁ House" }))).toBe("primary");
    expect(document.querySelector(".cw2-sales-share")!.getAttribute("data-variant")).toBe("quiet");
  });
});

describe("Ledger", () => {
  const ledger = {
    kind: "product", currency: "EUR",
    movements: [{ key: "sale:s1", kind: "sale", at: "2026-08-12T10:00:00.000Z", currency: "EUR", sign: 1, gross: 4500, communityCut: 0, sellerNet: 3930, status: "ESCROW", vat: 0, stripeFee: 40, cobuntuFee: 170, communityFee: 0, buyerName: "Ana Neto" }],
  } as unknown as ItemLedger;

  it("tiles, the table and the breakdown are cards; the filters and the drawer's buttons are quiet", () => {
    render(<ManageLedger ledger={ledger} t={defaultTranslate} onRefund={async () => ({ ok: true })} />);
    // Three summary tiles and the table.
    expect(document.querySelectorAll('[data-emui="card"]').length).toBe(4);
    expect(screen.getByRole("button", { name: defaultTranslate("ledgerFilterAll") }).getAttribute("data-variant")).toBe("quiet");
    fireEvent.click(screen.getByText("Ana Neto"));
    expect(document.querySelectorAll('[data-emui="card"]').length).toBe(5);
    // Refunding is destructive: the way in and the confirm are danger; Cancel stays quiet.
    const refund = screen.getByRole("button", { name: defaultTranslate("ledgerRefundAction") });
    expect(refund.getAttribute("data-variant")).toBe("danger");
    fireEvent.click(refund);
    fireEvent.change(screen.getByPlaceholderText(defaultTranslate("ledgerRefundReasonPlaceholder")), { target: { value: "Cancelled" } });
    expect(screen.getByRole("button", { name: defaultTranslate("ledgerRefundConfirm") }).getAttribute("data-variant")).toBe("danger");
    expect(screen.getByRole("button", { name: defaultTranslate("ledgerRefundCancel") }).getAttribute("data-variant")).toBe("quiet");
  });
});

describe("Affiliates", () => {
  const link = (over: Partial<ArtifactReferralLink> = {}): ArtifactReferralLink => ({
    id: "l1", code: "ABC123", status: "ACTIVE", commissionPct: 0.1, label: null, createdAt: new Date().toISOString(),
    owner: { id: "u1", name: "Drew Milligan", usertag: "drew", profileImage: null },
    sales: 12, earnedHeldCents: 1760, earnedPaidCents: 2200, ...over,
  });

  it("the invite is primary, row actions are quiet, the figures and the list are cards", () => {
    render(<ManageReferrals links={[link()]} copy={{ unit: "tickets" }} canManage onInvite={() => {}} onCopyLink={() => {}} onDisable={() => {}} />);
    expect(screen.getByRole("button", { name: "Invite an affiliate" }).getAttribute("data-variant")).toBe("primary");
    expect(screen.getByRole("button", { name: /Copy link/ }).getAttribute("data-variant")).toBe("quiet");
    // Four figures and the list.
    expect(document.querySelectorAll('[data-emui="card"]').length).toBe(5);
    for (const b of screen.getAllByRole("button")) expect(b.getAttribute("data-variant")).toMatch(/^(primary|quiet)$/);
  });

  it("turning a link off: the red confirm is danger, Keep stays quiet", () => {
    render(<ManageReferrals links={[link()]} copy={{ unit: "tickets" }} canManage onDisable={() => {}} />);
    const ask = screen.getByRole("button", { name: "Turn off" });
    expect(ask.getAttribute("data-variant")).toBe("quiet");
    fireEvent.click(ask);
    expect(screen.getByRole("button", { name: "Turn off" }).getAttribute("data-variant")).toBe("danger");
    expect(screen.getByRole("button", { name: "Keep" }).getAttribute("data-variant")).toBe("quiet");
  });

  it("the invite window: Send invite is primary, everything else quiet", () => {
    render(
      <InviteReferrerModal isOpen onClose={() => {}} apiBaseUrl="https://api.test" authHeaders={() => ({})} communityTag="teja" unit="tickets" onInvite={async () => {}} />,
    );
    const send = Array.from(document.querySelectorAll("button")).filter((b) => b.textContent === "Send invite");
    expect(send.length).toBeGreaterThan(0);
    for (const b of send) expect(b.getAttribute("data-variant")).toBe("primary");
    const pick = Array.from(document.querySelectorAll("button")).filter((b) => b.textContent === "10%");
    expect(pick.length).toBeGreaterThan(0);
    for (const b of pick) expect(b.getAttribute("data-variant")).toBe("quiet");
  });
});
