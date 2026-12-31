import type { CoverArticle, CoverEvent, CoverLocationFormat, CoverMediaItem, CoverProduct } from "./types";

/*
 * Events, products and articles as the backend sends them, mapped onto a CoverListing.
 * Screens that hold backend payloads (the listing page, the manage pages, the
 * wizards) use these; screens that hold an app's own shapes map those once in
 * that app.
 */

type EventLocationForCover = { kind?: string | null; label?: string | null; isPrimary?: boolean | null };

/**
 * The fields of an event a cover reads. The listing endpoints send the raw row
 * (`event_locations`); the event endpoints send it through transformEvent
 * (`locations`, same fields per row).
 */
export interface EventForCover {
    id: string;
    name?: string | null;
    startDate?: string | Date | null;
    endDate?: string | Date | null;
    timeToBeAnnounced?: boolean | null;
    timezone?: string | null;
    bannerUrl?: string | null;
    cardImageUrl?: string | null;
    coverStyle?: string | null;
    locationVisibility?: string | null;
    locations?: ReadonlyArray<EventLocationForCover> | null;
    event_locations?: ReadonlyArray<EventLocationForCover> | null;
}

type ProductMediaForCover = { url?: string | null; mimeType?: string | null; isBanner?: boolean | null; order?: number | null };

/**
 * The fields of a product a cover reads. The listing endpoints send the raw
 * row (`product_media`); the product endpoints send the same rows as `media`.
 */
export interface ProductForCover {
    id: string;
    name?: string | null;
    productType?: string | null;
    bannerImageUrl?: string | null;
    cardImageUrl?: string | null;
    coverStyle?: string | null;
    media?: ReadonlyArray<ProductMediaForCover> | null;
    product_media?: ReadonlyArray<ProductMediaForCover> | null;
}

const iso = (d: string | Date | null | undefined): string | null => (d instanceof Date ? d.toISOString() : d ?? null);

/** An event's locations as one format: none set is "TBA", both kinds "HYBRID". */
function locationFormatOf(locations: ReadonlyArray<EventLocationForCover>): CoverLocationFormat {
    const kinds = new Set(locations.map((l) => l.kind));
    if (kinds.has("PHYSICAL") && kinds.has("ONLINE")) return "HYBRID";
    if (kinds.has("PHYSICAL")) return "PHYSICAL";
    if (kinds.has("ONLINE")) return "ONLINE";
    return "TBA";
}

/** The venue's name: the primary physical location's label, never an address. */
function venueOf(locations: ReadonlyArray<EventLocationForCover>): string | null {
    const physical = locations.filter((l) => l.kind === "PHYSICAL" && l.label?.trim());
    return (physical.find((l) => l.isPrimary) ?? physical[0])?.label?.trim() ?? null;
}

export function coverFromEvent(row: EventForCover): CoverEvent {
    const locations = row.locations ?? row.event_locations ?? [];
    return {
        kind: "event",
        id: row.id,
        name: row.name ?? "",
        coverStyle: row.coverStyle ?? null,
        cardImageUrl: row.cardImageUrl ?? null,
        bannerUrl: row.bannerUrl ?? null,
        startDate: iso(row.startDate),
        endDate: iso(row.endDate),
        ...(row.timeToBeAnnounced ? { timeToBeAnnounced: true } : {}),
        timezone: row.timezone ?? null,
        locationFormat: locationFormatOf(locations),
        venueName: venueOf(locations),
        locationHidden: row.locationVisibility === "ATTENDEES_ONLY",
    };
}

/** A product's gallery, the banner photo first, images only. */
function galleryOf(media: ReadonlyArray<ProductMediaForCover>): CoverMediaItem[] {
    return [...media]
        .filter((m) => m.url && (!m.mimeType || /^image\//i.test(m.mimeType)))
        .sort((a, b) => Number(!!b.isBanner) - Number(!!a.isBanner) || (a.order ?? 0) - (b.order ?? 0))
        .map((m) => ({ url: m.url, type: "image" }));
}

export function coverFromProduct(
    row: ProductForCover,
    extra: Pick<CoverProduct, "sellerName" | "sellerAvatarUrl" | "moduleCount" | "detail"> = {},
): CoverProduct {
    const type = row.productType?.toUpperCase();
    return {
        kind: type === "COURSE" ? "course" : type === "PHYSICAL" ? "physical" : "digital",
        id: row.id,
        name: row.name ?? "",
        coverStyle: row.coverStyle ?? null,
        cardImageUrl: row.cardImageUrl ?? null,
        bannerImageUrl: row.bannerImageUrl ?? null,
        media: galleryOf(row.product_media ?? row.media ?? []),
        ...extra,
    };
}

/** An article as the blog endpoints send it. */
export interface ArticleForCover {
    id: string;
    title?: string | null;
    bannerUrl?: string | null;
    readTimeMinutes?: number | null;
    author?: { name?: string | null; profileImage?: string | null } | null;
}

export function coverFromArticle(row: ArticleForCover): CoverArticle {
    return {
        kind: "article",
        id: row.id,
        name: row.title ?? "",
        bannerUrl: row.bannerUrl ?? null,
        authorName: row.author?.name ?? null,
        authorAvatarUrl: row.author?.profileImage ?? null,
        readTimeMinutes: row.readTimeMinutes ?? null,
    };
}
