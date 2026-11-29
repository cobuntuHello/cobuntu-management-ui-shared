/**
 * What "Who can see it" and "Who can register / buy" add up to, for the
 * summary card on the access step (creation wizard v2, approved 28 Nov 2026).
 *
 * Two groups walk three steps each, Finds it -> Opens it -> Registers (or Buys
 * it), and the card shows where each group stops.
 *
 * Who can register is never wider than who can see it: the access editor
 * models them as one ordered scale (buy is a subset of view), and someone who
 * cannot open the page cannot register. So "members see, anyone registers" is
 * not a choice; the screen greys "Anyone" out. If it ever arrives here anyway
 * it is read as what it really is, members only.
 */

export type SeeChoice = "everyone" | "members" | "link";
export type ActChoice = "anyone" | "members";
/** y: yes; l: with the link; n: no. */
export type Reach = "y" | "l" | "n";

export interface AccessCombination {
  /** Message key (under createV2.access.combos) for the headline and line. */
  key: "open" | "seeAllActMembers" | "membersOnly" | "linkAnyone" | "linkMembers";
  members: [Reach, Reach, Reach];
  everyoneElse: [Reach, Reach, Reach];
}

export function accessCombination(see: SeeChoice, act: ActChoice): AccessCombination {
  if (see === "everyone" && act === "anyone") return { key: "open", members: ["y", "y", "y"], everyoneElse: ["y", "y", "y"] };
  if (see === "everyone") return { key: "seeAllActMembers", members: ["y", "y", "y"], everyoneElse: ["y", "y", "n"] };
  if (see === "members") return { key: "membersOnly", members: ["y", "y", "y"], everyoneElse: ["n", "n", "n"] };
  if (act === "anyone") return { key: "linkAnyone", members: ["n", "l", "l"], everyoneElse: ["n", "l", "l"] };
  return { key: "linkMembers", members: ["n", "l", "l"], everyoneElse: ["n", "l", "n"] };
}

/** Which "who can register" choices are open for a "who can see it". */
export function actChoicesFor(see: SeeChoice): ActChoice[] {
  return see === "members" ? ["members"] : ["anyone", "members"];
}

/** Why a group stops at a step, for the caption under a greyed step. */
export function stopReason(path: [Reach, Reach, Reach], step: 0 | 1 | 2): "notListed" | "cantOpen" | "membersOnly" | "cantReach" | null {
  if (path[step] !== "n") return null;
  if (step === 0) return "notListed";
  if (step === 1) return "cantOpen";
  return path[1] === "n" ? "cantReach" : "membersOnly";
}
