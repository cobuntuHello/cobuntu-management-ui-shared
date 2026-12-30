import * as React from "react";
import { ActionModalShell } from "../ui/ActionModalShell";
import { searchPeople, minQueryLength } from "../lib/searchPeople";
import type { PersonSearchResult } from "../lib/searchPeople";
import { useSharedRoutes } from "../lib/sharedRoutes";
import { useMoney } from "./money";
import { useSharedT } from "../i18n";
import { Megaphone } from "lucide-react";

/**
 * Invite one person to promote this artifact.
 *
 * ── Why not PersonPickerModal ───────────────────────────────────────────────
 *
 * That component is a multi-step flow built around choosing PEOPLE and then
 * confirming a message, with an optional tier step for surfaces that consume
 * capacity. A referral invite needs one person and one RATE, and bolting a
 * rate step onto a shared multi-step picker is surgery on a component five
 * other surfaces depend on. This reuses the same search primitive and modal
 * shell instead, and stays a single screen.
 *
 * ── The rate is typed, every time ───────────────────────────────────────────
 *
 * No inherited default, per the founder's decision: a prefilled rate gets
 * accepted without being read, and it costs the owner on every sale. The field
 * starts empty and the modal cannot be submitted until it is filled.
 *
 * ── It says what the rate is worth in money ─────────────────────────────────
 *
 * An owner decides in euros, not percentages. Given the artifact's price, a
 * split shows what the rate they have typed is worth: what the affiliate gets,
 * what the seller keeps before fees, and that the buyer pays the same price,
 * because "10%" and "€2.20 of every €22.00 ticket" are not equally easy to
 * judge. The figures count to each new value (money changes animate), so an
 * owner nudging the rate sees the split move. 10/15/20 quick picks fill the
 * box; none is picked to start with.
 *
 * ── It warns BEFORE inviting, not after ─────────────────────────────────────
 *
 * Where the chosen person has no payout account the invite still goes out, but
 * the owner is told here that the link will be inert until they connect. The
 * alternative is an owner who assigns a link, tells someone to start sharing,
 * and discovers days later that nothing was ever tracked.
 */
export function InviteReferrerModal({
    isOpen,
    onClose,
    apiBaseUrl,
    authHeaders,
    communityTag,
    currentUserId,
    excludeUserIds = [],
    unit,
    priceCents,
    currency = "EUR",
    sellerName,
    onInvite,
}: {
    isOpen: boolean;
    onClose: () => void;
    apiBaseUrl: string;
    authHeaders: () => Record<string, string>;
    communityTag: string | null;
    /** The artifact's seller, so they cannot be invited to refer their own item. */
    currentUserId?: string | null;
    /** People who already hold a link here. */
    excludeUserIds?: string[];
    /** "tickets", "purchases", "enrolments". */
    unit: string;
    /** The artifact's own price, for the money hint. Null hides the hint. */
    priceCents?: number | null;
    currency?: string;
    /**
     * Who keeps the rest of the sale, named in the split ("Impact Hub Porto
     * keeps"): the owning community for a community's own item, the host for a
     * personal one. Absent reads "You keep".
     */
    sellerName?: string | null;
    /** Performs the write. Throw an Error to surface its message. */
    onInvite: (input: { ownerUserId: string; commissionPct: number; label: string | null }) => Promise<void>;
}) {
    const [query, setQuery] = React.useState("");
    const [results, setResults] = React.useState<PersonSearchResult[]>([]);
    const [person, setPerson] = React.useState<PersonSearchResult | null>(null);
    const [pct, setPct] = React.useState("");
    const [label, setLabel] = React.useState("");
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState<string | null>(null);
    // Every word through the host's translations (shared.managementUi.referrals);
    // a host that mounts no copy provider gets the package's English.
    const t = useSharedT("shared.managementUi.referrals");
    const money = useMoney(currency);

    // Reset on open, so a second invite does not inherit the first's answers.
    React.useEffect(() => {
        if (isOpen) {
            setQuery(""); setResults([]); setPerson(null);
            setPct(""); setLabel(""); setError(null);
        }
    }, [isOpen]);

    /*
     * The debounce must not depend on identity-unstable props.
     *
     * `authHeaders` is a function and `excludeUserIds` an array, and a host
     * writing either inline -- which is the normal way to call this -- creates
     * a new reference on every render. With those in the dependency array the
     * effect re-ran each render, cleared its own 220ms timer before it could
     * fire, and the search NEVER ran. A test caught it; in the app it would
     * have looked like a search box that simply returns nothing.
     *
     * So: the callback and the list are read through a ref, and the effect
     * keys on the values that should actually retrigger a search.
     */
    const latest = React.useRef({ authHeaders, excludeUserIds, currentUserId });
    latest.current = { authHeaders, excludeUserIds, currentUserId };
    const excludeKey = excludeUserIds.join(",");

    // The host app's URLs (lib/sharedRoutes.ts), or null for the app's own.
    const routes = useSharedRoutes();

    React.useEffect(() => {
        if (!isOpen || person) return;
        const controller = new AbortController();
        const t = setTimeout(async () => {
            const { authHeaders: h, excludeUserIds: ex, currentUserId: me } = latest.current;
            const found = await searchPeople({
                apiBaseUrl, communityTag, query,
                excludeUserIds: [...ex, ...(me ? [me] : [])],
                currentUserId: me, headers: h(), signal: controller.signal, routes,
            });
            setResults(found);
        }, 220);
        return () => { clearTimeout(t); controller.abort(); };
    }, [isOpen, person, query, apiBaseUrl, communityTag, excludeKey, routes]);

    const pctNumber = Number(pct);
    const pctValid = pct !== "" && Number.isFinite(pctNumber) && pctNumber > 0 && pctNumber < 100;
    const canSubmit = !!person && pctValid && !busy;

    const submit = async () => {
        if (!canSubmit || !person) return;
        setBusy(true);
        setError(null);
        try {
            await onInvite({
                ownerUserId: person.id,
                // Stored as a fraction, which is how the backend keeps it.
                commissionPct: pctNumber / 100,
                label: label.trim() || null,
            });
            onClose();
        } catch (e: any) {
            setError(e?.message || t("inviteFailed"));
        } finally {
            setBusy(false);
        }
    };

    /*
     * The split, in money, on the item's real price: what the affiliate gets,
     * what the seller keeps (before fees, which this window cannot know), and
     * that the buyer pays the same. Only once a valid rate is typed.
     */
    const price = priceCents != null && priceCents > 0 ? priceCents : null;
    const cutCents = price != null && pctValid ? Math.round(price * (pctNumber / 100)) : null;
    const shownCut = useTweenedCents(cutCents) ?? 0;
    const shownKeep = useTweenedCents(price != null && cutCents != null ? price - cutCents : null) ?? 0;
    const personName = person ? (person.name || person.usertag || null) : null;

    const ink = "var(--text-color, #18181b)";
    const muted = "color-mix(in srgb, var(--text-color, #18181b) 58%, transparent)";
    const soft = "color-mix(in srgb, var(--text-color, #18181b) 7%, transparent)";
    const label12 = "mb-1.5 block text-[12px] font-semibold";
    const field = "flex items-center justify-between gap-2 rounded-xl px-3.5 py-2.5";
    const priceShown = price != null ? money(price) : null;

    return (
        <ActionModalShell
          icon={<Megaphone />}
            title={t("inviteTitle")}
            subtitle={t("inviteSubtitle")}
            isOpen={isOpen}
            onClose={onClose}
            footer={
                <div className="flex w-full gap-2">
                    <button type="button" data-variant="quiet" onClick={onClose} disabled={busy}
                        className="h-10 flex-1 cursor-pointer rounded-[var(--button-radius,12px)] text-[13.5px] font-semibold"
                        style={{ background: "color-mix(in srgb, var(--text-color, #18181b) 10%, transparent)", color: ink }}>
                        {t("cancel")}
                    </button>
                    <button type="button" data-variant="primary" onClick={() => void submit()} disabled={!canSubmit}
                        className="h-10 flex-[2] cursor-pointer rounded-[var(--button-radius,12px)] text-[13.5px] font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                        style={{ background: "var(--brand-color, #18181b)" }}>
                        {busy ? t("inviting") : t("sendInvite")}
                    </button>
                </div>
            }
        >
            {/* ActionModalShell leaves the body's padding to its content. */}
            <div className="space-y-4 px-5 py-4 sm:px-6">
                <div>
                    <span className={label12} style={{ color: muted }}>{t("person")}</span>
                    {person ? (
                        <div className={field} style={{ background: soft }}>
                            <span className="text-[13.5px] font-semibold" style={{ color: ink }}>
                                {person.name || person.usertag || t("thisPerson")}
                                {person.usertag && person.name ? <span className="ml-1.5 font-normal" style={{ color: muted }}>@{person.usertag}</span> : null}
                            </span>
                            <button type="button" data-variant="quiet" className="-my-2 min-h-[44px] cursor-pointer px-2 text-[12.5px] font-semibold" style={{ color: ink }}
                                    onClick={() => { setPerson(null); setQuery(""); }}>
                                {t("change")}
                            </button>
                        </div>
                    ) : (
                        <>
                            <input
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder={t("searchPlaceholder")}
                                autoComplete="off"
                                aria-label={t("person")}
                                className="w-full rounded-xl px-3.5 py-2.5 text-[13.5px] outline-none"
                                style={{ background: soft, color: ink }}
                            />
                            {query.trim().length >= minQueryLength(communityTag) ? (
                                <ul data-emui="card" className="mt-1.5 overflow-hidden rounded-xl border" style={{ borderColor: "color-mix(in srgb, var(--text-color, #18181b) 10%, transparent)" }}>
                                    {results.length === 0 ? (
                                        <li className="px-3.5 py-2.5 text-[13px]" style={{ color: muted }}>{t("nobodyFound")}</li>
                                    ) : results.map((r) => (
                                        <li key={r.id}>
                                            <button type="button" data-variant="quiet" onClick={() => setPerson(r)}
                                                className="flex w-full cursor-pointer items-center gap-2 px-3.5 py-2.5 text-left text-[13.5px] hover:bg-[color-mix(in_srgb,var(--text-color,#18181b)_5%,transparent)]"
                                                style={{ color: ink }}>
                                                {r.name || r.usertag || r.id}
                                                {r.usertag && r.name ? <span style={{ color: muted }}>@{r.usertag}</span> : null}
                                            </button>
                                        </li>
                                    ))}
                                </ul>
                            ) : null}
                        </>
                    )}
                </div>

                <div>
                    <label htmlFor="mui-referral-pct" className={label12} style={{ color: muted }}>{t("theirShare")}</label>
                    <div className="flex flex-wrap items-stretch gap-2">
                        {/* A text box, no spinner (same as the discount amount box). */}
                        <div className={`${field} min-w-[150px] flex-1`} style={{ background: soft }}>
                            <input
                                id="mui-referral-pct"
                                value={pct}
                                onChange={(e) => setPct(e.target.value.replace(/[^0-9.]/g, ""))}
                                inputMode="decimal"
                                placeholder="10"
                                aria-describedby="mui-referral-pct-hint"
                                className="min-w-0 flex-1 bg-transparent text-[13.5px] tabular-nums outline-none"
                                style={{ color: ink }}
                            />
                            <span aria-hidden="true" className="text-[12.5px]" style={{ color: muted }}>{t("pctOfEach", { unit })}</span>
                        </div>
                        {/*
                          * Quick picks fill the box; nothing is picked to start
                          * with. The founder's rule stands: no inherited
                          * default, the owner chooses every time.
                          */}
                        {QUICK_PCTS.map((q) => {
                            const on = pct === String(q);
                            return (
                                <button key={q} type="button" data-variant="quiet" aria-pressed={on} onClick={() => setPct(String(q))}
                                    className="min-h-[44px] min-w-[58px] cursor-pointer rounded-xl px-3 text-[13px] font-semibold tabular-nums"
                                    style={on ? { background: ink, color: "var(--bg-color, #fff)" } : { background: soft, color: ink }}>
                                    {q}%
                                </button>
                            );
                        })}
                    </div>
                    <p id="mui-referral-pct-hint" className="mt-1.5 text-[12px]" style={{ color: muted }}>
                        {t("shareHint")}
                    </p>
                    {price != null && cutCents != null ? (
                        <div data-testid="referral-split" data-emui="card" className="mt-3 space-y-2 rounded-xl px-3.5 py-3" style={{ background: soft }}>
                            <p className="text-[12px]" style={{ color: muted }}>{t("splitOn", { unit, price: money(price) })}</p>
                            <p className="flex items-baseline justify-between gap-3">
                                <span className="text-[13.5px]" style={{ color: ink }}>
                                    {personName ? t("splitGets", { name: personName }) : t("splitTheyGet")}
                                </span>
                                <span className="text-[20px] font-semibold tabular-nums" style={{ color: "var(--brand-color, #18181b)" }} data-testid="referral-split-cut">
                                    {money(shownCut)}
                                </span>
                            </p>
                            <p className="flex items-baseline justify-between gap-3 border-t pt-2" style={{ borderColor: "color-mix(in srgb, var(--text-color, #18181b) 9%, transparent)" }}>
                                <span className="text-[12.5px]" style={{ color: muted }}>
                                    {sellerName ? t("splitKeeps", { seller: sellerName }) : t("splitYouKeep")}
                                </span>
                                <span className="text-[13.5px] font-semibold tabular-nums" style={{ color: ink }}>
                                    {money(shownKeep)}{" "}
                                    <span className="text-[11.5px] font-normal" style={{ color: muted }}>{t("beforeFees")}</span>
                                </span>
                            </p>
                            <p className="flex items-baseline justify-between gap-3">
                                <span className="text-[12.5px]" style={{ color: muted }}>{t("splitBuyerPays")}</span>
                                <span className="text-[13.5px] font-semibold tabular-nums" style={{ color: ink }}>
                                    {priceShown}{" "}
                                    <span className="text-[11.5px] font-normal" style={{ color: muted }}>{t("samePrice")}</span>
                                </span>
                            </p>
                        </div>
                    ) : null}
                </div>

                <div>
                    <label htmlFor="mui-referral-label" className={label12} style={{ color: muted }}>{t("labelOptional")}</label>
                    <input id="mui-referral-label" value={label} onChange={(e) => setLabel(e.target.value)}
                        placeholder={t("labelPlaceholder")}
                        className="w-full rounded-xl px-3.5 py-2.5 text-[13.5px] outline-none"
                        style={{ background: soft, color: ink }} />
                    <p className="mt-1.5 text-[12px]" style={{ color: muted }}>{t("onlyYou")}</p>
                </div>

                {/* Stated as a condition: the API decides the person's payout status. */}
                <p className="rounded-xl px-3 py-2.5 text-[12px]" style={{ background: soft, color: muted }}>
                    {t("payoutNote")}
                </p>

                {error ? <p role="alert" className="text-[12.5px]" style={{ color: "var(--mg-danger,#b42318)" }}>{error}</p> : null}
            </div>
        </ActionModalShell>
    );
}

/** One tap for the common rates. Never pre-selected. */
const QUICK_PCTS = [10, 15, 20];

/**
 * A money figure that counts to its new value instead of jumping (house rule:
 * money changes always animate), so an owner nudging the rate SEES the split
 * move. The first value shows at once: nothing to animate from. Reduced
 * motion, or no requestAnimationFrame, jumps straight there.
 */
function useTweenedCents(target: number | null, ms = 280): number | null {
    const [shown, setShown] = React.useState<number | null>(target);
    const from = React.useRef<number | null>(target);
    React.useEffect(() => {
        const start = from.current;
        if (start === target) return;
        const reduce = typeof window === "undefined"
            || typeof window.requestAnimationFrame !== "function"
            || window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        // Appearing or disappearing is not a change of amount: no count-up from 0.
        if (start == null || target == null || reduce) { from.current = target; setShown(target); return; }
        let raf = 0;
        const t0 = performance.now();
        const step = (now: number) => {
            const k = Math.min(1, (now - t0) / ms);
            const eased = 1 - Math.pow(1 - k, 3);
            const v = Math.round(start + (target - start) * eased);
            from.current = v;
            setShown(v);
            if (k < 1) raf = window.requestAnimationFrame(step);
        };
        raf = window.requestAnimationFrame(step);
        return () => window.cancelAnimationFrame(raf);
    }, [target, ms]);
    // The first render after appearing reads the target directly, so the split
    // never flashes the previous amount (or nothing) for a frame.
    return from.current == null ? target : shown;
}
