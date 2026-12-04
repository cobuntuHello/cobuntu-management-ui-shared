/**
 * THE ADD-ONS ON THE MERGED LISTING PAGE (boards 13b to 15c of the listing
 * canvas, approved 3 Dec 2026; cobuntu-backend-monorepo
 * docs/features/listing-page-merged.md).
 *
 * The page sells a community's add-ons beside the listing: cards to pick, a
 * footer that carries what was picked, one Submit. Two sources feed it, and
 * this file turns either into the same cards:
 *
 *   a venue booking   (TEJÁ) GET me/events/:id/booking/addons: the catalogue
 *                     priced for that booking, and its requests
 *   a listing         (PBN)  GET <listing>/addons: the listing community's
 *                     catalogue for the item's kind, and this listing's requests
 *
 * Pure functions only, so the states and the footer's folding are tested
 * without a DOM (src/__tests__/listingMerged.test.ts).
 */
import type { AddonSelection, CatalogAddon } from "./types";

/**
 * Where an add-on stands for the seller:
 *   add        offered, not picked
 *   picked     picked on this page, not sent yet (only the footer knows)
 *   requested  sent, the community has not answered
 *   price      the community answered with another price: the seller confirms it
 *   due        confirmed, the charge has not landed (or failed: `failed`,
 *              with Stripe's page to pay it in `payUrl` when there is one)
 *   booked     confirmed and paid
 *   included   in the package: never asked for, never charged
 */
export type AddonState = "add" | "picked" | "requested" | "price" | "due" | "booked" | "included";

export type PlatformMark = "whatsapp" | "instagram" | "linkedin" | "email" | "facebook" | "tiktok";

export interface AddonCard {
    addonId: string;
    name: string;
    description: string | null;
    /** The add-on's own photo (community_addons.media), first image. */
    image: string | null;
    /** A platform the add-on runs on, read from its slot or name: its real mark. */
    mark: PlatformMark | null;
    /** What one costs here, before VAT; null when it cannot be priced yet (per guest, no count). */
    priceCents: number | null;
    vatCents: number | null;
    isFromPrice: boolean;
    state: AddonState;
    /** The request behind it, once sent. */
    selectionId: string | null;
    required: boolean;
    failed: boolean;
    paidAt: string | null;
    /** The price the community answered with (state "price"). */
    proposedCents: number | null;
    /** What the request costs with VAT, from the request itself (null before one). */
    dueCents: number | null;
    /** A failed charge's Stripe page (https only), where the seller pays it. */
    payUrl: string | null;
    /** When the community confirmed it. */
    decidedAt: string | null;
}

const HIDDEN = new Set(["DECLINED", "CANCELLED", "WITHDRAWN"]);

/** The platform an add-on is posted on, read from its slot first, then its name. */
export function platformOf(name: string, slot?: string | null): PlatformMark | null {
    const s = `${slot ?? ""} ${name}`.toLowerCase();
    if (/whats\s?app/.test(s)) return "whatsapp";
    if (/insta/.test(s)) return "instagram";
    if (/linked\s?in/.test(s)) return "linkedin";
    if (/facebook|\bfb\b/.test(s)) return "facebook";
    if (/tiktok/.test(s)) return "tiktok";
    if (/newsletter|e-?mail|mailing/.test(s)) return "email";
    return null;
}

/** The first image of an add-on's media list (community_addons.media is [{ url, kind }]). */
export function imageOf(media: unknown): string | null {
    if (!Array.isArray(media)) return null;
    for (const m of media) {
        const url = typeof m === "string" ? m : (m && typeof m === "object" ? (m as any).url : null);
        const kind = m && typeof m === "object" ? (m as any).kind : "image";
        if (typeof url === "string" && /^https:\/\//.test(url) && kind !== "video") return url;
    }
    return null;
}

/** Only a Stripe https page is ever a link on the page. */
function payUrlOf(sel: AddonSelection | undefined): string | null {
    const u = sel?.status === "CHARGE_FAILED" ? sel.payUrl : null;
    return typeof u === "string" && /^https:\/\//i.test(u) ? u : null;
}

const dueOf = (sel: AddonSelection | undefined): number | null => sel && !sel.included ? sel.priceCents + (sel.vatCents ?? 0) : null;

function stateOf(sel: AddonSelection | undefined): AddonState {
    if (!sel) return "add";
    if (sel.included) return "included";
    if (sel.paidAt || sel.status === "PAID") return "booked";
    if (sel.status === "APPROVED" || sel.status === "CHARGE_FAILED") return "due";
    if (sel.status === "PRICE_PROPOSED") return "price";
    return "requested";
}

/**
 * Every card, in the catalogue's order, then any request whose add-on the
 * catalogue no longer lists (taken off sale after it was asked for: it still
 * shows, as it still costs). Declined and cancelled requests fall back to "add".
 */
export function addonCards(catalog: CatalogAddon[], selections: AddonSelection[], picked: ReadonlySet<string>): AddonCard[] {
    const live = new Map<string, AddonSelection>();
    for (const s of selections) if (!HIDDEN.has(s.status)) live.set(s.addonId, s);
    const out: AddonCard[] = catalog.map((c) => {
        const sel = live.get(c.id);
        const base = c.included ? "included" : stateOf(sel);
        return {
            addonId: c.id,
            name: c.name,
            description: c.description ?? null,
            image: imageOf(c.media),
            mark: platformOf(c.name, c.slot),
            priceCents: sel && !sel.included ? sel.priceCents : c.priceCents,
            vatCents: c.vatCents ?? null,
            isFromPrice: !!c.isFromPrice,
            state: base === "add" && picked.has(c.id) ? "picked" : base,
            selectionId: sel?.id ?? null,
            required: !!(c.required || sel?.required),
            failed: sel?.status === "CHARGE_FAILED",
            paidAt: sel?.paidAt ?? null,
            proposedCents: sel?.status === "PRICE_PROPOSED" ? (sel.proposedPriceCents ?? null) : null,
            dueCents: dueOf(sel),
            payUrl: payUrlOf(sel),
            decidedAt: sel?.decidedAt ?? null,
        };
    });
    const known = new Set(catalog.map((c) => c.id));
    for (const s of live.values()) {
        if (known.has(s.addonId)) continue;
        out.push({
            addonId: s.addonId, name: s.name, description: null, image: null, mark: platformOf(s.name, s.slot),
            priceCents: s.priceCents, vatCents: s.vatCents ?? null, isFromPrice: false, state: stateOf(s),
            selectionId: s.id, required: s.required, failed: s.status === "CHARGE_FAILED", paidAt: s.paidAt ?? null,
            proposedCents: s.status === "PRICE_PROPOSED" ? (s.proposedPriceCents ?? null) : null,
            dueCents: dueOf(s), payUrl: payUrlOf(s), decidedAt: s.decidedAt ?? null,
        });
    }
    return out;
}

/** The cards the footer carries: picked here, not sent yet. */
export function pickedCards(cards: AddonCard[]): AddonCard[] {
    return cards.filter((c) => c.state === "picked");
}

/** What the picked add-ons cost, before VAT (an unpriced one counts nothing and cannot be picked). */
export function pickedTotal(cards: AddonCard[]): number {
    return pickedCards(cards).reduce((sum, c) => sum + (c.priceCents ?? 0), 0);
}

/**
 * THE FOOTER'S ADD-ON TOKENS (board 13e). One add-on shows as its own token;
 * from two on they fold into ONE token with up to three marks, the count and
 * the total, which opens the list above the bar.
 */
export type FooterAddons =
    | { kind: "none" }
    | { kind: "one"; card: AddonCard }
    | { kind: "many"; cards: AddonCard[]; marks: AddonCard[]; count: number; total: number };

export function footerAddons(cards: AddonCard[]): FooterAddons {
    const picked = pickedCards(cards);
    if (picked.length === 0) return { kind: "none" };
    if (picked.length === 1) return { kind: "one", card: picked[0] };
    return { kind: "many", cards: picked, marks: picked.slice(0, 3), count: picked.length, total: pickedTotal(cards) };
}

/**
 * THE PAYMENTS THE SELLER STILL OWES (board 16c): confirmed add-ons whose
 * charge failed and that have Stripe's page to pay them, oldest first. The
 * footer turns into "Payment needed" and Pay opens the first one's page;
 * each add-on is its own charge, so the next one shows once that is paid.
 */
export function paymentsDue(cards: AddonCard[]): AddonCard[] {
    return cards.filter((c) => c.state === "due" && c.failed && !!c.payUrl);
}

/** The summary strip's add-on tile: what is waiting, else what is booked, else what is on offer. */
export function addonsSummary(cards: AddonCard[]): { key: "ready" | "unpaid" | "toConfirm" | "requested" | "booked" | "offered" | "none"; count: number } {
    const n = (s: AddonState) => cards.filter((c) => c.state === s).length;
    const unpaid = cards.filter((c) => c.state === "due" && c.failed).length;
    if (n("picked")) return { key: "ready", count: n("picked") };
    if (unpaid) return { key: "unpaid", count: unpaid };
    if (n("price")) return { key: "toConfirm", count: n("price") };
    if (n("requested")) return { key: "requested", count: n("requested") };
    if (n("booked") + n("due")) return { key: "booked", count: n("booked") + n("due") };
    const offered = cards.filter((c) => c.state === "add").length;
    return offered ? { key: "offered", count: offered } : { key: "none", count: 0 };
}
