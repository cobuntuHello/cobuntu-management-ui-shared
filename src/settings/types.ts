import type * as React from "react";

/**
 * The item kind, said as what people get: tickets (events), enrolments
 * (courses), purchases (products). The same `unit` the Affiliates tab uses, so
 * each language gets a whole sentence per kind instead of an English noun
 * glued into one.
 */
export type SettingsUnit = "tickets" | "enrolments" | "purchases";

/** The six glyphs the standard rows use. A row may pass its own node instead. */
export type SettingsIconName =
    | "visibility"
    | "access"
    | "landingPage"
    | "afterCheckout"
    | "approval"
    | "refundPolicy";

interface SettingsRowBase {
    /** Stable key, also used as the row's test id (`settings-row-<id>`). */
    id: string;
    label: string;
    /** The current value, or for a disabled row the reason ("Add a price first"). */
    value: string;
    icon?: SettingsIconName | React.ReactNode;
}

/** A real button that opens something. The host opens its own modal from `onClick`. */
export interface SettingsActionRow extends SettingsRowBase {
    kind: "action";
    onClick: () => void;
}

/** Shown with its value and a lock, never clickable: someone else decides it. */
export interface SettingsLockedRow extends SettingsRowBase {
    kind: "locked";
}

/** Greyed out, the value says why ("Add a paid ticket first"). Not clickable. */
export interface SettingsDisabledRow extends SettingsRowBase {
    kind: "disabled";
}

export type SettingsRow = SettingsActionRow | SettingsLockedRow | SettingsDisabledRow;

export interface SettingsGroup {
    id: string;
    title: string;
    /** One muted line under the title ("Applies on Finance Social Club."). */
    helper?: React.ReactNode;
    /** Why some rows here are locked ("Only community leaders with event permissions can change these."). */
    lockedNote?: React.ReactNode;
    rows: SettingsRow[];
}

/** `viewability` / `accessibility` on events, products and courses. */
export type CommunityVisibility = "PUBLIC" | "MEMBERS_ONLY";

/** What a member-owned item stores for who can see and who can register. */
export interface MemberAccessState {
    viewability: CommunityVisibility;
    accessibility: CommunityVisibility;
    /** `events.listed` / `products.listed`. Absent on an older payload: treated as listed. */
    listed?: boolean | null;
}

/** What MemberAccessModal hands to `onSave`. Only the fields its choice decides. */
export interface MemberAccessPatch {
    viewability?: CommunityVisibility;
    accessibility?: CommunityVisibility;
    listed?: boolean;
}

/** Who can see a member-owned item. */
export type MemberViewChoice = "everyone" | "members" | "link";
/** Who can register for (enrol in, buy) a member-owned item. */
export type MemberBuyChoice = "anyone" | "members";
