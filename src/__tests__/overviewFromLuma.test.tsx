/**
 * An event that also sells on Luma: the headline counts both, the line under it
 * says where each came from, and a reader without Luma's money sees none of it.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, within } from "@testing-library/react";
import { ManageOverview } from "../overview/ManageOverview";
import { defaultTranslate } from "../listings/copy";
import type { OverviewStats } from "../overview/types";

afterEach(cleanup);

const stats = (fromLuma: OverviewStats["fromLuma"]): OverviewStats => ({
  kind: "event",
  money: { net: 0, gross: 31000, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" },
  sold: 8,
  signups: 8,
  views: { total: 40, unattributed: 0 },
  weekly: [],
  listings: [],
  everPublished: true,
  fromLuma,
});

const draw = (fromLuma: OverviewStats["fromLuma"]) =>
  render(<ManageOverview stats={stats(fromLuma)} listingHref={() => "#"} t={defaultTranslate} />);

const figure = (label: string) => screen.getByText(label, { selector: "dt" }).closest("div")!;

describe("an event that also sells on Luma", () => {
  it("adds Luma to sign-ups and earnings, and says where each came from", () => {
    draw({ tickets: 14, gross: 54000, currency: "EUR" });
    expect(within(figure("Sign-ups")).getByText("22")).toBeInTheDocument();
    expect(within(figure("Sign-ups")).getByText("8 on Cobuntu, 14 on Luma")).toBeInTheDocument();
    expect(within(figure("Gross earnings")).getByText("€850.00")).toBeInTheDocument();
    expect(within(figure("Gross earnings")).getByText("€310.00 on Cobuntu, €540.00 on Luma")).toBeInTheDocument();
  });

  it("counts Luma's guests but shows none of its money when the reader may not see it", () => {
    draw({ tickets: 14, gross: null, currency: "EUR" });
    expect(within(figure("Sign-ups")).getByText("22")).toBeInTheDocument();
    expect(within(figure("Gross earnings")).getByText("€310.00")).toBeInTheDocument();
    expect(screen.queryByText(/540/)).toBeNull();
  });

  it("never adds two currencies together", () => {
    draw({ tickets: 2, gross: 9000, currency: "usd" });
    expect(within(figure("Gross earnings")).getByText("€310.00")).toBeInTheDocument();
    expect(within(figure("Gross earnings")).getByText("Plus US$90.00 on Luma")).toBeInTheDocument();
  });
});
