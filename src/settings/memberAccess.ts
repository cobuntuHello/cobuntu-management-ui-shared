import type {
    MemberAccessPatch,
    MemberAccessState,
    MemberBuyChoice,
    MemberViewChoice,
} from "./types";

/*
 * Who can see and who can register for a MEMBER-owned item, as choices.
 *
 * ── Three choices on two columns (T-444, decisions 4 and 5) ─────────────────
 *
 *   Everyone                                 viewability PUBLIC,       listed
 *   Members of the communities that list it  viewability MEMBERS_ONLY, listed
 *   Only people with the link                viewability PUBLIC,       NOT listed
 *
 * "Private" is not a fourth setting: it is Only people with the link plus
 * Approval, and the link choice says so in words.
 *
 * ── Why the members choice also writes `listed: true` ───────────────────────
 *
 * Its promise is "each community shows it to its own members". An unlisted
 * item is left out of every list, members' included, so moving from the link
 * choice to members without listing it again would keep it out of the very
 * lists the members look at.
 *
 * ── Why the members choice also writes `accessibility: MEMBERS_ONLY` ────────
 *
 * Registering can never be more open than seeing. The server clamps that, but
 * only when the same write carries `accessibility`
 * (clampAccessibilityToViewability on the backend): a write of viewability
 * alone leaves a PUBLIC accessibility on the row, the one state the clamp
 * exists to prevent. So the patch carries both.
 */

/** The view choice an item is on now. */
export function memberViewChoice(state: MemberAccessState): MemberViewChoice {
    if (state.viewability === "MEMBERS_ONLY") return "members";
    return state.listed === false ? "link" : "everyone";
}

/** What to save for a view choice. */
export function memberViewPatch(choice: MemberViewChoice): MemberAccessPatch {
    switch (choice) {
        case "everyone":
            return { viewability: "PUBLIC", listed: true };
        case "members":
            return { viewability: "MEMBERS_ONLY", accessibility: "MEMBERS_ONLY", listed: true };
        case "link":
            return { viewability: "PUBLIC", listed: false };
    }
}

/**
 * The register choice an item is on now. A members-only item counts as members
 * here even if an old row still says PUBLIC: that is what the server enforces.
 */
export function memberBuyChoice(state: MemberAccessState): MemberBuyChoice {
    if (state.viewability === "MEMBERS_ONLY" || state.accessibility === "MEMBERS_ONLY") return "members";
    return "anyone";
}

/** What to save for a register choice. */
export function memberBuyPatch(choice: MemberBuyChoice): MemberAccessPatch {
    return { accessibility: choice === "anyone" ? "PUBLIC" : "MEMBERS_ONLY" };
}

/**
 * Whether a register choice is allowed given who can see the item. "Anyone who
 * can see it" on a members-only item would be more open than seeing it.
 */
export function canChooseBuy(choice: MemberBuyChoice, state: MemberAccessState): boolean {
    return choice === "members" || state.viewability !== "MEMBERS_ONLY";
}
