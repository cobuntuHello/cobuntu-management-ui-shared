/**
 * The Affiliates tab prints money in the READER's locale (28 Nov 2026).
 *
 * formatMoney defaults to en-GB, so a Portuguese host read "€30.00" and
 * "€4.50" inside an otherwise Portuguese tab. The locale comes from the host's
 * copy (`shared.managementUi.locale`); anything that is not a language tag,
 * such as a host answering with the key itself, falls back to en-GB.
 */
import * as React from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { ManagementCopyProvider } from "../i18n";
import { createSharedTranslator } from "../i18n/core";
import { MANAGEMENT_UI_MESSAGES_EN } from "../i18n/messages.en";
import { ManageReferrals } from "../referrals/ManageReferrals";
import { InviteReferrerModal } from "../referrals/InviteReferrerModal";
import { safeLocale } from "../referrals/money";

vi.mock("../lib/searchPeople", async () => {
  const actual = await vi.importActual<typeof import("../lib/searchPeople")>("../lib/searchPeople");
  return { ...actual, searchPeople: vi.fn(async () => []) };
});

/** The package English with only the locale swapped, as a Portuguese host would answer. */
function hostWith(locale: string) {
  const en = createSharedTranslator(MANAGEMENT_UI_MESSAGES_EN);
  return (key: string, values?: Record<string, unknown>) => (key === "shared.managementUi.locale" ? locale : en(key, values as any));
}

describe("safeLocale", () => {
  it("keeps a real language tag", () => {
    expect(safeLocale("pt-PT")).toBe("pt-PT");
    expect(safeLocale("de")).toBe("de");
  });
  it("falls back to en-GB for a missing key, an empty answer or garbage", () => {
    expect(safeLocale("shared.managementUi.locale")).toBe("en-GB");
    expect(safeLocale("")).toBe("en-GB");
    expect(safeLocale(undefined)).toBe("en-GB");
  });
});

describe("money in the reader's locale", () => {
  it("the tab's worked example reads 30,00 € for a Portuguese host", () => {
    render(
      <ManagementCopyProvider t={hostWith("pt-PT") as any}>
        <ManageReferrals links={[]} copy={{ unit: "tickets" }} canManage onInvite={() => {}} priceCents={3000} />
      </ManagementCopyProvider>,
    );
    const body = screen.getByTestId("manage-empty-state").textContent ?? "";
    expect(body).toMatch(/30,00\s€/);
    expect(body).toMatch(/4,50\s€/);
    expect(body).not.toContain("€30.00");
  });

  it("the invite split reads in the host's locale too", async () => {
    render(
      <ManagementCopyProvider t={hostWith("pt-PT") as any}>
        <InviteReferrerModal isOpen onClose={() => {}} apiBaseUrl="" authHeaders={() => ({})} communityTag="impact-hub-porto"
          unit="tickets" priceCents={3000} sellerName="Impact Hub Porto" onInvite={async () => {}} />
      </ManagementCopyProvider>,
    );
    await userEvent.type(screen.getAllByPlaceholderText("10")[0]!, "15");
    // The figures count up to each new value (money changes animate): wait for it.
    const split = () => screen.getAllByTestId("referral-split")[0]!.textContent ?? "";
    await waitFor(() => expect(split()).toMatch(/4,50\s€/));
    await waitFor(() => expect(split()).toMatch(/25,50\s€/));
  });

  it("a host with no provider keeps the English format", () => {
    render(<ManageReferrals links={[]} copy={{ unit: "tickets" }} canManage onInvite={() => {}} priceCents={3000} />);
    expect(screen.getByTestId("manage-empty-state").textContent).toContain("€30.00");
  });

  it("the invite form has its own side padding (the modal shell leaves it to the content)", () => {
    render(<InviteReferrerModal isOpen onClose={() => {}} apiBaseUrl="" authHeaders={() => ({})} communityTag={null} unit="tickets" onInvite={async () => {}} />);
    const label = screen.getAllByText("Person")[0]!;
    expect(label.closest("div.space-y-4")?.className).toMatch(/\bpx-5\b/);
  });
});
