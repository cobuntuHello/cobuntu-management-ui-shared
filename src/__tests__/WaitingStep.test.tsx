import { render, screen } from "@testing-library/react";
import { describe, it, expect, vi } from "vitest";
import { WaitingStep } from "../create/v2/AfterCreate";

/**
 * The after-create screen for an item whose listing the SERVER says is waiting
 * for the community's leaders. It must never claim "live", and it offers only
 * what works before approval: Manage.
 */
describe("WaitingStep", () => {
  it("says it is waiting, names the community and the item, and offers Manage", () => {
    const onManage = vi.fn();
    render(<WaitingStep kind="event" name="Sound bath" communityName="Orbis" preview={<i>preview</i>} onManage={onManage} />);
    expect(screen.getByText("Waiting for review")).toBeInTheDocument();
    expect(screen.getByText(/Orbis's leaders will review Sound bath/)).toBeInTheDocument();
    expect(screen.getByText("Only you can see it until it is approved")).toBeInTheDocument();
    screen.getByText("Manage event").click();
    expect(onManage).toHaveBeenCalledTimes(1);
  });

  it("never says live and offers no link or share", () => {
    render(<WaitingStep kind="event" name="Sound bath" communityName="Orbis" preview={<i />} onManage={() => undefined} />);
    expect(screen.queryByText(/it's live/i)).toBeNull();
    expect(screen.queryByText("Share")).toBeNull();
    expect(screen.queryByText("View page")).toBeNull();
  });
});
