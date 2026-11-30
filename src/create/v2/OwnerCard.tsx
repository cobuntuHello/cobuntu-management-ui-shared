"use client";

import type { ReactNode } from "react";
import { Check, CircleAlert, CreditCard, Eye, Percent, Tag, Wallet } from "lucide-react";

/**
 * The two "who owns this" cards of the creation wizards (Playful "Own step"
 * boards): a chunky card with the owner's face, then the facts that follow
 * from choosing them, each as a row with a small copper icon tile. A fact that
 * is a warning (e.g. the community has no Stripe yet) reads as a soft amber
 * chip instead of a plain row.
 *
 * Shared by the events, products and courses wizards so the three read alike;
 * each wizard keeps its own copy and data and hands the nodes in.
 */
const FACT_ICONS = [Wallet, Percent, Tag, CreditCard, Eye];

export function OwnerAvatarV2({ shape, src, name }: { shape: "square" | "round"; src: string | null; name: string }) {
  const initial = (name || "?").trim().slice(0, 1).toUpperCase();
  const frame = `flex h-[52px] w-[52px] shrink-0 items-center justify-center overflow-hidden border-2 border-[#efe6dd] bg-[#fff] shadow-[0_3px_0_#efe6dd] ${shape === "square" ? "rounded-[16px]" : "rounded-full"}`;
  return (
    <span aria-hidden className={frame}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className={shape === "square" ? "h-[30px] w-[30px] object-contain" : "h-full w-full object-cover"} />
      ) : (
        <span className="text-[18px] font-semibold text-[#8a6a52]">{initial}</span>
      )}
    </span>
  );
}

export function OwnerCardV2({
  picked, single, disabled, onSelect, avatar, name, sub, facts, warnIndex, footer,
}: {
  picked: boolean;
  /** Only card on the step: nothing to choose, so it is a plain card, always "decided". */
  single?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
  avatar: ReactNode;
  name: ReactNode;
  sub: ReactNode;
  facts: ReactNode[];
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
      <span className="flex items-center gap-3.5">
        {avatar}
        <span className="flex min-w-0 flex-col gap-0.5">
          <b className="truncate text-[21px] font-bold leading-tight tracking-tight text-zinc-900">{name}</b>
          <span className="text-[13.5px] leading-snug text-zinc-500">{sub}</span>
        </span>
      </span>
      <span className="flex flex-col gap-[11px]">
        {facts.map((fact, i) => {
          const warn = i === warnIndex;
          const Icon = warn ? CircleAlert : FACT_ICONS[i % FACT_ICONS.length];
          return (
            <span
              key={i}
              className={`flex items-start gap-[11px] text-[13.5px] leading-[1.45] text-zinc-700 ${warn ? "-mx-2.5 rounded-xl bg-[#fffbeb] px-2.5 py-2" : ""}`}
            >
              <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[9px] ${warn ? "bg-[#fef3c7] text-[#b45309]" : "bg-[#fbf1ea] text-[#a65a2a]"}`}>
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
    </Tag_>
  );
}
