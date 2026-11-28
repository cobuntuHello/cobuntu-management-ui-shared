/**
 * Approval as a row that opens a modal, everywhere (T-444 decision 3).
 * Products lose the in-row switch; events keep a modal; both are this one.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { ApprovalModal } from "../settings/ApprovalModal";

const save = () => screen.getByRole("button", { name: "Save" });

describe("ApprovalModal", () => {
    it("starts on what is saved, and Save stays off until something changes", async () => {
        render(<ApprovalModal isOpen onClose={() => {}} unit="tickets" requiresApproval={false} onSave={vi.fn()} />);
        await screen.findByTestId("approval-modal");
        expect(screen.getByLabelText(/Confirm instantly/)).toBeChecked();
        expect(screen.getByLabelText(/You approve each one/)).not.toBeChecked();
        expect(save()).toBeDisabled();
    });

    it("turning approval on saves true, then closes", async () => {
        const onSave = vi.fn(async () => {});
        const onClose = vi.fn();
        render(<ApprovalModal isOpen onClose={onClose} unit="tickets" requiresApproval={false} onSave={onSave} />);
        await screen.findByTestId("approval-modal");

        await userEvent.click(screen.getByText("You approve each one"));
        expect(save()).toBeEnabled();
        await userEvent.click(save());

        await waitFor(() => expect(onSave).toHaveBeenCalledWith(true));
        await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    });

    it("turning approval off saves false", async () => {
        const onSave = vi.fn(async () => {});
        render(<ApprovalModal isOpen onClose={() => {}} unit="purchases" requiresApproval onSave={onSave} />);
        await screen.findByTestId("approval-modal");

        await userEvent.click(screen.getByText("Confirm instantly"));
        await userEvent.click(save());
        await waitFor(() => expect(onSave).toHaveBeenCalledWith(false));
    });

    it("shows the host's error and stays open when the save fails", async () => {
        const onClose = vi.fn();
        const onSave = vi.fn(async () => { throw new Error("Only hosts can change approval."); });
        render(<ApprovalModal isOpen onClose={onClose} unit="tickets" requiresApproval={false} onSave={onSave} />);
        await screen.findByTestId("approval-modal");

        await userEvent.click(screen.getByText("You approve each one"));
        await userEvent.click(save());

        expect(await screen.findByRole("alert")).toHaveTextContent("Only hosts can change approval.");
        expect(onClose).not.toHaveBeenCalled();
        expect(screen.getByLabelText(/You approve each one/)).toBeChecked();
    });

    it("falls back to its own words when the failure carries none", async () => {
        const onSave = vi.fn(async () => { throw {}; });
        render(<ApprovalModal isOpen onClose={() => {}} unit="tickets" requiresApproval={false} onSave={onSave} />);
        await screen.findByTestId("approval-modal");

        await userEvent.click(screen.getByText("You approve each one"));
        await userEvent.click(save());
        expect(await screen.findByRole("alert")).toHaveTextContent("Approval could not be saved. Try again.");
    });

    it("says whole sentences for each item kind", async () => {
        const { unmount } = render(<ApprovalModal isOpen onClose={() => {}} unit="tickets" requiresApproval={false} onSave={vi.fn()} />);
        await screen.findByTestId("approval-modal");
        expect(screen.getByText("What happens when someone registers.")).toBeInTheDocument();
        expect(screen.getByText("Registrations wait in Attendees until you approve them.")).toBeInTheDocument();
        unmount();

        render(<ApprovalModal isOpen onClose={() => {}} unit="purchases" requiresApproval={false} onSave={vi.fn()} />);
        await screen.findByTestId("approval-modal");
        expect(screen.getByText("Anyone who buys it gets access straight away.")).toBeInTheDocument();
        expect(screen.getByText("Buyers apply and you approve before they get access. Their payment is held until you decide.")).toBeInTheDocument();
    });

    it("warns that turning approval off does not let in the people already waiting", async () => {
        render(<ApprovalModal isOpen onClose={() => {}} unit="tickets" requiresApproval pendingCount={3} onSave={vi.fn()} />);
        await screen.findByTestId("approval-modal");
        expect(screen.queryByTestId("approval-strand-note")).toBeNull();

        await userEvent.click(screen.getByText("Confirm instantly"));
        expect(screen.getByTestId("approval-strand-note")).toHaveTextContent("3 people are already waiting.");
    });

    it("its choices are 44px tap targets", async () => {
        render(<ApprovalModal isOpen onClose={() => {}} unit="tickets" requiresApproval={false} onSave={vi.fn()} />);
        await screen.findByTestId("approval-modal");
        expect(screen.getByTestId("radio-card-instant").className).toMatch(/min-h-\[44px\]/);
        expect(save().className).toMatch(/min-h-\[44px\]/);
    });
});
