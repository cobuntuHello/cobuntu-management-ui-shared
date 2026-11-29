import React, { useState } from "react";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { PersonPickerModal, type PersonPickerCopy } from "../ui/PersonPickerModal";
import { ItemRoleRadioList, ItemRoleCapabilityList, type ItemRoleOption } from "../ui/ItemRoles";

/**
 * Item roles: the role step of "Add a host" / "Add a co-seller", the role
 * list in a person's panel, and what a role can change. The packages pass
 * the words; what is pinned here is that the choice is a real radio group,
 * the confirm button names the role, and the caller gets the value it chose.
 */

const ROLES: ItemRoleOption[] = [
    { value: "CO_HOST", name: "Co-host", body: "Everything but payouts." },
    { value: "EDITOR", name: "Editor", body: "The event page and reviews." },
    { value: "PEOPLE", name: "Door and guests", body: "The guest list and check-in." },
    { value: "VIEWER", name: "Viewer", body: "Reads everything, changes nothing." },
];

const COPY = {
    title: "Add a host", searchSubtitle: "Search", pickedSubtitle: "Picked", searchPlaceholder: "Search",
    emptyHint: "No members yet.", searching: "Searching…", noMatches: "No matches.", unknown: "Unknown",
    consequencesTitle: "What happens next", stepOne: "Choose people", stepTwo: "Review", cancel: "Cancel",
    back: "Back", confirm: "Add as host", confirming: "Adding…", membersLabel: "Members", showingLabel: "Showing",
    allMembersLabel: "All members", selectedLabel: (n: number) => `${n} selected`, selectedTitle: "Selected",
    clearAll: "Clear all", remove: (name: string) => `Remove ${name}`, messageLabel: "Note", messagePlaceholder: "Note",
} as unknown as PersonPickerCopy;

const Avatar = ({ className }: { user: any; className?: string }) => <span className={className} />;

function mockApi() {
    return vi.fn(async (url: string) => {
        if (String(url).includes("/memberships")) {
            return { ok: true, json: async () => ({ members: [{ id: "u-marta", name: "Marta Sousa", usertag: "martasousa", roleGroups: [] }] }) } as any;
        }
        return { ok: true, json: async () => ({ members: [] }) } as any;
    });
}

/** The host package's half: it holds the role and words the button. */
function AddHost({ onConfirm }: { onConfirm: (role: string) => Promise<void> }) {
    const [role, setRole] = useState("CO_HOST");
    const chosen = ROLES.find((r) => r.value === role)!;
    return (
        <PersonPickerModal
            open
            onClose={() => {}}
            apiBaseUrl="https://api.test"
            authHeaders={() => ({})}
            communityTag="fsc"
            excludeUserIds={[]}
            UserAvatar={Avatar}
            copy={COPY}
            multiple={false}
            stepTwo={{ kind: "choice", label: "What can Marta do?", options: ROLES, value: role, onChange: setRole, confirmLabel: `Add as ${chosen.name}` }}
            onConfirm={async () => { await onConfirm(role); }}
        />
    );
}

beforeEach(() => { vi.restoreAllMocks(); });
afterEach(() => { vi.unstubAllGlobals(); });

describe("adding someone with a role", () => {
    it("offers the four roles as one radio group, and the button names the role", async () => {
        vi.stubGlobal("fetch", mockApi());
        const onConfirm = vi.fn(async () => {});
        render(<AddHost onConfirm={onConfirm} />);
        await userEvent.click(await screen.findByText("Marta Sousa"));
        await userEvent.click(screen.getByRole("button", { name: "Review" }));

        const group = screen.getByRole("radiogroup", { name: "What can Marta do?" });
        expect(group).toBeInTheDocument();
        expect(screen.getAllByRole("radio")).toHaveLength(4);
        expect(screen.getByRole("radio", { name: /Co-host/ })).toBeChecked();

        await userEvent.click(screen.getByRole("radio", { name: /Editor/ }));
        await userEvent.click(screen.getByRole("button", { name: "Add as Editor" }));
        await waitFor(() => expect(onConfirm).toHaveBeenCalledWith("EDITOR"));
    });
});

describe("a person's role in their panel", () => {
    it("is a radio group that reports the new role", async () => {
        const onChange = vi.fn();
        render(<ItemRoleRadioList label="Role" options={ROLES} value="EDITOR" onChange={onChange} />);
        expect(screen.getByRole("radio", { name: /Editor/ })).toBeChecked();
        await userEvent.click(screen.getByRole("radio", { name: /Viewer/ }));
        expect(onChange).toHaveBeenCalledWith("VIEWER");
    });

    it("shows the role but cannot change it when disabled", () => {
        render(<ItemRoleRadioList label="Role" options={ROLES} value="EDITOR" onChange={() => {}} disabled />);
        for (const r of screen.getAllByRole("radio")) expect(r).toBeDisabled();
        expect(screen.getByRole("radio", { name: /Editor/ })).toBeChecked();
    });
});

describe("what a role can change", () => {
    it("lists what it can and, read aloud, what it cannot", () => {
        render(
            <ItemRoleCapabilityList
                title="What this role can change"
                can={["Details and photos"]}
                cannot={["Refunds"]}
                cannotLabel="Not included:"
                note="Sees every tab, the ledger included."
            />,
        );
        expect(screen.getByRole("region", { name: "What this role can change" })).toBeInTheDocument();
        expect(screen.getByText("Details and photos")).toBeInTheDocument();
        expect(screen.getByText("Not included:")).toBeInTheDocument();
        expect(screen.getByText("Sees every tab, the ledger included.")).toBeInTheDocument();
    });
});
