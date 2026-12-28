/**
 * The panel's own English.
 *
 * ── Why the package carries copy at all ─────────────────────────────────────
 *
 * This component moved out of the community app so the admin could show the
 * SAME review page rather than a second one that drifts. The community app
 * held its strings in next-intl; the admin would have had to copy the same
 * thirty keys into its own message file, and two copies of the same sentences
 * in two repos is the drift this move exists to stop.
 *
 * So the package owns them, and a host that has its own translations passes a
 * `t` down instead. That signature is deliberately next-intl's, so the
 * community app hands over its existing `t` unchanged and keeps every locale
 * it already had.
 */
export const LISTING_DETAIL_COPY: Record<string, string> = {
    /* The commission spine, ported from the negotiation MVP. */
    spineHeading: "The community's cut",
    spineZero: "No commission on this listing. Nothing to split.",
    spineKeySeller: "You keep",
    spineFixedFee: "Plus {amount} per sale to Cobuntu. Stripe's card processing is deducted from the seller's share too.",
    spineSplitHeading: "Every sale, split",
    /* The commission, split into what the community keeps vs Cobuntu's share of it. */
    spineCommissionSplit: "Where the {rate}% commission goes",
    spineCommunityKeeps: "{community} keeps",
    spinePlatformFee: "{platform}'s platform fee",
    spinePlatformFeeSub: "{p}% of the commission",
    spineCommissionCharged: "Commission charged",
    spineCommissionClarify: "{platform} takes {p}% of the commission, not {p} points off it. A {rate}% commission leaves {community} {net}% of the sale, not {naive}%.",
    /* The real euros on one ticket, four ways, Stripe its own line. */
    spineEuroHeading: "On a {price} ticket, where every euro goes",
    spineHostKeeps: "Host keeps",
    spineNetCommission: "{community} (net commission)",
    spineCobuntuShare: "{platform} (platform fee)",
    spineStripeRow: "Stripe (card processing)",
    spineTicket: "Ticket",
    spineStripeFootnote: "Stripe is an estimate for European cards; a non-EU card costs a little more and settlement corrects it.",
    spineSub: "of every sale, split as shown",
    spineNotAgreed: "No cut agreed yet",
    spineOffer: "Offer",
    /* Whose turn, said in words rather than inferred from the buttons. */
    turnMine: "Your turn",
    turnTheirs: "{other} is on it",
    turnLeaderBody: "This request is waiting on you. Agree the terms below, or propose different ones.",
    turnOwnerBody: "They have answered. Take a look at the terms below.",
    turnWaitBody: "Nothing for you to do until they answer. Their reply shows up below.",
    settledTitle: "Agreed",
    settledBody: "This listing is live.",
    theSeller: "the seller",
    waitingLeaderTitle: "Your turn",
    waitingLeaderBody: "This request is waiting on you. Agree the terms below, or propose different ones.",
    approve: "Approve & publish",
    /* The approve button names the agreed cut when there is one. */
    approveAtRate: "Approve at {rate}%",
    /* Shown by the cut spine on a free event: the rate is for later. */
    cutFreeNote: "This event has no paid tickets today. The cut applies to any paid tickets added later.",
    decline: "Decline",
    revoke: "Take it down",
    listings: "Listings",
    community: "Community",
    stateActive: "Live",
    statePending: "In review",
    statePaused: "Paused",
    stateWithdrawn: "Withdrawn",
    stateRevoked: "Ended by the community",
    termsTitle: "The arrangement",
    package: "Package",
    packageNone: "None yet",
    packageUnnamed: "No longer offered",
    commission: "Commission",
    rate: "{rate}%",
    rateNotAgreed: "Not agreed yet",
    requested: "Requested",
    /* The item-led hero: who asked for the listing, and the free-price badge. */
    requestedByWho: "Requested by {who}",
    free: "No charge",
    communityNote: "Note from the community",
    waitingTitle: "Waiting on {community}",
    waitingBody: "Your request is in their review queue. There is nothing for you to do until they answer, and their reply shows up below.",
    tabTerms: "Terms",
    tabHistory: "History",
    tabHistoryCount: "History ({count})",
    threadTitle: "History",
    threadSubtitle: "The change log for this request. Every commission offer and counter lands here.",
    threadEmpty: "Nothing proposed yet.",
    threadEmptyWaiting: "No reply yet.",
    proposedRate: "{who} proposed {rate}%",
    proposedPackage: "{who} proposed {name} at {rate}%",
    someone: "Someone",
    pause: "Pause sales",
    resume: "Resume sales",
    withdraw: "Withdraw the listing",
    withdrawRequest: "Withdraw the request",
    confirmWithdrawTitle: "Withdraw this listing?",
    confirmWithdrawBody: "{community} stops carrying this. You can ask again later.",
    confirmWithdrawRequestTitle: "Withdraw this request?",
    confirmWithdrawRequestBody: "{community} stops seeing it in their review queue. You can ask again later.",
    close: "Close",
    paused: "Sales paused",
    resumed: "Sales resumed",
    withdrawn: "Withdrawn",
    actionFailed: "That did not work",
    closedWithdrawn: "You withdrew this listing, so {community} no longer carries it.",
    closedRevoked: "{community} ended this listing, so they no longer carry it.",
    askAgain: "Ask a community to carry it",
    notFound: "This listing is not available.",
    backToListings: "Back to listings",
    /* The leader's inline package options on a request with no cut agreed. */
    offerTitle: "Set the commission",
    offerSubtitle: "Offer {seller} one of these. They confirm it, then you can publish.",
    offerPick: "Offer {rate}%",
    /* The floor that checkout already charges when nothing is agreed. */
    offerFloorNote: "Until you set terms, {community} already takes {rate}% on every sale, {name}, the floor of {seller}'s tier. Offer a package to lock it in or change it.",
    offerDefaultBadge: "Applies now by default",
    /* The banner opens the picker; the picker's two steps have their own words. */
    offerOpen: "Choose a package",
    offerModalHint: "Pick one to see what it pays out.",
    /* The phone's way back from a package to the list. */
    offerBack: "All packages",
    offerClose: "Close",
    offerEmptyTitle: "What a sale pays out",
    /* Why Approve is disabled: the server refuses this, so the button says so. */
    approveNeedsTerms: "Agree the commission first. They have to accept a package before this can go live.",
    /*
     * The same missing agreement, AFTER approval, where the sentence above is
     * simply false: it is live, it is selling, and no package was ever agreed.
     *
     * Says what fills the gap instead, because a leader cannot see it anywhere
     * else and it is the part that can cost them money: with nothing
     * snapshotted on the listing, each sale resolves the cut from the
     * community's current rate for this type, so changing that rate changes
     * what this live listing earns.
     */
    liveWithoutTerms: "This listing is live without an agreed package. Sales use your current rate for this type, so changing that rate also changes what this one earns.",
    /*
     * The settlement rows. These ship as the package's own English because the
     * hosts mount this card with no message file -- a key missing here does not
     * fall back to a literal, it RENDERS AS THE KEY, which is how
     * "offerSellerKeeps" reached a live PBN request.
     */
    offerSellerKeeps: "{seller} keeps",
    offerCommissionNote: "{rate}% is {gross}, less {platform}'s {share}% of it ({cut})",
    offerTicketTotal: "Ticket price",
    /* Short, because the rate lives in its own column beside them and the
       line under the total names who ends up with what. "{community}
       commission" ran to half the row on a community with a long name. */
    /* The rates, stated once under the figures rather than in a column that
       never matched the amount beside it. */
    offerBasisNote: "{community} charges {rate}%. {platform} takes {share}% of that, plus {fee} of {seller}'s share. Stripe's card processing is deducted from {seller}'s share too.",
    offerWhereItGoes: "Of that, {community} keeps {communityAmount}, {platform} {platformAmount}, and {stripeAmount} is Stripe's card processing.",
    /* The split bar is role="img"; this is what a screen reader is given. */
    spineBarAria: "You keep {pct}% of each sale",
    counterOpen: "Propose different terms",
    counterTitle: "Propose different terms",
    counterSubtitle: "Pick the arrangement you would rather have. This replaces your last offer.",
    counterNoPackages: "This community has not published arrangements you can pick from, so the terms are theirs to propose.",
    counterNotePlaceholder: "Why this one (optional)",
    counterSend: "Send",
    counterSending: "Sending...",
    confirmApproveTitle: "Approve and go live?",
    confirmApproveBody: "It becomes buyable in {community} straight away, at the terms agreed here. Sales can be paused later.",
    confirmPauseTitle: "Pause sales on {community}?",
    confirmPauseBody: "It stops selling immediately and disappears from the marketplace. The listing and its terms stay, so you can resume sales without asking again.",
    confirmResumeTitle: "Resume sales on {community}?",
    confirmResumeBody: "It becomes buyable again at the same terms. Nothing is renegotiated.",
    confirmRevokeTitle: "End this listing?",
    confirmRevokeBody: "It stops selling and the arrangement ends. This is not a pause: getting it back means a fresh request and agreeing terms again.",
    counterCancel: "Cancel",

    /*
     * ── Topics ──────────────────────────────────────────────────────────────
     *
     * The half of the negotiation that is not money. Written as sentences
     * rather than labels, because the whole design argument is that these are
     * conversations, not form fields.
     */
    cancel: "Cancel",
    /* The two handshake lights on a topic row: the viewer's, and their tooltips. */
    topicsLampYou: "YOU",
    topicsLampAgreed: "agreed",
    topicsLampNotYet: "not yet",
    topicsTitle: "Topics raised",
    topicsSubtitle: "Anything about this listing that is not the rate. Each one closes when you both agree it is done.",
    topicsComposerPlaceholder: "Raise something with {other}...",
    topicsSubjectPlaceholder: "What is this about?",
    topicsBodyPlaceholder: "Say more...",
    topicsPost: "Post",
    topicsEmptyTitle: "Nothing raised yet",
    topicsEmptyOwner: "{community} has not raised anything. When they do, it lands here.",
    topicsEmptyLeader: "Raise a point if you want something changed. You cannot edit {seller}'s listing yourself.",
    topicsReplyPlaceholder: "Reply...",
    topicsChangedSince: "changed since",
    topicsSettledCount: "{count} settled - show",
    /*
     * Both of these say the same thing from two positions, and neither says
     * "resolved". The state is a handshake, so the copy names who is still to
     * agree rather than announcing a status.
     */
    topicsClosesWhenBoth: "Closes when you both agree it is done",
    topicsWaitingOnThem: "Waiting for {other} to agree it is done",
    topicsDone: "It is done",
    topicsUndo: "Undo",
    topicsFailed: "That did not send. Try again.",

    /*
     * NextAction, once topics exist. The old three stage chips went because two
     * of them were unreachable -- a listing with open topics is always in the
     * middle one -- so what replaced them is the only progress that moves:
     * how many topics are still open.
     */
    topicsProgress: "{closed} of {total} settled",
    /*
     * Two keys rather than one with a plural rule. `defaultTranslate` does
     * `{var}` substitution and nothing else, deliberately, and adding ICU
     * plurals for two strings would put a second templating language in a file
     * whose whole job is to be readable. The component picks the key.
     */
    topicsOpenHeadline: "{count} topic still open",
    topicsOpenHeadlinePlural: "{count} topics still open",
    topicsOpenLeaderBody: "Work through them with them, then answer the terms below.",
    topicsOpenOwnerBody: "Work through them, then take another look at the terms below.",
    topicsOpenWaitBody: "{other} is working through them.",
    settledBodyWithTopics: "Live in {community}, with {count} topic settled along the way.",
    settledBodyWithTopicsPlural: "Live in {community}, with {count} topics settled along the way.",

    /*
     * ── The Overview tab ────────────────────────────────────────────────────
     *
     * Written so the money reads as three different things rather than one
     * total, because held is not spendable and paid is already gone.
     */
    overviewEarnings: "Your earnings",
    overviewHeld: "{amount} held",
    overviewDueOn: "until {date}",
    overviewDue: "{amount} due",
    overviewPaid: "{amount} paid",
    overviewPayoutsTitle: "Payouts",
    overviewStripeConnected: "Stripe connected",
    overviewNextPayout: "Next payout",
    overviewPayoutReady: "Ready to go out",
    overviewPaidOut: "Paid out",
    overviewNothingWaiting: "Nothing waiting now",
    overviewTicketSalesLine: "Ticket sales",
    overviewCommissionOthers: "Commission to other communities",
    overviewCobuntuFees: "Cobuntu fees",
    overviewStripeFees: "Card processing (Stripe)",
    overviewYouReceive: "You receive",
    overviewYouWillReceive: "You’ll receive",
    overviewPartyWillReceive: "{name} will receive",
    overviewNotConnected: "Not connected",
    overviewPremAria: "Cobuntu Premium",
    overviewPremTitle: "No Cobuntu fees with",
    overviewPremTag: "Premium",
    overviewPremKept: "On this event, that’s {amount} you’d have kept.",
    overviewPremGo: "Go Premium",
    overviewPartyReceives: "{name} receives",
    overviewNoEarningsYet: "Nothing earned yet",
    overviewSold: "Sold",
    /* Everyone in the room: buyers, free tiers, hand-added guests, hosts. */
    overviewAttending: "Attending",
    overviewAttendingSub: "includes hosts and unpaid entries",
    /* Only tickets that produced money. Routinely lower than Attending. */
    overviewTicketsSold: "Tickets sold",
    overviewOfCapacity: "of {capacity} places",
    /* A product has stock, not places. Same shape, different vocabulary --
       "of 40 places" under a jacket is the event wording leaking. */
    overviewOfStock: "of {capacity} in stock",
    overviewInLastWeeks: "{count} in the last 4 weeks",
    overviewViews: "Views",
    overviewVsPrevious: "vs the 4 weeks before",
    overviewConversion: "Viewed to bought",
    /* The Overview's conversion card: of the people who opened a community's page for it. */
    overviewConversionRate: "Conversion",
    overviewConvertedSignedUp: "of visitors signed up",
    overviewConvertedJoinedList: "of visitors joined the list",
    overviewInterested: "Interested",
    overviewInterestedSub: "On the interest list",
    overviewSignupNotOpen: "Sign-up isn't open yet",
    overviewConvertedBought: "of visitors bought it",
    overviewConvertedEnrolled: "of visitors enrolled",
    overviewNoViewsYet: "Nobody has looked yet",
    overviewStartsIn: "Starts in",
    overviewDays: "{count}d",
    overviewGross: "Gross taken",
    overviewGrossSub: "Before commission and fees",
    overviewCommunityEarned: "Community earned",
    overviewSellerNet: "Seller keeps",
    overviewYourNet: "Your net",
    /*
     * "Where the money goes" (Overview): a ring, a line per party, and one
     * payouts tile (option A, 25 Nov 2026).
     *
     * Retired with the ring: feesVat (VAT is now a line under the owner's
     * row, feesIncludesVat*), feesPct (rates are said in a sentence),
     * feesCommunityCut / feesCommunityReceives (Cobuntu's cut of a commission
     * is not the owner's to see), feesFromGross and feesNothingTakenYet (the
     * caption is feesTaken / feesNothingSoldYet), feesStripeCovered (now
     * feesStripeCoveredSale/Sales, a note under Stripe rather than a value)
     * and feesDestReady (the tile's colour says it).
     *
     * Counts are two keys each, not a plural rule: see topicsOpenHeadline.
     */
    feesNothingSoldYet: "Nothing sold yet",
    feesTaken: "{amount} taken",
    feesCountTicket: "{count} ticket",
    feesCountTickets: "{count} tickets",
    feesCountSale: "{count} sale",
    feesCountSales: "{count} sales",
    feesSoFar: "So far",
    feesOnEveryTicket: "On every {amount} ticket",
    feesOnEverySale: "On every {amount} sale",
    feesOnEvery: "On every {amount}",
    feesWhoTakesWhat: "Who takes what",
    feesFree: "There is no price, so no money changes hands.",
    /* The ring's centre: what reaches the owner, out of what. */
    feesRingGot: "{name} got",
    feesRingGets: "{name} gets",
    feesRingYouGot: "You got",
    feesRingYouGet: "You get",
    /* A name too long for the centre: the line beside the ring names them. */
    feesRingOwnerGot: "Kept",
    feesRingOwnerGets: "Keeps",
    feesRingOf: "of {amount}",
    feesRingOfEvery: "of every {amount}",
    /* The lines. */
    feesYouKeep: "You keep",
    feesPartyKeeps: "{name} keeps",
    feesCommunityNet: "Community net",
    feesIncludesVatYours: "Includes {amount} VAT, yours to declare",
    feesIncludesVatTheirs: "Includes {amount} VAT, theirs to declare",
    feesCommunityCommission: "Community commission",
    feesPartyCommission: "{name}’s commission",
    feesRateOfPrice: "{rate}% of the price",
    feesRateOfPriceBeforeVat: "{rate}% of the price before VAT",
    feesPerTicket: "{amount} a ticket",
    feesPerTicketAvg: "{amount} a ticket on average",
    feesPerSale: "{amount} a sale",
    feesPerSaleAvg: "{amount} a sale on average",
    feesCobuntu: "Cobuntu",
    feesPlatformFee: "Platform fee",
    feesPlatformFeeRate: "Platform fee, {rate}% of sales",
    feesPlatformFeeRateTickets: "Platform fee, {rate}% of ticket sales",
    /* A member's own fee, before the first sale: the amount's column is its share of the price, this is the rate. */
    feesPlatformFeeYourShare: "Platform fee, {rate}% + {fixed} of your share",
    feesPlatformFeeYourShareRate: "Platform fee, {rate}% of your share",
    feesStripe: "Stripe",
    feesCardProcessing: "Card processing",
    /* One sale's Stripe fee depends on the card, so it is an estimate. */
    feesAbout: "≈ {amount}",
    /*
     * Card fees Cobuntu paid on a member sale booked under the old all-in fee.
     * A note under Stripe, never part of its amount: the owner did not pay it.
     */
    feesStripeCoveredSale: "Cobuntu covered {amount} of card fees on {count} sale",
    feesStripeCoveredSales: "Cobuntu covered {amount} of card fees on {count} sales",
    /* Under the lines: everything the owner paid, commission + Cobuntu + Stripe. */
    feesTotal: "Total fees",
    /* The payouts tile. */
    feesConnectToGetPaid: "Connect Stripe so {name} gets paid",
    feesConnectToGetPaidYou: "Connect Stripe to get paid",
    feesPaysOutEvent: "Ticket money goes out the day after the event, to the account you connect.",
    feesPaysOutItem: "Sale money goes out to the account you connect.",
    feesPaidOutSoFar: "{amount} paid out so far",
    feesNothingWaiting: "Nothing waiting now · {account}",
    feesLandsIn: "Lands in {account}",
    feesHeldUntil: "{amount} held until {date}",
    feesReadyToPayOut: "{amount} ready to pay out",
    feesDestUser: "Your Stripe account",
    feesDestCommunity: "Community Stripe account",
    feesDestPayoutsOff: "Payouts disabled",
    feesDestNone: "No Stripe account connected yet",
    feesConnectStripe: "Connect Stripe",
    feesNextPayoutNone: "Nothing scheduled yet",
    overviewNetEarnings: "Net earnings",
    overviewGrossEarnings: "Gross earnings",
    overviewTotalViews: "Total views",
    /* The event Overview, redesigned (feat/manage-page-redesign). */
    overviewPageViews: "Page views",
    overviewFromCommunities: "from all {count} communities",
    overviewPlusGiven: "plus {count} given away",
    overviewChartTitle: "Ticket sales",
    overviewChartMeasure: "Measure",
    overviewChartTickets: "Tickets",
    overviewChartRevenue: "Revenue",
    overviewChartPeriod: "Period",
    overviewChart7: "7 days",
    overviewChart30: "30 days",
    overviewChartAll: "All",
    overviewChartPlacesTaken: "{going} of {capacity} places taken",
    overviewChartAttending: "{going} attending",
    overviewChartSoldGiven: "{sold} sold, {given} given",
    overviewChartSold: "{sold} sold",
    overviewChartLeft: "{count} left",
    overviewChartPlacesAria: "Places taken",
    overviewChartAria: "Sales day by day, split by where they were sold",
    overviewChartWeekOf: "Week of {date}",
    overviewChartBar: "{when}: {total}",
    overviewChartBarSplit: "{when}: {total} ({own} at {community}, {other} via other communities)",
    overviewChartPeak: "Busiest: {bar}",
    overviewChartNoSalesTitle: "No tickets sold yet",
    overviewChartNoSalesBody: "Each day’s sales show up here as they come in.",
    overviewChartPeriodEmptyTitle: "No sales in this period",
    overviewChartPeriodEmptyBody: "Earlier sales show under a longer period.",
    overviewChartShare: "Share the event",
    overviewChartOthers: "Other communities",
    overviewChartTicketsSold: "Tickets sold",
    overviewChartSeeCommunities: "See each community",
    // An event's chart and card count sign-ups, free and paid (Dec 2026):
    // a free event read "0 tickets sold" over the people who signed up.
    overviewSignups: "Sign-ups",
    overviewSignupsPaid: "{count} paid",
    overviewSplitLuma: "{cobuntu} on Cobuntu, {luma} on Luma",
    overviewPlusLuma: "Plus {luma} on Luma",
    overviewChartTitleSignups: "Sign-ups",
    overviewChartNoSignupsTitle: "No sign-ups yet",
    overviewChartNoSignupsBody: "Each day’s sign-ups show up here as they come in.",
    overviewChartPeriodNoSignupsTitle: "No sign-ups in this period",
    overviewChartPeriodNoSignupsBody: "Earlier sign-ups show under a longer period.",
    overviewChartSignedUpGiven: "{signups} signed up, {given} given",
    overviewChartSignedUp: "{signups} signed up",
    // The same chart on a product or a course (8 Dec 2026).
    overviewChartTitleItem: "Sales",
    overviewChartNoSalesTitleItem: "Nothing sold yet",
    overviewChartNoSalesTitleCourse: "No students yet",
    overviewChartShareProduct: "Share the product",
    overviewChartShareCourse: "Share the course",
    overviewSalesLine: "Sales",
    overviewSales: "Sales",
    overviewTrendTitleViews: "Views over time",
    overviewTrendNoEarningsYet: "Nothing has sold yet, so there is no earnings line to draw. The bars are weekly views.",
    /* The empty chart (EmptyTrend): fewer than two weeks of data to draw. */
    overviewTrendEmptyTitle: "No trend yet",
    overviewTrendEmptyBody: "Views and earnings show here after two weeks.",
    overviewNotCarriedTitle: "No community carries this yet",
    overviewNotCarriedBody: "Nobody can buy it until one does. Ask {community} to carry it, and a leader there decides.",
    overviewListItHere: "Ask {community} to carry it",
    overviewRequesting: "Asking…",
    overviewOneCommunityOnly: "An item can be carried by one community at a time. With Premium you can list it in several.",
    overviewAlsoHereTitle: "{community} doesn't carry this yet",
    overviewAlsoHereBody: "With Premium you can list it in more than one community. Ask {community} to carry it too, and a leader there decides.",
    overviewNoListingsTitle: "No community carries this yet",
    ledgerTitle: "Ledger",
    ledgerSubtitle: "Every sale, refund and payout here, as it happens.",
    ledgerSummary: "{sales} sales · {net} net after refunds",
    ledgerEmptyTitle: "Nothing has moved yet",
    ledgerEmptyBody: "Sales, refunds, payouts and disputes for this item show up here.",
    ledgerColMovement: "Movement",
    ledgerColGross: "Gross",
    ledgerColCommunity: "Community",
    ledgerColSeller: "Seller net",
    ledgerGuestBuyer: "Guest",
    ledgerKind_sale: "Sale",
    ledgerKind_refund: "Refund",
    ledgerKind_payout: "Payout",
    ledgerKind_dispute: "Dispute",
    /* Adds and free gifts (add-vs-gift.md phase 4): given away, no money. */
    ledgerKind_add: "Added",
    ledgerKind_gift: "Gift",
    ledgerFree: "No charge",
    ledgerGivenBy: "by {name}",
    ledgerGiftFor: "Gift for {name}",
    ledgerCodePercent: "{code}, {percent}% off",
    ledgerCodeAmount: "{code}, {amount} off",
    ledgerLeg_seller: "To the seller",
    ledgerLeg_commission: "Commission to the community",
    ledgerOfPayout: "of {total} · {count} from here",
    /* Fee lines + payout timing/destination. */
    ledgerFeeVat: "VAT",
    ledgerFeeStripe: "Stripe fee",
    ledgerFeeStripeAbsorbed: "Absorbed by Cobuntu",
    ledgerFeeCobuntu: "Cobuntu fee",
    ledgerFeeCommunity: "Community commission",
    ledgerScheduledFor: "fires {date}",
    ledgerPaidTo: "to {account}",
    ledgerShowBreakdown: "Fee breakdown",
    ledgerClose: "Close",
    ledgerAt: "{date} at {time}",
    ledgerBreakdownTitle: "Breakdown",
    ledgerStatus_ESCROW: "In escrow",
    ledgerStatus_ELIGIBLE: "Ready to pay out",
    ledgerStatus_PAID: "Paid out",
    ledgerStatus_HOLD: "On hold",
    ledgerStatus_COMPLETED: "Completed",
    ledgerStatus_PENDING: "Pending",
    ledgerStatus_FAILED: "Failed",
    ledgerStatus_DISPUTE_WON: "Dispute won",
    ledgerStatus_DISPUTE_LOST: "Dispute lost",
    ledgerStatus_ADDED: "Added",
    ledgerStatus_GIFTED: "Not opened yet",
    ledgerStatus_OPENED: "Opened",
    ledgerStatus_AWAITING_ACCOUNT: "Waiting for them to join",
    ledgerStatus_REVOKED: "Taken back",
    ledgerStatus_CANCELLED: "Cancelled",
    /* Summary tiles, filter bar, CSV export, and the no-matches empty state. */
    ledgerTileEarned: "Net earned",
    ledgerTileEscrow: "In escrow",
    ledgerTilePaidOut: "Paid out",
    ledgerExportCsv: "Export",
    ledgerFilterAll: "All",
    ledgerRangeAll: "All time",
    ledgerRange7: "Last 7 days",
    ledgerRange30: "Last 30 days",
    ledgerRange90: "Last 90 days",
    ledgerSearchPlaceholder: "Search by buyer or reason",
    ledgerMovementCount: "{count} movements",
    ledgerNoMatchesTitle: "No movements match",
    ledgerNoMatchesBody: "Try a different filter or search term.",
    /* The sale drawer's payout timeline. */
    ledgerPayoutTimeline: "Payout timeline",
    ledgerSaleCompleted: "Sale completed",
    ledgerEscrowEnded: "Escrow ended",
    ledgerEscrowEnds: "Escrow ends",
    ledgerAtTime: "at {time}",
    ledgerReleasingNow: "now",
    ledgerReleasingToday: "today",
    ledgerReleasingTomorrow: "tomorrow",
    ledgerInNDays: "in {count} days",
    ledgerEligibleAtPurchase: "Eligible at purchase",
    ledgerHoldAfterPurchase: "{days}-day hold after purchase",
    ledgerPaidOut: "Paid out",
    ledgerPayoutScheduled: "Payout",
    ledgerNextPayoutCycle: "next payout cycle",
    ledgerPayoutNotYetScheduled: "Next payout (not yet scheduled)",
    ledgerAfterEscrowEnds: "After escrow ends",
    /* Invoice/credit-note links in the sale/refund drawer. */
    ledgerDocumentsTitle: "Documents",
    ledgerViewInvoice: "View invoice",
    ledgerViewCreditNote: "View credit note",
    /* Host-initiated refund in the sale drawer. */
    ledgerRefundAction: "Refund",
    ledgerRefundReasonLabel: "Reason for the refund",
    ledgerRefundReasonPlaceholder: "Why is this being refunded?",
    ledgerRefundCancel: "Cancel",
    ledgerRefundConfirm: "Confirm refund",
    ledgerRefundSubmitting: "Refunding…",
    ledgerRefundSuccess: "Refunded. The buyer has been notified.",
    ledgerRefundGenericError: "Couldn't process this refund. Try again in a moment.",
    overviewTrendTitle: "Earnings and views",
    overviewTrendWeeks: "last {count} weeks",
    overviewTrendEarnings: "Your earnings",
    overviewTrendAria: "Weekly earnings and views over {weeks} weeks, most recently {latest}.",
    overviewCommission: "{rate}% commission",
    overviewApprovedOn: "agreed {date}",
    overviewRequestedOn: "asked {date}",
    overviewManageListing: "Manage listing",

    /* The state that matters most: it exists, and nobody can buy it. */
    overviewNotSellableProduct: "Nobody can buy this yet",
    overviewNotSellableEvent: "Nobody can get a ticket yet",
    overviewNoListingsBody: "No community lists it yet, so there is no page a buyer can reach and no way to pay for it.",
    overviewNoActiveListingBody: "Every community carrying it has sales paused or is still reviewing it, so there is nowhere to buy it right now.",
    /* Said instead of the line above when we know the event was never published.
       Both states are stored as an off-the-shelf listing, and the general
       wording sends a host who has simply not pressed Publish to wait on a
       community that is not doing anything. */
    overviewNotPublishedBody: "It has not been published yet, so there is nowhere to buy it. Publishing puts it in front of buyers in every community carrying it.",
    overviewNoListingsHere: "No community carries this yet. Once one does, its sales and views appear here.",
    overviewSellItMyself: "Sell it myself",

    overviewStatus_ACTIVE: "Live",
    overviewStatus_PENDING: "In review",
    /* The same word as statePaused above: one act, one word ("Paused",
       never "off the shelf", which says nothing about what happened). */
    overviewStatus_PAUSED: "Paused",
    overviewStatus_CANCELLED: "Closed",
    overviewStatus_REVOKED: "Ended",
    overviewListingState_PENDING: "Waiting on the community. Nothing can be bought here until they approve it.",
    overviewListingState_PAUSED: "You paused sales here. Resume sales to start selling again.",
    overviewListingState_CANCELLED: "This community is no longer carrying it.",
    overviewListingState_REVOKED: "This community ended the listing.",
    overviewYouKeep: "You keep",
    overviewOwnerKeeps: "The owner keeps",
    overviewCommunityKeeps: "The community keeps",
    overviewYourCommunityEarned: "Your community earned",
    overviewHeroSub: "of {amount} taken, after fees",
    overviewHeroSubCommunity: "from {count} sales through your listing",
    overviewRange4: "4 weeks",
    overviewRange11: "11 weeks",
    overviewRangeAll: "All time",
    overviewNextStep: "Next step",
    overviewPublishNow: "Publish to a community",
    overviewStudents: "Students",
    overviewConverts: "Converts",
    overviewColYouKeep: "You keep",
    overviewColShare: "Share",
    overviewSortBy: "Sort by",
    overviewSortSold: "Sold",
    overviewSortViews: "Views",
    overviewSortConverts: "Converts",
    overviewSortKeep: "You keep",
    overviewAllCommunities: "All communities",
    overviewCommunitiesCount: "{count} communities",
    overviewOthers: "Others ({count})",
    overviewShowAll: "Show all {count} communities",
    overviewShowFewer: "Show fewer",
    overviewByCommunityTitle: "Sold per week, by community",
    overviewOtherCommunities: "{count} others",
    overviewNoFigures: "No figures while it is not live",
    overviewMoneyTitle: "Where the money goes",
    overviewSearchCommunities: "Search communities",
    overviewNoCommunityMatch: "No community matches",
};

/**
 * Interpolates `{name}` placeholders, which is the subset of next-intl's
 * syntax this panel actually uses. Anything unknown returns the key rather
 * than an empty string: a missing label should look wrong in review, not
 * vanish silently in production.
 */
export function defaultTranslate(key: string, vars?: Record<string, unknown>): string {
    const raw = LISTING_DETAIL_COPY[key];
    if (raw === undefined) return key;
    if (!vars) return raw;
    return raw.replace(/\{(\w+)\}/g, (_m, name) => String(vars[name] ?? `{${name}}`));
}
