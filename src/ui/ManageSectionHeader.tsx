import * as React from "react";

/**
 * The header every manage tab starts with (events, products, courses):
 * title (+ an optional count), one muted sentence, and the tab's actions on
 * the right.
 *
 * Manage-tabs redesign (2026-11-28): tabs had drifted -- the Ledger had no
 * title at all, Referrals put "Invite someone" INSIDE its empty card, Agenda
 * kept its button beside the title. Now every tab's action sits here, beside
 * the title, whether the tab is empty or full, so it never moves. The empty
 * card below (EmptyState) carries no button.
 *
 * The title uses the community's heading font (--heading-font), so a brand
 * with a display face (Bebas Neue for Finance Social Club) reads as itself.
 * On a phone the actions wrap under the text instead of squeezing it.
 */
export function ManageSectionHeader({
  title,
  count,
  subtitle,
  actions,
}: {
  title: React.ReactNode;
  /** Shown muted after the title ("Attendees 52"). */
  count?: number | null;
  subtitle?: React.ReactNode;
  /** The tab's buttons, primary last. */
  actions?: React.ReactNode;
}) {
  return (
    <div data-testid="manage-section-header" className="mb-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-3">
      <div className="min-w-0 flex-[1_1_260px]">
        <h2
          className="text-[20px] font-semibold leading-tight"
          style={{ color: "var(--text-color, #18181b)", fontFamily: "var(--heading-font, inherit)" }}
        >
          {title}
          {typeof count === "number" ? (
            <span className="ml-1.5 tabular-nums" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 45%, transparent)" }}>{count}</span>
          ) : null}
        </h2>
        {subtitle ? (
          <p className="mt-1 max-w-[68ch] text-[13px] leading-relaxed"
             style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 60%, transparent)" }}>{subtitle}</p>
        ) : null}
      </div>
      {/*
        * shrink-0 keeps the actions at their natural width when they fit.
        * min-w-0 + max-w-full cap them at the row's width on a phone, so a
        * long label or several buttons wrap inside the group instead of
        * pushing the page wider than the screen. Nothing changes when they fit.
        */}
      {actions ? <div className="flex min-w-0 max-w-full shrink-0 flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}
