/**
 * The one Settings drawer for events, products and courses (T-444 step 3a).
 *
 * Pinned here: it renders the groups and rows it is given and nothing else;
 * only action rows are buttons; locked and disabled rows never fire; Escape
 * and the backdrop close it (but Escape leaves it alone under a dialog opened
 * on top); focus goes in on open and back to the trigger on close; and the
 * panel itself is square, as decided with the design.
 */
import * as React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { SettingsDrawer } from "../settings/SettingsDrawer";
import { ApprovalModal } from "../settings/ApprovalModal";
import type { SettingsGroup } from "../settings/types";

function fscGroups(handlers: { visibility?: () => void; approval?: () => void } = {}): SettingsGroup[] {
    return [
        {
            id: "find",
            title: "Who can find it",
            helper: "Applies on Finance Social Club.",
            lockedNote: "Only community leaders with event permissions can change these.",
            rows: [
                { id: "visibility", kind: "action", label: "Visibility", value: "Everyone", icon: "visibility", onClick: handlers.visibility ?? vi.fn() },
                { id: "access", kind: "locked", label: "Access", value: "Members only", icon: "access" },
            ],
        },
        { id: "go", title: "Where people go", rows: [] },
        {
            id: "sell",
            title: "How you sell",
            rows: [
                { id: "approval", kind: "action", label: "Approval", value: "Confirm instantly", icon: "approval", onClick: handlers.approval ?? vi.fn() },
                { id: "refund", kind: "disabled", label: "Refund policy", value: "Add a paid ticket first", icon: "refundPolicy" },
            ],
        },
    ];
}

describe("SettingsDrawer", () => {
    it("renders each group's title, helper and rows, label and value, in the order given", () => {
        render(<SettingsDrawer isOpen onClose={() => {}} groups={fscGroups()} />);

        const find = screen.getByTestId("settings-group-find");
        expect(within(find).getByText("Who can find it")).toBeInTheDocument();
        expect(within(find).getByText("Applies on Finance Social Club.")).toBeInTheDocument();
        expect(within(find).getByTestId("settings-group-locked-note")).toHaveTextContent("Only community leaders with event permissions can change these.");
        expect(within(find).getByTestId("settings-row-visibility")).toHaveTextContent("Visibility");
        expect(within(find).getByTestId("settings-row-visibility")).toHaveTextContent("Everyone");

        const sell = screen.getByTestId("settings-group-sell");
        const rows = sell.querySelectorAll("[data-testid^='settings-row-']");
        expect(Array.from(rows).map((r) => r.getAttribute("data-testid"))).toEqual(["settings-row-approval", "settings-row-refund"]);
        expect(screen.getByRole("heading", { name: "Settings" })).toBeInTheDocument();
    });

    it("leaves out a group with no rows, rather than drawing an empty card", () => {
        render(<SettingsDrawer isOpen onClose={() => {}} groups={fscGroups()} />);
        expect(screen.queryByTestId("settings-group-go")).toBeNull();
        expect(screen.queryByText("Where people go")).toBeNull();
    });

    it("an action row is a real button and calls its onClick", async () => {
        const visibility = vi.fn();
        render(<SettingsDrawer isOpen onClose={() => {}} groups={fscGroups({ visibility })} />);

        const row = screen.getByRole("button", { name: /Visibility/ });
        expect(row.tagName).toBe("BUTTON");
        await userEvent.click(row);
        expect(visibility).toHaveBeenCalledTimes(1);
    });

    it("locked and disabled rows are not buttons and never fire, even if handed a handler", async () => {
        const fired = vi.fn();
        const groups = fscGroups();
        // A host that passes onClick on a locked or disabled row by mistake must still get nothing.
        (groups[0]!.rows[1] as any).onClick = fired;
        (groups[2]!.rows[1] as any).onClick = fired;
        render(<SettingsDrawer isOpen onClose={() => {}} groups={groups} />);

        const locked = screen.getByTestId("settings-row-access");
        const disabled = screen.getByTestId("settings-row-refund");
        expect(locked.tagName).not.toBe("BUTTON");
        expect(disabled.tagName).not.toBe("BUTTON");
        expect(screen.queryByRole("button", { name: /Access/ })).toBeNull();
        expect(screen.queryByRole("button", { name: /Refund policy/ })).toBeNull();

        expect(locked).toHaveAttribute("data-locked", "true");
        expect(locked).toHaveTextContent("Members only");
        expect(disabled).toHaveAttribute("aria-disabled", "true");
        expect(disabled).toHaveTextContent("Add a paid ticket first");

        await userEvent.click(locked);
        await userEvent.click(disabled);
        expect(fired).not.toHaveBeenCalled();
    });

    it("shows the drawer note at the top when given one", () => {
        render(<SettingsDrawer isOpen onClose={() => {}} groups={fscGroups()} note="This event has ended." />);
        expect(screen.getByTestId("settings-drawer-note")).toHaveTextContent("This event has ended.");
    });

    it("Escape closes it", () => {
        const onClose = vi.fn();
        render(<SettingsDrawer isOpen onClose={onClose} groups={fscGroups()} />);
        fireEvent.keyDown(window, { key: "Escape" });
        expect(onClose).toHaveBeenCalledTimes(1);
    });

    it("the backdrop and the close button close it", async () => {
        const onClose = vi.fn();
        render(<SettingsDrawer isOpen onClose={onClose} groups={fscGroups()} />);
        await userEvent.click(screen.getByTestId("settings-drawer-backdrop"));
        await userEvent.click(screen.getByRole("button", { name: "Close settings" }));
        expect(onClose).toHaveBeenCalledTimes(2);
    });

    it("Escape under a modal opened on top closes the modal, not the drawer as well", async () => {
        const closeDrawer = vi.fn();
        const closeModal = vi.fn();
        render(
            <>
                <SettingsDrawer isOpen onClose={closeDrawer} groups={fscGroups()} />
                <ApprovalModal isOpen onClose={closeModal} unit="tickets" requiresApproval={false} onSave={async () => {}} />
            </>,
        );
        await screen.findByTestId("approval-modal");
        fireEvent.keyDown(window, { key: "Escape" });
        expect(closeModal).toHaveBeenCalledTimes(1);
        expect(closeDrawer).not.toHaveBeenCalled();
    });

    it("moves focus in on open, and back to the button that opened it on close", async () => {
        function Page() {
            const [open, setOpen] = React.useState(false);
            return (
                <>
                    <button type="button" onClick={() => setOpen(true)}>Open settings</button>
                    <SettingsDrawer isOpen={open} onClose={() => setOpen(false)} groups={fscGroups()} />
                </>
            );
        }
        render(<Page />);
        const trigger = screen.getByRole("button", { name: "Open settings" });
        await userEvent.click(trigger);
        await waitFor(() => expect(screen.getByRole("button", { name: "Close settings" })).toHaveFocus());

        await userEvent.keyboard("{Escape}");
        await waitFor(() => expect(trigger).toHaveFocus());
    });

    it("the panel is square: no rounded class and no inline radius; the cards keep the community's radius", () => {
        render(<SettingsDrawer isOpen onClose={() => {}} groups={fscGroups()} />);
        const panel = screen.getByTestId("settings-drawer");
        expect(panel.className).not.toMatch(/rounded/);
        expect(panel.style.borderRadius).toBe("");
        expect(panel).toHaveAttribute("role", "dialog");
        expect(panel).toHaveAttribute("aria-modal", "true");

        const card = screen.getByTestId("settings-row-visibility").parentElement!;
        expect(card.style.borderRadius).toBe("var(--card-radius, 16px)");
    });

    it("every row is at least 44px tall, and the close button is 44px", () => {
        render(<SettingsDrawer isOpen onClose={() => {}} groups={fscGroups()} />);
        for (const id of ["visibility", "access", "approval", "refund"]) {
            expect(screen.getByTestId(`settings-row-${id}`).className).toMatch(/min-h-\[54px\]/);
        }
        expect(screen.getByRole("button", { name: "Close settings" }).className).toMatch(/\bh-11\b.*\bw-11\b|\bw-11\b.*\bh-11\b/);
    });

    it("renders nothing while closed", () => {
        render(<SettingsDrawer isOpen={false} onClose={() => {}} groups={fscGroups()} />);
        expect(screen.queryByTestId("settings-drawer")).toBeNull();
    });
});
