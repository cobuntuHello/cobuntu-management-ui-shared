"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { useSharedT } from "../../i18n";
import { WizardMotionStyles } from "./motion";

/**
 * The frame every v2 step shares: "Step n of total · Title · Next: X", a thick
 * progress bar with the step's icon riding the fill, and the step's title next
 * to a tilted badge. Same accent everywhere; only the icon changes per step.
 */
export function StepProgressV2({ n, total, title, next, icon }: {
  n: number;
  total: number;
  title: string;
  /** The next step's title, or null on the last step. */
  next: string | null;
  icon: ReactNode;
}) {
  const t = useSharedT("shared.managementUi.createStepRail");
  const pct = Math.round((100 * n) / Math.max(total, 1));
  return (
    <div className="cw2">
      <WizardMotionStyles />
      <div className="mt-[22px] flex items-baseline gap-2">
        <span className="text-[13px] font-bold" style={{ color: "var(--cw2-ink)" }}>{t("stepOf", { n, total })}</span>
        <span className="text-zinc-300">·</span>
        <span className="text-[13px] font-semibold text-zinc-900">{title}</span>
        <span className="flex-1" />
        {next && <span className="text-xs text-zinc-600">{next}</span>}
      </div>
      <div
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        className="relative mb-1 mt-3.5 h-4 rounded-full bg-[#efe8e1]"
        style={{ boxShadow: "inset 0 2px 0 rgba(0,0,0,.05)" }}
      >
        <div
          className="cw2-grow cw2-shine relative h-full overflow-hidden rounded-full"
          style={{ width: `${pct}%`, background: "var(--cw2-accent)", transition: "width .6s cubic-bezier(.3,1.25,.5,1)" }}
        >
          <span aria-hidden className="absolute left-2 right-2 top-[3px] h-1 rounded-full bg-white/40" />
        </div>
        {/*
          * The step's icon rides the fill. Inverted: a solid accent knob with a
          * white glyph and a white ring, the same language as the tilted badge
          * beside the title. The first cut was a white disc on the accent bar,
          * which read as a muddy half-transparent circle where the two met.
          * It slides to the next step instead of jumping. The glyph is
          * --cw2-on, so a light community colour gets a dark one.
          */}
        <span
          aria-hidden
          className="absolute top-1/2 -ml-[18px] -mt-[18px] flex h-9 w-9 items-center justify-center rounded-full border-[3px] border-white"
          style={{
            left: `${pct}%`,
            color: "var(--cw2-on)",
            background: "var(--cw2-accent)",
            boxShadow: "0 3px 0 var(--cw2-edge)",
            transition: "left .6s cubic-bezier(.3,1.25,.5,1)",
          }}
        >
          {icon}
        </span>
      </div>
    </div>
  );
}

/**
 * What sits under the progress bar and title: each time the step changes its
 * parts rise in one after another (the approved playful motion).
 *
 * It re-triggers by hand rather than re-mounting: the form behind these steps is
 * one mounted component that holds the seller's work, so a `key` here would
 * throw it away. Dropping the class, forcing a reflow and putting it back
 * restarts the CSS animation on elements that never left the tree.
 *
 * Put `cw2-rows` on a container to make ITS children rise too, a little later.
 */
export function StepStage({ step, children, className }: { step: string; children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.classList.remove("cw2-go");
    void el.offsetWidth;
    el.classList.add("cw2-go");
  }, [step]);
  return (
    <div ref={ref} className={`cw2 cw2-stage${className ? ` ${className}` : ""}`}>
      <WizardMotionStyles />
      {children}
    </div>
  );
}

const STAR = "M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z";

export function StepTitleV2({ icon, title, sub }: { icon: ReactNode; title: string; sub: string }) {
  return (
    <div className="cw2 mt-[30px] flex items-center gap-[18px]">
      <WizardMotionStyles />
      <span aria-hidden className="cw2-badge relative flex h-[60px] w-[60px] flex-none items-center justify-center rounded-[19px]">
        <svg className="cw2-twinkle absolute -left-3 -top-2.5" width={14} height={14} viewBox="0 0 24 24" style={{ color: "var(--cw2-accent)" }}>
          <path fill="currentColor" d={STAR} />
        </svg>
        <svg className="cw2-twinkle absolute -bottom-1.5 -right-2.5" width={11} height={11} viewBox="0 0 24 24" style={{ color: "color-mix(in srgb, var(--cw2-accent) 55%, #fff)", animationDelay: ".8s" }}>
          <path fill="currentColor" d={STAR} />
        </svg>
        {icon}
      </span>
      <div>
        <h2 className="m-0 text-[30px] font-semibold leading-tight text-zinc-900" style={{ fontFamily: "var(--heading-font, inherit)" }}>{title}</h2>
        <p className="mt-1 text-sm text-zinc-600">{sub}</p>
      </div>
    </div>
  );
}
