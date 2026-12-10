"use client";

import * as React from "react";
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

const P = { fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
function TileIcon({ tile }: { tile: ManageAccessTile }) {
  const paths: Record<ManageAccessTile, React.ReactNode> = {
    owner: <><circle cx="8" cy="15" r="4" /><path d="M10.85 12.15 19 4M18 5l2 2M15 8l2 2" /></>,
    leader: <path d="M2 7l5 5 5-8 5 8 5-5-2 12H4z" />,
    host: <><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /></>,
    reviewer: <><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></>,
    support: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    viewer: <><circle cx="12" cy="8" r="4" /><path d="M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></>,
    read: <><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>,
    locked: <><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>,
    listed: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></>,
  };
  return <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden {...P}>{paths[tile]}</svg>;
}

/*
 * Option B of the overview mock (Dec 2026): each answer is its own card and
 * leads with a 52px icon in a soft tint of a colour that means something, so
 * the row reads by picture before by word. Roles that come with the community
 * (owner, leader, reviewer) take the community's colour; a co-host is the
 * people green; "can edit" green, read-only and locked grey; "Listed on" the
 * views blue. The same colours as the figures below (StatsStrip).
 */
const TILE_HUE: Record<ManageAccessTile, string> = {
  owner: "var(--brand-color,#cc8450)",
  leader: "var(--brand-color,#cc8450)",
  reviewer: "var(--brand-color,#cc8450)",
  host: "#16a34a",
  support: "#71717a",
  viewer: "#71717a",
  edit: "#16a34a",
  read: "#71717a",
  locked: "#71717a",
  listed: "#2563eb",
};

export const MANAGE_ACCESS_CSS = `
.cbtm-ag{display:grid;grid-template-columns:1fr;gap:12px;font-family:inherit}
.cbtm-ag-cell{display:flex;gap:16px;align-items:center;padding:16px 18px;min-width:0;background:#fff;border:1px solid rgba(21,21,21,.08);border-radius:14px;box-shadow:0 1px 2px rgba(0,0,0,.04)}
.cbtm-ag-tile{width:48px;height:48px;flex:none;border-radius:13px;background:color-mix(in srgb,var(--ag-hue) 11%,transparent);color:var(--ag-hue);display:flex;align-items:center;justify-content:center}
.cbtm-ag-tile svg{width:24px;height:24px}
.cbtm-ag-lbl{margin:0;font-size:12.5px;line-height:1.3;color:rgba(21,21,21,.5);font-weight:500}
.cbtm-ag-word{margin:2px 0 0;font-family:inherit;font-weight:600;font-size:20px;line-height:1.2;color:#151515;letter-spacing:-.01em}
.cbtm-ag-sub{margin:4px 0 0;font-size:13px;line-height:1.45;color:rgba(21,21,21,.6)}
.cbtm-ag-link{all:unset;cursor:pointer;display:inline-flex;align-items:center;min-height:44px;margin:-8px 0;text-decoration:underline;text-decoration-thickness:2px;text-underline-offset:4px;text-decoration-color:#d4d4d8;border-radius:6px}
.cbtm-ag-link:hover{text-decoration-color:#18181b}
.cbtm-ag-link:focus-visible{outline:2px solid #18181b;outline-offset:2px}
@media (min-width:768px){
.cbtm-ag{grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.cbtm-ag-cell{padding:22px}
.cbtm-ag-tile{width:52px;height:52px;border-radius:14px}
.cbtm-ag-tile svg{width:26px;height:26px}
.cbtm-ag-word{font-size:22px}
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

/** You / You can / Listed on: three cards, each led by its coloured icon. */
export function ManageAccessGrid({ onOpenListings, className, ...input }: ManageAccessGridProps) {
  const t = useSharedT(MANAGE_ACCESS_NS);
  const facts = manageAccessFacts(input);
  const cell = (id: string, label: string, c: ManageAccessCell, word: React.ReactNode) => (
    <div className="cbtm-ag-cell" data-testid={`manage-access-${id}`} data-tile={c.tile} style={{ "--ag-hue": TILE_HUE[c.tile] } as React.CSSProperties}>
      <span className="cbtm-ag-tile" aria-hidden><TileIcon tile={c.tile} /></span>
      <div style={{ minWidth: 0 }}>
        <p className="cbtm-ag-lbl">{label}</p>
        <p className="cbtm-ag-word">{word}</p>
        {c.sub ? <p className="cbtm-ag-sub">{say(t, c.sub)}</p> : null}
      </div>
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
        onOpenListings ? <button type="button" className="cbtm-ag-link" onClick={onOpenListings}>{listedWord}</button> : listedWord,
      )}
    </section>
  );
}
