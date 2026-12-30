"use client";

import * as React from "react";
import { ChevronRight } from "lucide-react";
import { useSharedT, type SharedT } from "../i18n";

/**
 * The /manage header's three answers, for events, products and courses alike:
 *
 *   You        what the viewer is to this item (Owner, Co-host, Leader, ...)
 *   You can    what they can change here, and who is paid
 *   Listed on  how many communities carry it
 *
 * ── Why it is here and not in each manage package ───────────────────────────
 *
 * The event and product packages each draw their own header, but the answers
 * must read the same on both: a leader who runs an event and a course should
 * not be told two different things. One resolver, one set of words, one place
 * the apps translate.
 *
 * ── Why the manage page resolves the role, not this file ─────────────────────
 *
 * Who the viewer is depends on payloads only the packages understand (hosts on
 * an event, collaborators on a product). They already classify the viewer
 * (eventManageRelationship / productManageRelationship); this file takes that
 * answer plus the few facts that change the words, and never guesses.
 *
 * ── Mixed roles ─────────────────────────────────────────────────────────────
 *
 * Someone can hold two roles at once (a co-host who also leads a community that
 * lists the event). Three rules settle every mix:
 *   - "You" names the role that grants the most; a second role goes in the line
 *     under it.
 *   - "You can" is what all their roles allow together, and always says who is
 *     paid. An ended item caps everyone at read.
 *   - "Listed on" is the same for every viewer.
 */

export type ManageAccessKind = "event" | "product" | "course";

/**
 * The viewer's primary role, the one that grants the most.
 *
 *   owner               a member's item, and the viewer created it
 *   cohost              a host who is not the owner (events)
 *   collaborator        a collaborator who is not the owner (products, courses)
 *   leaderHosting       leads the community that owns it, and may edit it
 *   leaderNoPermission  leads (or belongs to) the owning community, without the
 *                       permission to edit it
 *   leaderReviewing     leads a community that only lists someone else's item
 *   support             Cobuntu staff in oversight, with no role of their own
 *   null                none of the above; nothing is claimed
 */
export type ManageAccessRole =
  | "owner"
  | "cohost"
  | "collaborator"
  | "leaderHosting"
  | "leaderNoPermission"
  | "leaderReviewing"
  | "support"
  | null;

export interface ManageAccessListing {
  /** The community's display name. */
  name: string;
  /** Asked to list it and not answered yet. */
  waiting?: boolean;
}

export interface ManageAccessInput {
  kind: ManageAccessKind;
  role: ManageAccessRole;
  /** A second role on top of `role`, e.g. a leader who is also on the host list. */
  alsoHost?: boolean;
  /**
   * The community the viewer leads that lists this item, when it is not the
   * owner. For a reviewer it is the community they review it for; for anyone
   * else it is their second role.
   */
  listsIn?: string | null;
  /** Whose item it is: decides who is paid. */
  owner?: { kind: "community" | "person"; name: string } | null;
  /** What the page itself enforces: the truth about editing, after every rule. */
  canEdit: boolean;
  /** An ended event: kept as a record, read only for everyone. */
  ended?: boolean;
  /** Every community that lists it or was asked to (the owner's own included). */
  listings: ManageAccessListing[];
}

export type ManageAccessTile = "owner" | "leader" | "host" | "reviewer" | "support" | "viewer" | "edit" | "read" | "locked" | "listed";

export interface ManageAccessCell {
  tile: ManageAccessTile;
  word: { key: string; values?: Record<string, string | number> };
  sub: { key: string; values?: Record<string, string | number> } | null;
}

export interface ManageAccessFacts {
  you: ManageAccessCell;
  can: ManageAccessCell;
  listed: ManageAccessCell & { live: number; waiting: number };
}

export const MANAGE_ACCESS_NS = "shared.managementUi.manageAccess";

const ROLE_WORD: Record<Exclude<ManageAccessRole, null>, string> = {
  owner: "owner",
  cohost: "cohost",
  collaborator: "collaborator",
  leaderHosting: "leader",
  leaderNoPermission: "leader",
  leaderReviewing: "reviewer",
  support: "support",
};

/** Pure: the three cells as message keys, so the rules can be tested without rendering. */
export function manageAccessFacts(input: ManageAccessInput): ManageAccessFacts {
  const { role, kind, owner, canEdit, ended } = input;
  const listsIn = input.listsIn?.trim() || null;
  const payee = owner?.name?.trim() || null;
  const hostRole = kind === "event" ? "cohost" : "collaborator";

  // ── You ──
  const youTile: ManageAccessTile =
    role === "owner" ? "owner"
    : role === "leaderHosting" || role === "leaderNoPermission" ? "leader"
    : role === "cohost" || role === "collaborator" ? "host"
    : role === "leaderReviewing" ? "reviewer"
    : role === "support" ? "support"
    : "viewer";
  let youSub: ManageAccessCell["sub"] = null;
  if (role === "leaderReviewing") {
    youSub = listsIn ? { key: "reviews", values: { community: listsIn } } : null;
  } else if (role === "leaderHosting" && input.alsoHost) {
    youSub = { key: "alsoHost", values: { role: hostRole } };
  } else if (role && role !== "support" && listsIn) {
    youSub = { key: "alsoLists", values: { community: listsIn } };
  } else if (role === "owner") {
    youSub = { key: "youCreated" };
  } else if (role === "leaderHosting" || role === "leaderNoPermission") {
    youSub = { key: "communityOwns" };
  } else if (role === "support") {
    youSub = { key: "oversight" };
  } else if (payee) {
    youSub = { key: "ownedBy", values: { name: payee } };
  }
  const you: ManageAccessCell = {
    tile: youTile,
    word: { key: "role", values: { role: role ? ROLE_WORD[role] : "viewer" } },
    sub: youSub,
  };

  // ── You can ──
  let can: ManageAccessCell;
  if (ended && !canEdit) {
    can = { tile: "locked", word: { key: "readOnly" }, sub: { key: "ended" } };
  } else if (!canEdit) {
    const sub: ManageAccessCell["sub"] =
      role === "support" ? { key: "supportReads" }
      : role === "leaderNoPermission" ? { key: "noPermission" }
      : role === "leaderReviewing" && listsIn ? { key: "reviewerCan", values: { community: listsIn } }
      : { key: "ownerRuns" };
    can = { tile: "read", word: { key: "readOnly" }, sub };
  } else if (role === "owner" || role === "leaderHosting") {
    can = {
      tile: "edit",
      word: { key: "editAll" },
      sub: role === "owner" ? { key: "paidYou" } : payee ? { key: "paidTo", values: { name: payee } } : null,
    };
  } else if (role === "cohost" || role === "collaborator") {
    can = {
      tile: "edit",
      word: { key: "edit" },
      sub: payee ? { key: "allButPayouts", values: { name: payee } } : { key: "allButPayoutsNoName" },
    };
  } else {
    can = { tile: "edit", word: { key: "edit" }, sub: role === "support" ? { key: "supportEdits" } : null };
  }

  // ── Listed on ──
  const live = input.listings.filter((l) => !l.waiting);
  const waiting = input.listings.length - live.length;
  let listedSub: ManageAccessCell["sub"];
  if (waiting > 0) listedSub = { key: "waiting", values: { count: waiting } };
  else if (live.length === 1) listedSub = { key: "one", values: { name: live[0].name } };
  else if (live.length === 2) listedSub = { key: "two", values: { a: live[0].name, b: live[1].name } };
  else if (live.length > 2) listedSub = { key: "more", values: { name: live[0].name, count: live.length - 1 } };
  else listedSub = { key: "notListedSub" };
  const listed = {
    tile: "listed" as const,
    word: live.length ? { key: "communities", values: { count: live.length } } : { key: "notListed" },
    sub: listedSub,
    live: live.length,
    waiting,
  };

  return { you, can, listed };
}

/*
 * A quiet band, not three cards (Dec 2026). With a coloured icon well and an
 * edge each, the three answers looked like buttons, and the Overview already
 * has the quick actions and the tabs asking to be clicked. They are facts: a
 * faint grey band with no edge, three columns split by hairlines (stacked on a
 * phone), a small label over each word. The only thing in it that looks
 * clickable is the one thing that is: the "Listed on" count. It says so with
 * a chevron, not an underline: it opens a tab on this same page, and a
 * chevron reads as "go deeper here" where an outward arrow would promise a
 * new page.
 */
export const MANAGE_ACCESS_CSS = `
.cbtm-ag{display:grid;grid-template-columns:1fr;gap:0;font-family:inherit;background:color-mix(in srgb,var(--mg-ink,#151515) 2.5%,transparent);border-radius:14px;padding:2px 18px}
.cbtm-ag-cell{min-width:0;padding:14px 0}
.cbtm-ag-cell+.cbtm-ag-cell{border-top:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)}
.cbtm-ag-lbl{margin:0;font-size:12.5px;line-height:1.3;color:color-mix(in srgb,var(--mg-ink,#151515) 44%,transparent);font-weight:500}
.cbtm-ag-word{margin:4px 0 0;font-family:inherit;font-weight:600;font-size:15px;line-height:1.3;color:var(--mg-ink,#151515)}
.cbtm-ag-sub{margin:3px 0 0;font-size:13px;line-height:1.45;color:color-mix(in srgb,var(--mg-ink,#151515) 60%,transparent)}
.cbtm-ag-link{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:4px;min-height:44px;margin:-12px 0;border-radius:6px}
.cbtm-ag-chev{width:16px;height:16px;flex:none;color:color-mix(in srgb,var(--mg-ink,#151515) 35%,transparent);transition:color .15s,transform .15s}
.cbtm-ag-link:hover .cbtm-ag-chev{color:var(--mg-ink,#151515);transform:translateX(2px)}
.cbtm-ag-link:focus-visible{outline:2px solid #18181b;outline-offset:2px}
@media (prefers-reduced-motion:reduce){.cbtm-ag-chev{transition:none}.cbtm-ag-link:hover .cbtm-ag-chev{transform:none}}
@media (min-width:768px){
.cbtm-ag{grid-template-columns:repeat(3,minmax(0,1fr));padding:18px 0}
.cbtm-ag-cell{padding:0 24px}
.cbtm-ag-cell+.cbtm-ag-cell{border-top:0;border-left:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)}
}
`;

function say(t: SharedT, part: { key: string; values?: Record<string, string | number> } | null): string | null {
  return part ? t(part.key, part.values) : null;
}

export interface ManageAccessGridProps extends ManageAccessInput {
  /** Opens the page's Listings tab: the count becomes a link to it. */
  onOpenListings?: () => void;
  className?: string;
}

/** You / You can / Listed on: three columns on one faint band. */
export function ManageAccessGrid({ onOpenListings, className, ...input }: ManageAccessGridProps) {
  const t = useSharedT(MANAGE_ACCESS_NS);
  const facts = manageAccessFacts(input);
  const cell = (id: string, label: string, c: ManageAccessCell, word: React.ReactNode) => (
    <div className="cbtm-ag-cell" data-testid={`manage-access-${id}`} data-tile={c.tile}>
      <p className="cbtm-ag-lbl">{label}</p>
      <p className="cbtm-ag-word">{word}</p>
      {c.sub ? <p className="cbtm-ag-sub">{say(t, c.sub)}</p> : null}
    </div>
  );
  const listedWord = say(t, facts.listed.word);
  return (
    <section className={`cbtm-ag${className ? ` ${className}` : ""}`} aria-label={t("label")} data-testid="manage-access">
      <style>{MANAGE_ACCESS_CSS}</style>
      {cell("you", t("you"), facts.you, say(t, facts.you.word))}
      {cell("can", t("youCan"), facts.can, say(t, facts.can.word))}
      {cell(
        "listed",
        t("listedOn"),
        facts.listed,
        onOpenListings ? (
          <button type="button" className="cbtm-ag-link" onClick={onOpenListings}>
            {listedWord}
            <ChevronRight className="cbtm-ag-chev" aria-hidden="true" data-testid="manage-access-listed-chevron" />
          </button>
        ) : (
          listedWord
        ),
      )}
    </section>
  );
}
