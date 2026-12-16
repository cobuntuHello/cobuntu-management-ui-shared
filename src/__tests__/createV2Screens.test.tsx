import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PackageStep, canRequest } from "../create/v2/PackageStep";
import { AccessSummaryCard } from "../create/v2/AccessSummaryCard";
import { CreatedStep, LiveStep, RequestSentStep } from "../create/v2/AfterCreate";
import { CreateTracker } from "../create/v2/CreateTracker";
import { memberFeeFor } from "../lib/memberFee";

const packages = [
  { id: "self", name: "Self-run", rate: 8, description: "Your event, your logistics.\nWe list it on the calendar." },
  { id: "co", name: "Co-run", rate: 15, description: "We help you run it." },
];
const tiers = [
  { id: "wine", name: "Dinner, wine included", priceMinor: 6500, currency: "EUR" },
  { id: "nowine", name: "Dinner, without wine", priceMinor: 5000, currency: "EUR" },
];

describe("PackageStep (creation wizard v2, step 5)", () => {
  it("opens with nothing picked: no Selected, the split stays hidden behind a prompt", () => {
    render(<PackageStep kind="event" itemName="Long Table Dinner" communityName="Cobuntu" packages={packages} tiers={tiers} value={null} onChange={vi.fn()} fee={memberFeeFor("EUR")} />);
    expect(screen.queryByText("Selected")).toBeNull();
    expect(screen.getAllByText("Choose")).toHaveLength(2);
    expect(screen.getByText(/Choose a package to see where each €65.00 ticket goes/)).toBeTruthy();
  });

  it("shows every package's description in full, line breaks kept", () => {
    render(<PackageStep kind="event" itemName="x" communityName="Cobuntu" packages={packages} tiers={tiers} value={null} onChange={vi.fn()} fee={memberFeeFor("EUR")} />);
    expect(screen.getByText(/Your event, your logistics\.\s+We list it on the calendar\./)).toBeTruthy();
  });

  it("a pick is the host's: Choose calls onChange with that package", () => {
    const onChange = vi.fn();
    render(<PackageStep kind="event" itemName="x" communityName="Cobuntu" packages={packages} tiers={tiers} value={null} onChange={onChange} fee={memberFeeFor("EUR")} />);
    fireEvent.click(screen.getAllByText("Choose")[1]!);
    expect(onChange).toHaveBeenCalledWith("co");
  });

  it("once picked, shows where each sale goes with that package", () => {
    render(<PackageStep kind="event" itemName="x" communityName="Cobuntu" packages={packages} tiers={tiers} value="self" onChange={vi.fn()} fee={memberFeeFor("EUR")} />);
    expect(screen.getByText("Selected")).toBeTruthy();
    expect(screen.getByText("Where each sale goes, with Self-run")).toBeTruthy();
    expect(screen.getByText("−€5.20")).toBeTruthy();
  });

  it("Request listing waits for an active pick of a package still on offer", () => {
    expect(canRequest(null, packages)).toBe(false);
    expect(canRequest("gone", packages)).toBe(false);
    expect(canRequest("co", packages)).toBe(true);
  });

  it("offers Premium only to a seller who is not on it", () => {
    const { rerender } = render(<PackageStep kind="event" itemName="x" communityName="C" packages={packages} tiers={tiers} value={null} onChange={vi.fn()} fee={memberFeeFor("EUR")} onSeePremium={vi.fn()} />);
    expect(screen.getByText("See Premium")).toBeTruthy();
    // The one Cobuntu-branded block: its own label and the fee line, no seller take-home total.
    expect(screen.getByText("Cobuntu Premium")).toBeTruthy();
    expect(screen.getByTestId("premium-upsell").textContent).toContain("No Cobuntu fee on your sales.");
    rerender(<PackageStep kind="event" itemName="x" communityName="C" packages={packages} tiers={tiers} value={null} onChange={vi.fn()} fee={memberFeeFor("EUR", { premium: true })} onSeePremium={vi.fn()} />);
    expect(screen.queryByText("See Premium")).toBeNull();
  });
});

describe("AccessSummaryCard (What this adds up to)", () => {
  it("open to everyone: both groups can come", () => {
    render(<AccessSummaryCard kind="event" see="everyone" act="anyone" />);
    expect(screen.getByText("Open to everyone")).toBeTruthy();
    expect(screen.getAllByText("Can come")).toHaveLength(2);
  });

  it("members register: everyone else stops at Registers, with the reason", () => {
    render(<AccessSummaryCard kind="event" see="everyone" act="members" />);
    expect(screen.getByText("Anyone can see it, only members can register")).toBeTruthy();
    expect(screen.getByText("Can't come")).toBeTruthy();
    expect(screen.getByText("Members only")).toBeTruthy();
  });

  it("speaks the product's verb", () => {
    render(<AccessSummaryCard kind="product" see="everyone" act="anyone" />);
    expect(screen.getByText("Anyone can find it, open it and buy it.")).toBeTruthy();
    expect(screen.getAllByText("Can buy")).toHaveLength(2);
  });
});

describe("after create", () => {
  it("created says created, not live, and offers no link or share", () => {
    render(<CreatedStep kind="event" name="Long Table Dinner" preview={<div>preview</div>} onViewPage={vi.fn()} onManage={vi.fn()} />);
    expect(screen.getByText("Congratulations, it's created")).toBeTruthy();
    expect(screen.getByText("Only you can see it until it is listed")).toBeTruthy();
    expect(screen.queryByText("Share")).toBeNull();
    expect(screen.queryByText("Copy")).toBeNull();
    expect(screen.getByText("Manage event")).toBeTruthy();
  });

  it("live (the community's own) has the link, Share and Manage", () => {
    render(<LiveStep kind="event" name="Dinner" communityName="Cobuntu" preview={<div />} link="https://x.co/e/dinner" onViewPage={vi.fn()} onManage={vi.fn()} onShare={vi.fn()} />);
    expect(screen.getByText("Congratulations, it's live")).toBeTruthy();
    expect(screen.getByText("Copy")).toBeTruthy();
    expect(screen.getByText("Share")).toBeTruthy();
  });

  it("request sent: package, tracker at review, Manage and Manage listing", () => {
    const onManageListing = vi.fn();
    render(<RequestSentStep kind="event" name="Dinner" communityName="Cobuntu" packageName="Self-run" packageRate={8} packageSub="Dinner · Sat, 13 Dec" onManage={vi.fn()} onManageListing={onManageListing} />);
    expect(screen.getByText("Self-run package")).toBeTruthy();
    expect(screen.getByText("Leaders review it").closest("li")?.getAttribute("aria-current")).toBe("step");
    fireEvent.click(screen.getByText("Manage listing"));
    expect(onManageListing).toHaveBeenCalled();
  });

  it("the tracker names the right place to go live", () => {
    render(<CreateTracker kind="product" position={{ at: 1, listIt: "now" }} />);
    expect(screen.getByText("Live on the marketplace")).toBeTruthy();
    expect(screen.getByText("Now: pick a package")).toBeTruthy();
  });
});
