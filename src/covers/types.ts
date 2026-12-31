/**
 * Listing covers: what every screen shows for an event, product or course.
 *
 * A listing's own picture when it has one; otherwise a "made" cover drawn from
 * the listing's facts in the community's brand. The plan, the approved look
 * and every place that shows one: backend docs/features/listing-covers.md.
 *
 * These types are the contract between the apps and this module. Each app
 * maps its own listing shape onto CoverListing in one place, so the rules
 * (which picture counts, what a cover prints) live here and nowhere else.
 */

/** The three layouts a made cover can take. Each has one device. */
export type CoverComposition = "seal" | "masthead" | "plate";

/** The three grounds, all from the community's own colours. */
export type CoverGround = "brand" | "deep" | "page";

/** A stored cover choice, e.g. "seal-deep". The backend keeps it on the listing (`coverStyle`). */
export type CoverStyleId = `${CoverComposition}-${CoverGround}`;

/**
 * The community's brand, as its theme stores it. Only `brandColor` is
 * required; the rest default the way the app's theme does (white page,
 * near-black text, Inter).
 */
export interface CoverBrand {
    brandColor: string;
    accentColor?: string | null;
    bgColor?: string | null;
    textColor?: string | null;
    /** A CSS font-family value or a family name. */
    headingFont?: string | null;
}

/** How an event takes place. "TBA": no place set yet. */
export type CoverLocationFormat = "PHYSICAL" | "ONLINE" | "HYBRID" | "TBA";

interface CoverListingBase {
    id: string;
    name: string;
    /** The host's chosen made cover. Null or unknown: the one the id picks. */
    coverStyle?: string | null;
    cardImageUrl?: string | null;
}

export interface CoverEvent extends CoverListingBase {
    kind: "event";
    bannerUrl?: string | null;
    /** ISO date-time. Null: "Date to be announced". */
    startDate: string | null;
    endDate?: string | null;
    /** The day is set and its hour is not: the dates cover the whole day, so no hour is printed. */
    timeToBeAnnounced?: boolean | null;
    /** IANA zone the event's dates are shown in. */
    timezone?: string | null;
    locationFormat?: CoverLocationFormat | null;
    /** The venue's name (a location label), never its street address. */
    venueName?: string | null;
    /** The host shows the place to ticket holders only: the cover prints no place at all. */
    locationHidden?: boolean | null;
}

/** A gallery entry. Videos never count as the listing's picture. */
export type CoverMediaItem = string | { url?: string | null; type?: string | null };

export interface CoverProduct extends CoverListingBase {
    kind: "digital" | "physical" | "course";
    bannerImageUrl?: string | null;
    media?: ReadonlyArray<CoverMediaItem> | null;
    sellerName?: string | null;
    sellerAvatarUrl?: string | null;
    /** Courses: shown as "2 modules". */
    moduleCount?: number | null;
    /** Products: one short fact under the seller, e.g. the file type. */
    detail?: string | null;
}

/**
 * A blog article. It prints what a product prints, from its own facts: "by"
 * its author (with the author's picture where there is room) and its read
 * time. Articles have no picker, so no chosen style: the article's id picks.
 */
export interface CoverArticle extends CoverListingBase {
    kind: "article";
    bannerUrl?: string | null;
    authorName?: string | null;
    authorAvatarUrl?: string | null;
    readTimeMinutes?: number | null;
}

export type CoverListing = CoverEvent | CoverProduct | CoverArticle;

/**
 * One tile of the cover picker's "Your uploads": a picture the person already
 * uses as the cover of another of their listings (backend
 * GET /api/users/me/cover-uploads). Reusing it frames it as a new upload.
 */
export interface CoverUpload {
    url: string;
    listingId: string;
    listingKind: "event" | "product" | "course";
    listingName: string;
    /** ISO date-time: when that listing was last saved. */
    usedAt: string;
}

/** The mark a cover shows where an event shows its date. */
export type CoverMark = "calendar" | "digital" | "physical" | "course" | "article";

/** The cover's one device: the date, or a mark when there is no date to show. */
export type CoverDevice =
    | { type: "date"; day: string; month: string }
    | { type: "mark"; mark: CoverMark };

/** Everything a made cover prints, already worded for the reader. */
export interface CoverFacts {
    /** Events and products draw some parts differently (a date corner, a seller corner). */
    isEvent: boolean;
    title: string;
    device: CoverDevice;
    /** Events: the date line ("Sat 12 Dec, 20:30") or "Date to be announced". Products: "by <seller>". Articles: "by <author>". */
    line: string | null;
    /** Events: the place. Products: the detail or module count. Articles: the read time. */
    detail: string | null;
    /** Events on one day: the start time, for the masthead's corner. */
    time: string | null;
    /** Products: the seller's picture; articles: the author's. For the masthead's corner. */
    avatarUrl: string | null;
}

/** The words a cover needs, from the host's copy (see useCoverCopy). */
export interface CoverCopy {
    dateTba: string;
    online: string;
    venueAndOnline: (venue: string) => string;
    by: (name: string) => string;
    modules: (count: number) => string;
    minRead: (count: number) => string;
}
