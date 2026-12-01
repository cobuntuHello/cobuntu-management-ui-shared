import { render, screen, within } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { OwnerCardV2 } from "../create/v2/OwnerCard";

/**
 * The who-owns-this card, in its scannable form: short label / value rows and
 * one outcome band. Two cards given the same labels have to line up, and the
 * outcome has to be readable without colour, so the tone is carried by a
 * marker AND the words.
 */

const rows = [
  { label: "Payouts", value: "Your Stripe" },
  { label: "Commission", value: "Community's rate" },
];

describe("OwnerCardV2 rows", () => {
  it("renders each label with its value", () => {
    render(<OwnerCardV2 picked={false} avatar={<i />} name="You" sub="You host it" rows={rows} />);
    expect(screen.getByText("Payouts")).toBeInTheDocument();
    expect(screen.getByText("Your Stripe")).toBeInTheDocument();
    expect(screen.getByText("Commission")).toBeInTheDocument();
    expect(screen.getByText("Community's rate")).toBeInTheDocument();
  });

  it("shows the outcome band with its tone, and the words", () => {
    const { rerender } = render(
      <OwnerCardV2 picked={false} avatar={<i />} name="Orbis" sub="The community hosts it" rows={rows}
        status={{ tone: "live", text: "Live as soon as you create it" }} />,
    );
    const live = screen.getByText("Live as soon as you create it").closest("[data-status]") as HTMLElement;
    expect(live.getAttribute("data-status")).toBe("live");

    rerender(
      <OwnerCardV2 picked={false} avatar={<i />} name="You" sub="You host it" rows={rows}
        status={{ tone: "review", text: "Leaders review it first" }} />,
    );
    const review = screen.getByText("Leaders review it first").closest("[data-status]") as HTMLElement;
    expect(review.getAttribute("data-status")).toBe("review");
  });

  it("is a radio that reports its pick", () => {
    const onSelect = vi.fn();
    render(<OwnerCardV2 picked onSelect={onSelect} avatar={<i />} name="You" sub="s" rows={rows} />);
    const card = screen.getByRole("radio");
    expect(card.getAttribute("aria-checked")).toBe("true");
    card.click();
    expect(onSelect).toHaveBeenCalledTimes(1);
  });

  it("keeps the sentence form for callers that still pass facts", () => {
    render(<OwnerCardV2 picked={false} avatar={<i />} name="You" sub="s" facts={["Payouts to your own Stripe"]} />);
    expect(within(screen.getByRole("radio")).getByText("Payouts to your own Stripe")).toBeInTheDocument();
  });
});

import { formatFeePair } from "../create/v2/ownerFees";

describe("formatFeePair", () => {
  it("joins a rate and a fixed part", () => {
    expect(formatFeePair(0.015, 25)).toBe("1.5% + €0.25");
    expect(formatFeePair(0.025, 5)).toBe("2.5% + €0.05");
  });
  it("is the rate alone when there is no fixed part, never 8.0000%", () => {
    expect(formatFeePair(0.08, 0)).toBe("8%");
  });
  it("keeps a negotiated 7.5% from reading as 8%", () => {
    expect(formatFeePair(0.075, 0)).toBe("7.5%");
  });
});
