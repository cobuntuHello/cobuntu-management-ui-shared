"use client";

/**
 * THE LISTING PAGE: three sections and a decision
 * (cobuntu-backend-monorepo docs/features/listing-page-redesign.md; the design
 * canvas approved 24 Nov 2026, which replaced v2's four steps).
 *
 * A listing is where a seller and a community meet over one item. The page has
 * three places to look and one thing to do:
 *
 *   Overview      the item as it was sent (the manage page's Details card)
 *   Earnings      the agreed terms and how one sale splits, on every price
 *   Negotiation   the conversation, with the offers in it
 *   the bar       where it stands and the moves open now (decision.ts)
 *
 * The decision is never a section: it is the bar along the bottom, the same
 * for both seats. Every move confirms first and says exactly what it does;
 * picking or accepting a package opens the package sheet, which shows the
 * split before anything is sent.
 *
 * The same component runs in the admin (the community's seat), the community
 * app and a venue's own site (the seller's seat); it reaches the backend only
 * through the `transport` it is given (transport.ts) and draws only the moves
 * that transport offers and the backend's state machine allows.
 */
import { useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { makeSay, type ListingPageCopy } from "./copy";
import { clockOf, money, percent, shortDate, toRate } from "./format";
import { Result, Upfront, type Parties } from "./MoneyStep";
import { CardSheet, PriceSheet, RequestSheet } from "./sheets";
import { BookingRows } from "./bookingRows";
import { LISTING_PAGE_CSS, bannerFontCss, themeVars, type ListingTheme } from "./styles";
import type { ListingTransport } from "./transport";
import type { BookingAddons, BookingView, CatalogAddon, ListingAddons, ListingDetail, ListingMoney, ListingStatus, Package, Proposal, Seat, Topic, UpfrontAddon } from "./types";
import { addonCards, addonsSummary, footerAddons, paymentsDue, pickedCards, pickedTotal, type AddonCard } from "./addons";
import {
    AddonAsk, AddonCardView, AddonMark, AddonsEmpty, AnswerFooter, Banner, EarnStrip, ListingFooter, MICON, PackagesEmpty, PackagesTable, WaitingPayment,
    SectionHead, SummaryStrip, TermsDeal, Tracker, trackSteps, type AnswerChoice, type Moment, type PackageColumn,
} from "./merged";
import {
    ChatCard, DangerZone, PricePicker, ReviewAddonRows, ReviewAddonsEmpty, ReviewPackagesEmpty, ReviewTermsAsk, SellsOn,
    answerLabel, answerReady, type DangerMove, type PickPrice, type ReviewAnswer, type SellsOnRow,
} from "./seats";
import { MERGED_CSS } from "./mergedStyles";
import { ListingSkeleton, SKELETON_CSS } from "./skeleton";
import { CounterModal, counterAccent, type CounterPackage, type CounterPick } from "./counterModal";
import { derive } from "./derive";
import { decisionOf, offerTermsPct, termsLabel, type MoveId } from "./decision";
import { DecisionBar, type CounterMenu, EarningsSection, NegotiationSection, OverviewSection, PackageSheet, SectionTiles, chatItems, type SectionId, type TileState } from "./sections";
import { Avatar, Confirm, ICON, Icon, type ConfirmSpec } from "./ui";
import { AcceptDialog, AskCard, AskCompare, ChangeTermsSheet, PremiumCard, PremiumSheet, cheapestSale, type PremiumCheckout } from "./terms";
import { PackageSwitchSheet, packagePoints } from "./packageSwitch";
import { DrawerDecision, DrawerDetails, DrawerFooter, DrawerHead, DrawerMoney, DrawerTerms, FOOTER_MOVES, TERMS_MOVES } from "./drawer";
import { pricesOf, cheapestPaid, keepOf, metaOf, OneSalePanel, SoFar } from "./sections";
import { normalizeListingState } from "../manageListingRows";
import { coverFromEvent, coverFromProduct } from "../../covers/adapters";
import type { CoverListing } from "../../covers/types";
import { ownerListingActions, reviewerListingActions } from "../listingTransitions";

export interface ListingPageV2Props {
    transport: ListingTransport;
    seat: Seat;
    kind: "event" | "product";
    /** The way back (the requests queue, or the seller's listings). */
    backHref: string;
    /** The trail, innermost last; the item's name is appended. */
    breadcrumbs?: Array<{ label: string; href?: string }>;
    /** Makes the item's crumb a link (the seller's manage page for it). */
    itemHref?: string;
    /**
     * Close the trail with the community's name: a seller may list one item in
     * several communities and the last crumb says which request this is.
     */
    endWithCommunity?: boolean;
    /** Buttons beside the title; a function gets the listed item (links need its slug). */
    tools?: ReactNode | ((item: { id?: string; slug?: string; name?: string | null; live: boolean }) => ReactNode);
    /** The signed-in user, for their avatar on the talk. */
    currentUser?: { id?: string | null; name?: string | null; avatarUrl?: string | null };
    /** The seller's Premium card (community app only), shown on a live listing's money. */
    premium?: ReactNode;
    /**
     * Sell Cobuntu Premium from this page (T-414): the seller's Premium card on
     * their own item, and "Go Premium, then live" in the accept dialog. Only
     * the seller's host passes it; without it neither shows.
     */
    premiumCheckout?: PremiumCheckout;
    /** Where "See payouts", "Open the ledger" and "View live" go, when the host has them. */
    links?: { payouts?: string; ledger?: string; live?: string };
    /** Stripe's publishable key: opens the card form in a sheet; without it, Stripe's page. */
    stripePublishableKey?: string;
    theme?: ListingTheme;
    copy?: ListingPageCopy;
    t?: (key: string, vars?: Record<string, unknown>) => string;
    /** Called after anything changed, so a host can refresh what it shows around the page. */
    onChange?: () => void;
    /** Leaving the page (Stripe's card page): the browser's own navigation unless the host routes it. */
    navigate?: (url: string) => void;
    /**
     * "drawer": the listing beside its chat in /conversations (T-417): one
     * narrow column (head, decision, money, terms, details, footer) instead of
     * the page's trail, tiles and sections. Same loads, moves and dialogs.
     */
    layout?: "page" | "drawer";
    /** Drawer: the close button. */
    onClose?: () => void;
    /** Drawer: the full listing page, opened from the expand button beside the close. */
    fullPageHref?: string;
    /**
     * The listing's chat in /conversations (T-417). With it, the third tile is
     * "Chat" and opens that chat, and "Reply" goes there too: the talk lives in
     * the chat, not on this page. Without it, the page keeps its own thread.
     */
    chatHref?: string;
    /**
     * "merged": the listing page of the 3 Dec 2026 canvas (boards 13b to 15c,
     * docs/features/listing-page-merged.md): one page in TEJÁ's order with the
     * app's money in it, add-ons to pick and footer C, for the SELLER's seat;
     * and, in the drawer, the COMMUNITY's seat answering each ask. Anything
     * else keeps the classic page (the admin's community seat was not part of
     * that design).
     *
     * Since 7 Dec 2026 (boards 17a to 17g, "three seats") the COMMUNITY's
     * full page is merged too: the reviewer's page in the admin, answering
     * each ask in place with Accept, Reject, Offer another package or Set a
     * commission, and never paying.
     */
    design?: "classic" | "merged";
    /**
     * The reviewer's own settings, linked from its empty sections (board 17g):
     * where it creates packages and where it sets up add-ons.
     */
    settingsLinks?: { packages?: string; addons?: string };
    /**
     * A community requester's event sells on its own page too (board 17d):
     * one row per place it sells, drawn above the price picker.
     */
    sellsOn?: SellsOnRow[];
}

/** The same price (by product) in another split, else that split's cheapest paid price. */
function priceAt(mm: ListingMoney | null, productId: string | null | undefined) {
    const ps = pricesOf(mm);
    if (ps.length === 0) return null;
    return (productId ? ps.find((x) => x.productId === productId) : undefined) ?? ps[cheapestPaid(ps)];
}

interface Loaded {
    listing: ListingDetail;
    proposals: Proposal[];
    topics: Topic[];
    money: ListingMoney | null;
    booking: BookingView | null;
    addons: BookingAddons | null;
    /** Add-ons on a listing with no venue booking (merged design only). */
    listingAddons: ListingAddons | null;
}


/** How long the skeleton waits for the first screen's side reads once the listing is in (THE FIRST SCREEN). */
export const FIRST_SCREEN_WAIT_MS = 8000;

export function ListingPageV2(props: ListingPageV2Props) {
    const { transport, seat, kind, theme, copy, t } = props;
    const say = useMemo(() => makeSay(copy, t), [copy, t]);
    const [data, setData] = useState<Loaded | null>(null);
    const [failed, setFailed] = useState(false);
    const [focus, setFocus] = useState<SectionId | null>(null);
    const [confirm, setConfirm] = useState<ConfirmSpec | null>(null);
    /** After mount, dialogs and the toast portal to <body> (see `layer`); before it they render in place, as the server did. */
    const [mounted, setMounted] = useState(false);
    useEffect(() => setMounted(true), []);
    const [sheet, setSheet] = useState<null | "card" | "request" | "terms" | "accept" | "premium" | "package" | { pkg: string | null } | { price: UpfrontAddon }>(null);
    /** The packages the seller's tier is offered, while the listing is on one (T-415: Change package). */
    const [myPackages, setMyPackages] = useState<Package[] | null>(null);
    /** The split at the rate the community asks (T-414), for the seller's Earnings and the accept dialog. */
    const [askMoney, setAskMoney] = useState<ListingMoney | null>(null);
    /** The split at new terms open on a listing already agreed (either side's), for the drawer's money card. */
    const [offerMoney, setOfferMoney] = useState<ListingMoney | null>(null);
    /** The seller said "Not now" to Premium on this listing (kept in this browser only). */
    const [premiumDismissed, setPremiumDismissed] = useState(false);
    const [toast, setToast] = useState("");
    const merged = props.design === "merged";
    /** Merged page: add-ons picked here, not sent yet (the footer carries them). */
    const [picked, setPicked] = useState<Set<string>>(() => new Set());
    /** Merged page: the Counter window, open (with a pick from the table's Offer, or none) or closed. */
    const [counterAt, setCounterAt] = useState<{ pick: CounterPick | null } | null>(null);
    /** Merged page: the package asked for in the table, not sent yet. */
    const [staged, setStaged] = useState<string | null>(null);
    /** Merged page: each package's split, for the table's "You keep" row and the ring. */
    const [pkgMoney, setPkgMoney] = useState<Record<string, ListingMoney | null>>({});
    /** Merged drawer, the community's seat: the answer to each ask, keyed by proposal or selection id. */
    const [answers, setAnswers] = useState<Record<string, AnswerChoice>>({});
    /** The community's seat: its answer to the requester's new terms (Accept, Reject, Offer a package, Set a commission). */
    const [termsAnswer, setTermsAnswer] = useState<ReviewAnswer | null>(null);
    /** The split at the commission the reviewer is typing, for "PBN earns € a ticket". */
    const [rateMoney, setRateMoney] = useState<ListingMoney | null>(null);
    /** The split at the requester's open ask, on the reviewer's merged page (any status). */
    const [reviewMoney, setReviewMoney] = useState<ListingMoney | null>(null);
    /** Merged page: the price picked above the packages, by product; null = the cheapest paid one. */
    const [pricePick, setPricePick] = useState<string | null>(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            const [listing, proposals, topics, money] = await Promise.all([
                transport.listing(),
                transport.proposals().catch(() => [] as Proposal[]),
                transport.topics().catch(() => [] as Topic[]),
                transport.money().catch(() => null),
            ]);
            const item = kind === "event" ? (listing.event ?? listing.events) : (listing.products ?? listing.product);
            const eventId: string | null = kind === "event" ? (item?.id ?? (listing as any).eventId ?? null) : null;
            const booking = eventId && transport.booking ? await transport.booking(eventId).catch(() => null) : null;
            const addons = eventId && booking && transport.addons ? await transport.addons(eventId).catch(() => null) : null;
            // A listing with no venue booking sells the listing community's own add-ons (merged design).
            const listingAddons = merged && !booking && transport.listingAddons ? await transport.listingAddons().catch(() => null) : null;
            setData({ listing, proposals: proposals ?? [], topics: topics ?? [], money, booking, addons, listingAddons });
            setFailed(false);
        } catch {
            setFailed(true);
        }
    }, [kind, transport, merged]);

    useEffect(() => { void load(); }, [load]);

    // Back from Stripe's card page or form: say so once, and drop the marker.
    useEffect(() => {
        if (typeof window === "undefined") return;
        const url = new URL(window.location.href);
        if (url.searchParams.get("card") === "done") {
            setToast(say("sheetCardDone"));
            url.searchParams.delete("card");
            window.history.replaceState(null, "", url.toString());
        }
        if (url.searchParams.get("addons") === "sent") {
            setToast(say("maSentToast"));
            url.searchParams.delete("addons");
            window.history.replaceState(null, "", url.toString());
        }
    }, [say]);

    useEffect(() => {
        if (!toast) return;
        const id = setTimeout(() => setToast(""), 2600);
        return () => clearTimeout(id);
    }, [toast]);

    const after = useCallback(async (message?: string) => {
        await load();
        props.onChange?.();
        if (message) setToast(message);
    }, [load, props]);

    /*
     * THE COMMUNITY'S CUSTOM ASK (T-414): a pending offer with no package from
     * the community's side. The seller reads its split (Earnings, the accept
     * dialog), so it is fetched as soon as the offer is there.
     */
    const pendingAsk = useMemo(() => {
        if (seat !== "seller" || !data) return null;
        const sid = data.listing.requestedBy?.id ?? (data.listing as any).requestedByUserId ?? null;
        return data.proposals.find((p) => p.status === "PENDING" && !p.package?.id
            && (p.proposedByUserId ?? p.proposedByUser?.id ?? p.proposedBy?.id ?? null) !== sid) ?? null;
    }, [seat, data]);
    /** The ask `askMoney` was read for: the skeleton waits for the current one (see THE FIRST SCREEN). */
    const [askFor, setAskFor] = useState<Proposal | null>(null);
    useEffect(() => {
        if (!pendingAsk) { setAskMoney(null); return; }
        let live = true;
        transport.money({ rate: Number(pendingAsk.commissionRate ?? 0) })
            .then((mm) => { if (live) { setAskMoney(mm ?? null); setAskFor(pendingAsk); } })
            .catch(() => { if (live) { setAskMoney(null); setAskFor(pendingAsk); } });
        return () => { live = false; };
    }, [pendingAsk, transport]);

    /*
     * CHANGE PACKAGE (T-415). The seller's own listing on a package: read what
     * their tier is offered, so the bar and Earnings offer the switch only when
     * there is another package to switch to.
     */
    const onPackageId: string | null = data && seat === "seller"
        ? ((data.listing as any).package?.id ?? (data.listing as any).packageId ?? null)
        : null;
    /*
     * And on a listing already agreed (live or paused), whatever it is on:
     * "Propose new terms" offers the seller the community's packages, or a
     * rate where it has none (26 Nov 2026; it replaced Change package there).
     */
    const agreedState = data ? normalizeListingState(data.listing.status) : null;
    const wantPackages = !!data && (seat === "seller"
        ? (merged || !!(onPackageId && transport.switchPackage) || agreedState === "ACTIVE" || agreedState === "PAUSED")
        // The reviewer's merged seat: its packages for the table and for "Offer another package" (board 17a).
        : merged);
    /** The packages read has answered (with packages, none, or an error). */
    const [packagesSettled, setPackagesSettled] = useState(false);
    useEffect(() => {
        if (!wantPackages) { setMyPackages(null); return; }
        let live = true;
        transport.packages()
            .then((ps) => { if (live) { setMyPackages(ps); setPackagesSettled(true); } })
            .catch(() => { if (live) { setMyPackages(null); setPackagesSettled(true); } });
        return () => { live = false; };
    }, [wantPackages, transport]);

    /*
     * MERGED PAGE: what each package leaves the seller, read once the packages
     * are in (one money read per package, as the package sheet does).
     */
    // The reviewer's side panel draws no table: no money read per package there.
    const wantPkgMoney = merged && !(seat !== "seller" && props.layout === "drawer") && !!myPackages?.length;
    /** The packages `pkgMoney` was read for: the skeleton waits for the current list (see THE FIRST SCREEN). */
    const [pkgMoneyFor, setPkgMoneyFor] = useState<Package[] | null>(null);
    useEffect(() => {
        if (!wantPkgMoney || !myPackages) { setPkgMoney({}); return; }
        let live = true;
        void Promise.all(myPackages.map((p) => transport.money({ packageId: p.id }).then((mm) => [p.id, mm ?? null] as const).catch(() => [p.id, null] as const)))
            .then((pairs) => { if (live) { setPkgMoney(Object.fromEntries(pairs)); setPkgMoneyFor(myPackages); } });
        return () => { live = false; };
    }, [wantPkgMoney, myPackages, transport]);

    /*
     * THE REVIEWER'S SEAT (boards 17a, 17e, 15c): the requester's open ask, in
     * any status, and the split at it; and the split at a commission the
     * reviewer types, read once the typing settles.
     */
    const reviewOffer = useMemo(() => {
        if (!merged || seat !== "community" || !data) return null;
        const sid = data.listing.requestedBy?.id ?? (data.listing as any).requestedByUserId ?? null;
        return [...data.proposals]
            .filter((p) => (p.status ?? "PENDING") === "PENDING" && (p.proposedByUserId ?? p.proposedByUser?.id ?? p.proposedBy?.id ?? null) === sid)
            .sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""))[0] ?? null;
    }, [merged, seat, data]);
    /** The offer `reviewMoney` was read for: the skeleton waits for the current one (see THE FIRST SCREEN). */
    const [reviewFor, setReviewFor] = useState<Proposal | null>(null);
    useEffect(() => {
        if (!reviewOffer) { setReviewMoney(null); return; }
        let live = true;
        const ask = reviewOffer.package?.id ? { packageId: reviewOffer.package.id } : { rate: Number(reviewOffer.commissionRate ?? 0) };
        transport.money(ask)
            .then((mm) => { if (live) { setReviewMoney(mm ?? null); setReviewFor(reviewOffer); } })
            .catch(() => { if (live) { setReviewMoney(null); setReviewFor(reviewOffer); } });
        return () => { live = false; };
    }, [reviewOffer, transport]);
    const typedRate = termsAnswer?.kind === "rate" ? termsAnswer.rate : null;
    useEffect(() => {
        if (typedRate == null || !(typedRate >= 0 && typedRate <= 100)) { setRateMoney(null); return; }
        let live = true;
        const id = setTimeout(() => {
            transport.money({ rate: typedRate })
                .then((mm) => { if (live) setRateMoney(mm ?? null); })
                .catch(() => { if (live) setRateMoney(null); });
        }, 300);
        return () => { live = false; clearTimeout(id); };
    }, [typedRate, transport]);

    /*
     * NEW TERMS OPEN ON A LISTING ALREADY AGREED: either side's. Both read the
     * split at those terms in the drawer's money card, against today's.
     */
    const liveOffer = useMemo(() => {
        if (!data || (agreedState !== "ACTIVE" && agreedState !== "PAUSED")) return null;
        return [...data.proposals]
            .filter((p) => (p.status ?? "PENDING") === "PENDING")
            .sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""))[0] ?? null;
    }, [data, agreedState]);
    useEffect(() => {
        if (!liveOffer) { setOfferMoney(null); return; }
        let live = true;
        const ask = liveOffer.package?.id ? { packageId: liveOffer.package.id } : { rate: Number(liveOffer.commissionRate ?? 0) };
        transport.money(ask)
            .then((mm) => { if (live) setOfferMoney(mm ?? null); })
            .catch(() => { if (live) setOfferMoney(null); });
        return () => { live = false; };
    }, [liveOffer, transport]);

    // "Not now" on the Premium card holds for this listing, in this browser.
    const listingKey = data?.listing.id ?? null;
    useEffect(() => {
        if (!listingKey) return;
        try { setPremiumDismissed(window.localStorage.getItem(`cbtl-prem-later:${listingKey}`) === "1"); } catch { /* storage blocked: show it */ }
    }, [listingKey]);
    const dismissPremium = () => {
        setPremiumDismissed(true);
        try { if (listingKey) window.localStorage.setItem(`cbtl-prem-later:${listingKey}`, "1"); } catch { /* fine */ }
    };

    /*
     * BACK FROM PREMIUM CHECKOUT ("Go Premium, then live"): the return carries
     * ?premium=welcome&accept=<proposal>. Accept it now, which puts the listing
     * live, and drop the markers. A cancelled checkout comes back without
     * premium=welcome and accepts nothing.
     */
    useEffect(() => {
        if (typeof window === "undefined" || !data || seat !== "seller") return;
        const url = new URL(window.location.href);
        const acceptId = url.searchParams.get("accept");
        if (!acceptId) return;
        const welcome = url.searchParams.get("premium") === "welcome";
        url.searchParams.delete("accept");
        url.searchParams.delete("premium");
        window.history.replaceState(null, "", url.toString());
        if (!welcome || !data.proposals.some((p) => p.id === acceptId && p.status === "PENDING")) return;
        const community = data.listing.community?.name ?? data.listing.communities?.name ?? "";
        void transport.respond(acceptId, "ACCEPTED")
            .then(() => after(say("premWelcomeLive", { community })))
            .catch(() => setToast(say("failed")));
    }, [data, seat, transport, after, say]);

    /*
     * THE FIRST SCREEN (merged design). The listing read alone is not the page:
     * the packages, each package's split and the split at an open ask arrive a
     * beat later, and until they do the footer is empty, Submit is greyed out
     * and the tiles say "Not agreed yet". So the skeleton (skeleton.tsx) stays
     * up until every read the first screen draws from has answered, each one
     * matched to the input it was read for, so a stale answer never counts.
     * Once the page has shown it stays shown: a reload after an action never
     * brings the skeleton back. And a read that hangs can't hold the page
     * hostage: after FIRST_SCREEN_WAIT_MS with the listing in, it shows anyway.
     */
    const firstScreenReady = !!data
        && (!wantPackages || packagesSettled)
        && (!wantPkgMoney || pkgMoneyFor === myPackages)
        && (!pendingAsk || askFor === pendingAsk)
        && (!reviewOffer || reviewFor === reviewOffer);
    const [shown, setShown] = useState(false);
    useEffect(() => { if (firstScreenReady) setShown(true); }, [firstScreenReady]);
    const hasData = !!data;
    useEffect(() => {
        if (!hasData || shown) return;
        const id = setTimeout(() => setShown(true), FIRST_SCREEN_WAIT_MS);
        return () => clearTimeout(id);
    }, [hasData, shown]);

    const rootStyle = { ...themeVars(theme) } as CSSProperties;
    const css = merged ? LISTING_PAGE_CSS + MERGED_CSS + bannerFontCss(theme) : LISTING_PAGE_CSS;
    if (failed && !data) {
        return (
            <div className={props.layout === "drawer" ? "cbtl cbtl-drw" : "cbtl"} style={rootStyle}><style>{LISTING_PAGE_CSS}</style>
                <div className="cbtl-inner"><p className="cbtl-empty">{say("notFound")} <a href={props.backHref}>{say("back")}</a></p></div>
            </div>
        );
    }
    if (merged && !(shown || firstScreenReady)) {
        // The page's own shape until the first screen is whole (see THE FIRST SCREEN).
        const drawer = props.layout === "drawer";
        return (
            <div className={drawer ? "cbtl cbtl-drw" : "cbtl"} style={rootStyle} data-seat={seat} data-design="merged">
                <style>{LISTING_PAGE_CSS + MERGED_CSS + SKELETON_CSS}</style>
                <div className={drawer ? "cbtl-db" : "cbtl-inner"}>
                    <ListingSkeleton size={drawer ? "drawer" : "page"} label={say("loading")} footer={seat === "seller"} />
                </div>
            </div>
        );
    }
    if (!data) {
        return <div className={props.layout === "drawer" ? "cbtl cbtl-drw" : "cbtl"} style={rootStyle}><style>{LISTING_PAGE_CSS}</style><div className="cbtl-inner"><p className="cbtl-empty">{say("loading")}</p></div></div>;
    }

    // ── what the page knows ──
    const { listing, proposals, topics, booking, addons } = data;
    const m = data.money;
    const status = normalizeListingState(listing.status) as ListingStatus | null;
    const item: any = kind === "event" ? (listing.event ?? listing.events) : (listing.products ?? listing.product);
    const eventId: string | null = kind === "event" ? (item?.id ?? null) : null;
    const comm = listing.community ?? listing.communities ?? null;
    const parties: Parties = {
        community: { name: comm?.name ?? "", icon: comm?.iconUrl ?? null },
        seller: {
            name: listing.requestedBy?.name ?? item?.owner?.name ?? "",
            image: listing.requestedBy?.profileImage ?? null,
            id: listing.requestedBy?.id ?? (listing as any).requestedByUserId ?? null,
            usertag: listing.requestedBy?.usertag ?? null,
        },
    };
    const names = { community: parties.community.name, seller: parties.seller.name };
    const rate = toRate(listing.commissionRate ?? (listing as any).ticketListing?.commissionRate);
    const paid = kind === "event" ? listing.isPaid !== false && !!(listing.listingPrice?.amount) : true;
    const sellerId: string | null = listing.requestedBy?.id ?? (listing as any).requestedByUserId ?? null;
    // No package offered to the seller: approving applies this rate (core approveAtRate).
    const approveAtRate = typeof listing.approveAtRate === "number" ? listing.approveAtRate : null;
    // The rate the seller agreed on the community's host link (core hostAgreedRate): what approving accepts.
    const hostAgreedRate = toRate(listing.hostAgreedRate);
    const d = derive({
        seat, kind, status, isHidden: !!listing.isHidden, rate, paid, approveAtRate, proposals, sellerUserId: sellerId,
        booking, money: m, topics, approvedAt: listing.approvedAt ?? null,
        capacity: item?.capacity ?? item?.maxAttendees ?? null, names,
    }, say);
    const itemName: string = item?.name ?? "";
    const tz: string | undefined = item?.timezone ?? undefined;
    const other = seat === "seller" ? names.community : names.seller;
    const otherImage = seat === "seller" ? parties.community.icon : parties.seller.image;
    /*
     * WHOSE ITEM IT IS. A community's own event or product carries its
     * community; a member's carries none (core ListingMoneyService.memberSale
     * reads the same field). The seller's header then says "from <community>"
     * rather than "with", and Overview names the owner, never the collaborator
     * who happened to send the request (both seen live, 24 Nov 2026).
     */
    const ownerCommunityId: string | null = item?.communityId ?? null;
    const ownedByCommunity = !!ownerCommunityId;
    const ownerCommunity = ownedByCommunity
        ? {
            /*
             * Never the LISTING community's name for an item it does not own.
             * A community's own event can be carried by another community
             * (backend community-event-carriers.md); falling back to the
             * carrier's name called PBN the owner of Impact Hub Porto's event
             * (27 Nov 2026). Unknown stays empty, and the requester's name
             * stands in below.
             */
            name: item?.community?.name ?? item?.communities?.name ?? (ownerCommunityId === comm?.id ? comm?.name : null) ?? "",
            icon: item?.community?.iconUrl ?? item?.communities?.iconUrl ?? (ownerCommunityId === comm?.id ? comm?.iconUrl : null) ?? null,
        }
        : null;
    // The money lines need the owner too: "you" is the owning community, and it pays itself no commission.
    parties.owner = ownerCommunity;
    parties.listedOnOwner = ownedByCommunity && !!comm?.id && ownerCommunityId === comm.id;
    /*
     * With no rate on the listing, the terms tile, headline and commission
     * line said "Not agreed yet" even where there is nothing to agree: a
     * community's own listing pays itself no commission, and a free event
     * has no sales to take one from. Those two say so instead.
     */
    const noTermsKey = parties.listedOnOwner ? "msOwnNoCommission" : !paid ? "msFreeNoCommission" : "msNotAgreed";
    const owner = ownerCommunity
        ? { community: true, name: ownerCommunity.name, image: ownerCommunity.icon }
        : {
            community: false,
            name: item?.owner?.name ?? listing.requestedBy?.name ?? "",
            id: item?.owner?.id ?? listing.requestedBy?.id ?? null,
            usertag: item?.owner?.usertag ?? listing.requestedBy?.usertag ?? null,
            image: item?.owner?.profileImage ?? listing.requestedBy?.profileImage ?? null,
        };
    /** The item's cover (its picture or its made cover): the drawer head, the overview and the add-on previews. */
    const cover: CoverListing | null = !item ? null
        : kind === "event" ? coverFromEvent(item) : coverFromProduct(item, { sellerName: owner.name || null });
    /** The seller's @usertag, beside their name in the community's header. */
    const sellerTag: string | null = listing.requestedBy?.usertag ?? null;
    const toolsNode = typeof props.tools === "function"
        ? props.tools({ id: item?.id, slug: item?.slug, name: itemName, live: status === "ACTIVE" })
        : props.tools ?? null;

    // ── the agreed terms, and the offer on the table ──
    const accepted = proposals
        .filter((p) => p.status === "ACCEPTED")
        .sort((a, b) => Date.parse(b.createdAt ?? "") - Date.parse(a.createdAt ?? ""))[0] ?? null;
    const packageName: string | null = accepted?.package?.name ?? (listing as any).package?.name ?? null;
    const agreedAt: string | null = (accepted as any)?.respondedAt ?? accepted?.createdAt ?? listing.approvedAt ?? null;
    const theirOffer = d.offer && d.offer.by !== seat ? d.offer.proposal : null;
    /*
     * YOUR OWN TERMS ARE OUT (Pathseekers, 27 Dec 2026). On a request still
     * pending, an offer of this seat's own means the page now waits on the
     * other side. Only the footer bar said so: the banner, "Where it is now"
     * and the terms tile still read as if nothing had been sent ("Waiting for
     * Pathseekers", "Your terms 0%"), so the community's leader sent the same
     * 7% six times. They say it here too.
     */
    const ownOfferOut = status === "PENDING" && d.offer && d.offer.by === seat ? d.offer.proposal : null;
    /** The terms tile's value, with the terms this seat asked for while they wait. */
    const stripTerms = (base: string) => ownOfferOut
        ? say("msAskedNow", { now: base, terms: offerTermsPct(Number(ownOfferOut.commissionRate ?? 0), ownOfferOut.package?.name ?? null) })
        : base;
    /** "What you asked for", once this seat's own new terms are out: those terms, not the ones on the listing. */
    const askedHeadline = (unit: string) => {
        if (!ownOfferOut) return "";
        const r = percent(Number(ownOfferOut.commissionRate ?? 0));
        return ownOfferOut.package?.name ? say("mtHeadline", { name: ownOfferOut.package.name, rate: r, unit }) : say("mtHeadlineRate", { rate: r, unit });
    };
    const terms = termsLabel(say, rate, packageName, kind);
    const one = m?.oneSale ?? null;
    const shownRate = rate ?? (one && one.rateSource !== "none" ? one.commissionRate : null);
    const termsSub = rate != null
        ? (agreedAt ? say("earnAgreedWith", { who: other, date: shortDate(agreedAt) }) : say("earnAgreed"))
        : one?.rateSource === "proposed" ? say("earnProposed")
            : one?.rateSource === "matrix" ? say("earnStandard", { community: names.community }) : "";

    // The seller's own (not a community's) listing on a package, with another package to move to.
    const switchPackage = seat === "seller" && !ownedByCommunity && !!onPackageId && !!transport.switchPackage
        && (myPackages?.length ?? 0) > 1 && (status === "PENDING" || status === "ACTIVE" || status === "PAUSED");
    const myPackage = myPackages?.find((p) => p.id === onPackageId) ?? null;

    const decision = decisionOf({
        seat, kind, status, isHidden: !!listing.isHidden, rate, packageName, agreedAt,
        approvedAt: listing.approvedAt ?? null, createdAt: listing.createdAt ?? null,
        sold: m?.soldSoFar?.count ?? 0, names, room: m?.upfront?.room ?? null,
        rejectionReason: listing.rejectionReason ?? null, d, approveAtRate, hostAgreedRate, paid,
        can: { decideBooking: !!(transport.decideBooking && eventId), setHidden: !!transport.setHidden, respond: true, propose: true, setStatus: true, switchPackage },
        reviewer: reviewerListingActions(status), owner: ownerListingActions(status),
        // New terms on an agreed listing: never on a community's own item in itself, never on a free
        // one (the core refuses a commission there: seen live on a US$0.00 DDDIMO model, 26 Nov 2026),
        // so not before its money says which it is; the seller's waits for their packages, which
        // decide between the package sheet and a rate.
        liveTerms: !parties.listedOnOwner && paid && !!m && (!!m.oneSale || (m.prices ?? []).some((p) => !p.free))
            && (seat === "community" || myPackages !== null),
    }, say);

    /** The listing's chat in /conversations, when the host gives one (T-417). */
    const openChat = () => {
        if (!props.chatHref) return;
        if (props.navigate) props.navigate(props.chatHref);
        else window.location.assign(props.chatHref);
    };

    /** One move: confirm what it does, run, reload, say it worked. */
    const lever = (spec: Omit<ConfirmSpec, "run"> & { act: (note?: string) => Promise<void> }) =>
        setConfirm({ ...spec, run: async (note) => { await spec.act(note); await after(say("saved")); } });

    const onMove = (id: MoveId) => {
        const community = names.community;
        const seller = names.seller;
        switch (id) {
            case "pickPackage":
                setSheet({ pkg: theirOffer?.package?.id ?? null });
                return;
            case "changeTerms":
                // The seller on an agreed listing: the community's packages, or a rate where it has none.
                if (seat === "seller" && (status === "ACTIVE" || status === "PAUSED")) { setSheet((myPackages?.length ?? 0) > 0 ? "package" : "terms"); return; }
                setSheet("terms");
                return;
            case "withdrawOffer": {
                const mineOpen = d.offer && d.offer.by === seat ? d.offer.proposal : null;
                if (!mineOpen || !transport.withdrawProposal) return;
                const t = offerTermsPct(Number(mineOpen.commissionRate ?? 0), mineOpen.package?.name ?? null);
                lever({
                    title: say("ltWithdrawTitle"),
                    body: say("ltWithdrawBody", { who: other, terms: t, now: percent(rate ?? 0) }),
                    confirm: say("ltWithdraw"),
                    act: () => transport.withdrawProposal!(mineOpen.id),
                });
                return;
            }
            case "changePackage":
                setSheet("package");
                return;
            case "reply":
                if (props.chatHref) { openChat(); return; }
                setFocus("negotiation");
                return;
            case "acceptOffer": {
                if (!theirOffer) return;
                // New terms on an agreed listing: the rate changes, nothing else (it stays live or paused).
                if (status === "ACTIVE" || status === "PAUSED") {
                    const offered = Number(theirOffer.commissionRate ?? 0);
                    const t = offerTermsPct(offered, theirOffer.package?.name ?? null);
                    lever({
                        title: say("ltAcceptTitle", { terms: t }),
                        body: say(status === "ACTIVE" && !listing.isHidden ? "ltAcceptBody" : "ltAcceptBodyPaused", { rate: percent(offered), now: percent(rate ?? 0), community }),
                        confirm: say("ltAccept", { rate: percent(offered) }),
                        act: () => transport.respond(theirOffer.id, "ACCEPTED"),
                    });
                    return;
                }
                // The community's custom ask: what going live means in money, and Premium once (T-414).
                if (seat === "seller" && !theirOffer.package?.id && status === "PENDING") { setSheet("accept"); return; }
                // With its package on offer, accepting shows the split first (the package sheet).
                if (theirOffer.package?.id) { setSheet({ pkg: theirOffer.package.id }); return; }
                const t = termsLabel(say, Number(theirOffer.commissionRate ?? 0), null, kind);
                lever({
                    title: say("confirmAcceptOfferTitle", { terms: t }),
                    body: seat === "seller" ? say("confirmAcceptOfferBodySeller", { terms: t, community }) : say("confirmAcceptOfferBodyCommunity", { terms: t, community }),
                    confirm: say("acceptOffer", { rate: percent(Number(theirOffer.commissionRate ?? 0)) }),
                    act: () => transport.respond(theirOffer.id, "ACCEPTED"),
                });
                return;
            }
            case "declineOffer":
                if (!theirOffer) return;
                if (status === "ACTIVE" || status === "PAUSED") {
                    const t = offerTermsPct(Number(theirOffer.commissionRate ?? 0), theirOffer.package?.name ?? null);
                    lever({
                        title: say("ltKeepTitle", { now: percent(rate ?? 0) }),
                        body: say("ltKeepBody", { who: other, terms: t }),
                        confirm: say("askKeep", { rate: percent(rate ?? 0) }),
                        act: () => transport.respond(theirOffer.id, "REJECTED"),
                    });
                    return;
                }
                lever({ title: say("confirmDeclineOfferTitle"), body: say("confirmDeclineOfferBody", { who: other }), confirm: say("declineOffer"), danger: true, act: () => transport.respond(theirOffer.id, "REJECTED") });
                return;
            case "approve": {
                // At the standard rate when nothing was offered: say the rate it applies.
                const at = approveAtRate != null ? termsLabel(say, approveAtRate, null, kind) : terms;
                lever({
                    title: say("confirmApproveTitle"),
                    body: at ? say("confirmApproveBodyTerms", { community, terms: at, seller }) : say("confirmApproveBody", { community, seller }),
                    confirm: say("approvePublish"), act: () => transport.setStatus("ACTIVE"),
                });
                return;
            }
            case "decline":
                lever({ title: say("confirmDeclineListingTitle"), body: say("confirmDeclineListingBody", { seller }), confirm: say("decline"), danger: true, note: { label: say("declineReason", { seller }) }, act: (note) => transport.setStatus("REVOKED", note) });
                return;
            case "remove":
                lever({ title: say("confirmRemoveTitle", { community }), body: say("confirmRemoveBody", { community, seller }), confirm: say("barRemove"), danger: true, act: () => transport.setStatus("REVOKED") });
                return;
            case "pause":
                if (seat === "community") lever({ title: say("confirmPauseCommunityTitle", { community }), body: say("confirmPauseCommunityBody", { community }), confirm: say("barPause"), act: () => transport.setHidden!(true) });
                else lever({ title: say("confirmPauseSellerTitle", { community }), body: say("confirmPauseSellerBody", { community }), confirm: say("barPause"), act: () => transport.setStatus("PAUSED") });
                return;
            case "resume":
                if (seat === "community") lever({ title: say("confirmResumeCommunityTitle", { community }), body: say("confirmResumeCommunityBody", { community }), confirm: say("barResume"), act: () => transport.setHidden!(false) });
                else lever({ title: say("confirmResumeSellerTitle", { community }), body: say("confirmResumeSellerBody", { community }), confirm: say("barResume"), act: () => transport.setStatus("ACTIVE") });
                return;
            case "withdraw":
                if (status === "PENDING") lever({ title: say("confirmWithdrawTitle"), body: say("confirmWithdrawBody"), confirm: say("withdrawRequest"), danger: true, act: () => transport.setStatus("CANCELLED") });
                // A community's own event keeps selling on its own page (board 17d): the confirm says so, like the warning row.
                else lever({ title: say("confirmWithdrawLiveTitle", { community }), body: say("confirmWithdrawLiveBody", { community }) + (parties.owner && !parties.listedOnOwner ? " " + say("dzOwnPage") : ""), confirm: say("withdraw"), danger: true, act: () => transport.setStatus("CANCELLED") });
                return;
            case "acceptBooking":
                if (eventId && transport.decideBooking) lever({ title: say("confirmAcceptTitle"), body: say("confirmAcceptBody", { seller }), confirm: say("acceptBooking"), act: () => transport.decideBooking!(eventId, "ACCEPT") });
                return;
            case "declineBooking":
                if (eventId && transport.decideBooking) lever({ title: say("confirmDeclineTitle"), body: say("confirmDeclineBody", { seller, community }), confirm: say("declineAndRefund"), danger: true, note: { label: say("declineReason", { seller }) }, act: (note) => transport.decideBooking!(eventId, "DECLINE", note) });
                return;
        }
    };

    // ── the three tiles ──
    const msgs = chatItems(say, { seat, kind, topics, proposals: [], sellerId, meId: props.currentUser?.id ?? null, names, other: { name: other, image: otherImage }, me: props.currentUser ?? undefined })
        .filter((x) => x.type === "msg") as Array<{ type: "msg"; at: number | null; mine: boolean; name: string }>;
    const lastMsg = msgs[msgs.length - 1] ?? null;
    const timeOf = (at: number | null) => {
        if (!at) return "";
        const iso = new Date(at).toISOString();
        return shortDate(iso) === shortDate(new Date().toISOString()) ? clockOf(iso) : shortDate(iso);
    };
    const tiles: Record<SectionId, TileState> = {
        overview: { sub: kind === "event" && item?.startDate ? shortDate(item.startDate, tz) : say("secSent", { date: shortDate(listing.createdAt) }) },
        earnings: {
            sub: m?.live && m.soldSoFar ? say("subSold", { count: m.soldSoFar.count })
                : !paid || (m && !m.oneSale && !(m.prices ?? []).some((p) => !p.free)) ? money(0, m?.currency ?? "EUR")
                    : rate != null ? say("secAgreed", { terms })
                        : d.offer ? say("secProposed", { terms: termsLabel(say, Number(d.offer.proposal.commissionRate ?? 0), d.offer.proposal.package?.name ?? null, kind) })
                            : one?.rateSource === "matrix" ? say("secAgreed", { terms: termsLabel(say, one.commissionRate, null, kind) })
                                : say("secNoPackage"),
            dot: !!theirOffer,
            badge: d.myAddons.length || undefined,
        },
        negotiation: props.chatHref
            ? { sub: say("secChatSub", { who: other }) }
            : {
                sub: lastMsg ? (lastMsg.mine ? say("secYouWrote", { time: timeOf(lastMsg.at) }) : say("secWrote", { who: lastMsg.name, time: timeOf(lastMsg.at) })).trim() : say("secNoMessages"),
                dot: !!lastMsg && !lastMsg.mine,
            },
    };
    const active: SectionId = focus ?? "overview";

    // ── each section ──
    // ── T-414: the community's custom ask, and Cobuntu Premium for the seller ──
    const asking = !!pendingAsk && status === "PENDING";
    const viewSale = cheapestSale(asking ? askMoney : m);
    const viewFee = viewSale?.lines.find((l) => l.key === "cobuntu")?.amount ?? 0;
    const viewFeePct = (asking ? askMoney : m)?.rates?.sellerFeePct ?? 0;
    /*
     * Premium is offered to the SELLER, on an item they own (not a community's),
     * while they still pay Cobuntu's platform fee, and only where the host can
     * sell it. The community never sees it.
     */
    const premiumOffer = seat === "seller" && !parties.owner && !!props.premiumCheckout && viewFee > 0 && viewFeePct > 0;
    const premiumCard = premiumOffer && !premiumDismissed && viewSale
        ? <PremiumCard say={say} fee={viewFee} feePct={viewFeePct} cur={(asking ? askMoney : m)?.currency ?? "EUR"} onGet={() => setSheet("premium")} onDismiss={dismissPremium} />
        : null;
    /** This listing page, for Premium checkout to come back to (with the offer to accept, if any). */
    const returnPathFor = (acceptId: string | null) =>
        (typeof window === "undefined" ? "" : window.location.pathname) + (acceptId ? `?accept=${encodeURIComponent(acceptId)}` : "");

    // The booking's add-on answers, for Earnings' upfront money (classic) and Your earnings (merged).
    const curE = m?.currency ?? "EUR";
    const handlers = eventId ? {
        onAcceptAddonPrice: seat === "seller" && transport.confirmAddonPrice ? (a: UpfrontAddon) => lever({
            title: a.name, body: say("upAccept", { amount: money(a.proposedCents ?? a.listedCents, curE) }) + ". " + say("upNoteSeller"), confirm: say("upAccept", { amount: money(a.proposedCents ?? a.listedCents, curE) }),
            act: () => transport.confirmAddonPrice!(eventId, a.id),
        }) : undefined,
        onCancelAddon: seat === "seller" && transport.cancelAddon ? (a: UpfrontAddon) => lever({
            title: say("upDecline", { name: a.name }), body: say("upDecline", { name: a.name }), confirm: say("upDecline", { name: a.name }), danger: true,
            act: () => transport.cancelAddon!(eventId, a.id),
        }) : undefined,
        onApproveAddon: seat === "community" && transport.decideAddon ? (a: UpfrontAddon) => lever({
            title: say("upApprove", { name: a.name }), body: say("upFrom", { amount: money(a.listedCents, curE) }), confirm: say("upApprove", { name: a.name }),
            act: () => transport.decideAddon!(eventId, a.id, { decision: "APPROVE" }),
        }) : undefined,
        onProposeAddonPrice: seat === "community" && transport.decideAddon ? (a: UpfrontAddon) => setSheet({ price: a }) : undefined,
        onDeclineAddon: seat === "community" && transport.decideAddon ? (a: UpfrontAddon) => lever({
            title: say("upDecline", { name: a.name }), body: say("upDecline", { name: a.name }), confirm: say("upDecline", { name: a.name }), danger: true,
            note: { label: say("declineReason", { seller: names.seller }) },
            act: (note) => transport.decideAddon!(eventId, a.id, { decision: "DECLINE", reason: note }),
        }) : undefined,
        onChangeCard: seat === "seller" && transport.startCardChange && d.bookingLive ? () => setSheet("card") : undefined,
    } : {};
    let section: ReactNode = null;
    if (active === "overview") {
        const log = booking?.details?.logistics ?? {};
        const mkt = booking?.details?.marketing ?? {};
        const facts = booking?.details ? [
            { title: seat === "community" ? say("whatTheyToldYou", { seller: names.seller }) : say("whatYouTold", { community: names.community }), rows: [[say("sheetPlan"), mkt.plan], [say("sheetMore"), mkt.more]] as Array<[string, unknown]> },
            { title: say("logistics"), rows: [[say("sheetFormat"), log.format === "Other" ? log.formatOther : log.format], [say("sheetSchedule"), log.schedule], [say("sheetOutside"), log.outside], [say("sheetAccessSetup"), log.accessSetup], [say("sheetPrevious"), log.previous]] as Array<[string, unknown]> },
            { title: say("marketing"), rows: [[say("sheetShare"), mkt.share], [say("sheetContact"), mkt.contact]] as Array<[string, unknown]> },
        ] : [];
        const canChange = seat === "seller" && booking && d.bookingLive && eventId && (transport.setGuests || transport.setDetails || transport.dateOptions);
        section = (
            <OverviewSection say={say} kind={kind} item={item} m={m} listingPrice={listing.listingPrice ?? null}
                owner={owner.name ? owner : null} cover={cover} createdAt={listing.createdAt ?? null} tz={tz}
                booking={booking} room={m?.upfront?.room ?? null} facts={facts}
                onChangeRequest={canChange ? () => setSheet("request") : undefined} />
        );
    }
    if (active === "earnings") {
        const stepProps = { say, seat, kind, money: m, parties, premium: props.premium, ...handlers };
        section = (
            <>
                {asking && pendingAsk && <AskCard say={say} names={names} parties={parties} offer={pendingAsk} now={rate ?? 0} />}
                <EarningsSection say={say} seat={seat} kind={kind} m={asking ? (askMoney ?? m) : m} parties={parties}
                    terms={asking ? { name: null, rate: null, sub: "" } : { name: packageName, rate: shownRate, sub: termsSub }}
                    onPickPackage={status === "PENDING" && !asking ? () => setSheet({ pkg: null }) : undefined}
                    onChangePackage={switchPackage && !asking ? () => setSheet("package") : undefined}
                    points={seat === "seller" && myPackage ? packagePoints(myPackage.description) : undefined}
                    links={props.links}>
                    {asking && pendingAsk && (
                        <AskCompare say={say} names={names} now={rate ?? 0} ask={Number(pendingAsk.commissionRate ?? 0)}
                            base={cheapestSale(m)} at={cheapestSale(askMoney)} cur={m?.currency ?? "EUR"} />
                    )}
                    {premiumCard}
                    {m?.upfront && <Upfront {...stepProps} m={m} />}
                    {m && <Result {...stepProps} m={m} />}
                    {seat === "seller" && m?.live && props.premium}
                </EarningsSection>
            </>
        );
    }
    if (active === "negotiation") {
        section = (
            <NegotiationSection say={say} seat={seat} kind={kind} topics={topics} proposals={proposals} sellerId={sellerId}
                me={props.currentUser} other={{ name: other, image: otherImage }} names={names} transport={transport} after={after} />
        );
    }

    const returnUrl = typeof window !== "undefined" ? (() => { const u = new URL(window.location.href); u.searchParams.set("card", "done"); return u.toString(); })() : "";

    /** The listing beside its chat (T-417): one column, the same moves and dialogs as the page. */
    function drawerView() {
        const community = names.community;
        const askRate = asking && pendingAsk ? Number(pendingAsk.commissionRate ?? 0) : null;
        const hiddenLive = status === "ACTIVE" && !!listing.isHidden;
        const shownStatus: ListingStatus | null = hiddenLive ? "PAUSED" : status;
        const statusLabel = shownStatus === "ACTIVE" ? say("stateLive")
            : shownStatus === "PAUSED" ? say("statePaused")
                : shownStatus === "PENDING" ? (seat === "community" ? say("drwYourReview") : say("drwPending"))
                    : status === "REVOKED" ? say("stateClosedRevoked") : say("stateClosedWithdrawn");

        // Ending or pausing it: the footer. Text-styled terms moves: the terms card. The rest: the decision card.
        const footer = decision.moves.filter((mv) => FOOTER_MOVES.includes(mv.id) && !mv.primary);
        const termsMoves = decision.moves.filter((mv) => TERMS_MOVES.includes(mv.id) && mv.text);
        // No "Reply" here: the drawer sits beside the chat, whose message box
        // already is the reply. A button for it would only repeat it.
        const main = decision.moves
            .filter((mv) => mv.id !== "reply" && !footer.includes(mv) && !termsMoves.includes(mv));

        const liveUrl = props.links?.live ?? null;
        const extra = status === "ACTIVE" && !hiddenLive && liveUrl ? (
            <a className="cbtl-dd-s" href={liveUrl} target="_blank" rel="noreferrer">{say("drwViewOn", { community })}</a>
        ) : null;

        const cur = m?.currency ?? "EUR";
        const paidPrices = pricesOf(m).filter((x) => !x.free);
        const cheapest = paidPrices.length ? paidPrices[cheapestPaid(paidPrices)] : null;
        const priceText = !m ? "" : cheapest
            ? (paidPrices.length > 1 ? say("ovPrices", { count: paidPrices.length, price: money(cheapest.gross, cur) }) : money(cheapest.gross, cur))
            : money(0, cur);
        const kindKey = kind === "event" ? null
            : item?.productType === "PHYSICAL" ? "drwKindPhysical"
                : item?.productType === "COURSE" ? "drwKindCourse" : "drwKindDigital";

        /*
         * The money card draws what Earnings draws (EarningsSection decides the
         * same two cases): no terms agreed or asked yet, unless it is the
         * community's own item in itself; and a community that takes no
         * commission on tickets, whose split stays drawn under "0%".
         */
        const drawerMoney = asking ? (askMoney ?? m) : liveOffer ? (offerMoney ?? m) : m;
        const drawerOne = drawerMoney?.oneSale ?? null;
        const drawerNoTerms = !asking && !liveOffer && !!drawerOne && drawerOne.rateSource === "none" && shownRate == null
            && !(parties.owner && parties.listedOnOwner);
        const drawerNoComm = seat === "community" && kind === "event" && !!drawerOne && !parties.owner
            && (drawerOne.lines.find((l) => l.key === "commission")?.amount ?? 0) === 0;

        return (
            <div className="cbtl cbtl-drw" style={rootStyle} data-seat={seat}>
                <style>{LISTING_PAGE_CSS}</style>
                <DrawerHead say={say} cover={cover} name={itemName} parties={parties}
                    fullPageHref={props.fullPageHref}
                    status={shownStatus} statusLabel={statusLabel}
                    terms={asking ? termsLabel(say, rate ?? 0, packageName, kind) : liveOffer ? `${terms} · ${say("ltProposed")}` : terms}
                    onClose={props.onClose} />
                <div className="cbtl-db">
                    <DrawerDecision decision={decision} moves={main} extra={extra} onMove={onMove} />
                    <DrawerMoney say={say} seat={seat} kind={kind} parties={parties}
                        m={drawerMoney} noTerms={drawerNoTerms} noComm={drawerNoComm}
                        base={asking || liveOffer ? m : null} baseRate={rate ?? 0}
                        rate={asking ? askRate : liveOffer ? Number(liveOffer.commissionRate ?? 0) : (rate ?? shownRate)} />
                    {liveOffer ? (
                        <DrawerTerms say={say} now={terms} nowSub={termsSub}
                            ask={percent(Number(liveOffer.commissionRate ?? 0))}
                            askWho={d.offer?.by === "seller" ? names.seller : community}
                            askLabel={d.offer?.by === seat ? say("drwYouProposed") : undefined}
                            askSub={liveOffer.package?.name ?? undefined}
                            actions={termsMoves} onMove={onMove} />
                    ) : (
                        <DrawerTerms say={say} now={asking ? termsLabel(say, rate ?? 0, packageName, kind) : terms} nowSub={asking ? "" : termsSub}
                            ask={askRate != null ? percent(askRate) : null} askWho={community} actions={termsMoves} onMove={onMove} />
                    )}
                    <DrawerDetails say={say} items={[
                        { label: say("ovPrice"), value: priceText },
                        kind === "event"
                            ? { label: say("drwDate"), value: item?.startDate ? shortDate(item.startDate, tz) : "" }
                            : { label: say("drwKind"), value: kindKey ? say(kindKey) : "" },
                        { label: say("drwSent"), value: listing.createdAt ? shortDate(listing.createdAt) : "" },
                        seat === "community"
                            ? { label: say("drwSeller"), value: owner.name }
                            : { label: say("drwCommunity"), value: community },
                    ]} />
                </div>
                <DrawerFooter moves={footer} onMove={onMove} />
                {overlays}
                {toast && layer(<div className="cbtl-toast" role="status">{toast}</div>)}
            </div>
        );
    }

    /*
     * FIXED LAYERS GO TO <body>. The page root is a size container
     * (container-type:inline-size, for its @container rules), and containment
     * makes it the containing block of every position:fixed child. A dialog's
     * backdrop then covered the whole tall page instead of the screen and
     * centred its card far below the fold: Pause and Withdraw opened their
     * confirm where nobody could see it, so the buttons looked dead. The
     * wrapper keeps the page's class, theme and seat, so a dialog still wears
     * them; .cbtl-layer gives it no box of its own (styles.ts).
     */
    const layer = (node: ReactNode) => (mounted
        ? createPortal(<div className="cbtl cbtl-layer" style={rootStyle} data-seat={seat} data-design={merged ? "merged" : undefined}>{node}</div>, document.body)
        : node);
    const overlays = layer(
        <>
            {confirm && <Confirm spec={confirm} onClose={() => setConfirm(null)} cancel={say("cancel")} failed={say("failed")} />}
            {sheet === "package" && (
                <PackageSwitchSheet say={say} transport={transport} names={names} parties={parties} currentId={onPackageId}
                    live={status === "ACTIVE" || status === "PAUSED"}
                    // On an agreed listing it proposes the package to the community; it stays as it is meanwhile.
                    propose={status === "ACTIVE" || status === "PAUSED"} nowTerms={terms}
                    onClose={() => setSheet(null)} onDone={(msg) => { setSheet(null); void after(msg); }} />
            )}
            {sheet === "terms" && (
                <ChangeTermsSheet say={say} kind={kind} transport={transport} names={names} parties={parties} now={rate} base={m}
                    seat={seat} standing={status === "ACTIVE" && !listing.isHidden ? "live" : status === "ACTIVE" || status === "PAUSED" ? "paused" : null}
                    onClose={() => setSheet(null)} onDone={(msg) => { setSheet(null); void after(msg); }} />
            )}
            {sheet === "accept" && theirOffer && (
                <AcceptDialog say={say} item={itemName} names={names} parties={parties} offer={theirOffer} ask={askMoney} now={rate ?? 0}
                    premium={premiumOffer ? props.premiumCheckout : undefined} returnPath={returnPathFor(theirOffer.id)}
                    onClose={() => setSheet(null)}
                    onAccept={async () => { await transport.respond(theirOffer.id, "ACCEPTED"); setSheet(null); await after(say("saved")); }} />
            )}
            {sheet === "premium" && props.premiumCheckout && (
                <PremiumSheet say={say} premium={props.premiumCheckout} returnPath={returnPathFor(null)} onClose={() => setSheet(null)} />
            )}
            {sheet === "card" && eventId && (
                <CardSheet say={say} transport={transport} eventId={eventId} publishableKey={props.stripePublishableKey} returnUrl={returnUrl} navigate={props.navigate} onClose={() => setSheet(null)} />
            )}
            {sheet === "request" && eventId && booking && (
                <RequestSheet say={say} transport={transport} eventId={eventId} booking={booking} guestCount={addons?.guestCount ?? booking.guestCount} locked={!!addons?.locked}
                    community={names.community} currency={booking.currency} onClose={() => { setSheet(null); void after(); }} onSaved={(msg) => { setToast(msg); void load(); }} />
            )}
            {sheet && typeof sheet === "object" && "pkg" in sheet && (
                <PackageSheet say={say} seat={seat} kind={kind} transport={transport} names={names} parties={parties}
                    offer={theirOffer} initialId={sheet.pkg}
                    onClose={() => setSheet(null)} onDone={(msg) => { setSheet(null); setFocus("earnings"); void after(msg); }} />
            )}
            {sheet && typeof sheet === "object" && "price" in sheet && eventId && transport.decideAddon && (
                <PriceSheet say={say} name={sheet.price.name} currency={m?.currency ?? "EUR"} onClose={() => setSheet(null)}
                    onSend={async (cents) => { await transport.decideAddon!(eventId, sheet.price.id, { decision: "PROPOSE_PRICE", priceCents: cents }); await after(say("saved")); }} />
            )}
        </>
    );

    /*
     * THE MERGED PAGE'S ADD-ONS: a venue booking's catalogue (TEJÁ), else the
     * listing community's own (PBN), drawn as the same cards.
     */
    const listingAddonsData = data.listingAddons;
    const addonSource = {
        viaBooking: !!addons,
        available: !!addons?.catalog || !!listingAddonsData,
        catalog: (addons?.catalog ?? listingAddonsData?.catalog ?? []) as CatalogAddon[],
        selections: addons?.selections ?? listingAddonsData?.selections ?? [],
        currency: listingAddonsData?.currency ?? addons?.selections[0]?.currency ?? m?.currency ?? "EUR",
    };
    /** Where Stripe sends the seller back after saving a card for add-ons. */
    const addonsReturnUrl = typeof window !== "undefined" ? (() => { const u = new URL(window.location.href); u.searchParams.set("addons", "sent"); return u.toString(); })() : "";
    const leave = (url: string) => { if (props.navigate) props.navigate(url); else window.location.assign(url); };
    const isCourse = kind === "product" && item?.productType === "COURSE";
    const unitWord = kind === "event" ? say("unitTicket") : isCourse ? say("mUnitSeat") : say("unitSale");
    const soldCount = m?.soldSoFar?.count ?? 0;
    const capacity: number | null = item?.capacity ?? item?.maxAttendees ?? item?.maxStudents ?? item?.maxParticipants ?? null;
    const startIso: string | null = item?.startDate ?? null;

    /*
     * THE PRICE PICKER (boards 17a to 17d): one price of the item at a time,
     * picked above the packages; the table's money row and the ring below
     * follow it. Matched by product, since each split lists its own prices.
     */
    const allPrices = pricesOf(m);
    const pickedPrice = (pricePick ? allPrices.find((x) => x.productId === pricePick) : undefined)
        ?? (allPrices.length ? allPrices[cheapestPaid(allPrices)] : null);
    const pickedId = pickedPrice?.productId ?? null;
    /** What a seat keeps (or earns) at the picked price in a split; null when nothing splits. */
    const keepAt = (viewSeat: Seat, mm: ListingMoney | null) => {
        const at = priceAt(mm, pickedId);
        return at && !at.free ? keepOf(viewSeat, at.lines, parties) : null;
    };
    /**
     * THE COUNTER WINDOW (merged page, either seat): the packages this side
     * can move to, each with what it does and what this side earns or keeps
     * a sale, and for the community its own commission. Sends a proposal the
     * other side says yes to first.
     */
    function counterWindow(c: { who: string; packages: Package[]; allowRate: boolean }) {
        if (!counterAt) return null;
        const cur = m?.currency ?? "EUR";
        const packages: CounterPackage[] = c.packages.map((p) => {
            const k = keepAt(seat, pkgMoney[p.id] ?? null);
            return {
                id: p.id, name: p.name, rate: Number(p.rate),
                does: packagePoints(p.description).filter((x) => !x.yours).map((x) => x.text).slice(0, 3),
                earns: k == null ? null : seat === "community"
                    ? say("cmEarns", { who: names.community, amount: money(k, cur), unit: unitWord })
                    : say("cmKeep", { amount: money(k, cur), unit: unitWord }),
            };
        });
        const initial = counterAt.pick?.kind === "package" && !packages.some((p) => p.id === (counterAt.pick as { id: string }).id) ? null : counterAt.pick;
        const { accent, accentOn } = counterAccent(theme);
        return layer(
            <CounterModal say={say} kind={kind} seat={seat} transport={transport} parties={parties} who={c.who} unit={unitWord}
                nowLabel={termsLabel(say, rate, packageName, kind) || say(noTermsKey)} nowRate={rate}
                packages={packages} allowRate={c.allowRate} initial={initial} accent={accent} accentOn={accentOn}
                onClose={() => setCounterAt(null)} onDone={(msg) => { setCounterAt(null); setStaged(null); void after(msg); }} />,
        );
    }

    /** The picked price's place in another split, for the ring (only when the picker shows). */
    const pickIn = (mm: ListingMoney | null) => {
        if (allPrices.length < 2) return undefined;
        const i = pricesOf(mm).findIndex((x) => x.productId === pickedId);
        return i < 0 ? undefined : i;
    };
    function pricePicker(viewSeat: Seat, keepLabel: string, withPackages: boolean, mm: ListingMoney | null) {
        const prices: PickPrice[] = allPrices.map((x) => {
            const at = priceAt(mm, x.productId);
            return { label: x.label ?? itemName, gross: x.gross, vat: x.vat, free: x.free, keep: x.free || !at ? null : keepOf(viewSeat, at.lines, parties) };
        });
        return (
            <PricePicker say={say} title={kind === "event" ? say("ppTitleEvent") : say("ppTitle")}
                sub={say(withPackages ? "ppSub" : "ppSubNoPackages", { count: allPrices.length })} keepLabel={keepLabel}
                prices={prices} picked={Math.max(0, allPrices.findIndex((x) => x.productId === pickedId))}
                onPick={(i) => setPricePick(allPrices[i]?.productId ?? null)} cur={m?.currency ?? "EUR"} unit={unitWord} />
        );
    }

    function mergedBanner(size: "page" | "drawer") {
        const community = names.community;
        const hiddenLive = status === "ACTIVE" && !!listing.isHidden;
        const closed = status === "CANCELLED" || status === "REVOKED";
        const tone = status === "ACTIVE" && !hiddenLive ? "live" : status === "PENDING" ? "wait" : closed ? "closed" : "paused";
        const badge = tone === "live" ? say("mbLive", { community })
            : tone === "wait" ? (ownOfferOut ? say("stateWaitingFor", { who: other }) : say("mbWaiting", { community }))
            : tone === "paused" ? say("statePaused") : status === "REVOKED" ? say("stateClosedRevoked") : say("stateClosedWithdrawn");
        const days = startIso ? Math.ceil((Date.parse(startIso) - Date.now()) / 86_400_000) : null;
        const countdown = (kind === "event" || isCourse) && days != null && days >= 0 && !closed
            ? (days === 0 ? say("mbToday") : days === 1 ? say("mbTomorrow") : say("mbDays", { count: days })) : undefined;
        const longDate = (iso: string) => {
            try { return new Date(iso).toLocaleDateString(undefined, { weekday: size === "page" ? "long" : "short", day: "numeric", month: size === "page" ? "long" : "short", timeZone: tz }); }
            catch { return shortDate(iso, tz); }
        };
        const place: string | null = typeof item?.location === "string" ? item.location : (item?.location?.name ?? item?.venue?.name ?? item?.venueName ?? null);
        const times = startIso && size === "page"
            ? item?.timeToBeAnnounced ? say("mbTimeTba")
            : (item?.endDate ? say("mbTimeRange", { from: clockOf(startIso, tz), to: clockOf(item.endDate, tz) }) : clockOf(startIso, tz)) : "";
        const kindKey = item?.productType === "PHYSICAL" ? "drwKindPhysical" : "drwKindDigital";
        const dateLine = kind === "event"
            ? [startIso ? longDate(startIso) : "", times, place ?? ""].filter(Boolean).join(" · ")
            : isCourse ? (startIso ? say("mbStartsOn", { date: longDate(startIso) }) : say("drwKindCourse")) : say(kindKey);
        const foot = size === "drawer"
            ? [say("mbFrom", { who: owner.name || names.seller }), packageName].filter(Boolean).join(" · ")
            : status === "PENDING" ? say("mbSentTo", { community }) : say("mbListedOn", { community });
        return <Banner size={size} title={itemName} badge={badge} badgeTone={tone} countdown={size === "page" ? countdown : undefined}
            dateLine={dateLine} foot={foot} community={parties.community} />;
    }

    /** The seller's merged page (boards 13b to 13f, 15a, 15b). */
    function mergedView() {
        const community = names.community;
        const cur = m?.currency ?? "EUR";
        const closed = status === "CANCELLED" || status === "REVOKED";
        const cards = addonCards(addonSource.catalog, addonSource.selections, picked);
        const included = cards.filter((c) => c.state === "included");
        const offered = cards.filter((c) => c.state !== "included");
        const summary = addonsSummary(cards);
        const pkgs = myPackages ?? [];
        const stagedPkg = staged ? pkgs.find((p) => p.id === staged) ?? null : null;
        const currentPkg = pkgs.find((p) => p.id === onPackageId) ?? pkgs.find((p) => !!packageName && p.name === packageName) ?? null;
        const termsMoves = new Set<MoveId>(["pickPackage", "changeTerms", "changePackage"]);
        const canAsk = !closed && decision.moves.some((mv) => termsMoves.has(mv.id));
        const canPick = !closed && !addons?.locked
            && (addonSource.viaBooking ? !!(eventId && transport.requestAddons) : !!transport.requestListingAddons);
        const toggle = (id: string) => setPicked((prev) => { const next = new Set(prev); if (next.has(id)) next.delete(id); else next.add(id); return next; });

        // ── the strip ──
        const rateText = rate != null ? percent(rate) : null;
        const addonValue = {
            ready: say("msReady", { count: summary.count }), unpaid: say("msUnpaid"), toConfirm: say("msToConfirm", { count: summary.count }),
            requested: say("msRequested", { count: summary.count, community }), booked: say("msBooked", { count: summary.count }),
            offered: say("msOffered", { count: summary.count }), none: say("msNone"),
        }[summary.key];
        const strip = [
            { key: "pkg", icon: MICON.tag, label: packageName ? say("msPackage") : say("msTerms"), value: stripTerms(packageName && rateText ? `${packageName} · ${rateText}` : rateText ?? say(noTermsKey)) },
            {
                key: "sales", icon: kind === "event" ? MICON.ticket : isCourse ? MICON.cap : MICON.box, tone: "green" as const,
                label: kind === "event" ? say("msTickets") : isCourse ? say("msSeats") : say("msSales"),
                value: capacity ? say("msOf", { sold: soldCount, cap: capacity }) : say("msSold", { sold: soldCount }),
            },
            ...(addonSource.available ? [{ key: "addons", icon: MICON.gift, tone: "amber" as const, label: say("msAddons"), value: addonValue }] : []),
        ];

        // ── packages ──
        const columns: PackageColumn[] = pkgs.map((p) => (
            { id: p.id, name: p.name, rate: Number(p.rate), points: packagePoints(p.description), keep: keepAt("seller", pkgMoney[p.id] ?? null) }
        ));
        const ringMoney = stagedPkg ? (pkgMoney[stagedPkg.id] ?? null) : m;
        const ringOne = ringMoney?.oneSale ?? null;
        const ringShown = !!ringMoney && !!ringOne && (!!stagedPkg || ringOne.rateSource !== "none") && pricesOf(ringMoney).some((x) => !x.free);
        const ringName = stagedPkg?.name ?? packageName ?? rateText ?? "";

        // ── terms ──
        const pointsNow = currentPkg ? packagePoints(currentPkg.description).filter((x) => !x.yours).map((x) => x.text) : [];
        const feePct = m?.rates?.sellerFeePct ?? 0;
        const facts = [
            ...(pointsNow.length ? [{ icon: MICON.tag, label: say("mtDoes", { community }), value: pointsNow.slice(0, 2).join(", ") }] : []),
            { icon: MICON.ticket, label: kind === "event" ? say("mtWhoSellsTickets") : say("mtWhoSells"), value: say("mtWhoSellsValue", { community }) },
            { icon: MICON.coin, label: kind === "event" ? say("mtTicketMoney") : say("mtSaleMoney"), value: say("mtMoneyValue") },
            ...(parties.owner ? [] : [{ icon: MICON.card, label: say("mtCobuntuFee"), value: feePct > 0 ? say("mtFeeValue", { rate: percent(feePct) }) : say("mtFeeNone") }]),
        ];
        const mineProposal = (p: Proposal) => (p.proposedByUserId ?? p.proposedByUser?.id ?? p.proposedBy?.id ?? null) === sellerId;
        const at = (iso: string | null | undefined) => iso ? `${shortDate(iso, tz)}, ${clockOf(iso, tz)}` : "";
        const dated: Array<Moment & { t: number }> = [];
        if (listing.createdAt) dated.push({
            t: Date.parse(listing.createdAt), icon: MICON.plane, date: at(listing.createdAt),
            text: say(kind === "event" ? "mtSentEvent" : isCourse ? "mtSentCourse" : "mtSentProduct", { community }),
        });
        for (const p of proposals) {
            if (!p.createdAt || p.status === "WITHDRAWN") continue;
            const what = offerTermsPct(Number(p.commissionRate ?? 0), p.package?.name ?? null);
            const who = mineProposal(p) ? say("you") : community;
            dated.push({
                t: Date.parse(p.createdAt), icon: MICON.tag, date: at(p.createdAt),
                text: p.status === "ACCEPTED" ? say("mtAgreedOn", { terms: what }) : p.status === "REJECTED" ? say("mtAskedDeclined", { who, terms: what }) : say("mtAsked", { who, terms: what }),
            });
        }
        if (listing.approvedAt) dated.push({ t: Date.parse(listing.approvedAt), icon: MICON.check, date: at(listing.approvedAt), text: say("mtApprovedLive", { community }) });
        for (const c of cards) {
            if (c.state === "booked" && c.paidAt) dated.push({ t: Date.parse(c.paidAt), icon: MICON.gift, date: at(c.paidAt), text: say("mtAddonPaid", { community, name: c.name, amount: money(c.priceCents ?? 0, cur) }) });
        }
        const moments: Moment[] = dated.sort((a, b) => a.t - b.t).map(({ t: _t, ...x }) => x);
        if ((kind === "event" || isCourse) && startIso && Date.parse(startIso) > Date.now() && !closed) {
            moments.push({ icon: MICON.star, date: shortDate(startIso, tz), text: isCourse ? say("mtStarts") : say("mtEventDay"), future: true });
        }
        // Pause, resume and withdraw stop or restart sales: the warning section (round 3).
        const danger: DangerMove[] = decision.moves.filter((mv) => mv.id === "pause" || mv.id === "resume" || mv.id === "withdraw")
            .map((mv) => ({
                id: mv.id,
                title: mv.id === "pause" ? say("dzPauseTitle") : mv.id === "resume" ? say("dzResumeTitle") : say("dzWithdrawTitle", { community }),
                body: mv.id === "pause" ? say("dzPauseSeller", { community })
                    : mv.id === "resume" ? say("dzResumeSeller", { community })
                        // A community's own event keeps selling on its own page (board 17d).
                        : say(status === "PENDING" ? "dzWithdrawPending" : "dzWithdraw", { community }) + (parties.owner && !parties.listedOnOwner ? " " + say("dzOwnPage") : ""),
                // The row says what it does; the button is one word (not the title again).
                button: mv.id === "pause" ? say("dzPause") : mv.id === "resume" ? say("dzResume") : say("withdraw"),
                danger: mv.id === "withdraw", onClick: () => onMove(mv.id),
            }));

        // ── the decision moves this page has no place for (an offer to answer) ──
        const handled = new Set<MoveId>(["pickPackage", "changeTerms", "changePackage", "pause", "resume", "withdraw", "reply"]);
        const rest = decision.moves.filter((mv) => !handled.has(mv.id));

        // ── footer C ──
        const picks = pickedCards(cards);
        const total = pickedTotal(cards);
        /** The community's terms to answer, and nothing of the seller's own staged: the answer is the footer. */
        const answerInFooter = rest.length > 0 && !stagedPkg && picks.length === 0;
        // Counter, beside the answer (Decline the offer, Counter, Accept): ask
        // the community for another of its packages instead of the one it
        // offered. Never today's, never the one on the table.
        const counterPkgs = theirOffer && !closed && myPackages !== null && !parties.listedOnOwner
            ? pkgs.filter((p) => p.id !== (currentPkg?.id ?? null) && p.id !== (theirOffer.package?.id ?? null)) : [];
        const counter: CounterMenu | null = counterPkgs.length > 0
            ? { label: say("barCounter"), onOpen: () => setCounterAt({ pick: null }) } : null;
        const pkgToken = packageName || rateText || stagedPkg
            ? {
                name: packageName ?? (rateText ? say("mfYourRate") : say(noTermsKey)),
                rate: rateText ?? "",
                asked: stagedPkg ? { name: stagedPkg.name, rate: percent(Number(stagedPkg.rate)) } : null,
            }
            : null;
        const submit = () => {
            const parts: string[] = [];
            if (stagedPkg) parts.push(say("mfConfirmTerms", { name: stagedPkg.name, rate: percent(Number(stagedPkg.rate)), community }));
            if (picks.length) parts.push(say(addonSource.viaBooking ? "mfConfirmAddonsBooking" : "mfConfirmAddons", { count: picks.length, amount: money(total, addonSource.currency), community }));
            lever({
                title: say("mfConfirmTitle", { community }), body: parts.join(" "), confirm: say("mfSubmit"),
                act: async () => {
                    if (stagedPkg) {
                        const offered = theirOffer?.package?.id === stagedPkg.id ? theirOffer : null;
                        if (offered) await transport.respond(offered.id, "ACCEPTED");
                        else if (status === "PENDING" && onPackageId && transport.switchPackage) await transport.switchPackage(stagedPkg.id);
                        else await transport.propose({ packageId: stagedPkg.id });
                    }
                    if (picks.length) {
                        const ids = picks.map((c) => c.addonId);
                        if (addonSource.viaBooking && eventId && transport.requestAddons) await transport.requestAddons(eventId, ids);
                        else if (transport.requestListingAddons) {
                            const out = await transport.requestListingAddons(ids, addonsReturnUrl);
                            if (out?.checkoutUrl) { setPicked(new Set()); setStaged(null); leave(out.checkoutUrl); return; }
                        }
                    }
                    if (picks.length) setToast(say("maSentToast"));
                    setPicked(new Set());
                    setStaged(null);
                },
            });
        };

        const packagesTitle = pkgs.length ? say("mpTitle") : say("mpTitleTerms");
        const packagesSub = packageName && rateText ? say("mpSub", { community, rate: rateText, unit: unitWord }) : say("mpSubNone", { community });
        return (
            <div className="cbtl" style={rootStyle} data-seat={seat} data-design="merged">
                <style>{css}</style>
                <div className="cbtl-inner">
                    <nav className="cbtl-crumb" aria-label="Breadcrumb">
                        {(props.breadcrumbs ?? [{ label: say("crumbYours"), href: props.backHref }])[0]?.href && (
                            <a href={(props.breadcrumbs ?? [{ label: say("crumbYours"), href: props.backHref }])[0].href} className="cbtl-crumb-back" aria-label={say("back")}>
                                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                            </a>
                        )}
                        {[...(props.breadcrumbs ?? [{ label: say("crumbYours"), href: props.backHref }]), { label: itemName, href: props.itemHref }, { label: say("mbYourListingOn", { community }), href: undefined }].map((c, i, all) => (
                            <span className="cbtl-crumb-step" key={i}>
                                {i > 0 && <span className="cbtl-crumb-sep" aria-hidden="true">/</span>}
                                {i === all.length - 1 ? <span className="cbtl-crumb-cur" aria-current="page">{c.label}</span>
                                    : c.href ? <a href={c.href} className="cbtl-crumb-link">{c.label}</a> : <span className="cbtl-crumb-link">{c.label}</span>}
                            </span>
                        ))}
                        {toolsNode && <span className="cbtl-tools">{toolsNode}</span>}
                    </nav>

                    <div className="cbtm-rise" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        {mergedBanner("page")}
                        <Tracker say={say} steps={trackSteps(say, {
                            kind, course: isCourse, status, isHidden: !!listing.isHidden, createdAt: listing.createdAt ?? null, approvedAt: listing.approvedAt ?? null,
                            packageName, community, sold: soldCount, capacity, startDate: startIso, tz, now: Date.now(),
                            waitingOn: ownOfferOut ? other : null,
                        })} />
                        <SummaryStrip items={strip} />
                    </div>

                    {asking && pendingAsk && <AskCard say={say} names={names} parties={parties} offer={pendingAsk} now={rate ?? 0} />}
                    {/* Only while the footer is busy with the seller's own picks (see THE FOOTER below). */}
                    {rest.length > 0 && !answerInFooter && <DecisionBar decision={{ ...decision, moves: rest }} onMove={onMove} counter={counter} />}

                    {booking && eventId && seat === "seller" && (
                        // A venue booking (TEJÁ-style): what the venue needs to run it, in place (board 14d).
                        <section className="cbtm-sec" id="cbtm-booking">
                            <SectionHead icon={MICON.hand} title={say("mkTitle")} sub={say("mkSub", { community })} />
                            <BookingRows say={say} booking={booking} guestCount={addons?.guestCount ?? booking.guestCount}
                                locked={!!addons?.locked} editable={d.bookingLive} transport={transport} eventId={eventId} community={community}
                                onSaved={(msg) => { setToast(msg); void load(); }}
                                onChangeCard={handlers.onChangeCard}
                                onMoveDate={d.bookingLive && !booking.dateChangedAt && transport.dateOptions && transport.dateQuote && transport.changeDate ? () => setSheet("request") : undefined} />
                        </section>
                    )}
                    {props.sellsOn && <SellsOn say={say} rows={props.sellsOn} />}
                    {!parties.listedOnOwner && myPackages !== null
                        && pricePicker("seller", parties.owner ? say("ppKeeps", { who: parties.owner.name || names.seller }) : say("ppYouKeep"), pkgs.length > 0, ringMoney)}
                    {!parties.listedOnOwner && myPackages !== null && (
                        <section className="cbtm-sec" id="cbtm-packages">
                            <SectionHead icon={MICON.tag} title={packagesTitle} sub={packagesSub} />
                            {pkgs.length > 0
                                ? <PackagesTable say={say} community={community} unit={unitWord} cur={cur} columns={columns}
                                    currentId={currentPkg?.id ?? null} stagedId={staged} onAsk={canAsk ? setStaged : undefined} />
                                : <PackagesEmpty say={say} community={community} rateText={rate != null ? termsLabel(say, rate, null, kind) : null}
                                    onAsk={decision.moves.some((mv) => mv.id === "changeTerms") ? () => onMove("changeTerms") : undefined} />}
                            {ringShown && ringMoney && (
                                <OneSalePanel say={say} seat={seat} kind={kind} m={ringMoney} parties={parties} glide pick={pickIn(ringMoney)}
                                    meta={metaOf(ringMoney, stagedPkg ? Number(stagedPkg.rate) : rate)}
                                    title={say("mpWhereGoes", { unit: unitWord, name: ringName })} />
                            )}
                        </section>
                    )}

                    <section className="cbtm-sec">
                        <SectionHead icon={MICON.coin} title={say("meTitle")} sub={soldCount > 0 ? say("meSub", { count: soldCount }) : say("meSubNone")} />
                        {m && soldCount > 0 && <SoFar say={say} seat={seat} m={m} parties={parties} links={props.links} />}
                        {m?.upfront && <Upfront say={say} seat={seat} kind={kind} money={m} parties={parties} premium={props.premium} {...handlers} m={m} />}
                        {m && <Result say={say} seat={seat} kind={kind} money={m} parties={parties} m={m} />}
                        {premiumCard}
                        {m?.live && props.premium}
                        {!m && <p className="cbtl-hint">{say("moneyUnavailable")}</p>}
                    </section>

                    {addonSource.available && (
                        <section className="cbtm-sec" id="cbtm-addons">
                            <SectionHead icon={MICON.gift} title={say("maTitle", { community })} sub={say(addonSource.viaBooking ? "maSubBooking" : "maSub", { community })} />
                            {(included.length > 0 || pointsNow.length > 0) && packageName && (
                                <div className="cbtm-incl">
                                    <b>{say("maIncludedIn", { name: packageName })}</b>
                                    {(included.length ? included.map((c) => c.name) : pointsNow).map((t) => <span key={t}><svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={MICON.check} /></svg>{t}</span>)}
                                    <em>{say("maNothingToPay")}</em>
                                </div>
                            )}
                            {offered.length > 0 ? (
                                <>
                                    <span className="cbtm-ao-k"><span className="cbtm-kicker">{say("maKicker")}</span><small>{say("maEach", { community })}</small></span>
                                    <div className="cbtm-aos">
                                        {offered.map((c, i) => (
                                            <AddonCardView key={c.addonId} say={say} card={c} cur={addonSource.currency} community={community} cover={cover} delay={i * 60}
                                                onToggle={canPick ? () => toggle(c.addonId) : undefined}
                                                onCancel={c.selectionId && (c.state === "requested" || (c.state === "due" && c.failed && !addonSource.viaBooking)) ? (() => {
                                                    // Asked and not answered yet, or confirmed with a
                                                    // charge that failed (board 16c, "Remove it"):
                                                    // either way nothing was charged.
                                                    const sid = c.selectionId!;
                                                    if (addonSource.viaBooking && eventId && transport.cancelAddon) return () => lever({ title: say("maCancelTitle", { name: c.name }), body: say("maCancelBody", { community }), confirm: say("maCancel"), danger: true, act: () => transport.cancelAddon!(eventId, sid) });
                                                    if (!addonSource.viaBooking && transport.cancelListingAddon) return () => lever({ title: say("maCancelTitle", { name: c.name }), body: say("maCancelBody", { community }), confirm: say("maCancel"), danger: true, act: () => transport.cancelListingAddon!(sid) });
                                                    return undefined;
                                                })() : undefined}
                                                onConfirmPrice={c.state === "price" && c.selectionId && eventId && transport.confirmAddonPrice ? () => lever({
                                                    title: c.name, body: say("upAccept", { amount: money(c.proposedCents ?? 0, addonSource.currency) }) + ". " + say("upNoteSeller"),
                                                    confirm: say("upAccept", { amount: money(c.proposedCents ?? 0, addonSource.currency) }),
                                                    act: () => transport.confirmAddonPrice!(eventId, c.selectionId!),
                                                }) : undefined} />
                                        ))}
                                    </div>
                                </>
                            ) : included.length === 0 ? <AddonsEmpty say={say} community={community} /> : null}
                        </section>
                    )}

                    <section className="cbtm-sec">
                        <SectionHead icon={MICON.hand} title={say("mtTitle", { community })} sub={say("mtSub")} />
                        <TermsDeal say={say} title={status === "PENDING" ? say("mtAskedFor") : say("mtAgreed")}
                            headline={ownOfferOut ? askedHeadline(unitWord)
                                : packageName && rateText ? say("mtHeadline", { name: packageName, rate: rateText, unit: unitWord }) : rateText ? say("mtHeadlineRate", { rate: rateText, unit: unitWord }) : say(noTermsKey)}
                            since={agreedAt && status !== "PENDING" ? say("mtSince", { community, date: shortDate(agreedAt) }) : status === "PENDING" ? say("mtWaiting", { who: community }) : ""}
                            community={parties.community} facts={facts} moments={moments} />
                    </section>

                    {props.chatHref && <ChatCard say={say} who={community} icon={parties.community.icon} onChat={openChat} />}
                    <DangerZone say={say} sub={say("dzSub", { community })} moves={danger} />

                    {/*
                     * THE FOOTER, the seller's seat (9 Dec 2026, like the
                     * reviewer's): an answer the community is waiting for
                     * (their new terms: Keep, Accept) is held at the bottom of
                     * the screen, so it never scrolls away mid-page. Once the
                     * seller stages a package or picks add-ons, footer C takes
                     * the bottom for Submit and the answer goes back up the
                     * page, so no move is ever hidden. With nothing to show
                     * (no terms, nothing picked, nothing due), there is no
                     * footer at all: an empty bar with a dead Submit only
                     * says something is missing when nothing is.
                     */}
                    {answerInFooter ? (
                        <DecisionBar decision={{ ...decision, moves: rest }} onMove={onMove} counter={counter} footer />
                    ) : !closed && (!!pkgToken || picks.length > 0 || paymentsDue(cards).length > 0) && (
                        <ListingFooter say={say} community={parties.community} pkg={pkgToken}
                            addons={footerAddons(cards)} cur={addonSource.currency} total={total} hasPayment={picks.length > 0} newTerms={!!stagedPkg}
                            onPackage={pkgs.length ? () => document.getElementById("cbtm-packages")?.scrollIntoView({ behavior: "smooth", block: "start" }) : undefined}
                            onRemove={toggle} onSubmit={submit}
                            due={paymentsDue(cards)}
                            onDue={() => document.getElementById("cbtm-addons")?.scrollIntoView({ behavior: "smooth", block: "start" })} />
                    )}
                </div>
                {overlays}
                {counter && counterWindow({ who: community, packages: counterPkgs, allowRate: false })}
                {toast && layer(<div className="cbtl-toast" role="status">{toast}</div>)}
            </div>
        );
    }

    /*
     * THE REVIEWER'S ANSWER (boards 17a, 17e, 15c), shared by its full page and
     * its side panel: the requester's new terms, compared with today's, and
     * the four answers. Accept and Reject answer the ask; Offer another
     * package and Set a commission answer with terms of the reviewer's own,
     * which supersede the ask (core createProposal) and wait for the
     * requester's yes. The reviewer never pays, so nothing here charges.
     */
    function reviewParts(sellerOffer: Proposal | null) {
        if (!sellerOffer) return null;
        const cur = m?.currency ?? "EUR";
        const pkgs = myPackages ?? [];
        const nowId: string | null = (listing as any).package?.id ?? (listing as any).packageId ?? accepted?.package?.id ?? null;
        const askedId = sellerOffer.package?.id ?? null;
        const nowName = packageName ?? say("mfYourRate");
        const offerRate = Number(sellerOffer.commissionRate ?? 0);
        const askName = sellerOffer.package?.name ?? percent(offerRate);
        const per = (v: number | null) => v == null ? "" : say("mcPerUnit", { amount: money(v, cur), unit: unitWord });
        const askMoneyR = (askedId ? pkgMoney[askedId] : null) ?? reviewMoney ?? (liveOffer?.id === sellerOffer.id ? offerMoney : null);
        const others = pkgs.filter((p) => p.id !== nowId && p.id !== askedId).map((p) => ({ id: p.id, name: p.name, rate: Number(p.rate) }));
        const earnsTyped = keepAt("community", rateMoney);
        const offeredPkg = termsAnswer?.kind === "package" ? pkgs.find((p) => p.id === termsAnswer.packageId) ?? null : null;
        return {
            askedId, nowName, askName, offeredPkg,
            askProps: {
                say, who: owner.name || names.seller, nowName, nowRate: percent(rate ?? 0), nowCut: per(keepAt("community", m)),
                askName, askRate: percent(offerRate), askCut: per(keepAt("community", askMoneyR)),
                packages: others, value: termsAnswer, onPick: setTermsAnswer,
                rateEarns: earnsTyped != null ? say("mrRateEarns", { community: names.community, amount: money(earnsTyped, cur), unit: unitWord }) : null,
            },
        };
    }

    /** The footer's tokens and Submit for the reviewer: the terms answer (or a package offered unasked), then each add-on. */
    function answerParts(sellerOffer: Proposal | null, asked: AddonCard[], offerUnasked: Package | null, review: ReturnType<typeof reviewParts>) {
        const seller = owner.name || names.seller;
        const gainCents = asked.filter((c) => answers[c.selectionId!] === "yes").reduce((s, c) => s + (c.priceCents ?? 0), 0);
        const ready = (!sellerOffer || answerReady(termsAnswer)) && asked.every((c) => !!answers[c.selectionId!])
            && (!!sellerOffer || asked.length > 0 || !!offerUnasked);
        const tokens = [
            ...(sellerOffer && review && termsAnswer && answerReady(termsAnswer) ? [{
                key: sellerOffer.id, yes: termsAnswer.kind !== "no",
                label: answerLabel(say, termsAnswer, { ask: review.askName, now: review.nowName, pkg: review.offeredPkg?.name ?? null }),
            }] : []),
            ...(!sellerOffer && offerUnasked ? [{ key: "offer", yes: true, label: say("mrTokOffer", { name: offerUnasked.name }) }] : []),
            ...asked.filter((c) => answers[c.selectionId!]).map((c) => ({
                key: c.selectionId!, yes: answers[c.selectionId!] === "yes", label: c.name, mark: <AddonMark card={c} size={26} />,
                extra: answers[c.selectionId!] === "yes" ? `+${money(c.priceCents ?? 0, addonSource.currency)}` : undefined,
            })),
        ];
        const send = async () => {
            if (!ready) return;
            setBusy(true);
            try {
                if (sellerOffer && termsAnswer) {
                    if (termsAnswer.kind === "yes") await transport.respond(sellerOffer.id, "ACCEPTED");
                    else if (termsAnswer.kind === "no") await transport.respond(sellerOffer.id, "REJECTED");
                    else if (termsAnswer.kind === "package" && termsAnswer.packageId) await transport.propose({ packageId: termsAnswer.packageId });
                    else if (termsAnswer.kind === "rate" && termsAnswer.rate != null) await transport.propose({ commissionRate: termsAnswer.rate });
                } else if (offerUnasked) {
                    await transport.propose({ packageId: offerUnasked.id });
                }
                for (const c of asked) {
                    if (!answers[c.selectionId!]) continue;
                    const decisionA = answers[c.selectionId!] === "yes" ? "APPROVE" : "DECLINE";
                    if (addonSource.viaBooking && eventId && transport.decideAddon) await transport.decideAddon(eventId, c.selectionId!, { decision: decisionA });
                    else if (transport.decideListingAddon) await transport.decideListingAddon(c.selectionId!, decisionA);
                }
                setAnswers({});
                setTermsAnswer(null);
                setStaged(null);
                await after(say("mcSent", { who: seller }));
            } catch {
                setToast(say("failed"));
            } finally {
                setBusy(false);
            }
        };
        return { tokens, ready, send, gainCents };
    }

    /** The reviewer's full page, in its admin (boards 17a, 17e; empty sections 17g). */
    function mergedReviewView() {
        const community = names.community;
        const seller = owner.name || names.seller;
        const cur = m?.currency ?? "EUR";
        const closed = status === "CANCELLED" || status === "REVOKED";
        const sellerOffer = d.offer && d.offer.by === "seller" ? d.offer.proposal : null;
        const review = reviewParts(sellerOffer);
        const cards = addonCards(addonSource.catalog, addonSource.selections, new Set());
        const asked = cards.filter((c) => c.state === "requested" && !!c.selectionId);
        const count = (sellerOffer ? 1 : 0) + asked.length;
        const pkgs = myPackages ?? [];
        const nowId: string | null = (listing as any).package?.id ?? (listing as any).packageId ?? accepted?.package?.id ?? null;
        const currentPkg = pkgs.find((p) => p.id === nowId) ?? pkgs.find((p) => !!packageName && p.name === packageName) ?? null;
        const rateText = rate != null ? percent(rate) : null;
        // New terms of its own: on a paid item it does not own in itself, while the listing is open.
        const canOffer = !closed && paid && !parties.listedOnOwner;
        // The package offered: from the ask's answer when there is an ask, else staged in the table.
        const offeredId = sellerOffer ? (termsAnswer?.kind === "package" ? termsAnswer.packageId : null) : staged;
        const offerUnasked = !sellerOffer && staged ? pkgs.find((p) => p.id === staged) ?? null : null;
        // With an ask on the table, the table's Offer answers it (in the asks
        // section); with none, it opens the Counter window on that package.
        const onOffer = (id: string | null) => {
            if (sellerOffer) setTermsAnswer(id ? { kind: "package", packageId: id } : null);
            else if (id) setCounterAt({ pick: { kind: "package", id } });
        };
        const toAsks = () => document.getElementById("cbtm-asks")?.scrollIntoView({ behavior: "smooth", block: "start" });
        const setRate = () => {
            if (sellerOffer) { setTermsAnswer({ kind: "rate", rate: null }); toAsks(); }
            else setCounterAt({ pick: { kind: "rate" } });
        };
        const pick = (id: string) => (v: AnswerChoice) => setAnswers((a) => ({ ...a, [id]: v }));
        const { tokens, ready, send, gainCents } = answerParts(sellerOffer, asked, offerUnasked, review);

        // ── the strip ──
        const summary = addonsSummary(cards);
        const strip = [
            { key: "pkg", icon: MICON.tag, label: packageName ? say("msPackage") : say("msTerms"), value: stripTerms(packageName && rateText ? `${packageName} · ${rateText}` : rateText ?? say(noTermsKey)) },
            {
                key: "sales", icon: kind === "event" ? MICON.ticket : isCourse ? MICON.cap : MICON.box, tone: "green" as const,
                label: kind === "event" ? say("msTickets") : isCourse ? say("msSeats") : say("msSales"),
                value: capacity ? say("msOf", { sold: soldCount, cap: capacity }) : say("msSold", { sold: soldCount }),
            },
            ...(addonSource.available ? [{
                key: "addons", icon: MICON.gift, tone: "amber" as const, label: say("msAddons"),
                value: asked.length ? say("msToConfirm", { count: asked.length }) : summary.count ? say("msBooked", { count: summary.count }) : say("msNone"),
            }] : []),
        ];

        // ── packages and the ring ──
        const columns: PackageColumn[] = pkgs.map((p) => (
            { id: p.id, name: p.name, rate: Number(p.rate), points: packagePoints(p.description), keep: keepAt("community", pkgMoney[p.id] ?? null) }
        ));
        const offeredPkg = offeredId ? pkgs.find((p) => p.id === offeredId) ?? null : null;
        const ringMoney = offeredPkg ? (pkgMoney[offeredPkg.id] ?? null) : m;
        const ringOne = ringMoney?.oneSale ?? null;
        const ringShown = !!ringMoney && !!ringOne && (!!offeredPkg || ringOne.rateSource !== "none") && pricesOf(ringMoney).some((x) => !x.free);

        // ── the terms and how they got here ──
        const pointsNow = currentPkg ? packagePoints(currentPkg.description).filter((x) => !x.yours).map((x) => x.text) : [];
        const facts = [
            ...(pointsNow.length ? [{ icon: MICON.tag, label: say("mtDoes", { community }), value: pointsNow.slice(0, 2).join(", ") }] : []),
            { icon: MICON.ticket, label: kind === "event" ? say("mtWhoSellsTickets") : say("mtWhoSells"), value: say("mrWhoSellsValue", { who: seller }) },
            { icon: MICON.coin, label: kind === "event" ? say("mtTicketMoney") : say("mtSaleMoney"), value: say("mrMoneyValue", { who: seller }) },
            { icon: MICON.coin, label: say("mrCommission"), value: rateText ?? say(noTermsKey) },
        ];
        const fromSeller = (p: Proposal) => (p.proposedByUserId ?? p.proposedByUser?.id ?? p.proposedBy?.id ?? null) === sellerId;
        const at = (iso: string | null | undefined) => iso ? `${shortDate(iso, tz)}, ${clockOf(iso, tz)}` : "";
        const dated: Array<Moment & { t: number }> = [];
        if (listing.createdAt) dated.push({
            t: Date.parse(listing.createdAt), icon: MICON.plane, date: at(listing.createdAt),
            text: say(kind === "event" ? "mrSentEvent" : isCourse ? "mrSentCourse" : "mrSentProduct", { who: seller }),
        });
        for (const p of proposals) {
            if (!p.createdAt || p.status === "WITHDRAWN") continue;
            const what = offerTermsPct(Number(p.commissionRate ?? 0), p.package?.name ?? null);
            const who = fromSeller(p) ? seller : say("you");
            dated.push({
                t: Date.parse(p.createdAt), icon: MICON.tag, date: at(p.createdAt),
                text: p.status === "ACCEPTED" ? say("mtAgreedOn", { terms: what }) : p.status === "REJECTED" ? say("mtAskedDeclined", { who, terms: what }) : say("mtAsked", { who, terms: what }),
            });
        }
        if (listing.approvedAt) dated.push({ t: Date.parse(listing.approvedAt), icon: MICON.check, date: at(listing.approvedAt), text: say("mrApprovedLive") });
        for (const c of cards) {
            if (c.state === "booked" && c.paidAt) dated.push({ t: Date.parse(c.paidAt), icon: MICON.gift, date: at(c.paidAt), text: say("mrAddonPaid", { name: c.name, amount: money(c.priceCents ?? 0, cur) }) });
        }
        const moments: Moment[] = dated.sort((a, b) => a.t - b.t).map(({ t: _t, ...x }) => x);
        if ((kind === "event" || isCourse) && startIso && Date.parse(startIso) > Date.now() && !closed) {
            moments.push({ icon: MICON.star, date: shortDate(startIso, tz), text: isCourse ? say("mtStarts") : say("mtEventDay"), future: true });
        }

        // ── the moves: the asks answer in place, the table offers, the warning section ends ──
        const handled = new Set<MoveId>(["pause", "resume", "remove", "reply"]);
        if (sellerOffer) { handled.add("acceptOffer"); handled.add("declineOffer"); }
        // Only where the packages section draws (it holds the table, the special deal or the empty state).
        if (canOffer && myPackages !== null) { handled.add("changeTerms"); if (pkgs.length) handled.add("pickPackage"); }
        const rest = decision.moves.filter((mv) => !handled.has(mv.id));
        // Counter (in the footer): new terms of the reviewer's own, which the
        // seller says yes to first, all in one window (the other packages and
        // its own commission). Today's package is never among them.
        const counterPkgs = pkgs.filter((p) => p.id !== (currentPkg?.id ?? null));
        const counter: CounterMenu | null = !closed && canOffer && myPackages !== null
            ? { label: say("barCounter"), onOpen: () => setCounterAt({ pick: null }) } : null;
        const danger: DangerMove[] = decision.moves.filter((mv) => mv.id === "pause" || mv.id === "resume" || mv.id === "remove")
            .map((mv) => ({
                id: mv.id,
                title: mv.id === "pause" ? say("dzPauseTitle") : mv.id === "resume" ? say("dzResumeTitle") : say("dzRemoveTitle"),
                body: mv.id === "pause" ? say("dzPauseCommunity") : mv.id === "resume" ? say("dzResumeCommunity") : say("dzRemove"),
                button: mv.id === "pause" ? say("dzPause") : mv.id === "resume" ? say("dzResume") : say("barRemove"),
                danger: mv.id === "remove", onClick: () => onMove(mv.id),
            }));

        const crumbs = props.breadcrumbs ?? [{ label: say("crumbRequests"), href: props.backHref }];
        return (
            <div className="cbtl" style={rootStyle} data-seat={seat} data-design="merged">
                <style>{css}</style>
                <div className="cbtl-inner">
                    <nav className="cbtl-crumb" aria-label="Breadcrumb">
                        {crumbs[0]?.href && (
                            <a href={crumbs[0].href} className="cbtl-crumb-back" aria-label={say("back")}>
                                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                            </a>
                        )}
                        {[...crumbs, { label: itemName, href: undefined }].map((c, i, all) => (
                            <span className="cbtl-crumb-step" key={i}>
                                {i > 0 && <span className="cbtl-crumb-sep" aria-hidden="true">/</span>}
                                {i === all.length - 1 ? <span className="cbtl-crumb-cur" aria-current="page">{c.label}</span>
                                    : c.href ? <a href={c.href} className="cbtl-crumb-link">{c.label}</a> : <span className="cbtl-crumb-link">{c.label}</span>}
                            </span>
                        ))}
                        {toolsNode && <span className="cbtl-tools">{toolsNode}</span>}
                    </nav>

                    <div className="cbtm-rise" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
                        {mergedBanner("page")}
                        <Tracker say={say} steps={trackSteps(say, {
                            kind, course: isCourse, status, isHidden: !!listing.isHidden, createdAt: listing.createdAt ?? null, approvedAt: listing.approvedAt ?? null,
                            packageName, community, sold: soldCount, capacity, startDate: startIso, tz, now: Date.now(),
                            waitingOn: ownOfferOut ? other : null,
                        })} />
                        <SummaryStrip items={strip} />
                    </div>

                    {count > 0 && !closed && (
                        <section className="cbtm-sec" id="cbtm-asks">
                            <SectionHead icon={MICON.hand} title={say("mrWaiting")} sub={count === 1 ? say("mrSentOne", { who: seller }) : say("mrSentMany", { who: seller, count })} />
                            <div className="cbtm-asks2">
                                {review && <ReviewTermsAsk {...review.askProps} />}
                                {asked.map((c) => (
                                    <AddonAsk key={c.selectionId} say={say} card={c} cur={addonSource.currency} cover={cover}
                                        value={answers[c.selectionId!] ?? null} onPick={pick(c.selectionId!)} />
                                ))}
                            </div>
                        </section>
                    )}
                    {!parties.listedOnOwner && myPackages !== null && pricePicker("community", say("ppEarns", { community }), pkgs.length > 0, ringMoney)}
                    {!parties.listedOnOwner && myPackages !== null && (
                        <section className="cbtm-sec" id="cbtm-packages">
                            <SectionHead icon={MICON.tag} title={pkgs.length ? say("mrPkgTitle") : say("mrPkgTitleTerms")}
                                sub={currentPkg && rateText ? say("mrPkgSub", { rate: rateText, unit: unitWord }) : say("mrPkgSubNone", { who: seller })} />
                            {pkgs.length > 0 ? (
                                <>
                                    <PackagesTable say={say} community={community} unit={unitWord} cur={cur} columns={columns}
                                        currentId={currentPkg?.id ?? null} stagedId={offeredId}
                                        keepLabel={say("mrEarnsUnit", { community, unit: unitWord })}
                                        review={{ askedId: review?.askedId ?? null, onOffer: canOffer ? onOffer : undefined }} />
                                </>
                            ) : (
                                <ReviewPackagesEmpty say={say}
                                    body={(rate ?? hostAgreedRate) != null ? say("mrPkgEmptyBody", { who: seller, terms: termsLabel(say, (rate ?? hostAgreedRate)!, null, kind) }) : say("mrPkgEmptyNoRate")}
                                    onSetRate={canOffer ? setRate : undefined} settingsHref={props.settingsLinks?.packages} />
                            )}
                            {ringShown && ringMoney && (
                                <OneSalePanel say={say} seat={seat} kind={kind} m={ringMoney} parties={parties} glide pick={pickIn(ringMoney)}
                                    meta={metaOf(ringMoney, offeredPkg ? Number(offeredPkg.rate) : rate)}
                                    title={say("mpWhereGoes", { unit: unitWord, name: offeredPkg?.name ?? packageName ?? rateText ?? "" })} />
                            )}
                        </section>
                    )}

                    <section className="cbtm-sec">
                        <SectionHead icon={MICON.coin} title={say("mrEarnTitle", { community })} sub={soldCount > 0 ? say("meSub", { count: soldCount }) : say("meSubNone")} />
                        {m && soldCount > 0 && <SoFar say={say} seat={seat} m={m} parties={parties} links={props.links} />}
                        {m?.upfront && <Upfront say={say} seat={seat} kind={kind} money={m} parties={parties} {...handlers} m={m} />}
                        {m && <Result say={say} seat={seat} kind={kind} money={m} parties={parties} m={m} />}
                        {!m && <p className="cbtl-hint">{say("moneyUnavailable")}</p>}
                    </section>

                    {addonSource.available && (
                        <section className="cbtm-sec" id="cbtm-addons">
                            <SectionHead icon={MICON.gift} title={say("maTitle", { community })} sub={say("mrAoSub", { who: seller })} />
                            {cards.length > 0
                                ? <ReviewAddonRows say={say} cards={cards} cur={addonSource.currency} settingsHref={props.settingsLinks?.addons} />
                                : <ReviewAddonsEmpty say={say} community={community} settingsHref={props.settingsLinks?.addons} />}
                        </section>
                    )}

                    <section className="cbtm-sec">
                        <SectionHead icon={MICON.hand} title={say("mrTermsTitle", { who: seller })} sub={say("mtSub")} />
                        <TermsDeal say={say} title={status === "PENDING" ? say("mtAskedFor") : say("mtAgreed")}
                            headline={ownOfferOut ? askedHeadline(unitWord)
                                : packageName && rateText ? say("mtHeadline", { name: packageName, rate: rateText, unit: unitWord }) : rateText ? say("mtHeadlineRate", { rate: rateText, unit: unitWord }) : say(noTermsKey)}
                            since={agreedAt && status !== "PENDING" ? say("mtSince", { community: seller, date: shortDate(agreedAt) }) : ""}
                            community={{ name: seller, icon: owner.image ?? null }} facts={facts} moments={moments} />
                    </section>

                    {props.chatHref && <ChatCard say={say} who={seller} icon={owner.image ?? null} onChat={openChat} />}
                    <DangerZone say={say} sub={say("dzSub", { community })} moves={danger} />

                    {/*
                     * THE FOOTER: every move the reviewer can make, in one bar
                     * held at the bottom of the screen (sticky, so it never
                     * scrolls away). An ask on the table, or a package staged
                     * in the table, makes it the answer (tokens and Send);
                     * otherwise it is the decision: Decline, Counter, Approve.
                     * Nothing else on the page carries these moves.
                     */}
                    {!closed && (count > 0 || !!offerUnasked) ? (
                        <AnswerFooter say={say} tokens={tokens} seller={seller} ready={ready} busy={busy} onSubmit={() => void send()}
                            gain={gainCents > 0 ? `+${money(gainCents, addonSource.currency)}` : null} page />
                    ) : (rest.length > 0 || counter) ? (
                        <DecisionBar decision={{ ...decision, moves: rest }} onMove={onMove} counter={counter} footer />
                    ) : null}
                </div>
                {overlays}
                {counter && counterWindow({ who: seller, packages: counterPkgs, allowRate: true })}
                {toast && layer(<div className="cbtl-toast" role="status">{toast}</div>)}
            </div>
        );
    }

    /** The community's seat beside the chat, answering each ask (board 15c). */
    function communityDrawerView() {
        const community = names.community;
        const seller = owner.name || names.seller;
        const cur = m?.currency ?? "EUR";
        const sellerOffer = d.offer && d.offer.by === "seller" ? d.offer.proposal : null;
        const asked = addonCards(addonSource.catalog, addonSource.selections.filter((x) => x.status === "REQUESTED"), new Set())
            .filter((c) => c.state === "requested" && !!c.selectionId);
        const count = (sellerOffer ? 1 : 0) + asked.length;
        const review = reviewParts(sellerOffer);
        // Confirmed, but the seller's card failed (board 16c): shown while
        // the seller pays, with nothing for the community to do.
        const waiting = addonSource.viaBooking ? [] : addonCards(addonSource.catalog, addonSource.selections.filter((x) => x.status === "CHARGE_FAILED"), new Set())
            .filter((c) => c.state === "due" && c.failed);
        if (count === 0 && waiting.length === 0) return drawerView();
        const keepNow = cheapestSale(m);
        const paidAddons = addonSource.selections.filter((x) => x.paidAt || x.status === "PAID").reduce((s, x) => s + (x.priceCents ?? 0), 0);
        const pick = (id: string) => (v: AnswerChoice) => setAnswers((a) => ({ ...a, [id]: v }));
        const { tokens, ready, send, gainCents } = answerParts(sellerOffer, asked, null, review);
        return (
            <div className="cbtl cbtl-drw" style={rootStyle} data-seat={seat} data-design="merged">
                <style>{css}</style>
                <header className="cbtm-dh">
                    <b>{say("mcHead")}</b>
                    <span>
                        {props.fullPageHref && <a className="cbtm-dh-a" href={props.fullPageHref}>{say("mcFullPage")}<Icon d={ICON.external} size={14} stroke={2} /></a>}
                        {props.onClose && <button type="button" className="cbtm-x" onClick={props.onClose} aria-label={say("drwClose")}><Icon d={MICON.x} size={16} stroke={2} /></button>}
                    </span>
                </header>
                <div className="cbtl-db">
                    {mergedBanner("drawer")}
                    {count > 0 && <div className="cbtm-asks">
                        <SectionHead icon={MICON.hand} title={say("mcAsks", { who: seller })} sub={count === 1 ? say("mcOneThing") : say("mcThings", { count })} />
                        {sellerOffer && review && <ReviewTermsAsk {...review.askProps} compact />}
                        {asked.map((c) => (
                            <AddonAsk key={c.selectionId} say={say} card={c} cur={addonSource.currency} cover={cover}
                                value={answers[c.selectionId!] ?? null} onPick={pick(c.selectionId!)} />
                        ))}
                    </div>}
                    <WaitingPayment say={say} cards={waiting} cur={addonSource.currency} seller={seller} />
                    <EarnStrip say={say} community={community} items={[
                        { label: say("mcA", { unit: unitWord }), value: keepNow ? money(keepOf("community", keepNow.lines, parties), cur) : "" },
                        { label: say("mcSoFar", { count: soldCount }), value: m?.soldSoFar ? money(keepOf("community", m.soldSoFar.lines, parties), cur) : money(0, cur) },
                        { label: say("msAddons"), value: money(paidAddons, addonSource.currency) },
                    ]} />
                </div>
                {count > 0 && <AnswerFooter say={say} tokens={tokens} seller={seller} ready={ready} busy={busy} onSubmit={() => void send()}
                    gain={gainCents > 0 ? `+${money(gainCents, addonSource.currency)}` : null} />}
                {overlays}
                {toast && layer(<div className="cbtl-toast" role="status">{toast}</div>)}
            </div>
        );
    }

    if (merged && props.layout !== "drawer") return seat === "seller" ? mergedView() : mergedReviewView();
    if (props.layout === "drawer") {
        return merged && seat === "community" ? communityDrawerView() : drawerView();
    }

    const crumbs = props.breadcrumbs ?? [{ label: seat === "seller" ? say("crumbYours") : say("crumbRequests"), href: props.backHref }];
    const sectionName = { overview: say("secOverview"), earnings: say("secEarnings"), negotiation: say("secNegotiation") }[active];

    return (
        <div className="cbtl" style={rootStyle} data-seat={seat}>
            <style>{LISTING_PAGE_CSS}</style>
            <div className="cbtl-inner">
                {/*
                  The trail, drawn like the community app's own Breadcrumb
                  (components/layout/Breadcrumb.tsx; redone 24 Nov 2026, the
                  old one set its chevrons below the text): a round back
                  button, the way there in muted text, faint "/" between, and
                  where you are in full weight, all on one line.
                */}
                <nav className="cbtl-crumb" aria-label="Breadcrumb">
                    {crumbs[0]?.href && (
                        <a href={crumbs[0].href} className="cbtl-crumb-back" aria-label={`${say("back")}: ${crumbs[0].label}`}>
                            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                        </a>
                    )}
                    {[
                        ...crumbs.map((c) => ({ label: c.label, href: c.href })),
                        { label: itemName, href: props.endWithCommunity && names.community ? props.itemHref : undefined },
                        ...(props.endWithCommunity && names.community ? [{ label: names.community, href: undefined }] : []),
                    ].map((c, i, all) => {
                        const last = i === all.length - 1;
                        return (
                            <span className="cbtl-crumb-step" key={i}>
                                {i > 0 && <span className="cbtl-crumb-sep" aria-hidden="true">/</span>}
                                {last
                                    ? <span className="cbtl-crumb-cur" aria-current="page">{c.label}</span>
                                    : c.href ? <a href={c.href} className="cbtl-crumb-link">{c.label}</a> : <span className="cbtl-crumb-link">{c.label}</span>}
                            </span>
                        );
                    })}
                </nav>

                {/*
                  The header (option A, 2026-11-24): the item's name, who is on
                  the other side, and the host's buttons, nothing else. The
                  other side is the seller for the community (photo, name,
                  @usertag) and the community for the seller (its icon,
                  "with <community>"). The buttons are the host's (`tools`),
                  drawn with .cbtl-hbtn so both apps' buttons match.
                */}
                <header className="cbtl-head">
                    <span style={{ flex: "1 1 0", minWidth: 0 }}>
                        <h1 className="cbtl-title">{itemName}</h1>
                        <span className="cbtl-sub">
                            {/* The seller is a person (their library avatar when they have no photo); the community shows its icon. */}
                            <Avatar image={otherImage} name={other} size={24} person={seat === "community" ? { id: parties.seller.id, usertag: parties.seller.usertag } : undefined} />
                            {seat === "seller"
                                ? <span>{ownerCommunity ? say("fromCommunity", { community: ownerCommunity.name }) : say("withCommunity", { community: names.community })}</span>
                                : <>
                                    <span className="cbtl-sub-name">{names.seller}</span>
                                    {sellerTag && <span className="cbtl-sub-tag">@{sellerTag}</span>}
                                </>}
                        </span>
                    </span>
                    {toolsNode && <span className="cbtl-tools">{toolsNode}</span>}
                </header>

                <SectionTiles say={say} active={active} states={tiles}
                    labels={props.chatHref ? { negotiation: say("secChat") } : undefined}
                    onPick={(id) => { if (id === "negotiation" && props.chatHref) openChat(); else setFocus(id); }} />

                <section className="cbtl-section" aria-label={sectionName}>{section}</section>

                <DecisionBar decision={decision} onMove={onMove} />
            </div>

            {overlays}
            {toast && layer(<div className="cbtl-toast" role="status">{toast}</div>)}
        </div>
    );
}
