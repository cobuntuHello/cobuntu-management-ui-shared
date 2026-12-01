"use client";

import { ChevronRight, Plus } from "lucide-react";
import type { ReactNode } from "react";
import { WizardMotionStyles } from "./motion";

/**
 * The rows of a v2 form step, as drawn on the approved playful boards
 * ("Tickets & sign-up", "Variants & sign-up"): chunky white cards with a warm
 * edge that lift under the pointer, a tinted icon bubble, a title with its one
 * line of what it holds, and a value, chevron or toggle on the right.
 *
 * One set of pieces for events, products and courses, so the three steps cannot
 * drift apart again. Buttons keep their normal design: nothing here is a button
 * in the footer sense, they are rows that open something.
 *
 * Rendered inside a `.cw2` ancestor (StepStage provides one), which supplies
 * the accent, its edge and the wash.
 */

/**
 * The tile tone of each "For the whole event / product / course" row.
 *
 * Every row there gets its own tone so they stop reading as one undifferentiated
 * stack: capacity and the registration form were both indigo, and require
 * approval had no tile at all, so the three most different settings on the step
 * looked like the same kind of thing. One table, shared by the event, product
 * and course steps, so the three cannot drift.
 */
export const WHOLE_ROW_TONES = {
  /** Event capacity / product stock. */
  capacity: { bg: "#e0f2fe", fg: "#0369a1" },
  /** Registration form / product form. */
  form: { bg: "#f3e8ff", fg: "#7e22ce" },
  /** Member prices. */
  memberPrices: { bg: "#fef3c7", fg: "#b45309" },
  /** Require approval. */
  approval: { bg: "#ccfbf1", fg: "#0f766e" },
  /** What buyers get. */
  included: { bg: "#dcfce7", fg: "#15803d" },
  /** Donations. */
  donations: { bg: "#ffe4e6", fg: "#be123c" },
} as const;
export type WholeRowTone = keyof typeof WHOLE_ROW_TONES;

const tone = (k: WholeRowTone) => ({ background: WHOLE_ROW_TONES[k].bg, color: WHOLE_ROW_TONES[k].fg });

/** The bubble colours the boards use, by what the row is about. */
export const ROW_TINT = {
  /** The whole-item rows, by name (see WHOLE_ROW_TONES). Prefer these. */
  capacity: tone("capacity"),
  form: tone("form"),
  memberPrices: tone("memberPrices"),
  approval: tone("approval"),
  included: tone("included"),
  donations: tone("donations"),
  /** A ticket / variant: the accent's own light tint. */
  accent: { background: "color-mix(in srgb, var(--cw2-accent) 14%, #fff)", color: "var(--cw2-edge)" },
  /** Older names, kept so callers that have not moved over still compile. */
  indigo: { background: "#e0e7ff", color: "#3730a3" },
  amber: tone("memberPrices"),
  green: tone("included"),
  rose: tone("donations"),
  /** No tint (the approval row now takes "approval" instead). */
  plain: { background: "transparent", color: "#52525b" },
} as const;
export type RowTint = keyof typeof ROW_TINT;

/** "TICKETS", "FOR THE WHOLE EVENT", "OPTIONAL". */
export function SectionLabel({ children, className = "mt-7" }: { children: ReactNode; className?: string }) {
  return (
    <>
      <WizardMotionStyles />
      <p className={`cw2-sec ${className}`}>{children}</p>
    </>
  );
}

/** The blue "New" chip beside a title. */
export function NewChip({ children }: { children: ReactNode }) {
  return <span className="cw2-new">{children}</span>;
}

function Bubble({ icon, tint }: { icon: ReactNode; tint: RowTint }) {
  return (
    <span aria-hidden className="cw2-bub" style={ROW_TINT[tint]}>
      {icon}
    </span>
  );
}

/** A row that opens something (a window, a drill-in). */
export function V2Row({
  icon,
  tint,
  title,
  tag,
  sub,
  value,
  onClick,
  testId,
}: {
  icon: ReactNode;
  tint: RowTint;
  title: ReactNode;
  /** A chip after the title, e.g. <NewChip>. */
  tag?: ReactNode;
  sub?: ReactNode;
  /** A short value before the chevron: "26 places", "€65". */
  value?: ReactNode;
  onClick: () => void;
  testId?: string;
}) {
  return (
    <button type="button" className="cw2-row" onClick={onClick} data-testid={testId}>
      <Bubble icon={icon} tint={tint} />
      <span className="cw2-t">
        <b>{title}{tag}</b>
        {sub ? <span>{sub}</span> : null}
      </span>
      {value != null && <span className="shrink-0 text-[14px] text-zinc-700">{value}</span>}
      <ChevronRight size={16} className="shrink-0 text-zinc-300" aria-hidden />
    </button>
  );
}

/** A ticket or variant: its name, what is set on it, and its price. */
export function V2TicketRow({
  icon,
  name,
  sub,
  price,
  priceNeeded,
  onClick,
}: {
  icon: ReactNode;
  name: ReactNode;
  sub?: ReactNode;
  price: ReactNode;
  /** A blank price is not free: say so, in the warning colour. */
  priceNeeded?: boolean;
  onClick: () => void;
}) {
  return (
    <button type="button" className="cw2-row" onClick={onClick}>
      <Bubble icon={icon} tint="accent" />
      <span className="cw2-t">
        <b>{name}</b>
        {sub ? <span>{sub}</span> : null}
      </span>
      <b className="shrink-0 text-[16px] font-bold tabular-nums" style={priceNeeded ? { color: "#b45309", fontSize: 13 } : undefined}>{price}</b>
      <ChevronRight size={16} className="shrink-0 text-zinc-300" aria-hidden />
    </button>
  );
}

/**
 * A row with an on/off switch instead of a chevron.
 *
 * The WHOLE row is the control (a switch you can hit anywhere on its card); the
 * pill on the right only shows whether it is on. It was a card with a tiny
 * switch inside, which asked for a precise click on a 40px target.
 */
export function V2ToggleRow({
  icon,
  tint,
  title,
  sub,
  checked,
  onToggle,
  disabled,
  testId,
}: {
  icon: ReactNode;
  tint: RowTint;
  title: ReactNode;
  sub?: ReactNode;
  checked: boolean;
  onToggle: () => void;
  disabled?: boolean;
  testId?: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={typeof title === "string" ? title : undefined}
      className="cw2-row"
      disabled={disabled}
      onClick={onToggle}
      data-testid={testId}
    >
      <Bubble icon={icon} tint={tint} />
      <span className="cw2-t">
        <b>{title}</b>
        {sub ? <span>{sub}</span> : null}
      </span>
      <span aria-hidden className="cw2-tog" data-on={checked ? "true" : "false"} />
    </button>
  );
}

/** The dashed "Add ticket" / "Add variant" button under a list. */
export function V2AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="cw2-add" onClick={onClick}>
      <Plus size={15} aria-hidden />
      {children}
    </button>
  );
}
