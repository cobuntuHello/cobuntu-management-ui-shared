"use client";

import type { ReactNode } from "react";
import { Check, Eye, Globe, Link2, Lock, Search, ShoppingBag, Ticket, Users, X } from "lucide-react";
import { useSharedT } from "../../i18n";
import type { CreateKindV2 } from "../createWizardV2";
import { accessCombination, stopReason, type ActChoice, type Reach, type SeeChoice } from "./access";
import { WizardMotionStyles } from "./motion";

/**
 * "What this adds up to": the two access settings drawn as two little paths,
 * one for members and one for everyone else, each walking Finds it -> Opens it
 * -> Registers (Buys it, Enrols) and stopping where the settings stop them.
 *
 * The user asked for it on 28 Nov: hosts should understand the flow they are
 * creating, not just two separate answers. Approved design: canvas board
 * AccessCombos.
 */
export function AccessSummaryCard({ kind, see, act }: { kind: CreateKindV2; see: SeeChoice; act: ActChoice }) {
  const t = useSharedT("shared.managementUi.createV2.access");
  const combo = accessCombination(see, act);
  const verb = kind === "event" ? "register" : kind === "course" ? "enrol" : "buy";
  const steps = [
    { Icon: Search, label: t("findsIt") },
    { Icon: Eye, label: t("opensIt") },
    { Icon: kind === "event" ? Ticket : ShoppingBag, label: t(kind === "event" ? "registers" : kind === "course" ? "enrols" : "buysIt") },
  ];
  const HeadIcon = combo.key === "open" ? Globe : combo.key.startsWith("link") ? Link2 : Users;

  return (
    <div className="cw2 cw2-card mt-3.5 overflow-hidden">
      <WizardMotionStyles />
      <div className="flex items-start gap-3 border-b border-zinc-100 px-4 py-3.5" style={{ background: "var(--mg-wash,#fbf6f1)" }}>
        <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[13px]" style={{ background: "var(--cw2-wash)", color: "var(--cw2-ink)" }}>
          <HeadIcon size={17} />
        </span>
        <span className="flex flex-1 flex-col gap-0.5">
          <span className="text-[12.5px] font-medium text-zinc-400">{t("heading")}</span>
          <b className="text-[15px] font-semibold text-zinc-900">{t(`combos.${combo.key}`, { act: verb, kind })}</b>
          <span className="text-[13px] leading-snug text-zinc-600">{t(`combos.${combo.key}Line`, { act: verb, kind })}</span>
        </span>
      </div>
      <div className="px-4">
        <Lane icon={<Users size={14} />} who={t("members")} path={combo.members} steps={steps} kind={kind} first t={t} />
        <Lane icon={<Globe size={14} />} who={t("everyoneElse")} path={combo.everyoneElse} steps={steps} kind={kind} t={t} />
      </div>
    </div>
  );
}

type T = ReturnType<typeof useSharedT>;

function Lane({ icon, who, path, steps, kind, first, t }: {
  icon: ReactNode;
  who: string;
  path: [Reach, Reach, Reach];
  steps: Array<{ Icon: typeof Search; label: string }>;
  kind: CreateKindV2;
  first?: boolean;
  t: T;
}) {
  const reaches = path[2] !== "n";
  const buys = kind !== "event";
  return (
    <div className={`grid grid-cols-[140px_1fr] items-start gap-2 pb-3 pt-3.5 ${first ? "" : "border-t border-zinc-100"}`}>
      <span className="flex flex-col gap-1.5 pt-1">
        <span className="flex items-center gap-2 text-[13px] font-semibold text-zinc-900">
          <span className="flex h-7 w-7 flex-none items-center justify-center rounded-full bg-zinc-100 text-zinc-600">{icon}</span>
          {who}
        </span>
        <span className={`flex items-center gap-1.5 text-xs font-semibold ${reaches ? "text-green-700" : "text-zinc-400"}`}>
          {reaches ? <Check size={13} strokeWidth={3} /> : <X size={12} strokeWidth={2.6} />}
          {reaches ? t(buys ? "canBuy" : "canCome") : t(buys ? "cantBuy" : "cantCome")}
        </span>
      </span>
      <div className="relative grid grid-cols-3">
        {[0, 1].map((i) => {
          const ok = path[i] !== "n" && path[i + 1] !== "n";
          return (
            <span
              key={i}
              aria-hidden
              className="cw2-grow absolute top-[17px] h-0.5"
              style={{
                left: `${16.67 + 33.33 * i}%`,
                width: "33.33%",
                background: ok ? "color-mix(in srgb, var(--cw2-accent) 40%, var(--mg-paper,#fff))" : "repeating-linear-gradient(90deg,#e4e4e7 0 5px,transparent 5px 9px)",
              }}
            />
          );
        })}
        {steps.map(({ Icon, label }, i) => {
          const k = path[i]!;
          const reason = stopReason(path, i as 0 | 1 | 2);
          return (
            <span key={label} className="relative z-[1] flex flex-col items-center gap-1.5 text-center">
              <span
                className="cw2-pop relative flex h-9 w-9 items-center justify-center rounded-full box-border"
                style={{
                  animationDelay: `${(first ? 0.35 : 0.65) + i * 0.1}s`,
                  ...(k === "y"
                    ? { background: "var(--cw2-wash)", border: "1px solid color-mix(in srgb, var(--cw2-accent) 40%, var(--mg-paper,#fff))", color: "var(--cw2-ink)" }
                    : k === "l"
                      ? { background: "var(--mg-paper,#fff)", border: "1px dashed var(--cw2-accent)", color: "var(--cw2-ink)" }
                      : { background: "color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent)", border: "1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)", color: "color-mix(in srgb,var(--mg-ink,#151515) 30%,transparent)" }),
                }}
              >
                <Icon size={16} />
                {k !== "y" && (
                  <span
                    className="absolute -bottom-1 -right-1.5 flex h-[18px] w-[18px] items-center justify-center rounded-full"
                    style={k === "l" ? { background: "var(--cw2-accent)", color: "var(--cw2-on)" } : { background: "#a1a1aa", color: "var(--brand-contrast,#fff)" }}
                  >
                    {k === "l" ? <Link2 size={10} strokeWidth={2.6} /> : <Lock size={10} strokeWidth={2.6} />}
                  </span>
                )}
              </span>
              <span className="flex flex-col gap-px leading-tight">
                <span className={`text-xs ${k === "n" ? "font-medium text-zinc-400" : "font-semibold text-zinc-700"}`}>{label}</span>
                {k === "l" && <span className="text-[11px]" style={{ color: "var(--cw2-ink)" }}>{t("withLink")}</span>}
                {reason && <span className="text-[11px] text-zinc-400">{t(reason)}</span>}
              </span>
            </span>
          );
        })}
      </div>
    </div>
  );
}
