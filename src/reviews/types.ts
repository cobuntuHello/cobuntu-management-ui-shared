/**
 * The shapes the manage page's Reviews tab reads (backend
 * docs/features/event-reviews.md), moved here from the community app's
 * lib/event-reviews.ts so a partner site can draw the same tab from the same
 * data. Types only: the fetching stays with each host, where the auth is.
 */

/** A translator: next-intl's `useTranslations(...)`, or anything shaped like it. */
export type ReviewsT = (key: string, vars?: Record<string, string | number>) => string;

/** Who a review is for: an event's attendees, or a product's (or course's) buyers. */
export type ReviewsAudience = "attendees" | "buyers";

/**
 * The host's donation settings for the after-event ask. `amounts` are
 * suggestions in the smallest unit: the donor can always type their own.
 */
export interface DonationOffer {
  enabled: boolean;
  mode: "fixed" | "pwyw";
  currency: string;
  amounts?: number[];
  minAmount?: number | null;
  label?: string | null;
  moments?: { checkout: boolean; afterEvent: boolean };
}

/** Why the after-event ask is not live, for the host (Reviews tab). */
export type DonationBlocker = "OFF" | "NOT_ASKED" | "NEEDS_STRIPE" | "VAT";

export interface ManagedDonationStatus {
  afterEvent: boolean;
  blocker: DonationBlocker | null;
  windowEndsAt: string | null;
  /** The stored config (to keep the host's amounts when turning the ask on). */
  config: (DonationOffer & { moments?: { checkout: boolean; afterEvent: boolean } }) | null;
  currency: string;
}

/** One review as the host sees it: hidden ones included, the real author even when posted anonymously. */
export interface ManagedReview {
  id: string;
  rating: number;
  comment: string | null;
  isAnonymous: boolean;
  createdAt: string;
  hidden: boolean;
  hostReply: { text: string; at: string } | null;
  author: { userId: string | null; name: string | null; usertag: string | null; avatarUrl: string | null; email: string | null };
}

export interface ReviewSettings {
  eventEnabled: boolean;
  ownerEnabled: boolean;
  ownerType: "COMMUNITY" | "USER";
  canChangeOwnerSetting: boolean;
}
