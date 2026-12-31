import type { CoverArticle, CoverCopy, CoverEvent, CoverFacts, CoverListing, CoverProduct } from "./types";

/**
 * What a made cover prints, worded for the reader. Pure, so the apps, the
 * admin and the server-drawn cover image all print the same facts.
 *
 * A cover prints only facts the listing has. Nothing is invented and nothing
 * is shown as a blank, and a street address is never printed:
 *   date to be announced   no number anywhere: a calendar mark, and the line says so
 *   time to be announced   the day alone, with no hour
 *   place to be announced  the place is left out
 *   online                 "Online", never the meeting link
 *   in person and online   "<venue> and online"
 *   place for attendees    no place at all, not even the venue's name
 *   several days           the day range ("12–14"), and both ends on the line
 */
export function coverFacts(listing: CoverListing, locale: string, copy: CoverCopy): CoverFacts {
    if (listing.kind === "event") return eventFacts(listing, locale, copy);
    if (listing.kind === "article") return articleFacts(listing, copy);
    return productFacts(listing, copy);
}

function eventFacts(event: CoverEvent, locale: string, copy: CoverCopy): CoverFacts {
    const base = { isEvent: true, title: event.name, detail: eventPlace(event, copy), avatarUrl: null };
    const start = parseDate(event.startDate);
    if (!start) {
        return { ...base, device: { type: "mark", mark: "calendar" }, line: copy.dateTba, time: null };
    }
    const timeZone = validTimeZone(event.timezone);
    const end = parseDate(event.endDate);
    const dayKey = (d: Date) => format(d, locale, { timeZone, year: "numeric", month: "2-digit", day: "2-digit" });
    const day = (d: Date) => format(d, locale, { timeZone, day: "numeric" });
    const month = (d: Date) => format(d, locale, { timeZone, month: "short" }).replace(/\.$/, "").toLocaleUpperCase(locale);

    if (end && end > start && dayKey(end) !== dayKey(start)) {
        const sameMonth = month(start) === month(end);
        return {
            ...base,
            device: { type: "date", day: `${day(start)}–${day(end)}`, month: sameMonth ? month(start) : `${month(start)} – ${month(end)}` },
            line: formatRange(start, end, locale, { timeZone, weekday: "short", day: "numeric", month: "short" }),
            time: null,
        };
    }
    return {
        ...base,
        device: { type: "date", day: day(start), month: month(start) },
        line: format(start, locale, {
            timeZone, weekday: "short", day: "numeric", month: "short",
            ...(event.timeToBeAnnounced ? {} : { hour: "2-digit", minute: "2-digit" }),
        }),
        time: event.timeToBeAnnounced ? null : format(start, locale, { timeZone, hour: "2-digit", minute: "2-digit" }),
    };
}

function eventPlace(event: CoverEvent, copy: CoverCopy): string | null {
    if (event.locationHidden) return null;
    const venue = event.venueName?.trim() || null;
    switch (event.locationFormat) {
        case "ONLINE":
            return copy.online;
        case "HYBRID":
            return venue ? copy.venueAndOnline(venue) : copy.online;
        case "PHYSICAL":
            return venue;
        default:
            return null;
    }
}

function productFacts(product: CoverProduct, copy: CoverCopy): CoverFacts {
    const seller = product.sellerName?.trim() || null;
    const detail = product.kind === "course"
        ? (product.moduleCount && product.moduleCount > 0 ? copy.modules(product.moduleCount) : null)
        : product.detail?.trim() || null;
    return {
        isEvent: false,
        title: product.name,
        device: { type: "mark", mark: product.kind },
        line: seller ? copy.by(seller) : null,
        detail,
        time: null,
        avatarUrl: product.sellerAvatarUrl?.trim() || null,
    };
}

function articleFacts(article: CoverArticle, copy: CoverCopy): CoverFacts {
    const author = article.authorName?.trim() || null;
    const minutes = article.readTimeMinutes;
    return {
        isEvent: false,
        title: article.name,
        device: { type: "mark", mark: "article" },
        line: author ? copy.by(author) : null,
        detail: minutes && minutes > 0 ? copy.minRead(Math.round(minutes)) : null,
        time: null,
        avatarUrl: article.authorAvatarUrl?.trim() || null,
    };
}

function parseDate(value: string | null | undefined): Date | null {
    if (!value) return null;
    const d = new Date(value);
    return Number.isNaN(d.getTime()) ? null : d;
}

/** The event's zone when Intl knows it; otherwise the reader's own. */
function validTimeZone(zone: string | null | undefined): string | undefined {
    if (!zone) return undefined;
    try {
        new Intl.DateTimeFormat("en", { timeZone: zone });
        return zone;
    } catch {
        return undefined;
    }
}

function format(d: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(locale, options).format(d);
}

function formatRange(a: Date, b: Date, locale: string, options: Intl.DateTimeFormatOptions): string {
    return new Intl.DateTimeFormat(locale, options).formatRange(a, b);
}
