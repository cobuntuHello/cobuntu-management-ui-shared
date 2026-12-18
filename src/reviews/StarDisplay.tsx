import { REVIEWS_STARS_COPY_EN, reviewsTranslator } from "./copy";
import type { ReviewsT } from "./types";

/**
 * Stars for reviews, as the community app draws them on its Reviews tab.
 *
 * Filled stars take the host's accent (--brand-color), so a review reads as
 * part of the host's page rather than a third-party widget. Empty stars are an
 * outline in a muted grey. A static display: one SVG row, labelled
 * "4 of 5 stars". (The picker on the review screen stays in the app.)
 */

const PATH = "M12 2.6l2.9 5.9 6.5.95-4.7 4.6 1.1 6.5L12 17.5l-5.8 3.05 1.1-6.5-4.7-4.6 6.5-.95z";

export function Star({ filled, size }: { filled: boolean; size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0">
      <path
        d={PATH}
        strokeLinejoin="round"
        style={
          filled
            ? { fill: "var(--brand-color, #1b1918)", stroke: "var(--brand-color, #1b1918)", strokeWidth: 1 }
            : { fill: "none", stroke: "rgba(128,128,128,0.45)", strokeWidth: 1.4 }
        }
      />
    </svg>
  );
}

export function StarDisplay({ value, size = 14, t }: {
  value: number;
  size?: number;
  /**
   * Resolves `starsOf` ("{count} of 5 stars"). In the community app that key
   * sits at `eventReviews.starsOf`, one level above the manage messages, so
   * pass `useTranslations("eventReviews")` here. Omitted: English.
   */
  t?: ReviewsT;
}) {
  const tt = reviewsTranslator(t, REVIEWS_STARS_COPY_EN);
  const rounded = Math.round(value);
  return (
    <span className="inline-flex items-center gap-[2px]" role="img" aria-label={tt("starsOf", { count: rounded })}>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} filled={n <= rounded} size={size} />)}
    </span>
  );
}
