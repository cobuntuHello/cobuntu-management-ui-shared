"use client";

import type { ReactNode } from "react";
import { Check, CircleAlert, Clock, CreditCard, Eye, Percent, Tag, Wallet } from "lucide-react";

/**
 * The two "who owns this" cards of the creation wizards ("Own step"
 * boards): a hairline card with the owner's face, then the facts that follow
 * from choosing them, each as a row with a small grey icon well. A fact that
 * is a warning (e.g. the community has no Stripe yet) reads as a soft amber
 * chip instead of a plain row.
 *
 * Shared by the events, products and courses wizards so the three read alike;
 * each wizard keeps its own copy and data and hands the nodes in.
 */
const FACT_ICONS = [Wallet, Percent, Tag, CreditCard, Eye];

export function OwnerAvatarV2({ shape, src, name }: { shape: "square" | "round"; src: string | null; name: string }) {
  const initial = (name || "?").trim().slice(0, 1).toUpperCase();
  // fixed-colour: a logo or a photo is drawn on white, whatever the page
  const frame = `flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden border border-black/[.08] ${src ? "bg-[#fff]" : "bg-[color:var(--mg-well-flat,#fff)]"} ${shape === "square" ? "rounded-[14px]" : "rounded-full"}`;
  return (
    <span aria-hidden className={frame}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className={shape === "square" ? "h-[30px] w-[30px] object-contain" : "h-full w-full object-cover"} />
      ) : (
        <span className="text-[18px] font-semibold text-zinc-500">{initial}</span>
      )}
    </span>
  );
}

/** One line of the scannable card: a short label, and what it comes to for this owner. */
export interface OwnerRowV2 {
  label: ReactNode;
  value: ReactNode;
}

/**
 * What happens to the item once it is created, as a quiet band at the foot of
 * the card. `live` goes on the shelf at once; `review` waits for the
 * community's leaders. Told apart by the icon and the words, never by colour
 * alone, and the band is the card's only coloured element.
 */
export interface OwnerStatusV2 {
  tone: "live" | "review";
  text: ReactNode;
}

export function OwnerCardV2({
  picked, single, disabled, onSelect, avatar, name, sub, facts, warnIndex, footer, rows, status,
}: {
  picked: boolean;
  /** Only card on the step: nothing to choose, so it is a plain card, always "decided". */
  single?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  avatar: ReactNode;
  name: ReactNode;
  sub: ReactNode;
  /** The card's body as sentences. Used when `rows` is not given. */
  facts?: ReactNode[];
  /**
   * The card's body as label / value lines, one short value each. Two cards
   * given the same labels line up row for row, which is what makes the choice
   * between them readable at a glance. Takes the place of `facts`.
   */
  rows?: OwnerRowV2[];
  /** With `rows`: the outcome band under them. */
  status?: OwnerStatusV2;
  /** Index of a fact to show as a warning. */
  warnIndex?: number;
  /** Extra row under the facts (the single card's reason). */
  footer?: ReactNode;
}) {
  const Tag_ = single ? "div" : "button";
  const active = single ? true : picked;
  return (
    <Tag_
      {...(single ? {} : { type: "button", role: "radio", "aria-checked": active, disabled, onClick: onSelect })}
      className="cw2-pick relative flex h-full flex-col gap-[18px] text-left !p-[22px] !rounded-[22px] disabled:opacity-50"
      style={single ? { borderColor: "var(--cw2-accent, #cc8450)", background: "var(--cw2-wash, #fffaf6)" } : undefined}
    >
      {active && !single && (
        <span className="cw2-pickmark" aria-hidden><Check size={16} strokeWidth={3} /></span>
      )}
      {rows ? (
        <>
          <span className="flex flex-col gap-3">
            {avatar}
            {/* Room for a two-line name, so the rows below start at the same height on both cards. */}
            <span className="flex min-h-[76px] min-w-0 flex-col gap-0.5">
              <b className="text-[21px] font-bold leading-tight tracking-tight text-zinc-900">{name}</b>
              <span className="text-[13.5px] leading-snug text-zinc-500">{sub}</span>
            </span>
          </span>
          <span className="flex flex-col border-t border-[color:var(--mg-line,#f1e8e1)]">
            {rows.map((r, i) => (
              <span key={i} className="flex min-h-[52px] items-center justify-between gap-3 border-b border-[color:var(--mg-line,#f1e8e1)] text-[13px]">
                <span className="text-zinc-500">{r.label}</span>
                <b className="text-right text-[14.5px] font-bold text-zinc-900">{r.value}</b>
              </span>
            ))}
          </span>
          {status ? (
            <span
              className={`mt-auto flex min-h-[52px] items-center gap-2.5 rounded-[14px] px-3.5 text-[14px] font-semibold text-zinc-900 ${status.tone === "live" ? "bg-[color:var(--mg-ok-wash,#e8f4ec)]" : "bg-[color:var(--mg-warn-wash,#fbf1dc)]"}`}
              data-status={status.tone}
            >
              {status.tone === "live" ? <Check size={20} strokeWidth={2} aria-hidden /> : <Clock size={20} strokeWidth={2} aria-hidden />}
              <span>{status.text}</span>
            </span>
          ) : null}
        </>
      ) : (
      <>
      <span className="flex items-center gap-3.5">
        {avatar}
        <span className="flex min-w-0 flex-col gap-0.5">
          <b className="truncate text-[21px] font-bold leading-tight tracking-tight text-zinc-900">{name}</b>
          <span className="text-[13.5px] leading-snug text-zinc-500">{sub}</span>
        </span>
      </span>
      <span className="flex flex-col gap-[11px]">
        {(facts ?? []).map((fact, i) => {
          const warn = i === warnIndex;
          const Icon = warn ? CircleAlert : FACT_ICONS[i % FACT_ICONS.length];
          return (
            <span
              key={i}
              className={`flex items-start gap-[11px] text-[13.5px] leading-[1.45] text-zinc-700 ${warn ? "-mx-2.5 rounded-xl bg-[color:var(--mg-warn-wash,#fffbeb)] px-2.5 py-2" : ""}`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] ${warn ? "bg-[color:var(--mg-warn-wash,#fef3c7)] text-[color:var(--mg-warn,#b45309)]" : ""}`}
                // The accent's wash and ink, with the copper pair they replaced as the fallback.
                style={warn ? undefined : { background: "color-mix(in srgb, var(--brand-color, #cc8450) 10%, var(--mg-paper,#fff))", color: "var(--brand-text, #a65a2a)" }}
              >
                <Icon size={15} strokeWidth={2} />
              </span>
              <span className="pt-1">{fact}</span>
            </span>
          );
        })}
        {footer ? (
          <span className="flex items-start gap-[11px] text-[13.5px] leading-[1.45] text-zinc-700">
            <span className="h-7 w-7 shrink-0" />
            <span className="pt-1">{footer}</span>
          </span>
        ) : null}
      </span>
      </>
      )}
    </Tag_>
  );
}
