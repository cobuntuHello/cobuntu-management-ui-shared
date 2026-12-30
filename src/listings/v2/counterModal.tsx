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
 *     (the same hairline card, nothing picked on open), each
 *     with what it does and what this side earns or keeps;
 *   - "Your own commission" (the community only): its stepper and quick picks
 *     open on the card once picked;
 *   - once something is picked, where one sale goes at those terms (the same
 *     OneSalePanel as the page, real marks for each party);
 *   - Cancel and Send, Send off until there is a pick.
 *
 * The look is the v2 window (ActionDialog in the events package, cw2-shell
 * here): a white sheet with a soft lift, a grey icon circle, a 20px question
 * as the title, grey sentence-case labels, flat buttons. ONE accent, the community's
 * colour (`accent`), with `accentOn` for anything drawn on it.
 *
 * A picked card's leading icon becomes the check (Diogo's rule: no corner
 * badges); its title stays the package's name.
 */
import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { useSheet } from "../../ui/useSheet";
import { contrast, parseCssColor } from "../../lib/color";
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
 * The ink is white or near-black, whichever reads better on it. A colour given
 * as a CSS variable cannot be read here, so its ink is the page's own contrast
 * colour, and white where the page sets none.
 */
export function counterAccent(theme: { brand?: string; banner?: { ground?: string } } | undefined): { accent: string; accentOn: string } {
    const accent = theme?.banner?.ground || theme?.brand || "#cc8450";
    const rgb = parseCssColor(accent);
    if (!rgb) return { accent, accentOn: "var(--brand-contrast,#fff)" };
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
    const { panelRef, scrimRef, dismiss } = useSheet({ open: true, onClose, busy });
    const setPanel = useCallback((el: HTMLDivElement | null) => {
        ref.current = el;
        return panelRef(el);
    }, [panelRef]);

    // Focus the window on open, and what opened it on close.
    useEffect(() => {
        const prev = document.activeElement as HTMLElement | null;
        ref.current?.focus({ preventScroll: true });
        return () => { prev?.focus?.(); };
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
        <div className="cbtk-back" style={style}>
            <style>{COUNTER_CSS}</style>
            <div data-window-dim="" className="cbtk-scrim" ref={scrimRef} onClick={dismiss} aria-hidden="true" />
            <div data-window="" className="cbtk" role="dialog" aria-modal="true" aria-labelledby="cbtk-t" tabIndex={-1} ref={setPanel}>
                <span className="cbtk-aura" aria-hidden="true" />
                <span className="cbtk-grab" aria-hidden="true" />
                <div className="cbtk-body">
                    <div className="cbtk-head">
                        <span className="cbtk-head-t">
                            <span className="cbtk-badge" aria-hidden="true"><Icon d={REPLY} size={26} stroke={2} /></span>
                            <h2 id="cbtk-t">{seat === "seller" ? say("cmTitleSeller", { who }) : say("cmTitle", { who })}</h2>
                            <p>{say("cmSub", { who, now: nowLabel })}</p>
                        </span>
                        <button type="button" className="cbtk-x" aria-label={say("cancel")} onClick={dismiss} disabled={busy}>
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
                    <button type="button" className="cbtk-btn" onClick={dismiss} disabled={busy}>{say("cancel")}</button>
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
.cbtk-back{position:fixed;inset:0;z-index:130;display:flex;align-items:center;justify-content:center;padding:24px;--cbtk-edge:color-mix(in srgb,var(--cbtk-c) 78%,var(--mg-ink,#000));--cbtk-wash:color-mix(in srgb,var(--cbtk-c) 9%,var(--mg-paper,#fff));--cbtk-line:var(--mg-line,#efe6dd)}
.cbtk-scrim{position:absolute;inset:0;background:rgba(0,0,0,.4);backdrop-filter:blur(8px)}
.cbtk{position:relative;width:600px;max-width:100%;max-height:min(90vh,900px);display:flex;flex-direction:column;overflow:hidden;background:var(--mg-paper,#fff);border-radius:16px;border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);box-shadow:0 1px 3px #00000005,0 2px 7px #00000008,0 3px 14px #0000000a,0 7px 29px #0000000d,0 20px 80px #0000000f;color:var(--mg-ink,#151515);outline:none;font-family:var(--cbtl-body,inherit)}
.cbtk-aura{position:absolute;left:-90px;top:-130px;width:460px;height:320px;pointer-events:none;filter:blur(36px);display:none}
.cbtk-grab{display:none}
.cbtk-body{position:relative;flex:1;min-height:0;overflow-y:auto;padding:28px 28px 22px;display:flex;flex-direction:column;gap:14px}
.cbtk-head{display:flex;gap:12px;align-items:flex-start}
.cbtk-head-t{flex:1;min-width:0;display:flex;flex-direction:column}
.cbtk-badge{width:52px;height:52px;border-radius:999px;background:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent);color:var(--mg-ink,#151515);display:flex;align-items:center;justify-content:center;margin-bottom:16px;animation:cbtk-fade .4s ease-out .05s both}
.cbtk h2{margin:0;font-size:20px;font-weight:600;line-height:1.2;letter-spacing:-.01em}
.cbtk-head p{margin:6px 0 0;font-size:14px;line-height:1.5;color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent)}
.cbtk-x{flex:none;margin:-8px -8px 0 0;width:44px;height:44px;border:0;background:transparent;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.cbtk-x>span{width:30px;height:30px;border-radius:999px;background:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent);color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);display:inline-flex;align-items:center;justify-content:center}
.cbtk-lbl{display:flex;align-items:baseline;gap:8px}
.cbtk-lbl b{flex:1;font-size:12.5px;font-weight:500;color:color-mix(in srgb,var(--mg-ink,#151515) 44%,transparent)}
.cbtk-lbl small{font-size:12px;color:#71717a}
.cbtk-list{display:flex;flex-direction:column;gap:10px}
.cbtk-pick{background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);border-radius:14px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 1px 4px rgba(0,0,0,.03);transition:border-color .15s,background .15s}
.cbtk-pick:hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 16%,transparent)}
.cbtk-pick[data-on]{border-color:var(--cbtk-c);background:var(--cbtk-wash);box-shadow:0 0 0 1px var(--cbtk-c)}
.cbtk-pick-b{width:100%;display:flex;gap:14px;align-items:flex-start;padding:14px 16px;min-height:64px;border:0;background:transparent;text-align:left;font:inherit;color:inherit;cursor:pointer}
.cbtk-pick-b:focus-visible{outline:3px solid var(--cbtk-c);outline-offset:-3px;border-radius:13px}
.cbtk-bub{flex:none;width:44px;height:44px;border-radius:999px;background:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent);color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);display:flex;align-items:center;justify-content:center}
.cbtk-pick[data-on] .cbtk-bub{background:color-mix(in srgb,var(--cbtk-c) 14%,var(--mg-paper,#fff));color:var(--cbtk-edge);animation:cbtk-pop .3s cubic-bezier(.2,.8,.2,1) both}
.cbtk-pick-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:3px}
.cbtk-pick-n{display:flex;align-items:baseline;gap:10px}
.cbtk-pick-n b:first-child{flex:1;font-size:15px;font-weight:600}
.cbtk-pct{font-size:22px;font-weight:600;font-variant-numeric:tabular-nums}
.cbtk-does{font-size:13px;line-height:1.45;color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent)}
.cbtk-earn{font-size:13px;font-weight:600;color:var(--mg-ok,#166534)}
.cbtk-rate{display:flex;flex-direction:column;gap:10px;padding:0 16px 16px 76px}
.cbtk-step{display:flex;gap:8px;align-items:center}
.cbtk-step>button{flex:none;width:48px;height:48px;border-radius:10px;background:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent);border:0;color:var(--mg-ink,#151515);display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.cbtk-step>button:disabled{opacity:.4;cursor:not-allowed}
.cbtk-field{flex:1;height:48px;box-sizing:border-box;border-radius:10px;border:1px solid var(--cbtk-c);box-shadow:0 0 0 3px color-mix(in srgb,var(--cbtk-c) 14%,transparent);background:var(--mg-paper,#fff);display:flex;align-items:center;justify-content:center;gap:3px}
.cbtk-field input{width:4ch;border:0;background:transparent;text-align:right;font:600 26px/1 inherit;font-family:inherit;color:var(--mg-ink,#18181b);outline:none;padding:0}
.cbtk-field small{font-size:15px;color:#71717a}
.cbtk-chips{display:flex;flex-wrap:wrap;gap:8px}
.cbtk-chips button{height:44px;padding:0 14px;border-radius:10px;background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 12%,transparent);font:500 14px inherit;font-family:inherit;color:var(--mg-ink,#151515);cursor:pointer;transition:border-color .15s,background .15s}
.cbtk-chips button:hover:not(:disabled){border-color:color-mix(in srgb,var(--mg-ink,#151515) 24%,transparent)}
.cbtk-chips button[aria-pressed=true]{border-color:var(--cbtk-c);background:var(--cbtk-wash)}
.cbtk-money{display:flex;flex-direction:column;gap:10px;animation:cbtk-rise .4s cubic-bezier(.2,.8,.2,1) both}
.cbtk-money .cbtl-panel,.cbtk-money>div:last-child{border-radius:14px}
.cbtk-hint{margin:0;font-size:13px;color:#71717a}
.cbtk-err{font-size:13px;color:var(--mg-danger,#b42318)}
.cbtk-foot{flex:none;display:flex;justify-content:flex-end;gap:10px;padding:16px 28px;background:var(--mg-paper,#fff);border-top:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)}
.cbtk-btn{font:inherit;font-size:14.5px;font-weight:600;line-height:1;height:44px;padding:0 20px;border-radius:10px;display:inline-flex;align-items:center;justify-content:center;gap:8px;cursor:pointer;white-space:nowrap;background:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent);color:var(--mg-ink,#151515);border:0;transition:background-color .15s ease,opacity .15s ease}
.cbtk-btn[data-kind=primary]{background:var(--cbtk-c);color:var(--cbtk-on);border:0}
.cbtk-btn[data-kind=primary]:hover:not(:disabled){opacity:.92}
.cbtk-btn:disabled{opacity:.4;cursor:not-allowed}
.cbtk-btn:focus-visible{outline:3px solid var(--cbtk-c);outline-offset:2px}
@keyframes cbtk-rise{from{opacity:0;transform:translateY(8px)}}
@keyframes cbtk-fade{from{opacity:0}}
@keyframes cbtk-pop{from{opacity:0;transform:scale(.85)}}
/* Phone: the window is the whole screen, the buttons stack, and the split stacks
   its ring over its rows. The page's own narrow rule (an @container on .cbtl)
   never reaches in here: the window renders in the portal layer, which has no
   container of its own. */
@media (max-width:639px){
.cbtk-back{padding:0;align-items:stretch}
.cbtk{width:100%;max-height:none;height:100%;border-radius:0}
.cbtk-grab{display:block;position:relative;align-self:center;margin-top:8px;width:48px;height:4px;border-radius:2px;background:var(--mg-track,#d4d4d8)}
.cbtk-body{padding:8px 16px 18px}
.cbtk-rate{padding:0 14px 14px}
.cbtk-money .cbtl-panel{padding:16px}
.cbtk-money .cbtl-panel-body,.cbtk-money .cbtl-panel-body[data-every]{grid-template-columns:1fr;justify-items:center}
.cbtk-money .cbtl-lines{width:100%}
.cbtk-foot{flex-direction:column-reverse;padding:14px 16px max(22px,env(safe-area-inset-bottom))}
.cbtk-btn{width:100%}
}
@media (prefers-reduced-motion:reduce){.cbtk,.cbtk *{animation:none!important;transition:none!important}}
`;
