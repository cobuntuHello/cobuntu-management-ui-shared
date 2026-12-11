/**
 * "List it here" on the Communities tab (manage/ListHere.tsx).
 *
 * What it pins: the tab offers the community you are on and nothing else;
 * which card or row shows follows that community's listing; after asking the
 * whole row opens Manage listing; the listing steps are the wizard's own
 * (nothing preselected, Request listing off until a pick, a free item skips
 * the comparison, someone who runs the listings lists it with no package);
 * and conversion is a share of views, a dash when nobody viewed it.
 */
import * as React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import {
  ListHereCard,
  ListHereStatusRow,
  ListHereFlow,
  hereStateOf,
  conversionOf,
  formatConversion,
  type ListHereTransport,
  type HereListing,
} from "../manage/ListHere";
import { memberFeeFor } from "../lib/memberFee";

const FSC = { tag: "fsc", name: "Finance Social Club", iconUrl: null };
const listing = (over: Partial<HereListing>): HereListing => ({
  listingId: "l1", status: "PENDING", approvedAt: null, requestedAt: "2026-12-11T10:00:00Z",
  packageName: "Package B", commissionRate: 15, ...over,
});

describe("hereStateOf", () => {
  it("asks when there is no listing, or the host withdrew it", () => {
    expect(hereStateOf(null)).toBe("ask");
    expect(hereStateOf(listing({ status: "CANCELLED" }))).toBe("ask");
  });
  it("waits while the leaders review it", () => {
    expect(hereStateOf(listing({ status: "PENDING" }))).toBe("waiting");
  });
  it("reads a revoked listing as their no, approved before or not", () => {
    expect(hereStateOf(listing({ status: "REVOKED" }))).toBe("declined");
    expect(hereStateOf(listing({ status: "REVOKED", approvedAt: "2026-12-01T00:00:00Z" }))).toBe("declined");
  });
  it("shows nothing extra once it sells there", () => {
    expect(hereStateOf(listing({ status: "ACTIVE" }))).toBe("listed");
    expect(hereStateOf(listing({ status: "PAUSED" }))).toBe("listed");
  });
});

describe("conversion", () => {
  it("is what was taken over what was viewed", () => {
    expect(conversionOf(18, 212)).toBeCloseTo(0.0849, 3);
    expect(formatConversion(conversionOf(18, 212), "en")).toBe("8.5%");
    expect(formatConversion(conversionOf(66, 460), "en")).toBe("14.3%");
  });
  it("is a dash when nobody viewed it or the count is unknown", () => {
    expect(conversionOf(3, 0)).toBeNull();
    expect(conversionOf(undefined, 40)).toBeNull();
    expect(formatConversion(null)).toBe("—");
  });
});

describe("ListHereCard", () => {
  it("asks the leaders when you don't run the community's listings", () => {
    const onOpen = vi.fn();
    render(<ListHereCard community={FSC} canSelfList={false} onOpen={onOpen} />);
    expect(screen.getByText("Not sold in Finance Social Club yet")).toBeTruthy();
    expect(screen.getByText("Pick a package and ask. Its leaders review it.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Ask to list it here/ }));
    expect(onOpen).toHaveBeenCalledTimes(1);
  });
  it("lists it straight away when you run them", () => {
    render(<ListHereCard community={FSC} canSelfList onOpen={() => {}} />);
    expect(screen.getByText("List it in Finance Social Club")).toBeTruthy();
    expect(screen.getByRole("button", { name: /List it here/ })).toBeTruthy();
    expect(screen.getByTestId("list-here-card").getAttribute("data-mode")).toBe("instant");
  });
});

describe("ListHereStatusRow", () => {
  it("is one link to Manage listing while waiting, with the package and rate", () => {
    const onNavigate = vi.fn();
    render(<ListHereStatusRow state="waiting" community={FSC} listing={listing({})} href="/events/x/manage/listing/l1" onNavigate={onNavigate} locale="en-GB" />);
    expect(screen.getByText("Waiting for Finance Social Club")).toBeTruthy();
    expect(screen.getByText(/You asked on 11 Dec 2026, on Package B at 15%/)).toBeTruthy();
    const link = screen.getByRole("link");
    expect(link.getAttribute("href")).toBe("/events/x/manage/listing/l1");
    expect(link.textContent).toContain("Manage listing");
    expect(screen.queryByRole("button")).toBeNull();
    fireEvent.click(link);
    expect(onNavigate).toHaveBeenCalledWith("/events/x/manage/listing/l1");
  });
  it("says they said no and still opens the listing", () => {
    render(<ListHereStatusRow state="declined" community={FSC} listing={listing({ status: "REVOKED" })} href="/l/1" />);
    expect(screen.getByText("Finance Social Club said no")).toBeTruthy();
    expect(screen.getByText("Their reason and the conversation are in the listing.")).toBeTruthy();
    expect(screen.getByRole("link").textContent).toContain("Manage listing");
  });
  it("opens nothing when the listing page is unknown", () => {
    render(<ListHereStatusRow state="waiting" community={FSC} listing={listing({ packageName: null })} href={null} locale="en-GB" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByText(/You asked on 11 Dec 2026\. Its leaders answer/)).toBeTruthy();
  });
});

const PACKS = [
  { id: "a", name: "Package A", rate: 10, description: "Listed" },
  { id: "b", name: "Package B", rate: 15, description: "Listed\nNewsletter" },
];
const paid = [{ id: "t1", name: "General", priceMinor: 2000, currency: "EUR" }];
const free = [{ id: "t1", name: "General", priceMinor: 0, currency: "EUR" }];

function transport(over: Partial<ListHereTransport> = {}): ListHereTransport {
  return {
    packages: vi.fn().mockResolvedValue(PACKS),
    categories: vi.fn().mockResolvedValue([]),
    request: vi.fn().mockResolvedValue({ ok: true, listingId: "new-1" }),
    selfList: vi.fn().mockResolvedValue({ ok: true, listingId: "new-2" }),
    ...over,
  };
}

function flow(tr: ListHereTransport, over: Partial<React.ComponentProps<typeof ListHereFlow>> = {}) {
  const props = {
    kind: "event" as const,
    itemName: "Morning Markets Club",
    community: FSC,
    canSelfList: false,
    transport: tr,
    tiers: paid,
    fee: memberFeeFor("EUR", { premium: false }),
    viewUrl: "https://app.example/events/mmc",
    listingHref: (id: string) => `/events/mmc/manage/listing/${id}`,
    onNavigate: vi.fn(),
    onClose: vi.fn(),
    onListed: vi.fn(),
    ...over,
  };
  render(<ListHereFlow {...props} />);
  return props;
}

const requestButton = () => screen.getByRole("button", { name: "Request listing" }) as HTMLButtonElement;

describe("ListHereFlow", () => {
  it("compares the packages with nothing picked, and asks only after a pick", async () => {
    const tr = transport();
    const p = flow(tr);
    await screen.findByText("Choose a package");
    expect(requestButton().disabled).toBe(true);
    const choose = await screen.findAllByRole("radio");
    expect(choose.every((r) => r.getAttribute("aria-checked") !== "true")).toBe(true);
    fireEvent.click(screen.getAllByRole("button", { name: "Choose" })[1]);
    await waitFor(() => expect(requestButton().disabled).toBe(false));
    await act(async () => { fireEvent.click(requestButton()); });
    expect(tr.request).toHaveBeenCalledWith({ packageId: "b", categoryId: null });
    expect(p.onListed).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("list-here-flow").getAttribute("data-at")).toBe("sent");
    expect(screen.getByText("Request sent")).toBeTruthy();
  });

  it("skips the comparison for a free item and asks with no package", async () => {
    const tr = transport();
    flow(tr, { tiers: free });
    await screen.findByText("Ask Finance Social Club to sell it");
    expect(screen.queryByText("Compare packages")).toBeNull();
    await waitFor(() => expect(requestButton().disabled).toBe(false));
    await act(async () => { fireEvent.click(requestButton()); });
    expect(tr.request).toHaveBeenCalledWith({ packageId: null, categoryId: null });
  });

  it("lists it straight away, with no package, for someone who runs the listings", async () => {
    const tr = transport();
    flow(tr, { canSelfList: true });
    expect(tr.packages).not.toHaveBeenCalled();
    const go = await screen.findByRole("button", { name: "List it here" });
    await act(async () => { fireEvent.click(go); });
    expect(tr.selfList).toHaveBeenCalledWith({ categoryId: null });
    expect(screen.getByTestId("list-here-flow").getAttribute("data-at")).toBe("live");
  });

  it("keeps the steps open and says so when the server refuses", async () => {
    const tr = transport({ request: vi.fn().mockResolvedValue({ ok: false, message: "This event has already happened" }) });
    const p = flow(tr, { tiers: free });
    await waitFor(() => expect(requestButton().disabled).toBe(false));
    await act(async () => { fireEvent.click(requestButton()); });
    expect(screen.getByRole("alert").textContent).toContain("This event has already happened");
    expect(p.onListed).not.toHaveBeenCalled();
    expect(screen.getByTestId("list-here-flow").getAttribute("data-at")).toBe("pick");
  });

  it("closes from the header and with Escape", async () => {
    const p = flow(transport());
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.keyDown(window, { key: "Escape" });
    expect(p.onClose).toHaveBeenCalledTimes(2);
  });
});
