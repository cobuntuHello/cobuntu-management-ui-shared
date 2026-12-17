/**
 * Donations on the create-wizard pricing step: ONE plain row that opens a
 * window (approved mocks, 17 Dec 2026).
 *
 * Hosts found the old row confusing: a switch on the row, a summary that
 * changed shape, and settings behind another control. Now it is the same as
 * "Event capacity" and "Registration form": icon, title, one line, the state on
 * the right, and a chevron. The on/off switch and every setting live inside
 * the window, which keeps a draft: Save applies it, Cancel drops it.
 */

import * as React from "react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { DonationsField } from "../donations";
import type { DonationDraft } from "../donations";

afterEach(() => cleanup());

const draft = (over: Partial<DonationDraft> = {}): DonationDraft => ({
  enabled: false, mode: "fixed", amounts: [""], minAmount: "", label: "", currency: "EUR", ...(over as any),
});

/** Stand-in for a package's responsive ModalShell: renders inline, no portal. */
const TestShell = ({ children }: { onClose: () => void; width?: string; children: React.ReactNode }) => (
  <div data-testid="shell">{children}</div>
);
const symbolFor = (code: string) => ({ EUR: "€", USD: "$" } as Record<string, string>)[code] ?? code;

function setup(over: Partial<DonationDraft> = {}, extra: Record<string, unknown> = {}) {
  const onUpdate = vi.fn();
  render(
    <DonationsField donation={draft(over)} onUpdate={onUpdate} defaultCurrency="EUR" symbolFor={symbolFor}
      tierNoun="variant" modalShell={TestShell} {...extra} />,
  );
  return { onUpdate, user: userEvent.setup() };
}

describe("the row", () => {
  it("has NO switch and shows nothing inline", () => {
    setup({ enabled: false });
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByText(/how buyers give/i)).not.toBeInTheDocument();
  });

  it("off: one line about what it is, and the state Off", () => {
    setup({ enabled: false });
    const row = screen.getByTestId("donations-row");
    expect(row.textContent).toContain("An optional extra on top of any variant price.");
    expect(row.textContent).toContain("Off");
  });

  it("on: shows what buyers will see, and the state On", () => {
    setup({ enabled: true, amounts: ["5", "10", "25"] });
    const row = screen.getByTestId("donations-row");
    expect(row.textContent).toContain("€5 · €10 · €25");
    expect(row.textContent).toContain("On");
  });

  it("reports a pay-what-you-want minimum, and none", () => {
    setup({ enabled: true, mode: "pwyw", minAmount: "3" });
    expect(screen.getByText("Any amount · min €3")).toBeInTheDocument();
    cleanup();
    setup({ enabled: true, mode: "pwyw", minAmount: "" });
    expect(screen.getByText("Any amount")).toBeInTheDocument();
  });

  it("says Ask for donations unless the caller names it", () => {
    setup({}, { rowTitle: "Donations extra" });
    expect(screen.getByText("Donations extra")).toBeInTheDocument();
  });

  it("is drawn by the caller when it brings its own row", async () => {
    const { user } = setup({ enabled: true, amounts: ["5"] }, {
      renderRow: (r: { title: string; value: string; onOpen: () => void }) => <button type="button" data-testid="custom" onClick={r.onOpen}>{r.title}:{r.value}</button>,
    });
    expect(screen.queryByTestId("donations-row")).not.toBeInTheDocument();
    await user.click(screen.getByTestId("custom"));
    expect(screen.getByTestId("shell")).toBeInTheDocument();
  });
});

describe("the window", () => {
  it("opens from the row even while donations are off, with the switch first", async () => {
    const { user } = setup({ enabled: false });
    await user.click(screen.getByTestId("donations-row"));
    expect(screen.getByRole("switch", { name: /enable donations/i })).toBeInTheDocument();
    expect(screen.getByText(/off\. nothing is asked from buyers/i)).toBeInTheDocument();
  });

  it("turning it on reveals the settings; nothing is applied until Save", async () => {
    const { user, onUpdate } = setup({ enabled: false });
    await user.click(screen.getByTestId("donations-row"));
    await user.click(screen.getByRole("switch", { name: /enable donations/i }));
    expect(screen.getByText(/how buyers give/i)).toBeInTheDocument();
    expect(onUpdate).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /^save$/i }));
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
    expect(screen.queryByTestId("shell")).not.toBeInTheDocument();
  });

  it("Cancel drops the draft", async () => {
    const { user, onUpdate } = setup({ enabled: false });
    await user.click(screen.getByTestId("donations-row"));
    await user.click(screen.getByRole("switch", { name: /enable donations/i }));
    await user.click(screen.getByRole("button", { name: /^cancel$/i }));
    expect(onUpdate).not.toHaveBeenCalled();
    expect(screen.queryByTestId("shell")).not.toBeInTheDocument();
  });

  it("the X also closes without saving", async () => {
    const { user, onUpdate } = setup({ enabled: true, amounts: ["5"] });
    await user.click(screen.getByTestId("donations-row"));
    await user.click(screen.getByRole("button", { name: /^close$/i }));
    expect(onUpdate).not.toHaveBeenCalled();
  });

  it("shows ONE switch and does not repeat the row that opened it", async () => {
    const { user } = setup({ enabled: true, amounts: ["5"] });
    await user.click(screen.getByTestId("donations-row"));
    expect(screen.getAllByRole("switch", { name: /enable donations/i })).toHaveLength(1);
  });

  it("edits to the settings are held in the draft and saved together", async () => {
    const { user, onUpdate } = setup({ enabled: true, amounts: ["5"] });
    await user.click(screen.getByTestId("donations-row"));
    await user.click(screen.getByRole("button", { name: /^any amount$/i }));
    await user.click(screen.getByRole("button", { name: /^save$/i }));
    expect(onUpdate).toHaveBeenCalledTimes(1);
    expect(onUpdate).toHaveBeenCalledWith(expect.objectContaining({ enabled: true, mode: "pwyw" }));
  });
});
