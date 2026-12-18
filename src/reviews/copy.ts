import { formatMessage } from "../i18n/core";
import type { ReviewsT } from "./types";

/**
 * The Reviews tab's English, under the SAME keys as the community app's
 * `eventReviews.manage` messages, so the app can hand its
 * `useTranslations("eventReviews.manage")` to these parts unchanged and every
 * locale it ships keeps working. A host with no translator (a partner site in
 * English, a test) gets these.
 *
 * Only the keys the parts in this folder ask for; the app's toasts and
 * settings strings stay with the app's own panel.
 */
export const REVIEWS_MANAGE_COPY_EN: Record<string, string> = {
  heading: "Reviews",
  headingBodyAttendees: "What attendees said. Reply in public, or hide a comment that breaks the rules.",
  headingBodyBuyers: "What buyers said. Reply in public, or hide a comment that breaks the rules.",
  collecting: "Collecting reviews",
  notCollecting: "Not collecting reviews",
  collectingBodyAttendees: "Attendees are asked the morning after the event.",
  collectingBodyBuyers: "Buyers are asked after they buy.",
  soFar: "{count, plural, one {# review so far.} other {# reviews so far.}}",
  notCollectingBody: "Nobody new is asked. Reviews already in stay public and keep counting.",
  stopAsking: "Stop asking",
  startAsking: "Start asking",
  ownerOffUser: "Reviews are off for everything you sell, so this one does not ask either.",
  ownerOffCommunity: "Reviews are off for everything this community sells, so this one does not ask either.",
  ownerOffLink: "Change in settings",
  allEventsLeadersOnly: "Only community leaders can change this.",
  allEventsOwnerOnly: "Only the owner can change this.",
  emptyTitle: "No reviews yet",
  emptyBodyList: "Each review shows up here with its stars, ready for your reply.",
  count: "{count, plural, one {# review} other {# reviews}}",
  hiddenCount: "{count, plural, one {# comment hidden} other {# comments hidden}}",
  needReply: "{count, plural, one {# needs a reply} other {# need a reply}}",
  someone: "Someone",
  anonymousBadge: "Posted anonymously",
  hiddenBadge: "Comment hidden",
  replyFrom: "Reply from {owner}",
  replyFromHost: "Reply from the host",
  replyPlaceholder: "Write a public reply",
  postReply: "Post reply",
  cancel: "Cancel",
  editReply: "Edit reply",
  reply: "Reply",
  removeReply: "Remove reply",
  show: "Show comment",
  hide: "Hide comment",
};

/**
 * The star row's label. In the app it lives one level up, at
 * `eventReviews.starsOf`, so StarDisplay takes its own translator.
 */
export const REVIEWS_STARS_COPY_EN: Record<string, string> = {
  starsOf: "{count} of 5 stars",
};

/**
 * The host's translator, falling back to this package's English for a key it
 * does not carry. next-intl hands back the key (often namespaced, as
 * "eventReviews.manage.heading") when a message is missing, so either shape
 * reads as missing; the reader then sees English, never a key.
 */
export function reviewsTranslator(hostT: ReviewsT | undefined, english: Record<string, string> = REVIEWS_MANAGE_COPY_EN): ReviewsT {
  const fallback: ReviewsT = (key, vars) => {
    const raw = english[key];
    return raw === undefined ? key : formatMessage(raw, vars ?? {}, "en");
  };
  if (!hostT) return fallback;
  return (key, vars) => {
    const r = hostT(key, vars);
    return r === key || r.endsWith(`.${key}`) ? fallback(key, vars) : r;
  };
}
