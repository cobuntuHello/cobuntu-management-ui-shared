"use client";

import { useState, type ReactNode } from "react";
import { useLocale } from "../i18n/locale";
import { StarDisplay } from "./StarDisplay";
import { reviewsTranslator } from "./copy";
import type { ManagedReview, ReviewsT } from "./types";

/** "Ana R." style names come from the backend; this is only the fallback for none. */
function initials(name: string | null | undefined): string {
  const parts = (name || "").trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] ?? "").concat(parts[1]?.[0] ?? "").toUpperCase() || "?";
}

/**
 * One review on the manage page's Reviews tab: the author (the real one, even
 * when posted anonymously), the stars, the comment, the host's public reply,
 * and the host's controls (reply, remove the reply, hide or show the comment).
 *
 * Read-only (a carrying community's leader, or a partner page that only shows
 * the reviews) draws the review and its reply with no controls: replying and
 * hiding stay with whoever can moderate.
 */
export function ManagedReviewRow({ review, busy, ownerName, onPatch, readOnly = false, t, starsT, locale: localeProp }: {
  review: ManagedReview;
  busy: boolean;
  ownerName: string;
  /** Saves a reply or the hidden flag; resolve true when it saved. Not called in read-only mode. */
  onPatch: (b: { hidden?: boolean; reply?: string | null }) => Promise<boolean>;
  readOnly?: boolean;
  t?: ReviewsT;
  /** For the stars' label; see StarDisplay. */
  starsT?: ReviewsT;
  /** The date's locale. Omitted: the host's (ManagementCopyProvider), else en-GB. */
  locale?: string;
}) {
  const tt = reviewsTranslator(t);
  const locale = useLocale(localeProp);
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState(review.hostReply?.text ?? "");
  const who = review.author.name || review.author.email || tt("someone");
  const date = new Date(review.createdAt).toLocaleDateString(locale, { day: "numeric", month: "short", year: "numeric" });

  return (
    <li data-testid="managed-review" className={`space-y-2 p-4 ${review.hidden ? "opacity-60" : ""}`}>
      <div className="flex items-start gap-3">
        <span className="grid h-9 w-9 shrink-0 place-items-center overflow-hidden rounded-full bg-zinc-200 text-[12px] font-semibold text-zinc-600">
          {review.author.avatarUrl ? <img src={review.author.avatarUrl} alt="" className="h-full w-full object-cover" /> : initials(who)}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-[14px] font-semibold text-zinc-900">{who}</span>
            {review.author.usertag ? <span className="text-[12.5px] text-zinc-400">@{review.author.usertag}</span> : null}
            {review.isAnonymous ? <Badge>{tt("anonymousBadge")}</Badge> : null}
            {review.hidden ? <Badge>{tt("hiddenBadge")}</Badge> : null}
          </div>
          <div className="mt-1 flex items-center gap-2">
            <StarDisplay value={review.rating} t={starsT} />
            <span className="text-[12px] text-zinc-400">{date}</span>
          </div>
          {review.comment ? <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-zinc-800">{review.comment}</p> : null}

          {review.hostReply && !replying ? (
            <div className="mt-3 border-l-2 border-zinc-300 py-0.5 pl-3">
              <p className="text-[12px] font-semibold text-zinc-700">{ownerName ? tt("replyFrom", { owner: ownerName }) : tt("replyFromHost")}</p>
              <p className="mt-0.5 whitespace-pre-line text-[13.5px] text-zinc-800">{review.hostReply.text}</p>
            </div>
          ) : null}

          {readOnly ? null : replying ? (
            <div className="mt-3 space-y-2">
              <textarea
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                maxLength={1000}
                rows={3}
                placeholder={tt("replyPlaceholder")}
                className="w-full rounded-lg border border-zinc-200 px-3 py-2 text-[14px] focus:border-zinc-400 focus:outline-none"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  // The reply form's one filled action.
                  data-variant="primary"
                  disabled={busy || !draft.trim()}
                  onClick={async () => { if (await onPatch({ reply: draft.trim() })) setReplying(false); }}
                  className="cursor-pointer rounded-[var(--button-radius,0.5rem)] bg-zinc-900 px-3.5 py-2 text-[13px] font-semibold text-white disabled:cursor-default disabled:opacity-50"
                >
                  {tt("postReply")}
                </button>
                <button type="button" data-variant="quiet" onClick={() => { setReplying(false); setDraft(review.hostReply?.text ?? ""); }} className="cursor-pointer rounded-[var(--button-radius,0.5rem)] bg-zinc-100 px-3.5 py-2 text-[13px] font-semibold text-zinc-700">
                  {tt("cancel")}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" data-variant="quiet" disabled={busy} onClick={() => setReplying(true)} className="cursor-pointer text-[12.5px] font-semibold text-zinc-500 hover:text-zinc-900 disabled:opacity-50">
                {review.hostReply ? tt("editReply") : tt("reply")}
              </button>
              {review.hostReply ? (
                <button type="button" data-variant="quiet" disabled={busy} onClick={() => void onPatch({ reply: null })} className="cursor-pointer text-[12.5px] font-semibold text-zinc-500 hover:text-zinc-900 disabled:opacity-50">
                  {tt("removeReply")}
                </button>
              ) : null}
              <button type="button" data-variant="quiet" disabled={busy} onClick={() => void onPatch({ hidden: !review.hidden })} className="cursor-pointer text-[12.5px] font-semibold text-zinc-500 hover:text-zinc-900 disabled:opacity-50">
                {review.hidden ? tt("show") : tt("hide")}
              </button>
            </div>
          )}
        </div>
      </div>
    </li>
  );
}

function Badge({ children }: { children: ReactNode }) {
  return <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-[11px] font-semibold text-zinc-600">{children}</span>;
}
