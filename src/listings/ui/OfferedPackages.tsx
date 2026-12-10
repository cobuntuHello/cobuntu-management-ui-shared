import { useState, type ReactNode } from "react";
import { ActionModalShell } from "../../ui/ActionModalShell";
import { listingTokenStyle } from "./tokens";
import { Card } from "./primitives";
import { saleSplit, euroSplit, money, allocateCents, minorUnitsPerMajor } from "./DealSpine";
import { CobuntuMark, StripeMark, SaleMark } from "./marks";
import { Handshake } from "lucide-react";

/**
 * The packages a leader can offer, laid out on the review page itself.
 *
 * ── Why this is here and not behind a button ────────────────────────────────
 *
 * A member's request arrives with NO commission agreed -- the member names no
 * package (the request body carries only the event), and a community that sells
 * through packages refuses an unnamed rate, so the leader has to pick one before
 * the listing can go live. That choice used to live behind "Propose different
 * terms", two clicks away, which read to a reviewer as "there is nothing here to
 * set" -- the PBN complaint that the packages and the fee split were not
 * visible on the pending request.
 *
 * So when the cut is still open, the leader's options are the page: each
 * published package the member's tier can be offered, with the same split a sale
 * would get, and offering one is a single click. The split is computed with the
 * SAME functions the spine uses, so the two can never quote different numbers
 * for the same rate.
 *
 * ── It proposes; it does not approve ────────────────────────────────────────
 *
 * Offering a package files it as a proposal the member still has to accept --
 * the backend will not let a member's paid listing go live on a commission
 * nobody agreed to. So the button says "Offer", not "Apply", and the subtitle
 * says whose turn is next.
 *
 * ── Euros, not percentages, and why that is not a preference ────────────────
 *
 * This card used to draw a three-way PERCENTAGE bar, and a percentage split of
 * this sale cannot be made to add up. Two of the four deductions carry a FLAT
 * per-sale charge (Cobuntu's member-seller fee is 2.5% + EUR 0.05, Stripe's is
 * 1.5% + EUR 0.25), and a flat charge has no percentage until you name a price.
 * `saleSplit` silently drops the fixed components for exactly that reason, so
 * the old bar was wrong by an amount that GREW as the ticket got cheaper -- on
 * a EUR 3 sale the missing EUR 0.30 is a tenth of the whole thing.
 *
 * So with a real ticket price the card works the split in money, where every
 * cent sums to the price. The percentage bar survives only as the fallback for
 * when no price is known.
 *
 * ── Three things the old card said that were not true ───────────────────────
 *
 * 1. It showed the community's NET rate (7.6%) under a heading reading 8%,
 *    with nothing to say the two were different things. The gross rate is what
 *    the leader sets and the member agrees to; the net is what arrives after
 *    Cobuntu's share OF it. Both are now named, and the deduction between them
 *    is shown rather than silently applied.
 *
 * 2. It added two unrelated fees together and called the total "Cobuntu":
 *    Cobuntu's cut of the COMMISSION, and Cobuntu's separate fee on the
 *    SELLER'S OWN share. They have different payers and different bases, and
 *    fusing them is why that number barely moved between an 8% package and a
 *    22% one -- the halves move in opposite directions. They are separate rows.
 *
 * 3. Stripe did not appear at all. Cobuntu's member-seller fee was ALL-IN then
 *    (Stripe paid out of it), so card processing was real money buried inside
 *    the Cobuntu row. It is its own line now. Since Cobuntu Premium Phase 3 it
 *    is also its own CHARGE: the seller's share pays Stripe on top of Cobuntu's
 *    fee, and Cobuntu keeps its whole fee (see euroSplit).
 *
 * ── Whose money is "yours" depends on who is reading ────────────────────────
 *
 * The legend said "You keep" on both sides of the same negotiation. On the
 * admin app the reader is the COMMUNITY, so the seller's share is not theirs
 * and the row has to name the seller. `viewer` decides; the seller's name was
 * already a prop here for the subtitle.
 */
/** One published package a leader can offer. */
export type Package = { id: string; name: string; description: string | null; rate: number };

export function OfferedPackages({
    kind = "event",
    packages,
    platformShare = 10,
    sellerFee = null,
    stripeRate,
    stripeFixed,
    samplePrice,
    sampleCurrency,
    communityName,
    communityIconUrl,
    sellerName,
    sellerImageUrl,
    viewer = "seller",
    busy = false,
    onChoose,
    t,
}: {
    /** What is being sold, for the mark on the ticket row. */
    kind?: "product" | "event";
    packages: Package[];
    /** Cobuntu's cut OF the commission, as a percent. Per community. */
    platformShare?: number;
    /** Cobuntu's fee on the seller's own share, Stripe on top. `rate` is a fraction; { rate: 0, fixed: 0 } for a Premium seller. */
    sellerFee?: { rate: number; fixed: number; currency?: string } | null;
    /** Stripe's estimate, from the same GET /api/config/fees. Fraction + minor units. */
    stripeRate?: number;
    stripeFixed?: number;
    /**
     * A real ticket price in MAJOR units. Given, the card works every package
     * in money on this price. Absent, it falls back to the percentage bar,
     * which cannot show the flat fees -- see the note above.
     */
    samplePrice?: number;
    sampleCurrency?: string;
    communityName: string;
    /** communities.iconUrl, when the community has one. */
    communityIconUrl?: string | null;
    sellerName: string;
    /** requestedBy.profileImage, when they have one. */
    sellerImageUrl?: string | null;
    /** Who is reading. The leader does not "keep" the seller's share. */
    viewer?: "leader" | "seller";
    busy?: boolean;
    onChoose: (packageId: string) => void;
    t?: (key: string, vars?: Record<string, unknown>) => string;
}) {
    /*
     * Hooks before the early return, or a community with no packages unmounts
     * them and React throws on the next render that has some.
     */
    const [open, setOpen] = useState(false);
    const [picked, setPicked] = useState<Package | null>(null);

    const label = (k: string, fallback: string) => (t ? t(k) : fallback);
    const say = (k: string, vars: Record<string, unknown>, fallback: string) => (t ? t(k, vars) : fallback);
    if (packages.length === 0) return null;
    const platformName = communityName.trim().toLowerCase() === "cobuntu" ? "Platform" : "Cobuntu";

    /* The seller's row, named for whoever is reading it. */
    const sellerRowName = viewer === "leader"
        ? say("offerSellerKeeps", { seller: sellerName }, `${sellerName} keeps`)
        : label("spineKeySeller", "You keep");

    const cur = sampleCurrency || sellerFee?.currency || "EUR";
    const canWorkEuros = !!samplePrice && samplePrice > 0;

    /*
     * THE EFFECTIVE FLOOR, made visible.
     *
     * When nobody picked a package, the checkout does NOT charge nothing -- it
     * resolves the commission per sale as the LOWEST rate the seller's tier is
     * offered. A review page that says "no cut agreed" quietly bills that floor
     * on every sale. A leader who sees only "nothing agreed" never knows a rate
     * is already in force, and the community silently takes its cheapest
     * arrangement. Naming the floor here is the difference between a leader
     * approving a known 8% and one approving a blank.
     */
    const floorRate = Math.min(...packages.map((p) => Number(p.rate)));
    const floorPkg = packages.find((p) => Number(p.rate) === floorRate) ?? null;

    return (
        <>
            {/*
              * THE BANNER. The three packages, their meters and their receipts
              * used to sit open on the review page: most of a screen of numbers
              * for a decision that is one click, sitting above a negotiation
              * thread nobody could reach without scrolling past all of it.
              *
              * The page now carries the one thing a leader must not miss -- that
              * a rate is ALREADY in force until they set one -- and the choosing
              * happens in a modal. Nothing about the packages themselves changed:
              * they are the same blocks, in a different place.
              */}
            <Card className="overflow-hidden text-[var(--ink)]">
                <button
                    type="button"
                    onClick={() => { setPicked(null); setOpen(true); }}
                    /* Stacks on a phone. Side by side the CTA kept its width and
                       pushed itself off the right edge of a 390px screen, which a
                       render at that width is the only way to catch. */
                    className="flex w-full cursor-pointer flex-col items-start gap-3 px-4 py-5 text-left transition-colors hover:bg-[var(--sunk)] sm:flex-row sm:items-start sm:gap-4 sm:px-5"
                >
                    <span className="min-w-0 flex-1">
                        <span className="block text-[17px] font-semibold tracking-[-0.01em] text-[var(--ink)]">
                            {label("offerTitle", "Set the commission")}
                        </span>
                        <span className="mt-1 block text-[13.5px] leading-relaxed text-[var(--ink-2)]">
                            {say("offerSubtitle", { seller: sellerName },
                                 `Offer ${sellerName} one of these. They confirm it, then you can publish.`)}
                        </span>
                        {floorPkg && (
                            <span className="mt-3 block rounded-xl bg-[var(--sunk)] px-3.5 py-2.5 text-[12.5px] leading-relaxed text-[var(--ink-2)]">
                                {say("offerFloorNote",
                                     { community: communityName, rate: floorRate, name: floorPkg.name, seller: sellerName },
                                     `Until you set terms, ${communityName} already takes ${floorRate}% on every sale, ${floorPkg.name}, the floor of ${sellerName}'s tier. Offer a package to lock it in or change it.`)}
                            </span>
                        )}
                    </span>
                    <span className="inline-flex h-11 w-full shrink-0 items-center justify-center rounded-lg bg-[var(--commit)] px-5 text-[13.5px] font-semibold text-white sm:mt-0.5 sm:w-auto">
                        {label("offerOpen", "Choose a package")}
                    </span>
                </button>
            </Card>

            <ActionModalShell
              icon={<Handshake />}
                isOpen={open}
                onClose={() => setOpen(false)}
                title={label("offerTitle", "Set the commission")}
                subtitle={say("offerSubtitle", { seller: sellerName },
                              `Offer ${sellerName} one of these. They confirm it, then you can publish.`)}
                footer={
                    /* Portalled, so the tokens have to come with it: see the note
                       on the body below. Without this the commit button loses
                       --commit and renders transparent. */
                    <div style={listingTokenStyle()} className="w-full">
                        {picked ? (
                            <div className="flex w-full items-center justify-end gap-3">
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    className="h-11 cursor-pointer rounded-lg bg-[var(--sunk)] px-4 text-[13.5px] font-semibold text-[var(--ink-2)] transition-colors hover:bg-[var(--line)]"
                                >
                                    {label("offerClose", "Close")}
                                </button>
                                <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => { onChoose(picked.id); setOpen(false); }}
                                    className="h-11 cursor-pointer rounded-lg bg-[var(--commit)] px-5 text-[13.5px] font-semibold tabular-nums text-white transition-opacity hover:opacity-90 disabled:opacity-40"
                                >
                                    {say("offerPick", { rate: Number(picked.rate) }, `Offer ${Number(picked.rate)}%`)}
                                </button>
                            </div>
                        ) : (
                            /* Nothing opened yet, so the footer says what to do
                               rather than offering a dead primary button. There is
                               no Back: the rows toggle, so the way out of a package
                               is the package itself. */
                            /* Close alone, and right-aligned like the pair it
                               replaces, so the control does not move when a
                               package is picked. The pane already says to pick
                               one; saying it twice in one modal is noise. */
                            <div className="flex w-full items-center justify-end">
                            <button
                                type="button"
                                onClick={() => setOpen(false)}
                                className="h-11 cursor-pointer rounded-lg bg-[var(--sunk)] px-4 text-[13.5px] font-semibold text-[var(--ink-2)] transition-colors hover:bg-[var(--line)]"
                            >
                                {label("offerClose", "Close")}
                            </button>
                            </div>
                        )}
                    </div>
                }
            >
{/*
                  * INLINE, not a second screen.
                  *
                  * Picking a package used to REPLACE the list with that
                  * package's numbers, so comparing two meant going back and
                  * forth and holding the first one in your head. They open in
                  * place now: the row stays where it is and its receipt unfolds
                  * underneath, which is what makes three packages comparable at
                  * all.
                  *
                  * Tokens are re-applied here because this content is PORTALLED
                  * to document.body, outside the panel root that sets them. Without
                  * it every var(--ink) in these rows resolves to nothing and the
                  * text renders in whatever the modal inherits -- which is exactly
                  * how it shipped: grey on white, unreadable.
                  */}
                <div style={listingTokenStyle()} data-cbt-panel>
                    {/*
                      * MASTER / DETAIL, and TWO STEPS on a phone.
                      *
                      * The packages are a rail and their numbers a pane beside it, so moving
                      * between three is a click that changes one column of figures while
                      * everything else holds still. Expanding rows could never do that: the
                      * numbers moved down the screen each time, which is what made three of
                      * them impossible to compare.
                      *
                      * Below sm the modal is full-screen and there is no room for two columns,
                      * so the same two pieces become two STEPS: the list, then the package,
                      * with a way back. One component and no viewport sniffing -- visibility is
                      * driven by whether something is picked, and `sm:` overrides it back to
                      * both-at-once as soon as there is width for both. The seam is sm because
                      * that is exactly where ActionModalShell stops being full-screen and
                      * becomes a 720px card.
                      */}
                    <div className="sm:grid sm:grid-cols-[190px_1fr]">
                        <nav
                            className={`${picked ? "hidden sm:block" : "block"} p-3 sm:border-r sm:border-[var(--line)]`}
                            aria-label={label("offerTitle", "Set the commission")}
                        >
                            <ul>
                                {packages.map((pkg) => {
                                    const on = picked?.id === pkg.id;
                                    const isFloorRow = !!floorPkg && pkg.id === floorPkg.id;
                                    return (
                                        <li key={pkg.id}>
                                            <button
                                                type="button"
                                                aria-current={on ? "true" : undefined}
                                                onClick={() => setPicked(pkg)}
                                                className={`flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-3 text-left transition-colors ${on ? "bg-[var(--sunk)]" : "hover:bg-[var(--sunk)]"}`}
                                            >
                                                <span className="min-w-0 flex-1">
                                                    <span className={`block truncate text-[13.5px] font-semibold ${on ? "text-[var(--ink)]" : "text-[var(--ink-2)]"}`}>
                                                        {pkg.name}
                                                    </span>
                                                    <span className="block text-[18px] font-semibold leading-tight tabular-nums text-[var(--ink)]">
                                                        {Number(pkg.rate)}
                                                        <span className="text-[12px] font-medium text-[var(--ink-3)]">%</span>
                                                    </span>
                                                    {isFloorRow && (
                                                        <span /* --line, not --sunk: the SELECTED row is already --sunk, so a --sunk
   chip vanishes on exactly the row it matters on. (It was --card at
   sm+, which is the rail's own background, so it vanished there too.) */
                                            className="mt-1 inline-block rounded-full bg-[var(--line)] px-2 py-0.5 text-[10.5px] font-medium text-[var(--ink-2)]">
                                                            {label("offerDefaultBadge", "Applies now by default")}
                                                        </span>
                                                    )}
                                                </span>
                                                {/* A phone is going somewhere when it taps this; the rail is not. */}
                                                <svg className="shrink-0 text-[var(--ink-3)] sm:hidden" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <polyline points="9 18 15 12 9 6" />
                                                </svg>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                        </nav>

                        <section className={`${picked ? "block" : "hidden sm:block"} p-4 sm:p-5`}>
                            {picked ? (
                                (() => {
                                    const pkg = picked;
                                    const rate = Number(pkg.rate);
                                    const isFloor = !!floorPkg && pkg.id === floorPkg.id;
                                    const e = canWorkEuros
                                        ? euroSplit(
                                              samplePrice!, rate, platformShare, sellerFee,
                                              stripeRate != null ? { rate: stripeRate, fixed: stripeFixed ?? 0 } : null,
                                              cur,
                                          )
                                        : null;
                                    /*
                                     * What each party ENDS UP WITH, in cents that sum exactly to
                                     * the deductions. The gross-commission scaffolding that used to
                                     * live here went with the basis column: the rate a party
                                     * charges and the amount it receives are different numbers, and
                                     * only the second one belongs in the money column.
                                     */
                                    const destination = e
                                        ? allocateCents(samplePrice! - e.hostKeeps, [e.communityNet, e.cobuntuNet, e.stripeAmt], cur)
                                        : [0, 0, 0];
                                    /*
                                     * The seller's line is the ticket MINUS the rows above it, not
                                     * a fifth rounded figure. Rounded on its own it can land a cent
                                     * away from what the printed rows actually subtract to, and the
                                     * bottom line of a receipt is the one number that has to be
                                     * arithmetic the reader can repeat.
                                     */
                                    /*
                                     * Each row's share of the ticket, derived from the cents the
                                     * money column actually prints.
                                     *
                                     * This is the number that caused the original complaint -- a
                                     * package headlined 8% whose row read 7.6% -- so it matters
                                     * that the two are different QUESTIONS, not a disagreement.
                                     * 8% is what the community charges; 7.6% is what reaches them
                                     * once Cobuntu's share of that commission comes out. The
                                     * sentence under the total says so.
                                     *
                                     * Computed from the allocated cents rather than from the rates,
                                     * so a row's percentage can never contradict the amount beside
                                     * it, and the four of them sum to 100 the way the euros sum to
                                     * the ticket. Deriving it from the rate instead is exactly how
                                     * "8%" ended up next to EUR 0.38.
                                     */
                                    const shareOf = (c: number) =>
                                        samplePrice ? `${round((c / Math.round(samplePrice * minorUnitsPerMajor(cur))) * 100)}%` : undefined;
                                    const sellerCents = e
                                        ? Math.round(samplePrice! * minorUnitsPerMajor(cur)) - destination.reduce((a, b) => a + b, 0)
                                        : 0;

                                    const s = saleSplit(rate, platformShare, sellerFee, stripeRate);
                                    /*
                                     * ONE BAND PER ROW of the receipt beneath it, in the same
                                     * colours as those rows' marks -- seller, community, platform,
                                     * Stripe. A bar whose segments do not match the rows under it
                                     * is decoration, and it has drifted out of step twice while
                                     * this card was being reworked, so it is worth saying: if a
                                     * row is added or merged here, this list changes with it.
                                     */
                                    const bands = e
                                        ? [
                                              { pct: (e.hostKeeps / samplePrice!) * 100, color: "var(--b-keep)" },
                                              { pct: (e.communityNet / samplePrice!) * 100, color: "var(--b-comm)" },
                                              { pct: (e.cobuntuNet / samplePrice!) * 100, color: "var(--b-cob)" },
                                              { pct: (e.stripeAmt / samplePrice!) * 100, color: "var(--b-stripe)" },
                                          ].filter((b) => b.pct > 0.01)
                                        : [
                                              { pct: s.sellerOfSale, color: "var(--b-keep)" },
                                              { pct: s.communityOfSale, color: "var(--b-comm)" },
                                              { pct: s.platformOfSale, color: "var(--b-cob)" },
                                              { pct: s.stripeOfSale, color: "var(--b-stripe)" },
                                          ].filter((b) => b.pct > 0);
                                    /*
                                     * key = the package, so React remounts this
                                     * subtree when the selection changes and the
                                     * animation runs again. Without the key the node
                                     * is reused, the numbers change in place, and
                                     * nothing tells the eye that anything happened.
                                     */
                                    return (
                                        <div key={pkg.id} style={{ animation: "cbt-pane-in .22s ease-out" }}>
                                            <button
                                                type="button"
                                                onClick={() => setPicked(null)}
                                                className="-ml-1 mb-3 inline-flex cursor-pointer items-center gap-1 text-[13px] font-medium text-[var(--ink-2)] sm:hidden"
                                            >
                                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                                    <polyline points="15 18 9 12 15 6" />
                                                </svg>
                                                {label("offerBack", "All packages")}
                                            </button>
                                            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                                                <span className="text-[15.5px] font-semibold tracking-[-0.01em] text-[var(--ink)]">{pkg.name}</span>
                                                <span className="text-[22px] font-semibold leading-none tabular-nums tracking-[-0.02em] text-[var(--ink)]">
                                                    {rate}
                                                    <span className="text-[14px] font-medium text-[var(--ink-3)]">%</span>
                                                </span>
                                            </div>
                                            {pkg.description && (
                                                <p className="mt-1.5 text-[13px] leading-relaxed text-[var(--ink-2)]">{pkg.description}</p>
                                            )}
                                            <div className="col-span-2 min-w-0">
                                                {/* One segmented measure, square ends, hairline gaps. */}
                                                <div className="flex h-[6px] w-full gap-[2px] overflow-hidden rounded-full">
                                                    {bands.map((b, i) => (
                                                        <span
                                                            key={i}
                                                            className="h-full first:rounded-l-full last:rounded-r-full"
                                                            style={{ width: `${b.pct}%`, background: b.color, minWidth: "6px" }}
                                                        />
                                                    ))}
                                                </div>

                                                {e ? (
                                                    /*
                                                     * The receipt, on the card's own surface.
                                                     *
                                                     * It used to sit in a tinted box of its own,
                                                     * which is what made three nested surfaces and
                                                     * put a beige slab in the middle of a white
                                                     * panel. Rules and space do the same work
                                                     * without a second background.
                                                     */
                                                    <dl className="mt-4 text-[13.5px]">
                                                        <Line
                                                            icon={<SaleMark kind={kind} />}
                                                            name={label("offerTicketTotal", "Ticket price")}
                                                            amount={money(Math.round(samplePrice! * minorUnitsPerMajor(cur)), cur)}
                                                            muted
                                                        />
                                                        {/*
                                                          * Three parties, each as its own line, and
                                                          * each showing what it RECEIVES. Stripe is
                                                          * separate from the platform fee: since
                                                          * Premium Phase 3 the seller's share pays it
                                                          * on top of Cobuntu's fee, and a leader
                                                          * reading "card processing" wants to see the
                                                          * card processing. The note under the total
                                                          * carries the one relationship that makes
                                                          * these three add up.
                                                          */}
                                                        <Line
                                                            icon={<ImageMark src={communityIconUrl} name={communityName} />}
                                                            name={communityName}
                                                            share={shareOf(destination[0])}
                                                            amount={money(destination[0], cur)}
                                                            deduct
                                                        />
                                                        <Line
                                                            icon={<CobuntuMark />}
                                                            name={platformName}
                                                            share={shareOf(destination[1])}
                                                            amount={money(destination[1], cur)}
                                                            deduct
                                                        />
                                                        {destination[2] > 0 && (
                                                            <Line
                                                                icon={<StripeMark />}
                                                                name={label("spineStripeRow", "Stripe (card processing)")}
                                                                share={shareOf(destination[2])}
                                                                amount={money(destination[2], cur)}
                                                                deduct
                                                            />
                                                        )}
                                                        <div className="mt-1 flex items-center justify-between gap-4 border-t-2 border-[var(--ink)]/15 pt-3">
                                                            <dt className="flex min-w-0 items-center gap-2.5 text-[14px] font-semibold text-[var(--ink)]">
                                                                <PersonMark src={sellerImageUrl} name={sellerName} />
                                                                <span className="min-w-0">{sellerRowName}</span>
                                                            </dt>
                                                            <div className="flex shrink-0 items-baseline gap-3">
                                                                <span className="w-[52px] text-right text-[12.5px] font-medium tabular-nums text-[var(--ink-3)]">
                                                                    {shareOf(sellerCents)}
                                                                </span>
                                                                <dd className="w-[76px] text-right text-[17px] font-semibold tabular-nums tracking-[-0.01em] text-[var(--ink)]">
                                                                    {money(sellerCents, cur)}
                                                                </dd>
                                                            </div>
                                                        </div>
                                                        {/*
                                                          * The rates, once, under the figures they
                                                          * explain -- rather than a basis column that
                                                          * never matched the amount beside it, which is
                                                          * what made "8%" sit next to EUR 0.38 and
                                                          * start this whole question.
                                                          */}
                                                        <p className="mt-3 text-[12px] leading-relaxed text-[var(--ink-3)]">
                                                            {say("offerBasisNote", {
                                                                community: communityName,
                                                                rate,
                                                                share: platformShare,
                                                                platform: platformName,
                                                                seller: sellerName,
                                                                fee: sellerFee
                                                                    ? `${round(sellerFee.rate * 100)}% + ${money(sellerFee.fixed, cur)}`
                                                                    : "",
                                                            },
                                                            `${communityName} charges ${rate}%. ${platformName} takes ${platformShare}% of that, plus ${sellerFee ? `${round(sellerFee.rate * 100)}% + ${money(sellerFee.fixed, cur)}` : "its fee"} of ${sellerName}'s share. Stripe's card processing is deducted from ${sellerName}'s share too.`)}
                                                        </p>
                                                    </dl>
                                                ) : (
                                                    /* No price to work against: percentages, flat fees absent. */
                                                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[12px] text-[var(--ink-2)]">
                                                        {[
                                                            { pct: s.sellerOfSale, color: "var(--b-keep)", name: sellerRowName },
                                                            { pct: s.communityOfSale, color: "var(--b-comm)", name: communityName },
                                                            { pct: s.platformOfSale, color: "var(--b-cob)", name: platformName },
                                                            { pct: s.stripeOfSale, color: "var(--b-stripe)", name: label("spineStripeRow", "Stripe (card processing)") },
                                                        ]
                                                            .filter((x) => x.pct > 0)
                                                            .map((x, i) => (
                                                                <span key={i} className="inline-flex items-center gap-1.5">
                                                                    <span
                                                                        className="mt-[5px] h-[6px] w-[6px] flex-none"
                                                                        style={{ background: x.color }}
                                                                    />
                                                                    {x.name}{" "}
                                                                    <b className="font-semibold tabular-nums text-[var(--ink)]">
                                                                        {round(x.pct)}%
                                                                    </b>
                                                                </span>
                                                            ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    );
                                })()
                            ) : (
                                /* Desktop, nothing picked yet. A prompt rather than the first
                                   package's numbers: the footer commits to whatever is showing,
                                   and a package nobody chose must never be it.

                                   It was one grey sentence floating in an empty half of the
                                   modal, which reads as something that failed to load. A mark,
                                   a line saying what this side is FOR, and a second saying what
                                   to do: the same anatomy as any empty state. */
                                <div
                                    style={{ animation: "cbt-pane-back .22s ease-out" }}
                                    className="flex min-h-[260px] flex-col items-center justify-center px-6 text-center"
                                >
                                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--sunk)] text-[var(--ink-3)]">
                                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                            <path d="M6 2h12v19l-2.5-1.6L13 21l-2.5-1.6L8 21l-2-1.6V2z" />
                                            <path d="M9.5 8h5M9.5 12h5" />
                                        </svg>
                                    </span>
                                    <p className="mt-3.5 text-[14px] font-semibold text-[var(--ink)]">
                                        {label("offerEmptyTitle", "What a sale pays out")}
                                    </p>
                                    <p className="mt-1 max-w-[30ch] text-[13px] leading-relaxed text-[var(--ink-2)]">
                                        {label("offerModalHint", "Pick one to see what it pays out.")}
                                    </p>
                                </div>
                            )}
                        </section>
                    </div>
                </div>

            </ActionModalShell>
        </>
    );

}

/**
 * A community's own icon, in a SQUARE tile.
 *
 * Square because community icons ARE square -- they are uploaded as logos, not
 * portraits, and a circular crop eats the corners of a wordmark or a monogram
 * logo. Only the person's mark below is round, because that one is a face.
 *
 * Falls back to the community's initial on the same square, so a community
 * without an icon still has something on the column rather than a hole.
 */
function ImageMark({ src, name }: { src?: string | null; name: string }) {
    if (src) {
        return (
            <img
                src={src}
                alt=""
                className="h-5 w-5 flex-none rounded-[5px] bg-[var(--sunk)] object-cover"
            />
        );
    }
    return (
        <span
            aria-hidden="true"
            className="flex h-5 w-5 flex-none items-center justify-center rounded-[5px] bg-[var(--b-comm)] text-[10px] font-semibold text-white"
        >
            {initialOf(name)}
        </span>
    );
}

/** A person, and so round: this one really is a portrait. */
function PersonMark({ src, name }: { src?: string | null; name: string }) {
    if (src) {
        return (
            <img
                src={src}
                alt=""
                className="h-5 w-5 flex-none rounded-full bg-[var(--sunk)] object-cover"
            />
        );
    }
    return (
        <span
            aria-hidden="true"
            className="flex h-5 w-5 flex-none items-center justify-center rounded-full bg-[var(--b-keep)] text-[10px] font-semibold text-white"
        >
            {initialOf(name)}
        </span>
    );
}

/** First letter or digit, skipping a leading bullet or bracket in a name. */
function initialOf(name: string): string {
    return name.trim().replace(/^[^\p{L}\p{N}]+/u, "")[0]?.toUpperCase() || "?";
}

/**
 * One line of the receipt: a mark, who it is, and the amount.
 *
 * The figures are right-aligned on a single money column and the rules carry
 * the structure -- no tinted fill, and no basis column: the rate a party
 * CHARGES and the amount it RECEIVES are different numbers, and putting them
 * side by side is what made "8%" sit next to EUR 0.38 and read as a mistake.
 * The rates are stated once, under the total.
 */
function Line({
    icon,
    name,
    share,
    amount,
    deduct = false,
    muted = false,
}: {
    /** The row's mark, already rendered: a logo, a photo or an initial. */
    icon?: ReactNode;
    name: string;
    /** This row's share of the ticket, e.g. "7.6%". */
    share?: string;
    amount: string;
    /** Money leaving the sale: shown as a subtraction. */
    deduct?: boolean;
    /** The ticket line: a starting point, not a charge. */
    muted?: boolean;
}) {
    return (
        <div
            className={`flex items-center justify-between gap-3 py-2.5${
                muted ? "" : " border-t border-[var(--line-soft)]"
            }`}
        >
            <dt
                className={`flex min-w-0 items-center gap-2.5 ${
                    muted ? "text-[var(--ink-2)]" : "text-[var(--ink)]"
                }`}
            >
                {/* Every row carries a mark, including the ticket. An indent with
                    nothing in it reads as an icon that failed to load. */}
                <span className="flex h-5 w-5 flex-none items-center justify-center">{icon}</span>
                <span className="min-w-0">{name}</span>
            </dt>
            {/*
                Two fixed-width right-aligned columns, so the percentages line up
                under each other and the amounts do too. Left to shrink-wrap, a
                row with no share pulls its amount out of the money column and
                the figures stop being readable as a column at all.
            */}
            <div className="flex shrink-0 items-baseline gap-3">
                <span className="w-[52px] text-right text-[12.5px] tabular-nums text-[var(--ink-3)]">
                    {share}
                </span>
                <dd
                    className={`w-[76px] text-right tabular-nums ${
                        muted ? "text-[var(--ink-2)]" : "text-[var(--ink)]"
                    }`}
                >
                    {deduct ? `\u2212${amount}` : amount}
                </dd>
            </div>
        </div>
    );
}

/** One percent, rounded for display without pretending to precision it lacks. */
function round(n: number): number {
    return Math.round(n * 10) / 10;
}
