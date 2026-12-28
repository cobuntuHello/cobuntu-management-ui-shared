import { isCoverStyle } from "./style";
import type { CoverListing, CoverMediaItem } from "./types";

/**
 * The slot's shape. A wide slot (an event page's hero) prefers the banner,
 * which the host framed wide; every other slot prefers the card image.
 */
export type CoverSlot = "card" | "wide";

function clean(url: string | null | undefined): string | null {
    const u = url?.trim();
    return u ? u : null;
}

function firstImage(media: ReadonlyArray<CoverMediaItem> | null | undefined): string | null {
    for (const item of media ?? []) {
        if (typeof item === "string") {
            if (clean(item)) return clean(item);
        } else if (item && item.type !== "video" && clean(item.url)) {
            return clean(item.url);
        }
    }
    return null;
}

/**
 * The listing's own picture, or null when it has none (then the made cover
 * shows). The one rule every screen uses, so "has a picture" means the same
 * thing everywhere (the backend's twin: core shared/listings/listingCoverImage.ts):
 *   made cover chosen none: the host picked a made cover (`coverStyle`) over
 *                     its pictures, which stay in the gallery
 *   events            card image, then banner (wide slots: banner first)
 *   products/courses  card image, then banner, then the first gallery image
 *                     (wide slots: banner first)
 *   articles          the article's own image (articles have one picture)
 */
export function listingImage(listing: CoverListing, slot: CoverSlot = "card"): string | null {
    if (isCoverStyle(listing.coverStyle)) return null;
    if (listing.kind === "event") {
        const card = clean(listing.cardImageUrl), banner = clean(listing.bannerUrl);
        return slot === "wide" ? banner ?? card : card ?? banner;
    }
    if (listing.kind === "article") return clean(listing.bannerUrl);
    const card = clean(listing.cardImageUrl), banner = clean(listing.bannerImageUrl);
    const gallery = firstImage(listing.media);
    return slot === "wide" ? banner ?? card ?? gallery : card ?? banner ?? gallery;
}
