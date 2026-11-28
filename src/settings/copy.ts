"use client";

import * as React from "react";
import { useSharedT } from "../i18n";
import { safeLocale } from "../referrals/money";
import { memberBuyChoice, memberViewChoice } from "./memberAccess";
import type { MemberAccessState, SettingsUnit } from "./types";

/** Every Settings drawer string lives under this key, in the package's English and the app's messages. */
export const SETTINGS_DRAWER_NS = "shared.managementUi.settingsDrawer";

/**
 * "PBN", "PBN and FSC", "PBN, FSC and Impact Hub" in the reader's language.
 * Intl does the joining, so no language has to translate an "and" pattern.
 */
export function formatCommunityList(names: string[], locale = "en-GB"): string {
    const clean = names.map((n) => n.trim()).filter(Boolean);
    try {
        return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(clean);
    } catch {
        return clean.join(", ");
    }
}

/** formatCommunityList in the host's locale (`shared.managementUi.locale`). */
export function useCommunityList(): (names: string[]) => string {
    const root = useSharedT("shared.managementUi");
    const locale = safeLocale(root("locale"));
    return React.useCallback((names: string[]) => formatCommunityList(names, locale), [locale]);
}

/**
 * The drawer's words, for the host that builds its groups and rows.
 *
 * The drawer renders whatever groups it is given, so the words for them have
 * to reach the host. They come from here rather than from each package's own
 * messages so that events, products and courses say exactly the same thing
 * (T-444 decision 1: same rows, same order, same words), and translators see
 * each string once.
 */
export interface SettingsDrawerCopy {
    title: string;
    groups: {
        /** "Who can find it": Visibility, Access. */
        find: string;
        /** "Where people go": Landing page, After checkout. */
        go: string;
        /** "How you sell": Approval, Refund policy. */
        sell: string;
    };
    rows: {
        visibility: string;
        access: string;
        landingPage: string;
        afterCheckout: string;
        approval: string;
        refundPolicy: string;
    };
    values: {
        everyone: string;
        membersOnly: string;
        onlyWithLink: string;
        /** "Cobuntu event page" / "Cobuntu course page" / "Cobuntu product page". */
        cobuntuPage: string;
        ownPage: string;
        normalConfirmation: string;
        membershipUpsell: string;
        sendToPage: string;
        confirmInstantly: string;
        approveEach: string;
        standardRefunds: string;
        noSelfServiceRefunds: string;
        /** The disabled refund row's reason on a free item. */
        addPaidFirst: string;
    };
    /** Under "Who can find it" for a leader whose rows are locked. */
    lockedNote: string;
    /** The drawer note on an event that has ended. */
    endedNote: string;
    /** Group helper on a community's own item: "Applies on Finance Social Club." */
    appliesOn: (community: string) => string;
    /** Group helper on a member's own item, naming the communities that list it. */
    memberHelper: (listedIn: string[]) => string;
    /** The Visibility row's value on a member's own item. */
    memberVisibilityValue: (state: MemberAccessState) => string;
    /** The Access row's value on a member's own item. */
    memberAccessValue: (state: MemberAccessState) => string;
    /** The Approval row's value. */
    approvalValue: (requiresApproval: boolean) => string;
}

export function useSettingsDrawerCopy(unit: SettingsUnit): SettingsDrawerCopy {
    const t = useSharedT(SETTINGS_DRAWER_NS);
    const list = useCommunityList();
    return React.useMemo(() => {
        const values = {
            everyone: t("everyone"),
            membersOnly: t("membersOnly"),
            onlyWithLink: t("onlyWithLink"),
            cobuntuPage: t("cobuntuPage", { unit }),
            ownPage: t("ownPage"),
            normalConfirmation: t("normalConfirmation"),
            membershipUpsell: t("membershipUpsell"),
            sendToPage: t("sendToPage"),
            confirmInstantly: t("confirmInstantly"),
            approveEach: t("approveEach"),
            standardRefunds: t("standardRefunds"),
            noSelfServiceRefunds: t("noSelfServiceRefunds"),
            addPaidFirst: t("addPaidFirst", { unit }),
        };
        const viewValue = { everyone: values.everyone, members: values.membersOnly, link: values.onlyWithLink } as const;
        return {
            title: t("title"),
            groups: { find: t("groupFind"), go: t("groupGo"), sell: t("groupSell") },
            rows: {
                visibility: t("visibility"),
                access: t("access"),
                landingPage: t("landingPage"),
                afterCheckout: t("afterCheckout"),
                approval: t("approval"),
                refundPolicy: t("refundPolicy"),
            },
            values,
            lockedNote: t("lockedNote", { unit }),
            endedNote: t("endedNote"),
            appliesOn: (community: string) => t("appliesOn", { community }),
            memberHelper: (listedIn: string[]) =>
                listedIn.length > 0
                    ? t("listedBy", { unit, communities: list(listedIn) })
                    : t("listedByNobody", { unit }),
            memberVisibilityValue: (state: MemberAccessState) => viewValue[memberViewChoice(state)],
            memberAccessValue: (state: MemberAccessState) =>
                memberBuyChoice(state) === "members" ? values.membersOnly : values.everyone,
            approvalValue: (requiresApproval: boolean) => (requiresApproval ? values.approveEach : values.confirmInstantly),
        };
    }, [t, unit, list]);
}
