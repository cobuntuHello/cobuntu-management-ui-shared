"use client";

import type { CSSProperties, ReactNode } from "react";
import { ManageSectionHeader } from "../ui/ManageSectionHeader";
import { EmptyState, StarIcon } from "../overview/EmptyState";
import { StarDisplay } from "./StarDisplay";
import { reviewsTranslator } from "./copy";
import type { ReviewsAudience, ReviewsT } from "./types";

/**
 * The Reviews tab's building blocks, shared by events and by products and
 * courses, moved here from the community app so a partner site can draw the
 * app's own tab. Presentational: the host fetches, saves and toasts.
 *
 * Every part takes an optional `t` with the SAME keys as the app's
 * `eventReviews.manage` messages (see ./copy), so the app passes
 * `useTranslations("eventReviews.manage")` unchanged; without one, English.
 *
 * The owner-wide "reviews on everything I sell" switch is not here: it lives
 * in the seller's (or the community's) settings. The tab only explains it when
 * it is the reason reviews are off (OwnerOffNote).
 */

const ink = "var(--text-color, #18181b)";
const muted = "color-mix(in srgb, var(--text-color, #18181b) 58%, transparent)";
/*
 * Cards here are the manage tabs' standard surface: the page's own background
 * with one hairline border. A grey fill read as a disabled panel next to the
 * white tables on the other tabs, and the community app re-points Tailwind's
 * white to a grey card colour, so the background is set explicitly.
 */
const surface: CSSProperties = { background: "var(--bg-color, #fff)", border: "1px solid color-mix(in srgb, var(--text-color, #18181b) 9%, transparent)" };

/** The section heading: the standard header every manage tab starts with. */
export function ReviewsHeading({ audience, readOnly = false, t }: {
  audience: ReviewsAudience;
  readOnly?: boolean;
  t?: ReviewsT;
}) {
  const tt = reviewsTranslator(t);
  return (
    <ManageSectionHeader
      title={tt("heading")}
      // The subtitle invites replying and hiding; a read-only reader (a
      // carrying community's leader) can do neither, so it gets none.
      subtitle={readOnly ? undefined : tt(audience === "attendees" ? "headingBodyAttendees" : "headingBodyBuyers")}
    />
  );
}

/**
 * The state in words, and the one thing you can do about it. Hidden by the
 * host when the owner-wide setting is off: then nothing on this item can turn
 * reviews on, and OwnerOffNote says why.
 *
 * Neutral on purpose: a plain card, a small dark dot when on and a hollow one
 * when off. The only colour is the brand on Start asking, the action worth
 * taking. `body` replaces the default line where the item knows better (a
 * product asks once its refund window closes); `extra` is a second line, used
 * for the after-event donation.
 */
export function ReviewsStatusCard({ on, audience, count, busy, onChange, body, extra, readOnly = false, t }: {
  on: boolean;
  audience: ReviewsAudience;
  count: number;
  busy: boolean;
  onChange: (on: boolean) => void;
  body?: string;
  extra?: string | null;
  /** A carrying community's leader (or a partner page's reader) sees the state but cannot change it. */
  readOnly?: boolean;
  t?: ReviewsT;
}) {
  const tt = reviewsTranslator(t);
  const line = on
    ? `${body ?? tt(audience === "attendees" ? "collectingBodyAttendees" : "collectingBodyBuyers")}${count > 0 ? ` ${tt("soFar", { count })}` : ""}`
    : tt("notCollectingBody");
  return (
    <div
      className="flex flex-wrap items-center gap-3.5 rounded-2xl px-[18px] py-4"
      style={surface}
      data-testid="reviews-status"
      data-emui="card"
      data-on={on ? "true" : "false"}
    >
      <div className="min-w-[220px] flex-1">
        <p className="flex items-center gap-2 text-[15px] font-semibold" style={{ color: ink }}>
          <span
            className="inline-block h-2 w-2 shrink-0 rounded-full"
            style={on ? { background: ink } : { boxShadow: `inset 0 0 0 1.5px ${muted}` }}
            aria-hidden
          />
          {on ? tt("collecting") : tt("notCollecting")}
        </p>
        <p className="mt-1 text-[12.5px]" style={{ color: muted }}>{line}</p>
        {on && extra ? <p className="mt-0.5 text-[12.5px]" style={{ color: muted }} data-testid="reviews-donation">{extra}</p> : null}
      </div>
      {readOnly ? null : <button
        type="button"
        // Start asking is the brand-filled action; Stop asking is a quiet one.
        data-variant={on ? "quiet" : "primary"}
        disabled={busy}
        onClick={() => onChange(!on)}
        className="cursor-pointer rounded-[var(--button-radius,10px)] px-3.5 py-2 text-[13px] font-semibold disabled:opacity-50"
        style={on
          ? { background: "color-mix(in srgb, var(--text-color, #18181b) 8%, transparent)", color: ink }
          : { background: "var(--brand-color, #18181b)", color: "var(--brand-contrast,#fff)" }}
      >
        {on ? tt("stopAsking") : tt("startAsking")}
      </button>}
    </div>
  );
}

/**
 * The owner-wide setting is the reason reviews are off. Says so, and links to
 * where it lives.
 *
 * `ownerSettingsHref`:
 *   - a URL: the app's behaviour. A viewer who can change the setting gets
 *     "Change in settings"; one who cannot is told who can.
 *   - null: there is no settings page to send anyone to (a partner site,
 *     whose settings live elsewhere). No link, and no "only the owner can
 *     change this", which would read as a refusal from a page that simply
 *     has no settings: the sentence alone.
 *   - omitted: as a URL that is missing, so the viewer is told who can change
 *     it (the app's wording when it had no link to give).
 */
export function OwnerOffNote({ ownerType, canChange, ownerSettingsHref, t }: {
  ownerType: "USER" | "COMMUNITY";
  canChange: boolean;
  ownerSettingsHref?: string | null;
  t?: ReviewsT;
}) {
  const tt = reviewsTranslator(t);
  const sentence = tt(ownerType === "COMMUNITY" ? "ownerOffCommunity" : "ownerOffUser");
  const tail = ownerSettingsHref === null
    ? null
    : canChange && ownerSettingsHref
      ? <a href={ownerSettingsHref} className="font-semibold underline underline-offset-2" style={{ color: ink }}>{tt("ownerOffLink")}</a>
      : <span>{tt(ownerType === "COMMUNITY" ? "allEventsLeadersOnly" : "allEventsOwnerOnly")}</span>;
  return (
    <div className="mb-3 rounded-xl px-3.5 py-3 text-[13px]" style={{ background: "var(--mg-warn-wash,#fdf4e3)", color: "var(--mg-warn,#8a5a12)" }} data-testid="reviews-owner-off">
      {sentence}
      {tail ? <>{" "}{tail}</> : null}
    </div>
  );
}

/** The rating first: average, stars, the spread, and how many need a reply. */
export function RatingSummary({ ratings, needReply, hiddenComments, t, starsT }: {
  ratings: number[];
  needReply: number;
  hiddenComments: number;
  t?: ReviewsT;
  /** For the stars' label; see StarDisplay. */
  starsT?: ReviewsT;
}) {
  const tt = reviewsTranslator(t);
  const average = ratings.length ? ratings.reduce((s, r) => s + r, 0) / ratings.length : 0;
  const dist = [5, 4, 3, 2, 1].map((k) => ({ k, n: ratings.filter((r) => Math.round(r) === k).length }));
  const max = Math.max(1, ...dist.map((d) => d.n));
  return (
    <div className="mb-3 flex flex-wrap items-center gap-x-6 gap-y-3 rounded-2xl px-[18px] py-4" style={surface} data-testid="rating-summary" data-emui="card">
      <div>
        <div className="text-[36px] font-semibold leading-none tabular-nums" style={{ color: ink, fontFamily: "var(--heading-font, inherit)" }}>{average.toFixed(1)}</div>
        <div className="mt-1"><StarDisplay value={average} size={14} t={starsT} /></div>
        <div className="mt-0.5 text-[12px]" style={{ color: muted }}>{tt("count", { count: ratings.length })}</div>
      </div>
      <div className="grid min-w-[200px] flex-1 gap-1" aria-hidden>
        {dist.map(({ k, n }) => (
          <div key={k} className="grid grid-cols-[12px_1fr_24px] items-center gap-2 text-[11.5px] tabular-nums" style={{ color: muted }}>
            {k}
            <span className="h-1.5 overflow-hidden rounded-full" style={{ background: "color-mix(in srgb, var(--text-color, #18181b) 12%, transparent)" }}>
              <span className="block h-full rounded-full" style={{ width: `${(n / max) * 100}%`, background: ink }} />
            </span>
            <span className="text-right">{n}</span>
          </div>
        ))}
      </div>
      <div className="text-[12.5px]">
        {needReply > 0 ? <p className="font-semibold" style={{ color: "var(--mg-warn,#8a5a12)" }}>{tt("needReply", { count: needReply })}</p> : null}
        {hiddenComments > 0 ? <p style={{ color: muted }}>{tt("hiddenCount", { count: hiddenComments })}</p> : null}
      </div>
    </div>
  );
}

/**
 * The manage tabs' one empty card: the star tile, the title, and what will
 * fill it. Not the status card's sentence (who is asked, and when): the card
 * right above already says it.
 */
export function ReviewsEmpty({ readOnly = false, t }: { readOnly?: boolean; t?: ReviewsT }) {
  const tt = reviewsTranslator(t);
  // "ready for your reply" is a promise only a moderator can keep.
  return <EmptyState icon={<StarIcon />} title={tt("emptyTitle")} body={readOnly ? undefined : tt("emptyBodyList")} />;
}

/** The reviews list's surface: the same plain card as the tables on the other tabs. */
export const reviewsListStyle: CSSProperties = surface;

/** The reviews list: put ManagedReviewRow items in it. */
export function ReviewsList({ children }: { children: ReactNode }) {
  return (
    <ul data-testid="reviews-list" data-emui="card" className="divide-y divide-zinc-100 overflow-hidden rounded-2xl" style={surface}>
      {children}
    </ul>
  );
}
