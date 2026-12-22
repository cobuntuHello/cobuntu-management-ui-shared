/**
 * Tickets soon (backend docs/features/tickets-soon.md, board TsManageOverview):
 * an event published before its sign-up opens.
 *
 * Nobody can be going or signed up yet, so with `extras.interested` the row
 * reads Interested (the interest list) in Attending's place, Sign-ups says why
 * it is empty, and Conversion is the share of visitors who joined the list.
 * Without it (sign-up open, or a host on an older pin) nothing changes.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { defaultTranslate } from "../listings/copy";
import type { OverviewListing, OverviewStats } from "../overview/types";

afterEach(cleanup);

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);

const listing = (over: Partial<OverviewListing> = {}): OverviewListing => ({
  listingId: "l-fun", communityId: "c-fun", communityName: "Fuckup Nights Porto", communityTag: "funporto", status: "ACTIVE",
  commissionRate: null, views: 412, sold: 0, gross: 0, net: 0, ...over,
});

const closedEvent = (over: Partial<OverviewStats> = {}): OverviewStats => ({
  kind: "event",
  viewerRole: "community-leader",
  owner: { kind: "community", name: "Fuckup Nights Porto", imageUrl: null, communityId: "c-fun" },
  money: { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" },
  sold: 0,
  signups: 0,
  signupsDaily: [],
  views: { total: 412, unattributed: 0 },
  weekly: [],
  daily: [],
  listings: [listing()],
  everPublished: true,
  ...over,
});

const figure = (label: string) => screen.getByText(label, { selector: "dt" }).closest("div")!;

describe("the numbers row while sign-up has not opened", () => {
  it("shows Interested in Attending's place, with the list's size", () => {
    render(<ManageOverview stats={closedEvent()} listingHref={() => "#"} t={t} extras={{ going: 0, interested: 47 }} />);
    expect(screen.queryByText("Attending", { selector: "dt" })).toBeNull();
    expect(within(figure("Interested")).getByText("47")).toBeInTheDocument();
    expect(within(figure("Interested")).getByText("On the interest list")).toBeInTheDocument();
  });

  it("says why Sign-ups is empty", () => {
    render(<ManageOverview stats={closedEvent()} listingHref={() => "#"} t={t} extras={{ going: 0, interested: 47 }} />);
    expect(within(figure("Sign-ups")).getByText("0")).toBeInTheDocument();
    expect(within(figure("Sign-ups")).getByText("Sign-up isn't open yet")).toBeInTheDocument();
  });

  it("Conversion is the share of visitors who joined the list (47 of 412)", () => {
    render(<ManageOverview stats={closedEvent()} listingHref={() => "#"} t={t} extras={{ going: 0, interested: 47 }} />);
    expect(within(figure("Conversion")).getByText("11%")).toBeInTheDocument();
    expect(within(figure("Conversion")).getByText("of visitors joined the list")).toBeInTheDocument();
  });

  it("an empty list still reads 0, not Attending", () => {
    render(<ManageOverview stats={closedEvent()} listingHref={() => "#"} t={t} extras={{ going: 0, interested: 0 }} />);
    expect(within(figure("Interested")).getByText("0")).toBeInTheDocument();
  });

  it("with sign-up open (no `interested`), the row is as before", () => {
    render(<ManageOverview stats={closedEvent({ signups: 12 })} listingHref={() => "#"} t={t} extras={{ going: 14 }} />);
    expect(screen.queryByText("Interested", { selector: "dt" })).toBeNull();
    expect(within(figure("Attending")).getByText("14")).toBeInTheDocument();
    expect(within(figure("Conversion")).getByText("of visitors signed up")).toBeInTheDocument();
  });

  it("a product ignores it", () => {
    render(<ManageOverview stats={closedEvent({ kind: "product" as OverviewStats["kind"] })} listingHref={() => "#"} t={t} extras={{ interested: 47 }} />);
    expect(screen.queryByText("Interested", { selector: "dt" })).toBeNull();
  });
});
