/**
 * Who can see / who can register for an item a MEMBER owns (T-444 decisions 4,
 * 5 and 8). Each card maps to one patch; the communities that list the item
 * are named; with nobody listing it the copy says only its own people; and
 * registering can never be made more open than seeing.
 */
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import { MemberAccessModal, type MemberAccessModalProps } from "../settings/MemberAccessModal";
import {
    canChooseBuy,
    memberBuyChoice,
    memberBuyPatch,
    memberViewChoice,
    memberViewPatch,
} from "../settings/memberAccess";

const base: MemberAccessModalProps = {
    isOpen: true,
    onClose: () => {},
    axis: "view",
    unit: "tickets",
    itemName: "The Build Room",
    listedIn: ["PBN"],
    viewability: "PUBLIC",
    accessibility: "PUBLIC",
    listed: true,
    onSave: async () => {},
};

async function open(props: Partial<MemberAccessModalProps> = {}) {
    const onSave = vi.fn(async () => {});
    const onClose = vi.fn();
    render(<MemberAccessModal {...base} onSave={onSave} onClose={onClose} {...props} />);
    await screen.findByTestId(`member-access-${props.axis ?? base.axis}`);
    return { onSave, onClose };
}

async function pickAndSave(text: string) {
    await userEvent.click(screen.getByText(text));
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
}

describe("member access: the mapping", () => {
    it("reads the three view choices off the columns", () => {
        expect(memberViewChoice({ viewability: "PUBLIC", accessibility: "PUBLIC", listed: true })).toBe("everyone");
        expect(memberViewChoice({ viewability: "PUBLIC", accessibility: "PUBLIC", listed: null })).toBe("everyone");
        expect(memberViewChoice({ viewability: "PUBLIC", accessibility: "PUBLIC", listed: false })).toBe("link");
        expect(memberViewChoice({ viewability: "MEMBERS_ONLY", accessibility: "MEMBERS_ONLY", listed: true })).toBe("members");
    });

    it("writes each view choice as one patch, members carrying access and listing with it", () => {
        expect(memberViewPatch("everyone")).toEqual({ viewability: "PUBLIC", listed: true });
        expect(memberViewPatch("members")).toEqual({ viewability: "MEMBERS_ONLY", accessibility: "MEMBERS_ONLY", listed: true });
        expect(memberViewPatch("link")).toEqual({ viewability: "PUBLIC", listed: false });
    });

    it("never lets registering be more open than seeing", () => {
        const membersOnly = { viewability: "MEMBERS_ONLY", accessibility: "PUBLIC", listed: true } as const;
        expect(canChooseBuy("anyone", membersOnly)).toBe(false);
        expect(canChooseBuy("members", membersOnly)).toBe(true);
        // An old row that still says PUBLIC reads as what the server enforces.
        expect(memberBuyChoice(membersOnly)).toBe("members");
        expect(canChooseBuy("anyone", { viewability: "PUBLIC", accessibility: "MEMBERS_ONLY", listed: false })).toBe(true);
        expect(memberBuyPatch("anyone")).toEqual({ accessibility: "PUBLIC" });
        expect(memberBuyPatch("members")).toEqual({ accessibility: "MEMBERS_ONLY" });
    });
});

describe("MemberAccessModal, who can see it", () => {
    it("asks about the item by name and starts on what is saved", async () => {
        await open({ listed: false });
        expect(screen.getByRole("heading", { name: "Who can see The Build Room?" })).toBeInTheDocument();
        expect(screen.getByLabelText(/Only people with the link/)).toBeChecked();
        expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    });

    it("Members of the communities that list it saves members-only, listed, with access following", async () => {
        const { onSave, onClose } = await open();
        await pickAndSave("Members of the communities that list it");
        await waitFor(() => expect(onSave).toHaveBeenCalledWith({ viewability: "MEMBERS_ONLY", accessibility: "MEMBERS_ONLY", listed: true }));
        await waitFor(() => expect(onClose).toHaveBeenCalled());
    });

    it("Only people with the link saves public and unlisted", async () => {
        const { onSave } = await open();
        await pickAndSave("Only people with the link");
        await waitFor(() => expect(onSave).toHaveBeenCalledWith({ viewability: "PUBLIC", listed: false }));
    });

    it("Everyone saves public and listed", async () => {
        const { onSave } = await open({ viewability: "MEMBERS_ONLY", accessibility: "MEMBERS_ONLY" });
        await pickAndSave("Everyone");
        await waitFor(() => expect(onSave).toHaveBeenCalledWith({ viewability: "PUBLIC", listed: true }));
    });

    it("names the communities that list it", async () => {
        await open({ listedIn: ["PBN", "Finance Social Club"] });
        expect(screen.getByText("Today that is PBN and Finance Social Club. Each community shows it to its own members only.")).toBeInTheDocument();
    });

    it("says only the hosts see it when no community lists it yet", async () => {
        await open({ listedIn: [] });
        expect(screen.getByText("No community lists it yet, so only you and your co-hosts can see it until one does.")).toBeInTheDocument();
        expect(screen.queryByText(/Today that is/)).toBeNull();
    });

    it("says the link choice still lets anyone with the link register, and points at Approval", async () => {
        await open();
        expect(screen.getByText("Left out of every list and search. Anyone with the link can still open it and register: to choose who gets in, turn on Approval.")).toBeInTheDocument();
    });

    it("a product's owner hears about collaborators, not co-hosts", async () => {
        await open({ unit: "purchases", listedIn: [] });
        expect(screen.getByText("No community lists it yet, so only you and your collaborators can see it until one does.")).toBeInTheDocument();
        expect(screen.getByText("Your product, so you decide. It applies everywhere it is listed.")).toBeInTheDocument();
    });

    it("shows the host's error and stays open when the save fails", async () => {
        const onClose = vi.fn();
        render(<MemberAccessModal {...base} onClose={onClose} onSave={async () => { throw new Error("Not allowed."); }} />);
        await screen.findByTestId("member-access-view");
        await pickAndSave("Only people with the link");
        expect(await screen.findByRole("alert")).toHaveTextContent("Not allowed.");
        expect(onClose).not.toHaveBeenCalled();
    });
});

describe("MemberAccessModal, who can register", () => {
    it("asks per item kind", async () => {
        await open({ axis: "buy", unit: "purchases", itemName: "Notion Pack" });
        expect(screen.getByRole("heading", { name: "Who can buy Notion Pack?" })).toBeInTheDocument();
    });

    it("maps both cards to accessibility", async () => {
        const first = await open({ axis: "buy" });
        await pickAndSave("Members of the communities that list it");
        await waitFor(() => expect(first.onSave).toHaveBeenCalledWith({ accessibility: "MEMBERS_ONLY" }));
    });

    it("opens registering back up to anyone who can see it", async () => {
        const { onSave } = await open({ axis: "buy", accessibility: "MEMBERS_ONLY", listed: false });
        expect(screen.getByLabelText(/Members of the communities that list it/)).toBeChecked();
        await pickAndSave("Anyone who can see it");
        await waitFor(() => expect(onSave).toHaveBeenCalledWith({ accessibility: "PUBLIC" }));
    });

    it("on a members-only item, Anyone who can see it is disabled with the reason, and nothing more open is saved", async () => {
        const { onSave } = await open({ axis: "buy", viewability: "MEMBERS_ONLY", accessibility: "PUBLIC" });
        const anyone = screen.getByLabelText(/Anyone who can see it/);
        expect(anyone).toBeDisabled();
        expect(screen.getByLabelText(/Members of the communities that list it/)).toBeChecked();
        expect(screen.getByText("Only members can see it, so only members can register. Let more people see it first.")).toBeInTheDocument();

        await userEvent.click(screen.getByText("Anyone who can see it"));
        expect(anyone).not.toBeChecked();
        expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
        await userEvent.click(screen.getByRole("button", { name: "Save" }));
        expect(onSave).not.toHaveBeenCalled();
    });

    it("says only the hosts can register when no community lists it yet", async () => {
        await open({ axis: "buy", listedIn: [] });
        expect(screen.getByText("No community lists it yet, so only you and your co-hosts can register until one does.")).toBeInTheDocument();
    });
});
