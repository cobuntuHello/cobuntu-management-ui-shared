"use client";

import { Calendar, Check, Eye, ShoppingBag, Store } from "lucide-react";
import { useSharedT } from "../../i18n";
import { cn } from "../../lib/cn";
import type { CreateKindV2, TrackerPosition } from "../createWizardV2";

/**
 * Where a personal item is after create: Created -> List it -> Leaders review
 * it -> Live. Shown on the created, package and sent steps (creation wizard v2).
 *
 * Exists because most hosts read "created" as "live" and never learned a
 * second step was needed; the stages say where it is and what comes next.
 */
export function CreateTracker({ kind, position, className }: {
  kind: CreateKindV2;
  position: TrackerPosition;
  className?: string;
}) {
  const t = useSharedT("shared.managementUi.createV2.tracker");
  const { at, listIt } = position;
  const stages = [
    { Icon: Check, title: t("created"), sub: t("createdSub") },
    { Icon: Store, title: t("listIt"), sub: t(listIt === "next" ? "listItNext" : listIt === "now" ? "listItNow" : "listItSent") },
    { Icon: Eye, title: t("review"), sub: t("reviewSub") },
    {
      Icon: kind === "event" ? Calendar : ShoppingBag,
      title: t(kind === "event" ? "liveEvent" : "liveOther"),
      sub: t(kind === "event" ? "liveSubEvent" : kind === "course" ? "liveSubCourse" : "liveSubProduct"),
    },
  ];

  return (
    <div className={cn("cw2-card relative px-2 pb-4 pt-[18px]", className)}>
      <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[38px] h-1.5 rounded-full bg-[#efe6dd]" />
      <span
        aria-hidden
        className="cw2-grow absolute left-[12.5%] top-[38px] h-1.5 rounded-full"
        style={{ width: `${25 * at}%`, background: "var(--cw2-accent)" }}
      />
      <ol aria-label={t("label", { n: at + 1 })} className="relative grid grid-cols-4 list-none m-0 p-0">
        {stages.map(({ Icon, title, sub }, i) => {
          const done = i < at;
          const now = i === at;
          return (
            <li
              key={title}
              aria-current={now ? "step" : undefined}
              className="flex flex-col items-center gap-3 px-1.5 text-center"
            >
              <span
                className={cn(
                  "relative z-[1] flex h-[46px] w-[46px] flex-none items-center justify-center rounded-2xl",
                  now ? "cw2-node-now" : "cw2-pop",
                )}
                style={{
                  transform: "rotate(-4deg)",
                  animationDelay: now ? undefined : `${0.5 + i * 0.2}s`,
                  ...(done
                    ? { background: "var(--cw2-accent)", color: "var(--cw2-on)", boxShadow: "0 4px 0 var(--cw2-edge)" }
                    : now
                      ? { background: "#fff", color: "var(--cw2-ink)", border: "3px solid var(--cw2-accent)", boxShadow: "0 4px 0 var(--cw2-edge)" }
                      : { background: "#f6f2ee", color: "#b7aca1", border: "2px solid #ebe3db", boxShadow: "0 4px 0 #e3d9ce" }),
                }}
              >
                {done ? <Check size={18} strokeWidth={3} /> : <Icon size={18} />}
              </span>
              <span className="flex flex-col gap-0.5 leading-tight">
                <b className={cn("text-[14.5px] font-semibold", i > at ? "text-zinc-400" : "text-zinc-900")}>{title}</b>
                <span
                  className={cn("text-xs leading-snug", now ? "font-semibold" : "text-zinc-500")}
                  style={now ? { color: "var(--cw2-ink)" } : undefined}
                >
                  {sub}
                </span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
