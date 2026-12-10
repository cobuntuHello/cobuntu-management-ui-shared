"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { ActionModalShell } from "../ui/ActionModalShell";
import { SETTINGS_DRAWER_NS, useCommunityList } from "./copy";
import { InfoIcon } from "./icons";
import {
    canChooseBuy,
    memberBuyChoice,
    memberBuyPatch,
    memberViewChoice,
    memberViewPatch,
} from "./memberAccess";
import { ModalActions, RadioCard } from "./RadioCard";
import { ERROR, MUTED } from "./tokens";
import type {
    CommunityVisibility,
    MemberAccessPatch,
    MemberAccessState,
    MemberBuyChoice,
    MemberViewChoice,
    SettingsUnit,
} from "./types";
import { Users } from "lucide-react";

/**
 * Who can see, and who can register for, an item a MEMBER owns (T-444
 * decision 4). One component, two axes:
 *
 *   axis "view"  Everyone / Members of the communities that list it /
 *                Only people with the link
 *   axis "buy"   Anyone who can see it / Members of the communities that list it
 *
 * A community's own item does NOT use this: it keeps its membership-tier
 * pickers (decision 7). A member's item has no tiers of its own; "members"
 * means the members of each community that lists it, each community showing
 * it to its own (enforced per community on the server since T-444 step 1).
 *
 * ── The communities, by name ────────────────────────────────────────────────
 *
 * "Members of the communities that list it" is abstract until it says who:
 * "Today that is PBN." With nobody listing the item, members-only means only
 * its own people (hosts, or the owner and collaborators) until a community
 * does (decision 8), and the card says that instead.
 *
 * ── Only people with the link is not private ────────────────────────────────
 *
 * It keeps the item out of every list and search, and nothing more: anyone
 * holding the link can still open it and register. The card says so, and
 * points at Approval as the way to choose who gets in (decision 5).
 *
 * ── Registering never more open than seeing ─────────────────────────────────
 *
 * On a members-only item, "Anyone who can see it" stays visible but disabled,
 * with the reason. The server clamps the same rule; see memberAccess.ts for
 * why the view patch carries accessibility too.
 */
export interface MemberAccessModalProps {
    isOpen: boolean;
    onClose: () => void;
    axis: "view" | "buy";
    unit: SettingsUnit;
    /** The item's name, for the title ("Who can see The Build Room?"). */
    itemName: string;
    /** Names of the communities that list the item now. Empty when none does. */
    listedIn: string[];
    viewability: CommunityVisibility;
    accessibility: CommunityVisibility;
    /** `listed` on the item. Absent on an older payload: treated as listed. */
    listed?: boolean | null;
    /** Receives only the fields the chosen card decides. */
    onSave: (patch: MemberAccessPatch) => Promise<void> | void;
}

export function MemberAccessModal(props: MemberAccessModalProps) {
    const { isOpen, onClose, axis, unit, itemName, listedIn, onSave } = props;
    const t = useSharedT(SETTINGS_DRAWER_NS);
    const list = useCommunityList();
    const name = React.useId();
    const state: MemberAccessState = {
        viewability: props.viewability,
        accessibility: props.accessibility,
        listed: props.listed,
    };
    const initial: MemberViewChoice | MemberBuyChoice = axis === "view" ? memberViewChoice(state) : memberBuyChoice(state);
    const [choice, setChoice] = React.useState<MemberViewChoice | MemberBuyChoice>(initial);
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);

    // Each opening starts from what is saved.
    React.useEffect(() => {
        if (isOpen) {
            setChoice(initial);
            setError(null);
        }
    }, [isOpen, initial]);

    const communities = listedIn.length > 0 ? list(listedIn) : null;
    const anyoneAllowed = canChooseBuy("anyone", state);

    async function save() {
        if (busy || choice === initial) return;
        let patch: MemberAccessPatch;
        if (axis === "view") {
            patch = memberViewPatch(choice as MemberViewChoice);
        } else {
            // Never more open than seeing, whatever the radios were made to say.
            if (!canChooseBuy(choice as MemberBuyChoice, state)) return;
            patch = memberBuyPatch(choice as MemberBuyChoice);
        }
        setBusy(true);
        setError(null);
        try {
            await onSave(patch);
            onClose();
        } catch (e: unknown) {
            const message = e instanceof Error ? e.message : typeof e === "string" ? e : "";
            setError(message || t("memberAccess.failed"));
        } finally {
            setBusy(false);
        }
    }

    const title = axis === "view"
        ? t("memberAccess.viewTitle", { name: itemName })
        : t("memberAccess.buyTitle", { unit, name: itemName });

    return (
        <ActionModalShell
          icon={<Users />}
            title={title}
            subtitle={t("memberAccess.subtitle", { unit })}
            isOpen={isOpen}
            onClose={onClose}
            footer={
                <ModalActions
                    cancelLabel={t("cancel")}
                    saveLabel={busy ? t("saving") : t("save")}
                    onCancel={onClose}
                    onSave={() => void save()}
                    saveDisabled={choice === initial}
                    busy={busy}
                />
            }
        >
            {/* ActionModalShell leaves the body's padding to its content. */}
            <div className="space-y-3 px-5 py-4 sm:px-6" data-testid={`member-access-${axis}`}>
                <fieldset className="space-y-2.5">
                    <legend className="sr-only">{title}</legend>
                    {axis === "view" ? (
                        <>
                            <RadioCard
                                name={name}
                                value="everyone"
                                checked={choice === "everyone"}
                                onSelect={setChoice}
                                title={t("memberAccess.everyone")}
                                body={t("memberAccess.everyoneBody")}
                            />
                            <RadioCard
                                name={name}
                                value="members"
                                checked={choice === "members"}
                                onSelect={setChoice}
                                title={t("memberAccess.members")}
                                body={communities
                                    ? t("memberAccess.membersBody", { communities })
                                    : t("memberAccess.membersBodyNobody", { unit })}
                            />
                            <RadioCard
                                name={name}
                                value="link"
                                checked={choice === "link"}
                                onSelect={setChoice}
                                title={t("memberAccess.link")}
                                body={t("memberAccess.linkBody", { unit })}
                            />
                        </>
                    ) : (
                        <>
                            <RadioCard
                                name={name}
                                value="anyone"
                                checked={choice === "anyone"}
                                disabled={!anyoneAllowed}
                                onSelect={setChoice}
                                title={t("memberAccess.anyone")}
                                body={t("memberAccess.anyoneBody", { unit })}
                                reason={t("memberAccess.buyCeiling", { unit })}
                            />
                            <RadioCard
                                name={name}
                                value="members"
                                checked={choice === "members"}
                                onSelect={setChoice}
                                title={t("memberAccess.members")}
                                body={communities
                                    ? t("memberAccess.buyMembersBody", { unit, communities })
                                    : t("memberAccess.buyMembersBodyNobody", { unit })}
                            />
                        </>
                    )}
                </fieldset>
                {axis === "view" ? (
                    <p className="flex gap-2 text-[12.5px] leading-[18px]" style={{ color: MUTED }}>
                        <span className="flex shrink-0 pt-[1px]"><InfoIcon /></span>
                        <span>{t("memberAccess.viewFootnote", { unit })}</span>
                    </p>
                ) : null}
                {error ? <p role="alert" className="text-[12.5px]" style={{ color: ERROR }}>{error}</p> : null}
            </div>
        </ActionModalShell>
    );
}
