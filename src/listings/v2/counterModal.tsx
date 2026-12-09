"use client";

/**
 * COUNTER (9 Dec 2026, canvas "Listing footer: Counter opens a gamified
 * modal", boards 2 to 4 and the phone board).
 *
 * The footer's Counter used to open a menu over the bar ("Offer another
 * package", "Set a commission") that sent the reviewer somewhere else: to the
 * table, or to the terms sheet. Diogo: "why does this footer open a popover?"
 * Now it opens ONE window that holds the whole counter:
 *
 *   - the packages they could move to, as the create wizard's pick cards
 *     (the same chunky card, a 4px bottom edge, nothing picked on open), each
 *     with what it does and what this side earns or keeps;
 *   - "Your own commission" (the community only): its stepper and quick picks
 *     open on the card once picked;
 *   - once something is picked, where one sale goes at those terms (the same
 *     OneSalePanel as the page, real marks for each party);
 *   - Cancel and Send, Send off until there is a pick.
 *
 * The look is the v2 window (ActionDialog in the events package, cw2-shell
 * here): warm sheet with the brand aura, the tilted badge, a 22px question as
 * the title, #8a6a52 labels, chunky buttons. ONE accent, the community's
 * colour (`accent`), with `accentOn` for anything drawn on it.
 *
 * A picked card's leading icon becomes the check (Diogo's rule: no corner
 * badges); its title stays the package's name.
 */
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useScrollLock } from "../../ui/useScrollLock";
import { contrast, parseCssColor } from "./bannerInk";
import type { Say } from "./copy";
import { money, percent } from "./format";
import type { Parties } from "./MoneyStep";
import { OneSalePanel, metaOf } from "./sections";
import type { ListingTransport } from "./transport";
import type { ListingMoney } from "./types";
import { Icon } from "./ui";

export interface CounterPackage {
    id: string;
    name: string;
    rate: number;
    /** What the community does on it (the package's points), shown as written. */
    does: string[];
    /** One line in green: what this side earns or keeps a sale on it. */
    earns?: string | null;
}

/**
 * The window's one accent and the ink drawn on it: the listing community's
 * colour (its banner ground, else its brand), else Cobuntu's warm default.
 * The ink is white or near-black, whichever reads better on it (white when
 * the colour is a CSS variable this cannot read).
 */
export function counterAccent(theme: { brand?: string; banner?: { ground?: string } } | undefined): { accent: string; accentOn: string } {
    const accent = theme?.banner?.ground || theme?.brand || "#cc8450";
    const rgb = parseCssColor(accent);
    if (!rgb) return { accent, accentOn: "#fff" };
    return { accent, accentOn: contrast(rgb, [255, 255, 255]) >= contrast(rgb, [24, 24, 27]) ? "#fff" : "#18181b" };
}

export type CounterPick = { kind: "package"; id: string } | { kind: "rate" };

const TAG = "M20.6 13.4 13.4 20.6a2 2 0 0 1-2.8 0L3 13V3h10l7.6 7.6a2 2 0 0 1 0 2.8ZM7.5 6a1.5 1.5 0 1 0 0 3a1.5 1.5 0 1 0 0-3";
const PLUS = "M12 5v14M5 12h14";
const CHECK = "M20 6 9 17l-5-5";
const REPLY = "M9 14 4 9l5-5M20 20v-7a4 4 0 0 0-4-4H4";
const SEND = "M22 2 11 13M22 2l-7 20-4-9-9-4 20-7Z";

export function CounterModal({
    say, kind, seat, transport, parties, who, unit, nowLabel, nowRate, packages, allowRate, initial = null,
    accent, accentOn, onClose, onDone,
}: {
    say: Say;
    kind: "event" | "product";
    /** Who counters: the community reviewing, or the seller answering the community's offer. */
    seat: "community" | "seller";
    transport: ListingTransport;
    parties: Parties;
    /** The other side, who says yes first. */
    who: string;
    /** "ticket", "sale" or "seat", for "Where one €5.00 ticket goes". */
    unit: string;
    /** Today's terms, e.g. "Self-run at 8%". */
    nowLabel: string;
    /** Today's rate (percent), the stepper's start; null when none is set. */
    nowRate: number | null;
    /** The packages to counter with: never today's, never the one already on the table. */
    packages: CounterPackage[];
    /** "Your own commission": the community's rate for this listing only. */
    allowRate: boolean;
    /** Opened from the table's "Offer Co-run": that package already picked. */
    initial?: CounterPick | null;
    accent: string;
    accentOn: string;
    onClose: () => void;
    onDone: (message: string) => void;
}) {
    const start = nowRate ?? 0;
    const [pick, setPick] = useState<CounterPick | null>(initial);
    const [rate, setRate] = useState<number>(start);
    const [draft, setDraft] = useState(String(start));
    const [shown, setShown] = useState<{ m: ListingMoney | null; key: string } | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const ref = useRef<HTMLDivElement>(null);
    useScrollLock(true);

    // Focus the window, Escape closes, focus goes back: as every sheet here.
    // Once, on open: the host passes a new onClose every render, and re-running
    // this on each one would pull focus out of the commission field mid-typing.
    const live = useRef({ busy, onClose });
    live.current = { busy, onClose };
    useEffect(() => {
        const prev = document.activeElement as HTMLElement | null;
        ref.current?.focus();
        const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !live.current.busy) live.current.onClose(); };
        window.addEventListener("keydown", onKey);
        return () => { window.removeEventListener("keydown", onKey); prev?.focus?.(); };
    }, []);

    // Where one sale goes at the picked terms. A rate waits for a pause in the
    // clicks; an answer for terms already left behind never overwrites a newer one.
    const key = !pick ? "" : pick.kind === "package" ? `p:${pick.id}` : `r:${rate}`;
    useEffect(() => {
        if (!pick) { setShown(null); return; }
        let live = true;
        const id = setTimeout(() => {
            const ask = pick.kind === "package" ? transport.money({ packageId: pick.id }) : transport.money({ rate });
            ask.then((m) => { if (live) setShown({ m: m ?? null, key }); })
                .catch(() => { if (live) setShown({ m: null, key }); });
        }, pick.kind === "rate" ? 200 : 0);
        return () => { live = false; clearTimeout(id); };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, transport]);

    const setTo = (r: number) => {
        const v = Math.max(0, Math.min(100, Math.round(r * 100) / 100));
        setRate(v);
        setDraft(String(v));
    };
    const picks = Array.from(new Set([5, start, 10, 15])).sort((a, b) => a - b);
    const pkg = pick?.kind === "package" ? packages.find((p) => p.id === pick.id) ?? null : null;
    const ready = !!pkg || (pick?.kind === "rate" && rate !== start);
    const pickedRate = pkg ? pkg.rate : pick?.kind === "rate" ? rate : null;
    const sendLabel = pkg ? say("cmSendPkg", { name: pkg.name, who })
        : pick?.kind === "rate" && rate !== start ? say("cmSendRate", { rate: percent(rate), who }) : say("cmSend", { who });

    const send = async () => {
        if (!ready || busy) return;
        setBusy(true); setError("");
        try {
            if (pkg) await transport.propose({ packageId: pkg.id });
            else await transport.propose({ commissionRate: rate });
            onDone(say("mcSent", { who }));
        } catch (e: any) {
            setError(e?.message || say("failed"));
            setBusy(false);
        }
    };

    // While a new split loads the last one stays up (the ring glides to the new one).
    const preview = shown?.m ?? null;
    const style = { "--cbtk-c": accent, "--cbtk-on": accentOn } as CSSProperties;
    return (
        <div className="cbtk-back" style={style} onMouseDown={(e) => { if (e.target === e.currentTarget && !busy) onClose(); }}>
            <style>{COUNTER_CSS}</style>
            <div className="cbtk" role="dialog" aria-modal="true" aria-labelledby="cbtk-t" tabIndex={-1} ref={ref}>
                <span className="cbtk-aura" aria-hidden="true" />
                <span className="cbtk-grab" aria-hidden="true" />
                <div className="cbtk-body">
                    <div className="cbtk-head">
                        <span className="cbtk-head-t">
                            <span className="cbtk-badge" aria-hidden="true"><Icon d={REPLY} size={26} stroke={2} /></span>
                            <h2 id="cbtk-t">{seat === "seller" ? say("cmTitleSeller", { who }) : say("cmTitle", { who })}</h2>
                            <p>{say("cmSub", { who, now: nowLabel })}</p>
                        </span>
                        <button type="button" className="cbtk-x" aria-label={say("cancel")} onClick={onClose} disabled={busy}>
                            <span><Icon d="M18 6L6 18M6 6l12 12" size={15} stroke={2} /></span>
                        </button>
                    </div>

                    <span className="cbtk-lbl"><b>{say("cmWith")}</b><small>{say("cmPickOne")}</small></span>
                    <div className="cbtk-list" role="radiogroup" aria-label={say("cmWith")}>
                        {packages.map((p) => {
                            const on = pick?.kind === "package" && pick.id === p.id;
                            return (
                                <div key={p.id} className="cbtk-pick" data-on={on ? "" : undefined}>
                                    <button type="button" role="radio" aria-checked={on} className="cbtk-pick-b" onClick={() => setPick({ kind: "package", id: p.id })} disabled={busy}>
                                        <span className="cbtk-bub" aria-hidden="true"><Icon d={on ? CHECK : TAG} size={20} stroke={on ? 3 : 2} /></span>
                                        <span className="cbtk-pick-t">
                                            <span className="cbtk-pick-n"><b>{p.name}</b><b className="cbtk-pct">{percent(p.rate)}</b></span>
                                            {p.does.length > 0 && <span className="cbtk-does">{p.does.join(", ")}</span>}
                                            {p.earns && <span className="cbtk-earn">{p.earns}</span>}
                                        </span>
                                    </button>
                                </div>
                            );
                        })}
                        {allowRate && (() => {
                            const on = pick?.kind === "rate";
                            return (
                                <div className="cbtk-pick" data-on={on ? "" : undefined}>
                                    <button type="button" role="radio" aria-checked={on} className="cbtk-pick-b" onClick={() => setPick({ kind: "rate" })} disabled={busy}>
                                        <span className="cbtk-bub" aria-hidden="true"><Icon d={on ? CHECK : PLUS} size={20} stroke={on ? 3 : 2} /></span>
                                        <span className="cbtk-pick-t">
                                            <span className="cbtk-pick-n"><b>{say("cmOwn")}</b>{on && <b className="cbtk-pct">{percent(rate)}</b>}</span>
                                            <span className="cbtk-does">{say("cmOwnSub")}</span>
                                            {!on && <span className="cbtk-earn">{say("cmOwnSet")}</span>}
                                        </span>
                                    </button>
                                    {on && (
                                        <div className="cbtk-rate">
                                            <span className="cbtk-step">
                                                <button type="button" aria-label={say("ctLower")} onClick={() => setTo(rate - 1)} disabled={busy || rate <= 0}><Icon d="M5 12h14" size={18} stroke={2} /></button>
                                                <span className="cbtk-field">
                                                    <input aria-label={say("cmOwn")} inputMode="decimal" value={draft} disabled={busy}
                                                        onChange={(e) => { setDraft(e.target.value); const v = Number(e.target.value.replace(",", ".")); if (Number.isFinite(v) && v >= 0 && v <= 100) setRate(v); }}
                                                        onBlur={() => setDraft(String(rate))} />
                                                    <small aria-hidden="true">%</small>
                                                </span>
                                                <button type="button" aria-label={say("ctRaise")} onClick={() => setTo(rate + 1)} disabled={busy || rate >= 100}><Icon d={PLUS} size={18} stroke={2} /></button>
                                            </span>
                                            <span className="cbtk-chips" role="group" aria-label={say("cmOwn")}>
                                                {picks.map((v) => (
                                                    <button key={v} type="button" aria-pressed={rate === v} onClick={() => setTo(v)} disabled={busy}>
                                                        {percent(v)}{v === start ? ` ${say("ctNow")}` : ""}
                                                    </button>
                                                ))}
                                            </span>
                                        </div>
                                    )}
                                </div>
                            );
                        })()}
                    </div>

                    {pick && (
                        <div className="cbtk-money" aria-busy={!shown || undefined}>
                            {preview?.oneSale && <span className="cbtk-lbl"><b>{say("cmWhere", { price: money(preview.oneSale.gross, preview.currency), unit })}</b></span>}
                            {!shown ? <p className="cbtk-hint">{say("pkLoading")}</p>
                                : !preview ? <p className="cbtk-hint">{say("pkNoPreview")}</p>
                                    : <OneSalePanel say={say} seat={seat} kind={kind} m={preview} parties={parties} meta={metaOf(preview, pickedRate)} glide
                                        title={say("cmSplitTitle", { terms: pkg?.name ?? percent(pickedRate ?? 0) })} subtitle={say("ctSplitSub", { seller: who })} />}
                        </div>
                    )}
                    {error && <span className="cbtk-err" role="alert">{error}</span>}
                </div>
                <div className="cbtk-foot">
                    <button type="button" className="cbtk-btn" onClick={onClose} disabled={busy}>{say("cancel")}</button>
                    <button type="button" className="cbtk-btn" data-kind="primary" disabled={!ready || busy} onClick={() => void send()}>
                        <Icon d={SEND} size={16} stroke={2} />{sendLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}

/*
 * The v2 window's look (create/v2/motion.tsx cw2-shell, cw2-wbadge, cw2-pick;
 * events' ActionDialog buttons), scoped to .cbtk so nothing else changes.
 * Motion is decoration: reduced motion leaves the same window, still.
 */
export const COUNTER_CSS = `
.cbtk-back{position:fixed;inset:0;z-index:130;display:flex;align-items:center;justify-content:center;padding:24px;background:rgba(0,0,0,.4);backdrop-filter:blur(8px);--cbtk-edge:color-mix(in srgb,var(--cbtk-c) 78%,#000);--cbtk-wash:color-mix(in srgb,var(--cbtk-c) 9%,#fff);--cbtk-line:#efe6dd}
.cbtk{position:relative;width:600px;max-width:100%;max-height:min(90vh,900px);display:flex;flex-direction:column;overflow:hidden;background:#fffaf5;border-radius:22px;box-shadow:0 24px 70px rgba(0,0,0,.25);color:#18181b;outline:none;animation:cbtk-rise .3s cubic-bezier(.2,.9,.3,1.15) both;font-family:var(--cbtl-body,inherit)}
.cbtk-aura{position:absolute;left:-90px;top:-130px;width:460px;height:320px;pointer-events:none;filter:blur(36px);background:radial-gradient(50% 50% at 50% 50%,color-mix(in srgb,var(--cbtk-c) 14%,#fff),transparent 72%)}
.cbtk-grab{display:none}
.cbtk-body{position:relative;flex:1;min-height:0;overflow-y:auto;padding:28px 28px 22px;display:flex;flex-direction:column;gap:14px}
.cbtk-head{display:flex;gap:12px;align-items:flex-start}
.cbtk-head-t{flex:1;min-width:0;display:flex;flex-direction:column}
.cbtk-badge{width:56px;height:56px;border-radius:18px;background:var(--cbtk-c);color:var(--cbtk-on);display:flex;align-items:center;justify-content:center;box-shadow:0 5px 0 var(--cbtk-edge);transform:rotate(-6deg);margin-bottom:16px;animation:cbtk-badge .7s cubic-bezier(.3,1.7,.5,1) .1s both}
.cbtk h2{margin:0;font-size:22px;font-weight:700;line-height:1.2;letter-spacing:-.01em}
.cbtk-head p{margin:6px 0 0;font-size:14px;line-height:1.5;color:#52525b}
.cbtk-x{flex:none;margin:-8px -8px 0 0;width:44px;height:44px;border:0;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.cbtk-x>span{width:30px;height:30px;border-radius:999px;background:#ececee;color:#52525b;display:inline-flex;align-items:center;justify-content:center}
.cbtk-lbl{display:flex;align-items:baseline;gap:8px}
.cbtk-lbl b{flex:1;font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8a6a52}
.cbtk-lbl small{font-size:12px;color:#71717a}
.cbtk-list{display:flex;flex-direction:column;gap:10px}
.cbtk-pick{background:#fff;border:2px solid var(--cbtk-line);border-bottom-width:4px;border-radius:18px;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .15s,background .15s}
.cbtk-pick:hover{transform:translateY(-2px)}
.cbtk-pick[data-on]{border-color:var(--cbtk-c);background:var(--cbtk-wash)}
.cbtk-pick-b{width:100%;display:flex;gap:14px;align-items:flex-start;padding:14px 16px;min-height:64px;border:0;background:transparent;text-align:left;font:inherit;color:inherit;cursor:pointer}
.cbtk-pick-b:focus-visible{outline:3px solid var(--cbtk-c);outline-offset:-3px;border-radius:16px}
.cbtk-bub{flex:none;width:46px;height:46px;border-radius:15px;background:#f4f4f5;color:#3f3f46;display:flex;align-items:center;justify-content:center;transition:transform .3s cubic-bezier(.3,1.8,.5,1)}
.cbtk-pick:hover .cbtk-bub{transform:rotate(-9deg) scale(1.08)}
.cbtk-pick[data-on] .cbtk-bub{background:var(--cbtk-c);color:var(--cbtk-on);box-shadow:0 3px 0 var(--cbtk-edge);transform:rotate(-6deg);animation:cbtk-pop .5s cubic-bezier(.3,1.9,.5,1) both}
.cbtk-pick-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.cbtk-pick-n{display:flex;align-items:baseline;gap:10px}
.cbtk-pick-n b:first-child{flex:1;font-size:15px;font-weight:600}
.cbtk-pct{font-size:22px;font-weight:700;font-variant-numeric:tabular-nums}
.cbtk-does{font-size:13px;line-height:1.45;color:#52525b}
.cbtk-earn{font-size:13px;font-weight:700;color:#166534}
.cbtk-rate{display:flex;flex-direction:column;gap:10px;padding:0 16px 16px 76px}
.cbtk-step{display:flex;gap:8px;align-items:center}
.cbtk-step>button{flex:none;width:48px;height:48px;border-radius:14px;background:#fff;border:2px solid var(--cbtk-line);border-bottom-width:4px;color:#18181b;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.cbtk-step>button:disabled{opacity:.4;cursor:not-allowed}
.cbtk-field{flex:1;height:48px;box-sizing:border-box;border-radius:12px;border:2px solid var(--cbtk-c);background:#fff;display:flex;align-items:center;justify-content:center;gap:3px}
.cbtk-field input{width:4ch;border:0;background:transparent;text-align:right;font:700 26px/1 inherit;font-family:inherit;color:#18181b;outline:none;padding:0}
.cbtk-field small{font-size:15px;color:#71717a}
.cbtk-chips{display:flex;flex-wrap:wrap;gap:8px}
.cbtk-chips button{height:44px;padding:0 14px;border-radius:14px;background:#fff;border:2px solid var(--cbtk-line);border-bottom-width:4px;font:500 14px inherit;font-family:inherit;color:#18181b;cursor:pointer;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .15s}
.cbtk-chips button:hover:not(:disabled){transform:translateY(-2px);border-color:var(--cbtk-c)}
.cbtk-chips button[aria-pressed=true]{border-color:var(--cbtk-c);background:var(--cbtk-wash)}
.cbtk-money{display:flex;flex-direction:column;gap:10px;animation:cbtk-rise .4s cubic-bezier(.2,.9,.3,1.15) both}
.cbtk-money .cbtl-panel,.cbtk-money>div:last-child{border-radius:18px}
.cbtk-hint{margin:0;font-size:13px;color:#71717a}
.cbtk-err{font-size:13px;color:#b42318}
.cbtk-foot{flex:none;display:flex;justify-content:flex-end;gap:10px;padding:16px 28px;background:#fff;border-top:1px solid #ececee}
.cbtk-btn{font:inherit;font-size:14.5px;font-weight:600;line-height:1;height:46px;padding:0 20px;border-radius:13px;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;white-space:nowrap;background:#fff;color:#18181b;border:2px solid var(--cbtk-line);border-bottom-width:4px;transition:transform .15s ease,box-shadow .15s ease}
.cbtk-btn[data-kind=primary]{background:var(--cbtk-c);color:var(--cbtk-on);border:0;box-shadow:0 4px 0 var(--cbtk-edge)}
.cbtk-btn[data-kind=primary]:hover:not(:disabled){transform:translateY(-1px)}
.cbtk-btn[data-kind=primary]:active:not(:disabled){transform:translateY(3px);box-shadow:none}
.cbtk-btn:disabled{opacity:.4;cursor:not-allowed}
.cbtk-btn:focus-visible{outline:3px solid var(--cbtk-c);outline-offset:2px}
@keyframes cbtk-rise{from{opacity:0;transform:translateY(14px)}}
@keyframes cbtk-badge{from{transform:scale(0) rotate(-45deg)}}
@keyframes cbtk-pop{from{transform:scale(0)}}
/* Phone: the window is the whole screen, the buttons stack, and the split stacks
   its ring over its rows. The page's own narrow rule (an @container on .cbtl)
   never reaches in here: the window renders in the portal layer, which has no
   container of its own. */
@media (max-width:639px){
.cbtk-back{padding:0;align-items:stretch}
.cbtk{width:100%;max-height:none;height:100%;border-radius:0;animation-name:cbtk-up}
.cbtk-grab{display:block;position:relative;align-self:center;margin-top:8px;width:48px;height:4px;border-radius:2px;background:#d4d4d8}
.cbtk-body{padding:8px 16px 18px}
.cbtk-rate{padding:0 14px 14px}
.cbtk-money .cbtl-panel{padding:16px}
.cbtk-money .cbtl-panel-body,.cbtk-money .cbtl-panel-body[data-every]{grid-template-columns:1fr;justify-items:center}
.cbtk-money .cbtl-lines{width:100%}
.cbtk-foot{flex-direction:column-reverse;padding:14px 16px max(22px,env(safe-area-inset-bottom))}
.cbtk-btn{width:100%}
}
@keyframes cbtk-up{from{transform:translateY(100%)}}
@media (prefers-reduced-motion:reduce){.cbtk,.cbtk *{animation:none!important;transition:none!important}}
`;
