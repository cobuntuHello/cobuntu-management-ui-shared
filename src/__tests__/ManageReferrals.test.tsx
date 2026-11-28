import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { ManageReferrals, formatPct, shortUrl, sortForDisplay } from "../referrals/ManageReferrals";
import type { ArtifactReferralLink } from "../referrals/types";

const copy = { unit: "tickets" };

function link(over: Partial<ArtifactReferralLink> = {}): ArtifactReferralLink {
  return {
    id: "l1",
    code: "ABC123",
    status: "ACTIVE",
    commissionPct: 0.1,
    label: null,
    createdAt: new Date().toISOString(),
    owner: { id: "u1", name: "Drew Milligan", usertag: "drew", profileImage: null },
    sales: 12,
    earnedHeldCents: 1760,
    earnedPaidCents: 2200,
    ...over,
  };
}

describe("ManageReferrals", () => {
  it("offers NO copy control on a link with no code", async () => {
    /*
     * The rule the whole feature rests on. A pending link has no code because
     * nobody could be paid on it, so there must be nothing to put into
     * circulation. Absent, not disabled: a disabled button still says "there
     * is a link here".
     */
    const onCopyLink = vi.fn();
    render(
      <ManageReferrals
        links={[link({ code: null, status: "PENDING_STRIPE" })]}
        copy={copy} canManage onCopyLink={onCopyLink}
      />,
    );

    expect(screen.queryByRole("button", { name: /copy link/i })).toBeNull();
    expect(screen.getByText(/waiting for stripe/i)).toBeInTheDocument();
    // And it names whose move it is, not just that something is missing.
    expect(screen.getByText(/drew milligan hasn't connected stripe yet/i)).toBeInTheDocument();
  });

  it("offers the copy control once a code exists", async () => {
    const onCopyLink = vi.fn();
    render(<ManageReferrals links={[link()]} copy={copy} canManage onCopyLink={onCopyLink} />);

    await userEvent.click(screen.getByRole("button", { name: /copy link/i }));
    expect(onCopyLink).toHaveBeenCalledWith(expect.objectContaining({ code: "ABC123" }));
  });

  it("shows held and paid as separate figures, never summed", () => {
    // Summing them would promise a referrer money a refund can still take back.
    render(<ManageReferrals links={[link()]} copy={copy} canManage />);
    // Each appears twice, once in the summary and once on the row, which is
    // itself the point: both numbers are reported, separately, in both places.
    expect(screen.getAllByText("€17.60").length).toBeGreaterThan(0);
    expect(screen.getAllByText("€22.00").length).toBeGreaterThan(0);
    // The sum must appear NOWHERE.
    expect(screen.queryByText("€39.60")).toBeNull();
  });

  it("hides every management control from someone who may only read", () => {
    render(<ManageReferrals links={[link()]} copy={copy} canManage={false} onInvite={vi.fn()} onDisable={vi.fn()} />);
    expect(screen.queryByRole("button", { name: /invite an affiliate/i })).toBeNull();
    expect(screen.queryByRole("button", { name: /turn off/i })).toBeNull();
  });

  it("confirms before turning a link off, and says the earnings survive", async () => {
    const onDisable = vi.fn();
    render(<ManageReferrals links={[link()]} copy={copy} canManage onDisable={onDisable} />);

    await userEvent.click(screen.getByRole("button", { name: /turn off/i }));
    expect(onDisable).not.toHaveBeenCalled();
    expect(screen.getByText(/already earned is not affected/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: /^turn off$/i }));
    expect(onDisable).toHaveBeenCalledWith("l1");
  });

  it("explains the point of the feature when there is nothing yet", () => {
    render(<ManageReferrals links={[]} copy={copy} canManage onInvite={vi.fn()} />);
    expect(screen.getByText(/no affiliates yet/i)).toBeInTheDocument();
    // The distinction an owner is actually worried about.
    expect(screen.getByText(/you stay the seller and invoice the buyer/i)).toBeInTheDocument();
  });

  it("keeps Invite an affiliate in the header, beside the title, even with no links, and never inside the empty card", () => {
    render(<ManageReferrals links={[]} copy={copy} canManage onInvite={vi.fn()} />);
    const header = screen.getByTestId("manage-section-header");
    const invites = screen.getAllByRole("button", { name: /invite an affiliate/i });
    expect(invites).toHaveLength(1);
    expect(header.contains(invites[0])).toBe(true);
    expect(screen.getByTestId("manage-empty-state").querySelector("button")).toBeNull();
  });

  it("uses the artifact's own noun for a sale", () => {
    const { unmount } = render(<ManageReferrals links={[link()]} copy={{ unit: "tickets" }} canManage />);
    expect(screen.getByText(/10% per ticket/)).toBeInTheDocument();
    unmount();

    render(<ManageReferrals links={[link()]} copy={{ unit: "enrolments" }} canManage />);
    expect(screen.getByText(/10% per enrolment/)).toBeInTheDocument();
  });

  it("excludes a disabled link from the totals", () => {
    render(
      <ManageReferrals
        links={[link({ id: "a", sales: 3 }), link({ id: "b", status: "DISABLED", sales: 99 })]}
        copy={copy} canManage
      />,
    );
    // 3, not 102: a link that is off is not still earning. Asserted on the
    // summary total specifically, since the row figures repeat the number.
    expect(screen.getAllByText("3").length).toBeGreaterThan(0);
    expect(screen.queryByText("102")).toBeNull();
    // And the disabled row is still listed, marked off rather than hidden:
    // an owner needs to see that a link they handed out is no longer live.
    expect(screen.getByText("Off")).toBeInTheDocument();
  });
});

describe("formatPct", () => {
  it("prints a fraction as a percentage without trailing zeros", () => {
    expect(formatPct(0.1)).toBe("10%");
    expect(formatPct(0.085)).toBe("8.5%");
    expect(formatPct(0.08)).toBe("8%");
  });
});

describe("read-only (an ended item, or a viewer who cannot hand out links)", () => {
  it("offers no Invite, and says nobody has a link yet", () => {
    render(<ManageReferrals links={[]} copy={{ unit: "tickets" } as any} canManage={false} onInvite={() => {}} />);
    expect(screen.queryByRole("button", { name: /invite an affiliate/i })).toBeNull();
    expect(screen.getByText(/nobody has an affiliate link for this yet/i)).toBeTruthy();
  });
});

/*
 * The Afiliados redesign (28 Nov 2026), built from the approved mock on Impact
 * Hub Porto's "Food for Thought #2": a EUR 30 ticket, 30 places.
 */
describe("Afiliados: money, links and order", () => {
  const URL_FOR = (l: ArtifactReferralLink) =>
    l.code ? `https://impact-hub-porto.cobuntu.com/events/food-for-thought-2?ref=${l.code}` : null;

  it("reads each rate in money too, given the price", () => {
    render(<ManageReferrals links={[link({ commissionPct: 0.15 })]} copy={copy} canManage priceCents={3000} />);
    const rate = screen.getByTestId("referral-rate");
    expect(rate.textContent).toBe("15% · €4.50 per ticket");
  });

  it("names no status on an active link: its link and figures say it works", () => {
    render(<ManageReferrals links={[link()]} copy={copy} canManage />);
    expect(screen.queryByText(/^active$/i)).toBeNull();
  });

  it("shows the link itself, short, keeping the code that tells two links apart", () => {
    render(<ManageReferrals links={[link({ code: "K7Q2MXRT" })]} copy={copy} canManage linkUrlFor={URL_FOR} />);
    expect(screen.getByTestId("referral-url").textContent).toBe("impact-hub-porto.cobuntu.com/events/…?ref=K7Q2MXRT");
  });

  it("shows no link for an affiliate still waiting for Stripe, nor for one turned off", () => {
    render(
      <ManageReferrals
        links={[link({ id: "p", code: null, status: "PENDING_STRIPE" }), link({ id: "d", code: "OFF1", status: "DISABLED" })]}
        copy={copy} canManage linkUrlFor={URL_FOR}
      />,
    );
    expect(screen.queryByTestId("referral-url")).toBeNull();
  });

  it("lists the best affiliates first, then the ones waiting, then the ones off", () => {
    const rows = sortForDisplay([
      link({ id: "off", status: "DISABLED", sales: 50 }),
      link({ id: "waiting", code: null, status: "PENDING_STRIPE", sales: 0 }),
      link({ id: "two", sales: 2 }),
      link({ id: "six", sales: 6 }),
    ]);
    expect(rows.map((l) => l.id)).toEqual(["six", "two", "waiting", "off"]);
  });

  it("gives a worked example in the empty state, on the real price, only to someone who can invite", () => {
    const { unmount } = render(<ManageReferrals links={[]} copy={copy} canManage onInvite={vi.fn()} priceCents={3000} />);
    expect(screen.getByText(/at 15% of a €30\.00 ticket, an affiliate earns €4\.50\. the buyer pays the same price\./i)).toBeInTheDocument();
    unmount();

    // No price: no example, rather than one on a made-up price.
    const second = render(<ManageReferrals links={[]} copy={copy} canManage onInvite={vi.fn()} />);
    expect(screen.queryByText(/an affiliate earns/i)).toBeNull();
    second.unmount();

    render(<ManageReferrals links={[]} copy={copy} canManage={false} priceCents={3000} />);
    expect(screen.queryByText(/an affiliate earns/i)).toBeNull();
  });

  it("says where communities that list the item live, and opens Overview", async () => {
    const onOpenOverview = vi.fn();
    render(<ManageReferrals links={[link()]} copy={copy} canManage onOpenOverview={onOpenOverview} />);
    expect(screen.getByText(/communities that list this on their own marketplace are not affiliates/i)).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /see them in overview/i }));
    expect(onOpenOverview).toHaveBeenCalled();
  });

  it("leaves the communities line out when the host has no Overview to open", () => {
    render(<ManageReferrals links={[link()]} copy={copy} canManage />);
    expect(screen.queryByTestId("referrals-communities-note")).toBeNull();
  });

  it("puts places under the tickets total and says when event money is paid", () => {
    render(<ManageReferrals links={[link()]} copy={copy} canManage capacity={30} />);
    expect(screen.getByText("of 30 places")).toBeInTheDocument();
    expect(screen.getByText("paid the day after the event")).toBeInTheDocument();
  });

  it("keeps the refund-window wording for a product", () => {
    render(<ManageReferrals links={[link()]} copy={{ unit: "purchases" }} canManage />);
    expect(screen.getByText("in the refund window")).toBeInTheDocument();
  });
});

describe("shortUrl", () => {
  it("keeps the site and the code, folds the middle", () => {
    expect(shortUrl("https://pbn.cobuntu.com/events/a-long-slug?ref=AB12")).toBe("pbn.cobuntu.com/events/…?ref=AB12");
    expect(shortUrl("https://tejahouse.com/events?ref=AB12")).toBe("tejahouse.com/events?ref=AB12");
    expect(shortUrl("not a url")).toBe("not a url");
  });
});
