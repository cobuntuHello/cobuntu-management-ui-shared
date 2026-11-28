/**
 * The Settings drawer and its modals speak the host's language.
 *
 * Hosts translate this package's English into 23 languages through the
 * community app's messages, so every word, the drawer's own and the row words
 * the host builds groups from (useSettingsDrawerCopy), must be asked for by
 * key through useSharedT("shared.managementUi.settingsDrawer"); a host with no
 * provider keeps the English. Same contract as referrals-i18n.test.tsx.
 */
import * as React from "react";
import { render, screen } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { ManagementCopyProvider, formatMessage } from "../i18n";
import { MANAGEMENT_UI_MESSAGES_EN, flattenMessageKeys } from "../i18n/messages.en";
import { SettingsDrawer } from "../settings/SettingsDrawer";
import { ApprovalModal } from "../settings/ApprovalModal";
import { MemberAccessModal } from "../settings/MemberAccessModal";
import { formatCommunityList, useSettingsDrawerCopy, type SettingsDrawerCopy } from "../settings/copy";
import type { SettingsGroup, SettingsUnit } from "../settings/types";

const NS = "shared.managementUi.settingsDrawer";

/** A host translator that marks every key it is asked for. */
const asked: string[] = [];
const mark = (key: string) => { asked.push(key); return `T:${key}`; };

/** Builds the groups the way a host will: every word from the copy hook. */
function groupsFrom(copy: SettingsDrawerCopy, listedIn: string[]): SettingsGroup[] {
    const member = { viewability: "MEMBERS_ONLY", accessibility: "MEMBERS_ONLY", listed: true } as const;
    return [
        {
            id: "find",
            title: copy.groups.find,
            helper: copy.memberHelper(listedIn),
            lockedNote: copy.lockedNote,
            rows: [
                { id: "visibility", kind: "action", label: copy.rows.visibility, value: copy.memberVisibilityValue(member), icon: "visibility", onClick: () => {} },
                { id: "access", kind: "locked", label: copy.rows.access, value: copy.memberAccessValue(member), icon: "access" },
            ],
        },
        {
            id: "go",
            title: copy.groups.go,
            helper: copy.appliesOn("Finance Social Club"),
            rows: [
                { id: "landing", kind: "action", label: copy.rows.landingPage, value: copy.values.cobuntuPage, icon: "landingPage", onClick: () => {} },
                { id: "after", kind: "action", label: copy.rows.afterCheckout, value: copy.values.normalConfirmation, icon: "afterCheckout", onClick: () => {} },
            ],
        },
        {
            id: "sell",
            title: copy.groups.sell,
            rows: [
                { id: "approval", kind: "action", label: copy.rows.approval, value: copy.approvalValue(false), icon: "approval", onClick: () => {} },
                { id: "refund", kind: "disabled", label: copy.rows.refundPolicy, value: copy.values.addPaidFirst, icon: "refundPolicy" },
            ],
        },
    ];
}

function HostDrawer({ unit, listedIn }: { unit: SettingsUnit; listedIn: string[] }) {
    const copy = useSettingsDrawerCopy(unit);
    return <SettingsDrawer isOpen onClose={() => {}} groups={groupsFrom(copy, listedIn)} note={copy.endedNote} />;
}

describe("the Settings drawer uses the host's translations", () => {
    it("the drawer asks for every word by key, none left in English", () => {
        render(
            <ManagementCopyProvider t={mark}>
                <HostDrawer unit="tickets" listedIn={["PBN"]} />
            </ManagementCopyProvider>,
        );
        for (const key of ["title", "groupFind", "groupGo", "groupSell", "visibility", "access", "landingPage", "afterCheckout",
            "approval", "refundPolicy", "membersOnly", "cobuntuPage", "normalConfirmation", "confirmInstantly", "addPaidFirst",
            "listedBy", "lockedNote", "appliesOn", "endedNote"]) {
            expect(screen.getAllByText(`T:${NS}.${key}`).length).toBeGreaterThan(0);
        }
        expect(screen.getByLabelText(`T:${NS}.close`)).toBeInTheDocument();
        expect(screen.getByText(`T:${NS}.locked`)).toBeInTheDocument();
        for (const english of ["Settings", "Who can find it", "Where people go", "How you sell", "Visibility", "Access",
            "Landing page", "After checkout", "Approval", "Refund policy", "Members only", "Cobuntu event page",
            "Normal confirmation", "Confirm instantly", "Add a paid ticket first", "Locked"]) {
            expect(screen.queryByText(english)).toBeNull();
        }
    });

    it("asks for the nobody-lists-it helper when no community lists the item", () => {
        render(
            <ManagementCopyProvider t={mark}>
                <HostDrawer unit="purchases" listedIn={[]} />
            </ManagementCopyProvider>,
        );
        expect(screen.getByText(`T:${NS}.listedByNobody`)).toBeInTheDocument();
    });

    it("the two modals ask for every word by key", async () => {
        render(
            <ManagementCopyProvider t={mark}>
                <ApprovalModal isOpen onClose={() => {}} unit="tickets" requiresApproval={false} onSave={async () => {}} />
                <MemberAccessModal isOpen onClose={() => {}} axis="view" unit="tickets" itemName="The Build Room"
                    listedIn={["PBN"]} viewability="PUBLIC" accessibility="PUBLIC" listed onSave={async () => {}} />
                <MemberAccessModal isOpen onClose={() => {}} axis="buy" unit="tickets" itemName="The Build Room"
                    listedIn={[]} viewability="MEMBERS_ONLY" accessibility="MEMBERS_ONLY" listed onSave={async () => {}} />
            </ManagementCopyProvider>,
        );
        await screen.findByTestId("approval-modal");
        await screen.findByTestId("member-access-buy");
        for (const key of ["approvalModal.title", "approvalModal.instantTitle", "approvalModal.reviewBody",
            "memberAccess.viewTitle", "memberAccess.buyTitle", "memberAccess.everyone", "memberAccess.membersBody",
            "memberAccess.linkBody", "memberAccess.viewFootnote", "memberAccess.anyone", "memberAccess.buyMembersBodyNobody",
            "memberAccess.buyCeiling", "cancel", "save"]) {
            expect(screen.getAllByText(`T:${NS}.${key}`).length).toBeGreaterThan(0);
        }
        for (const english of ["Confirm instantly", "You approve each one", "Everyone", "Members of the communities that list it",
            "Only people with the link", "Anyone who can see it", "Cancel", "Save"]) {
            expect(screen.queryByText(english)).toBeNull();
        }
    });

    it("every key they ask for exists in the package's English (what hosts translate from)", () => {
        const known = new Set(flattenMessageKeys(MANAGEMENT_UI_MESSAGES_EN));
        const used = [...new Set(asked.filter((k) => k.startsWith(`${NS}.`)))];
        expect(used.length).toBeGreaterThan(40);
        expect(used.filter((k) => !known.has(k))).toEqual([]);
    });
});

describe("the Settings drawer's English", () => {
    const s = MANAGEMENT_UI_MESSAGES_EN.shared.managementUi.settingsDrawer;
    const strings = flattenMessageKeys({ s }).map((k) => {
        let node: unknown = { s };
        for (const part of k.split(".")) node = (node as Record<string, unknown>)[part];
        return [k, node as string] as const;
    });

    it("has no em or en dash and no emoji anywhere", () => {
        expect(strings.length).toBeGreaterThan(50);
        expect(strings.filter(([, v]) => /[\u2014\u2013]/.test(v)).map(([k]) => k)).toEqual([]);
        expect(strings.filter(([, v]) => /\p{Extended_Pictographic}/u.test(v)).map(([k]) => k)).toEqual([]);
    });

    it("gives each item kind its own whole sentence", () => {
        expect(formatMessage(s.cobuntuPage, { unit: "tickets" })).toBe("Cobuntu event page");
        expect(formatMessage(s.cobuntuPage, { unit: "enrolments" })).toBe("Cobuntu course page");
        expect(formatMessage(s.cobuntuPage, { unit: "purchases" })).toBe("Cobuntu product page");
        expect(formatMessage(s.addPaidFirst, { unit: "tickets" })).toBe("Add a paid ticket first");
        expect(formatMessage(s.addPaidFirst, { unit: "purchases" })).toBe("Add a price first");
        expect(formatMessage(s.listedBy, { unit: "tickets", communities: "PBN" }))
            .toBe("Your event is listed by PBN. “Members only” means the members of the communities that list it.");
        expect(formatMessage(s.listedByNobody, { unit: "purchases" }))
            .toBe("No community lists your product yet, so “Members only” means only you and your collaborators.");
        expect(formatMessage(s.lockedNote, { unit: "tickets" })).toBe("Only community leaders with event permissions can change these.");
        expect(formatMessage(s.lockedNote, { unit: "enrolments" })).toBe("Only community leaders with marketplace permissions can change these.");
        expect(formatMessage(s.approvalModal.reviewBody, { unit: "enrolments" }))
            .toBe("People apply and you approve before they get access. Their payment is held until you decide.");
        expect(formatMessage(s.approvalModal.strandPending, { count: 1 }))
            .toBe("1 person is already waiting. Turning this off does not let them in: you still decide on them.");
        expect(formatMessage(s.memberAccess.buyTitle, { unit: "enrolments", name: "Pitch Lab" })).toBe("Who can enrol in Pitch Lab?");
        expect(formatMessage(s.memberAccess.linkBody, { unit: "purchases" }))
            .toBe("Left out of every list and search. Anyone with the link can still open it and buy it: to choose who gets in, turn on Approval.");
    });

    it("joins community names in the reader's language", () => {
        expect(formatCommunityList(["PBN"], "en-GB")).toBe("PBN");
        expect(formatCommunityList(["PBN", "FSC", "Impact Hub"], "en-GB")).toBe("PBN, FSC and Impact Hub");
        expect(formatCommunityList(["PBN", "FSC"], "pt-PT")).toBe("PBN e FSC");
    });
});

/** Without a provider: the package's English, for hosts with no i18n (the admin). */
describe("with no provider", () => {
    it("the copy hook answers in English", () => {
        const got: { copy?: SettingsDrawerCopy } = {};
        function Probe() { got.copy = useSettingsDrawerCopy("purchases"); return null; }
        render(<Probe />);
        const copy = got.copy!;
        expect(copy.values.cobuntuPage).toBe("Cobuntu product page");
        expect(copy.memberHelper(["PBN", "FSC"])).toBe("Your product is listed by PBN and FSC. “Members only” means the members of the communities that list it.");
        expect(copy.memberVisibilityValue({ viewability: "PUBLIC", accessibility: "PUBLIC", listed: false })).toBe("Only people with the link");
        expect(copy.memberAccessValue({ viewability: "PUBLIC", accessibility: "MEMBERS_ONLY", listed: true })).toBe("Members only");
        expect(copy.approvalValue(true)).toBe("You approve each one");
        expect(copy.appliesOn("Finance Social Club")).toBe("Applies on Finance Social Club.");
    });
});
