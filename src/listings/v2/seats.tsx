"use client";

/**
 * ONE LISTING PAGE, THREE SEATS (the listing canvas, page "admin", boards 17a
 * to 17g and 15c, 7 Dec 2026; cobuntu-backend-monorepo
 * docs/features/listing-page-merged.md, "Three seats").
 *
 * The merged page is read from three seats:
 *   - the requester, a person (their own item, in the community app);
 *   - the requester, a community (its own event carried by another
 *     community, in its own admin);
 *   - the reviewer (the carrying community, in its admin or in the side panel
 *     beside the listing's chat).
 *
 * The parts here are the ones the three seats share or the reviewer adds:
 *
 *   PricePicker     one full-width card ABOVE the packages: every price of the
 *                   item, and what this seat keeps on the one picked. The table
 *                   and the split below follow it, so it sits right above them
 *                   ("you notice the table change as you pick").
 *   ChatCard        the listing's chat, a card near the end of the page. The
 *                   footer no longer carries it: it was "too cluttered".
 *   DangerZone      Pause and Withdraw (or Remove) are dangerous, so they live
 *                   in a warning section of their own, under the chat.
 *   ReviewTermsAsk  the reviewer's answer to new terms: Accept, Reject, Offer
 *                   another package, or Set a commission (a special deal for
 *                   this listing only, outside the packages). The last two go
 *                   back to the requester, who approves them first.
 *   SpecialDeal     the same commission, offered without being asked.
 *   SellsOn         a community requester's event sells on its own page too.
 *
 * The reviewer never pays: its Submit is always a check, never the card.
 */
import { useEffect, useRef, useState } from "react";
import type { Say } from "./copy";
import { money, percent } from "./format";
import { AddonMark, CommunityLogo, MICON } from "./merged";
import type { AddonCard } from "./addons";
import { Icon } from "./ui";

const WARN = "M12 3.5L2.5 20h19zM12 10v4.5M12 17.5v.01";
const TRASH = "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3";
const PCT = "M19 5L5 19M7 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM17 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z";
const PLAY = "M8 5.5v13l11-6.5z";
const GEAR = "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z";
export const SICON = { warn: WARN, trash: TRASH, pct: PCT, play: PLAY, gear: GEAR };

// ─────────────────────────────────────────────────────────────────────────────
// The price picker
// ─────────────────────────────────────────────────────────────────────────────

export interface PickPrice {
    label: string;
    /** Before VAT, minor units. */
    gross: number;
    vat: number;
    free: boolean;
    /** What this seat keeps (or earns) on it; null when there is nothing to split. */
    keep: number | null;
}

/**
 * Every price of the item in one full-width dropdown. Drawn only with two or
 * more prices: with one there is nothing to pick.
 */
export function PricePicker({ say, title, sub, keepLabel, prices, picked, onPick, cur, unit }: {
    say: Say; title: string; sub: string; keepLabel: string;
    prices: PickPrice[]; picked: number; onPick: (i: number) => void; cur: string; unit: string;
}) {
    const [open, setOpen] = useState(false);
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        if (!open) return;
        const away = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
        const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
        document.addEventListener("mousedown", away);
        document.addEventListener("keydown", esc);
        return () => { document.removeEventListener("mousedown", away); document.removeEventListener("keydown", esc); };
    }, [open]);
    if (prices.length < 2) return null;
    const p = prices[picked] ?? prices[0];
    const line = (x: PickPrice) => x.free ? money(0, cur)
        : x.vat > 0 ? say("ppWithVat", { amount: money(x.gross, cur), total: money(x.gross + x.vat, cur), unit }) : money(x.gross, cur);
    return (
        <div className="cbtm-pp" ref={ref}>
            <span className="cbtm-pp-t"><span className="cbtm-kicker">{title}</span><small>{sub}</small></span>
            <span className="cbtm-pp-w">
                <button type="button" className="cbtm-pp-b" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((o) => !o)}
                    aria-label={say("ppAria", { name: p.label })}>
                    <span className="cbtm-pp-ic" aria-hidden="true"><Icon d={MICON.ticket} size={20} /></span>
                    <span className="cbtm-pp-n"><b>{p.label}</b><small>{line(p)}</small></span>
                    <span className="cbtm-pp-k"><small>{keepLabel}</small><b>{p.keep == null ? say("earnNothingToSplit") : say("mcPerUnit", { amount: money(p.keep, cur), unit })}</b></span>
                    <span className="cbtm-pp-c" aria-hidden="true"><Icon d={open ? MICON.up : "M6 9l6 6 6-6"} size={18} stroke={2.2} /></span>
                </button>
                {open && (
                    <span className="cbtm-pp-m" role="listbox" aria-label={title}>
                        {prices.map((x, i) => (
                            <button key={i} type="button" role="option" aria-selected={i === picked} onClick={() => { onPick(i); setOpen(false); }}>
                                <span><b>{x.label}</b><small>{line(x)}</small></span>
                                <span className="cbtm-pp-mk"><small>{keepLabel}</small><b>{x.keep == null ? say("earnNothingToSplit") : money(x.keep, cur)}</b></span>
                                {i === picked && <Icon d={MICON.check} size={16} stroke={2.4} />}
                            </button>
                        ))}
                    </span>
                )}
            </span>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// The chat, and the way out
// ─────────────────────────────────────────────────────────────────────────────

/** The listing's chat as a card (it left the footer). Absent when chat is off (TEJÁ). */
export function ChatCard({ say, who, icon, onChat }: { say: Say; who: string; icon?: string | null; onChat: () => void }) {
    return (
        <div className="cbtm-cc">
            <CommunityLogo name={who} icon={icon} size={44} />
            <span><b>{say("ccTitle", { who })}</b><small>{say("ccSub")}</small></span>
            <button type="button" className="cbtl-hbtn" onClick={onChat}><Icon d={MICON.plane} size={16} stroke={2} />{say("ccChat")}</button>
        </div>
    );
}

export interface DangerMove { id: string; title: string; body: string; button: string; danger?: boolean; onClick: () => void }

/** Pause, resume, withdraw or remove: each stops sales, so they sit in a warning section. */
export function DangerZone({ say, sub, moves }: { say: Say; sub: string; moves: DangerMove[] }) {
    if (moves.length === 0) return null;
    return (
        <section className="cbtm-dz" aria-label={say("mtAwayTitle")}>
            <header className="cbtm-dz-h">
                <span className="cbtm-dz-ic" aria-hidden="true"><Icon d={WARN} size={20} stroke={2} /></span>
                <span><b>{say("mtAwayTitle")}</b><small>{sub}</small></span>
            </header>
            {moves.map((m) => (
                <div key={m.id} className="cbtm-dz-r" data-danger={m.danger ? "" : undefined}>
                    <span className="cbtm-dz-ri" aria-hidden="true"><Icon d={m.id === "resume" ? PLAY : m.danger ? TRASH : MICON.pause} size={18} stroke={2} /></span>
                    <span><b>{m.title}</b><small>{m.body}</small></span>
                    <button type="button" className="cbtl-hbtn" data-danger={m.danger ? "" : undefined} onClick={m.onClick}>{m.button}</button>
                </div>
            ))}
        </section>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// The reviewer's answer to new terms
// ─────────────────────────────────────────────────────────────────────────────

export type ReviewAnswer =
    | { kind: "yes" }
    | { kind: "no" }
    | { kind: "package"; packageId: string | null }
    | { kind: "rate"; rate: number | null };

/** Is this answer complete enough to send? */
export function answerReady(a: ReviewAnswer | null | undefined): boolean {
    if (!a) return false;
    if (a.kind === "package") return !!a.packageId;
    if (a.kind === "rate") return a.rate != null && a.rate >= 0 && a.rate <= 100;
    return true;
}

/**
 * New terms the requester asked for. Accept and Reject answer them; Offer
 * another package and Set a commission answer with new terms of the
 * reviewer's own (the backend supersedes the ask, and the requester approves
 * them). Offer another package shows only when the reviewer has another
 * package to offer.
 */
export function ReviewTermsAsk({ say, nowName, nowRate, nowCut, askName, askRate, askCut, packages, value, onPick, rateEarns, who, compact }: {
    say: Say; nowName: string; nowRate: string; nowCut: string; askName: string; askRate: string; askCut: string;
    /** The reviewer's other packages (neither today's nor the one asked for). */
    packages: Array<{ id: string; name: string; rate: number }>;
    value: ReviewAnswer | null; onPick: (a: ReviewAnswer) => void;
    /** What the reviewer earns a unit at a typed rate, worked out by the page; null while it works it out. */
    rateEarns: string | null;
    /** The requester's name. */
    who: string;
    /** The side panel: one column of choices. */
    compact?: boolean;
}) {
    const [draft, setDraft] = useState<string>(value?.kind === "rate" && value.rate != null ? String(value.rate) : "");
    const choices: Array<{ kind: ReviewAnswer["kind"]; label: string }> = [
        { kind: "yes", label: say("mcAccept", { name: askName }) },
        { kind: "no", label: say("mrReject", { name: nowName }) },
        ...(packages.length > 0 ? [{ kind: "package" as const, label: say("mrOffer") }] : []),
        { kind: "rate", label: say("mrSetRate") },
    ];
    const pick = (kind: ReviewAnswer["kind"]) => {
        if (kind === "yes" || kind === "no") onPick({ kind });
        else if (kind === "package") onPick({ kind, packageId: packages.length === 1 ? packages[0].id : (value?.kind === "package" ? value.packageId : null) });
        else onPick({ kind, rate: draft === "" ? null : Number(draft) });
    };
    return (
        <div className="cbtm-rq" data-review="">
            <span className="cbtm-kicker">{say("mcNewTerms")}</span>
            <b className="cbtm-rq-title">{say("mcInstead", { ask: askName, now: nowName })}</b>
            <span className="cbtm-rq-cmp">
                <span><small>{say("mcNow", { name: nowName })}</small><b>{nowRate}</b><small>{nowCut}</small></span>
                <Icon d={MICON.send} size={15} />
                <span><small>{askName}</small><b>{askRate}</b><small>{askCut}</small></span>
            </span>
            <span className="cbtm-ch" data-four={compact ? undefined : ""} data-col={compact ? "" : undefined} role="radiogroup" aria-label={say("mcYourAnswer")}>
                {choices.map((c) => (
                    <button key={c.kind} type="button" role="radio" aria-checked={value?.kind === c.kind} className="cbtm-ch-b" onClick={() => pick(c.kind)}>
                        {value?.kind === c.kind && <Icon d={MICON.check} size={15} stroke={2.4} />}{c.label}
                    </button>
                ))}
            </span>
            {value?.kind === "package" && (
                <span className="cbtm-rq-more">
                    <small>{say("mrPickPackage")}</small>
                    <span className="cbtm-rq-pk" role="radiogroup" aria-label={say("mrPickPackage")}>
                        {packages.map((p) => (
                            <button key={p.id} type="button" role="radio" aria-checked={value.packageId === p.id} className="cbtm-ch-b" onClick={() => onPick({ kind: "package", packageId: p.id })}>
                                {value.packageId === p.id && <Icon d={MICON.check} size={15} stroke={2.4} />}{p.name}<small>{percent(p.rate)}</small>
                            </button>
                        ))}
                    </span>
                    <p>{say("mrOfferNote", { who })}</p>
                </span>
            )}
            {value?.kind === "rate" && (
                <span className="cbtm-rq-more">
                    <span className="cbtm-rq-rate">
                        <label className="cbtm-pin">
                            <input type="number" inputMode="decimal" min={0} max={100} step={0.5} value={draft} aria-label={say("mrRateLabel")}
                                onChange={(e) => { setDraft(e.target.value); onPick({ kind: "rate", rate: e.target.value === "" ? null : Number(e.target.value) }); }} />
                            <i>%</i>
                        </label>
                        <span><b>{rateEarns ?? ""}</b><small>{say("mrRateLabel")}</small></span>
                    </span>
                    <p>{say("mrRateNote", { who })}</p>
                </span>
            )}
        </div>
    );
}

/** The same commission, offered without being asked (under the reviewer's package table). */
export function SpecialDeal({ say, who, onSet }: { say: Say; who: string; onSet: () => void }) {
    return (
        <div className="cbtm-sd">
            <span className="cbtm-sd-ic" aria-hidden="true"><Icon d={PCT} size={18} stroke={2} /></span>
            <span><b>{say("sdTitle")}</b><small>{say("sdBody", { who })}</small></span>
            <button type="button" className="cbtl-hbtn" onClick={onSet}>{say("mrSetRate")}</button>
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// The reviewer's empty sections (board 17g)
// ─────────────────────────────────────────────────────────────────────────────

/** No packages, from the reviewer's seat: a commission for this listing, or packages for everyone. */
export function ReviewPackagesEmpty({ say, body, onSetRate, settingsHref }: { say: Say; body: string; onSetRate?: () => void; settingsHref?: string }) {
    return (
        <div className="cbtm-empty" data-what="packages">
            <span className="cbtm-empty-ghosts" aria-hidden="true"><i /><i /><i /></span>
            <span className="cbtm-empty-badge" aria-hidden="true"><Icon d={PCT} size={20} /></span>
            <b>{say("mrPkgEmptyTitle")}</b>
            <p>{body}</p>
            {(onSetRate || settingsHref) && (
                <span className="cbtm-empty-acts">
                    {onSetRate && <button type="button" className="cbtl-hbtn" onClick={onSetRate}>{say("mrSetRate")}</button>}
                    {settingsHref && <a className="cbtl-hbtn" href={settingsHref}><Icon d={GEAR} size={15} />{say("mrPkgEmptyCta")}</a>}
                </span>
            )}
        </div>
    );
}

/** No add-ons, from the reviewer's seat: they are made in Settings. */
export function ReviewAddonsEmpty({ say, community, settingsHref }: { say: Say; community: string; settingsHref?: string }) {
    return (
        <div className="cbtm-empty" data-what="addons">
            <span className="cbtm-empty-cards" aria-hidden="true"><i /><i /><i /></span>
            <span className="cbtm-empty-badge" aria-hidden="true"><Icon d={MICON.gift} size={20} /></span>
            <b>{say("mrAoEmptyTitle")}</b>
            <p>{say("mrAoEmptyBody", { community })}</p>
            {settingsHref && <span className="cbtm-empty-acts"><a className="cbtl-hbtn" href={settingsHref}><Icon d={GEAR} size={15} />{say("mrAoEmptyCta")}</a></span>}
        </div>
    );
}

/** What the reviewer offers, read-only: each add-on and where it stands on this listing. */
export function ReviewAddonRows({ say, cards, cur, settingsHref }: { say: Say; cards: AddonCard[]; cur: string; settingsHref?: string }) {
    const state = (c: AddonCard) => c.state === "requested" ? say("mrAoAsked") : c.state === "booked" ? say("maBooked")
        : c.state === "due" ? say("msUnpaid") : c.state === "included" ? say("maIncludedPrice") : say("mrAoNotAsked");
    return (
        <div className="cbtm-ro">
            <span className="cbtm-ao-k"><span className="cbtm-kicker">{say("mrAoOffers")}</span>{settingsHref && <a href={settingsHref} className="cbtm-link">{say("mrAoSettings")}</a>}</span>
            {cards.map((c) => (
                <span key={c.addonId} className="cbtm-ro-r" data-state={c.state}>
                    <AddonMark card={c} size={34} />
                    <span><b>{c.name}</b><small>{state(c)}</small></span>
                    <b className="cbtm-ro-amt">{c.state === "included" ? say("maIncludedPrice") : money(c.priceCents ?? 0, cur)}</b>
                </span>
            ))}
        </div>
    );
}

// ─────────────────────────────────────────────────────────────────────────────
// A community requester: where its event sells (board 17d)
// ─────────────────────────────────────────────────────────────────────────────

export interface SellsOnRow { key: string; name: string; icon?: string | null; note: string; sold: number }

export function SellsOn({ say, rows }: { say: Say; rows: SellsOnRow[] }) {
    if (rows.length < 2) return null;
    return (
        <div className="cbtm-ws" role="list" aria-label={say("moWhereSells")}>
            {rows.map((r) => (
                <span key={r.key} className="cbtm-ws-r" role="listitem">
                    <CommunityLogo name={r.name} icon={r.icon} size={38} />
                    <span><b>{r.name}</b><small>{r.note}</small></span>
                    <span className="cbtm-ws-n"><b>{r.sold}</b><small>{say("moSold")}</small></span>
                </span>
            ))}
        </div>
    );
}

/** The reviewer's answer as tokens for the footer. */
export function answerLabel(say: Say, a: ReviewAnswer, names: { ask: string; now: string; pkg?: string | null }): string {
    if (a.kind === "yes") return say("mcAccept", { name: names.ask });
    if (a.kind === "no") return say("mcKeep", { name: names.now });
    if (a.kind === "package") return say("mrTokOffer", { name: names.pkg ?? "" });
    return say("mrTokRate", { rate: a.rate != null ? percent(a.rate) : "" });
}

