/**
 * "Your booking" on the merged page (board 14d): what a venue needs from the
 * host to run the night, edited in place instead of behind a sheet.
 *
 * Rows: Guests (a stepper), Logistics (format, running order, access), and
 * Marketing (optional), then Card and date. The fields and their option
 * lists are the request sheet's own (sheets.tsx), so a host answers the
 * same questions whichever page they are on, and core receives the same
 * `details` shape.
 *
 * WHY each row saves on its own: guests change the price (food and drink
 * are per guest) and save straight away, while logistics and marketing are
 * longer answers a host fills in over several visits. One shared Save would
 * lose a half-typed running order whenever the guest count changed.
 *
 * Read-only when the booking is locked (10 days before the event) or not
 * live yet; the lock line then says who to write to.
 */
import { useState } from "react";
import type { Say } from "./copy";
import { money, shortDate } from "./format";
import { MICON } from "./merged";
import { CONTACT, Choice, FORMATS, OUTSIDE, SHARE, type Section } from "./sheets";
import type { ListingTransport } from "./transport";
import type { BookingView } from "./types";
import { Icon } from "./ui";

type RowId = "guests" | "logistics" | "marketing";

const text = (s: Section, k: string) => (typeof s[k] === "string" ? (s[k] as string) : "");
const list = (s: Section, k: string) => (Array.isArray(s[k]) ? (s[k] as string[]) : []);

/** Logistics is what the venue needs to accept: a format and a running order. */
export function logisticsDone(log: Section): boolean {
    const format = text(log, "format");
    return !!format && (format !== "Other" || !!text(log, "formatOther").trim()) && !!text(log, "schedule").trim();
}

/** Marketing is optional; it counts as answered once the plan or the share question is. */
export function marketingDone(mkt: Section): boolean {
    return !!text(mkt, "plan").trim() || !!text(mkt, "share");
}

/** The row a host should see open first: the first one still missing. */
export function firstOpen(guests: number | null, log: Section): RowId | null {
    if (!(guests && guests > 0)) return "guests";
    if (!logisticsDone(log)) return "logistics";
    return null;
}

export function BookingRows({ say, booking, guestCount, locked, editable, transport, eventId, community, onSaved, onChangeCard, onMoveDate }: {
    say: Say; booking: BookingView; guestCount: number | null; locked: boolean; editable: boolean;
    transport: ListingTransport; eventId: string; community: string;
    /** After a save: show the message and reload the page's data. */
    onSaved: (message: string) => void;
    onChangeCard?: () => void;
    onMoveDate?: () => void;
}) {
    const savedLog = (booking.details?.logistics as Section) ?? {};
    const savedMkt = (booking.details?.marketing as Section) ?? {};
    const savedGuests = guestCount ?? booking.guestCount ?? null;
    const [open, setOpen] = useState<Set<RowId>>(() => { const f = firstOpen(savedGuests, savedLog); return new Set(f ? [f] : []); });
    const [guests, setGuests] = useState<number>(savedGuests ?? 0);
    const [log, setLog] = useState<Section>(savedLog);
    const [mkt, setMkt] = useState<Section>(savedMkt);
    const [busy, setBusy] = useState<RowId | null>(null);
    const [error, setError] = useState<{ row: RowId; text: string } | null>(null);
    const [justSaved, setJustSaved] = useState<RowId | null>(null);

    const canGuests = editable && !locked && !!transport.setGuests;
    const canDetails = editable && !locked && !!transport.setDetails;
    const toggle = (r: RowId) => setOpen((prev) => { const n = new Set(prev); if (n.has(r)) n.delete(r); else n.add(r); return n; });

    async function save(row: RowId, fn: () => Promise<void>) {
        setBusy(row);
        setError(null);
        try {
            await fn();
            setJustSaved(row);
            onSaved(say("saved"));
        } catch (e: any) {
            setError({ row, text: e?.message || say("failed") });
        } finally {
            setBusy(null);
        }
    }
    const saveDetails = (row: RowId) => save(row, () => transport.setDetails!(eventId, { logistics: log, marketing: mkt }));

    const setL = (k: string, v: string | string[]) => { setJustSaved(null); setLog({ ...log, [k]: v }); };
    const setM = (k: string, v: string | string[]) => { setJustSaved(null); setMkt({ ...mkt, [k]: v }); };
    const guestsChanged = guests !== (savedGuests ?? 0);
    const step = (by: number) => { setJustSaved(null); setGuests((g) => Math.min(10000, Math.max(1, (g || 0) + by))); };

    const formatShown = text(log, "format") === "Other" ? text(log, "formatOther") || text(log, "format") : text(log, "format");
    const rows: Array<{ id: RowId; title: string; optional?: boolean; done: boolean; summary: string; needed?: boolean }> = [
        { id: "guests", title: say("sheetGuests"), done: !!(savedGuests && savedGuests > 0), summary: savedGuests ? say("mkGuestsCount", { count: savedGuests }) : say("mkAdd") },
        { id: "logistics", title: say("logistics"), done: logisticsDone(savedLog), summary: logisticsDone(savedLog) ? formatShown : say("mkNeeded", { community }), needed: !logisticsDone(savedLog) },
        { id: "marketing", title: say("marketing"), optional: true, done: marketingDone(savedMkt), summary: marketingDone(savedMkt) ? say("mkAnswered") : say("mkAdd") },
    ];

    const errorFor = (r: RowId) => error?.row === r ? <span className="cbtl-error" role="alert">{error.text}</span> : null;
    const savedFor = (r: RowId) => justSaved === r ? <span className="cbtm-bk-saved" role="status"><Icon d={MICON.check} size={14} stroke={2.4} />{say("saved")}</span> : null;

    function body(id: RowId) {
        if (id === "guests") {
            return (
                <div className="cbtm-bk-body">
                    <div className="cbtm-bk-guests">
                        <span>{say("mkGuestsHow")}</span>
                        <span className="cbtm-step">
                            <button type="button" aria-label={say("mkFewer")} disabled={!canGuests || busy !== null || guests <= 1} onClick={() => step(-1)}><Icon d="M5 12h14" size={16} stroke={2.2} /></button>
                            <input type="number" inputMode="numeric" min={1} max={10000} value={guests || ""} disabled={!canGuests || busy !== null} aria-label={say("sheetGuests")}
                                onChange={(e) => { setJustSaved(null); setGuests(Math.min(10000, Math.max(0, Math.round(Number(e.target.value) || 0)))); }} />
                            <button type="button" aria-label={say("mkMore")} disabled={!canGuests || busy !== null || guests >= 10000} onClick={() => step(1)}><Icon d={MICON.plus} size={16} stroke={2.2} /></button>
                        </span>
                        {canGuests && guestsChanged && guests >= 1 && (
                            <button type="button" className="cbtl-btn" data-kind="go" disabled={busy !== null}
                                onClick={() => save("guests", () => transport.setGuests!(eventId, guests))}>{say("sheetSaveGuests")}</button>
                        )}
                        {savedFor("guests")}
                    </div>
                    <p className="cbtl-hint">{say("mkGuestsHelp", { community })}</p>
                    {errorFor("guests")}
                </div>
            );
        }
        const off = !canDetails || busy !== null;
        if (id === "logistics") {
            return (
                <div className="cbtm-bk-body">
                    <div className="cbtl-field"><span className="cbtl-label">{say("sheetFormat")}</span>
                        <Choice label={say("sheetFormat")} options={FORMATS} value={text(log, "format")} disabled={off} onPick={(v) => setL("format", v)} /></div>
                    {text(log, "format") === "Other" && (
                        <label className="cbtl-field"><span className="cbtl-label">{say("sheetFormatOther")}</span>
                            <input className="cbtl-input" maxLength={200} value={text(log, "formatOther")} disabled={off} onChange={(e) => setL("formatOther", e.target.value)} /></label>
                    )}
                    <label className="cbtl-field"><span className="cbtl-label">{say("sheetSchedule")}</span>
                        <textarea className="cbtl-textarea" maxLength={4000} value={text(log, "schedule")} disabled={off} onChange={(e) => setL("schedule", e.target.value)} /></label>
                    <div className="cbtl-field"><span className="cbtl-label">{say("sheetOutside")} <i>{say("optional")}</i></span>
                        <div className="cbtl-choices">
                            {OUTSIDE.map((o) => {
                                const on = list(log, "outside").includes(o);
                                return <button key={o} type="button" role="checkbox" aria-checked={on} className="cbtl-choice" disabled={off}
                                    onClick={() => setL("outside", on ? list(log, "outside").filter((x) => x !== o) : [...list(log, "outside"), o])}>{o}</button>;
                            })}
                        </div>
                    </div>
                    <label className="cbtl-field"><span className="cbtl-label">{say("sheetAccessSetup")} <i>{say("optional")}</i></span>
                        <textarea className="cbtl-textarea" maxLength={4000} value={text(log, "accessSetup")} disabled={off} onChange={(e) => setL("accessSetup", e.target.value)} /></label>
                    <label className="cbtl-field"><span className="cbtl-label">{say("sheetPrevious")} <i>{say("optional")}</i></span>
                        <textarea className="cbtl-textarea" maxLength={4000} value={text(log, "previous")} disabled={off} onChange={(e) => setL("previous", e.target.value)} /></label>
                    {canDetails && (
                        <div className="cbtm-bk-foot">
                            <button type="button" className="cbtl-btn" data-kind="go" disabled={busy !== null} onClick={() => saveDetails("logistics")}>{say("mkSaveLogistics")}</button>
                            {savedFor("logistics")}
                        </div>
                    )}
                    {errorFor("logistics")}
                </div>
            );
        }
        return (
            <div className="cbtm-bk-body">
                <label className="cbtl-field"><span className="cbtl-label">{say("sheetPlan")}</span>
                    <textarea className="cbtl-textarea" maxLength={4000} value={text(mkt, "plan")} disabled={off} onChange={(e) => setM("plan", e.target.value)} /></label>
                <div className="cbtl-field"><span className="cbtl-label">{say("sheetShare")}</span>
                    <Choice label={say("sheetShare")} options={SHARE} value={text(mkt, "share")} disabled={off} onPick={(v) => setM("share", v)} /></div>
                <label className="cbtl-field"><span className="cbtl-label">{say("sheetMore")} <i>{say("optional")}</i></span>
                    <textarea className="cbtl-textarea" maxLength={4000} value={text(mkt, "more")} disabled={off} onChange={(e) => setM("more", e.target.value)} /></label>
                <div className="cbtl-field"><span className="cbtl-label">{say("sheetContact")} <i>{say("optional")}</i></span>
                    <Choice label={say("sheetContact")} options={CONTACT} value={text(mkt, "contact")} disabled={off} onPick={(v) => setM("contact", v)} /></div>
                {canDetails && (
                    <div className="cbtm-bk-foot">
                        <button type="button" className="cbtl-btn" data-kind="go" disabled={busy !== null} onClick={() => saveDetails("marketing")}>{say("mkSaveMarketing")}</button>
                        {savedFor("marketing")}
                    </div>
                )}
                {errorFor("marketing")}
            </div>
        );
    }

    const second = booking.secondPaidAt ? null : booking.secondPaymentCents > 0 && booking.secondChargeDueAt
        ? say("mkSecond", { amount: money(booking.secondPaymentCents, booking.currency), date: shortDate(booking.secondChargeDueAt) }) : null;
    const cardLine = booking.card
        ? [say("mkCardLine", { brand: booking.card.brand ? booking.card.brand[0].toUpperCase() + booking.card.brand.slice(1) : say("mkCard"), last4: booking.card.last4 }), second].filter(Boolean).join(" · ")
        : second;
    const showCardRow = !!(onChangeCard || onMoveDate || cardLine);

    return (
        <div className="cbtm-bk">
            {locked && editable && <p className="cbtm-bk-lock">{say("sheetLocked", { community })}</p>}
            {rows.map((r) => {
                const isOpen = open.has(r.id);
                const bodyId = `cbtm-bk-${r.id}`;
                return (
                    <div key={r.id} className="cbtm-bk-row" data-open={isOpen}>
                        <button type="button" className="cbtm-bk-head" aria-expanded={isOpen} aria-controls={bodyId} onClick={() => toggle(r.id)}>
                            <span className="cbtm-bk-state" data-done={r.done} aria-hidden="true">{r.done && <Icon d={MICON.check} size={14} stroke={2.6} />}</span>
                            <b>{r.title}{r.optional && <i>{say("optional")}</i>}</b>
                            <span className="cbtm-bk-sum" data-needed={!!r.needed}>{r.summary}</span>
                            <Icon d={isOpen ? MICON.up : "M6 9l6 6 6-6"} size={14} stroke={2.2} />
                        </button>
                        {isOpen && <div id={bodyId}>{body(r.id)}</div>}
                    </div>
                );
            })}
            {showCardRow && (
                <div className="cbtm-bk-card">
                    <span className="cbtm-bk-card-l"><Icon d={MICON.card} size={18} />
                        <span><b>{say("mkCardDate")}</b>{cardLine && <small>{cardLine}</small>}</span></span>
                    <span className="cbtm-bk-card-r">
                        {onChangeCard && <button type="button" className="cbtl-btn" onClick={onChangeCard}>{say("mkChangeCard")}</button>}
                        {onMoveDate && <button type="button" className="cbtl-btn" onClick={onMoveDate}>{say("mkMoveDate")}</button>}
                    </span>
                </div>
            )}
        </div>
    );
}
