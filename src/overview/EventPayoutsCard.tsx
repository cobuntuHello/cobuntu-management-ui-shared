import type { OverviewMoney, StripeDestination } from "./types";
import { CobuntuMark } from "../listings/ui/marks";

/**
 * GETTING PAID, beside the sales chart on an event's Overview (the 50/50 row
 * of the manage page redesign: the Overview artboards of 7 Dec 2026, with and
 * without Stripe, desktop and phone).
 *
 * ONE card, "Payouts" with Stripe's mark, in two states that differ only in
 * the box in the middle:
 *
 *   - CONNECTED: the account it lands in, and the next payout (what is held
 *     or due, and when).
 *   - NOT CONNECTED: what the owner will receive, and Connect Stripe at
 *     the foot of the card, in Stripe's colours (only for a viewer who can
 *     connect it).
 *
 * Both then show the same lines, from ticket sales down to what the owner
 * receives: other communities' commission, Cobuntu's fees, card processing.
 * The lines stay without an account because they were taken at the sale,
 * not at the payout: the buyer pays through Cobuntu's Stripe, which charges
 * the card fee there and then, and the money waits until it has somewhere to
 * go. Only the lines that were charged, so a host never reads a row of zeros,
 * but Cobuntu's always, since it is always charged.
 *
 * The amounts are the owner's side of `money.breakdown` (what the owner bore),
 * so `net` is what they receive and VAT stays inside it, theirs to declare.
 *
 * Styled by its own stylesheet, like the sales chart beside it: the sizes are
 * the mock's exactly, and nothing depends on the host app's Tailwind having
 * generated a class for this file. Neutral throughout (asking to connect is
 * not a warning); the only colours are Stripe's own (its mark and the
 * Connect Stripe button) and the green of a working account.
 */

type T = (key: string, vars?: Record<string, string | number>) => string;

export interface EventPayoutsCardProps {
    money: OverviewMoney;
    destination: StripeDestination;
    /** The owning community's name; null when the viewer is the owner (a member's event). */
    payee: string | null;
    /** Where Connect Stripe goes, or null when this viewer cannot connect it. */
    connectStripeHref: string | null;
    /**
     * Where Cobuntu Premium is bought, given only for a member's own event
     * while they are not Premium: the card then shows what Cobuntu took on it
     * and that Premium takes nothing. Null or absent: no Premium block.
     */
    premiumHref?: string | null;
    /** A product or a course: "Sales" and the item payout line. Absent: an event's tickets. */
    item?: "product" | "course";
    /**
     * Show the platform fee and Stripe's card fee as ONE line, their sum,
     * under the platform fee's label (`overviewCobuntuFees`). For a partner
     * site that speaks of "Payment processing" and never names the platform:
     * two lines would split one charge into names its reader does not know.
     * What the owner receives is the same either way. Default false.
     */
    mergeProcessingFees?: boolean;
    t: T;
    cash: (n: number) => string;
    locale: string;
}

const STRIPE_S = "M13.976 9.15c-2.172-.806-3.356-1.426-3.356-2.409 0-.831.683-1.305 1.901-1.305 2.227 0 4.515.858 6.09 1.631l.89-5.494C18.252.975 15.697 0 12.165 0 9.667 0 7.589.654 6.104 1.872 4.56 3.147 3.757 4.992 3.757 7.218c0 4.039 2.467 5.76 6.476 7.219 2.585.92 3.445 1.574 3.445 2.583 0 .98-.84 1.545-2.354 1.545-1.875 0-4.965-.921-6.99-2.109l-.9 5.555C5.175 22.99 8.385 24 11.714 24c2.641 0 4.843-.624 6.328-1.813 1.664-1.305 2.525-3.236 2.525-5.732 0-4.128-2.524-5.851-6.591-7.305z";

/** Stripe's mark: the white S on Stripe's blurple, a rounded tile. */
function StripeMark() {
    return (
        <span role="img" aria-label="Stripe" className="cw2-pay-mark">
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={STRIPE_S} /></svg>
        </span>
    );
}

export function EventPayoutsCard({ money, destination: dest, payee, connectStripeHref, premiumHref, item, mergeProcessingFees = false, t, cash, locale }: EventPayoutsCardProps) {
    const connected = dest.connected;
    const pending = money.held + money.due;

    const chip = !connected
        ? <span className="cw2-pay-chip cw2-pay-chip-none"><i aria-hidden="true" />{t("overviewNotConnected")}</span>
        : dest.payoutsEnabled
            ? <span className="cw2-pay-chip cw2-pay-chip-ok"><i aria-hidden="true" />{t("overviewStripeConnected")}</span>
            : <span className="cw2-pay-chip cw2-pay-chip-none"><i aria-hidden="true" />{t("feesDestPayoutsOff")}</span>;

    const account = [
        t(dest.scope === "user" ? "feesDestUser" : "feesDestCommunity"),
        dest.last4 ? `${dest.bankBrand ? `${dest.bankBrand} ` : ""}•••• ${dest.last4}` : null,
    ].filter(Boolean).join(" · ");

    const day = (iso: string) => new Date(iso).toLocaleDateString(locale, { weekday: "short", day: "numeric", month: "short" });
    const next = pending > 0
        ? { label: t("overviewNextPayout"), amount: pending, sub: money.nextPayoutAt ? day(money.nextPayoutAt) : t("overviewPayoutReady") }
        : money.paid > 0
            ? { label: t("overviewPaidOut"), amount: money.paid, sub: t("overviewNothingWaiting") }
            : { label: t("overviewNextPayout"), amount: 0, sub: t("feesNextPayoutNone") };

    const b = money.breakdown;
    const lines = b
        ? [
            ...(b.community > 0 ? [{ key: "community", label: t("overviewCommissionOthers"), amount: b.community }] : []),
            ...(mergeProcessingFees
                // One line, the sum: the net below is unchanged, it is only drawn as one charge.
                ? [{ key: "cobuntu", label: t("overviewCobuntuFees"), amount: b.cobuntu + b.stripe }]
                : [
                    { key: "cobuntu", label: t("overviewCobuntuFees"), amount: b.cobuntu },
                    ...(b.stripe > 0 ? [{ key: "stripe", label: t("overviewStripeFees"), amount: b.stripe }] : []),
                ]),
        ]
        : [];
    // What the owner keeps after every fee: the lines' total.
    const receives = b ? b.net : money.net;
    // Without an account the owner has not received it yet: "will receive".
    const totalLabel = connected
        ? (payee ? t("overviewPartyReceives", { name: payee }) : t("overviewYouReceive"))
        : (payee ? t("overviewPartyWillReceive", { name: payee }) : t("overviewYouWillReceive"));

    return (
        <section
            aria-labelledby="cw2-pay-h"
            data-testid={connected ? "overview-payouts" : "overview-connect-stripe"}
            data-emui="card"
            className="cw2-pay"
        >
            <style>{PAY_CSS}</style>
            <div className="cw2-pay-head">
                <StripeMark />
                <h2 id="cw2-pay-h" className="cw2-pay-h">{t("overviewPayoutsTitle")}</h2>
                <span className="cw2-pay-grow" />
                {chip}
            </div>
            <p className="cw2-pay-account">{connected ? account : t(item ? "feesPaysOutItem" : "feesPaysOutEvent")}</p>

            {/*
              * The box: the next payout once an account is connected; without
              * one, what the owner will receive (the lines' total, after every
              * fee), with no sentence under it. Connect Stripe sits at the foot.
              */}
            {connected ? (
                <div className="cw2-pay-box">
                    <p className="cw2-pay-box-label">{next.label}</p>
                    <p className="cw2-pay-box-amount">{cash(next.amount)}</p>
                    <p className="cw2-pay-small">{next.sub}</p>
                </div>
            ) : receives > 0 ? (
                <div className="cw2-pay-box" data-testid="overview-connect-box">
                    <p className="cw2-pay-box-label">{totalLabel}</p>
                    <p className="cw2-pay-box-amount">{cash(receives)}</p>
                </div>
            ) : null}

            {b && (
                <dl className="cw2-pay-lines">
                    <div className="cw2-pay-row">
                        <dt>{t(item ? "overviewSalesLine" : "overviewTicketSalesLine")}</dt>
                        <dd>{cash(money.gross)}</dd>
                    </div>
                    {lines.map((l) => (
                        <div key={l.key} data-line={l.key} className="cw2-pay-row">
                            <dt>{l.label}</dt>
                            {/* A fee nobody paid (a Premium seller's Cobuntu fee) reads €0.00, not −€0.00. */}
                            <dd>{l.amount > 0 ? "−" : ""}{cash(l.amount)}</dd>
                        </div>
                    ))}
                    <div data-line="net" className="cw2-pay-row cw2-pay-total">
                        <dt>{totalLabel}</dt>
                        <dd>{cash(b.net)}</dd>
                    </div>
                </dl>
            )}
            {b && b.vat > 0 && (
                <p className="cw2-pay-vat">{t(payee ? "feesIncludesVatTheirs" : "feesIncludesVatYours", { amount: cash(b.vat) })}</p>
            )}
            {/*
              * Cobuntu Premium, in Cobuntu's own look (the listing page's
              * Premium card): the fee Cobuntu took on this event is what
              * Premium would have left with the seller.
              */}
            {premiumHref && b && b.cobuntu > 0 && (
                <div className="cw2-prem" role="group" aria-label={t("overviewPremAria")} data-testid="overview-premium">
                    <span className="cw2-prem-mark"><CobuntuMark size={22} /></span>
                    <div className="cw2-prem-txt">
                        <p className="cw2-prem-t">{t("overviewPremTitle")} <span className="cw2-prem-tag">{t("overviewPremTag")}</span></p>
                        <p className="cw2-prem-s">{t("overviewPremKept", { amount: cash(b.cobuntu) })}</p>
                    </div>
                    <a href={premiumHref} className="cw2-prem-go">{t("overviewPremGo")}</a>
                </div>
            )}
            {/* At the foot of the card, in Stripe's colours: it hands the host over to Stripe. */}
            {!connected && connectStripeHref && (
                <div className="cw2-pay-cta">
                    <a href={connectStripeHref} className="cw2-pay-btn">{t("feesConnectStripe")}</a>
                </div>
            )}
            {/* A viewer who cannot connect it is told why there is no button. */}
            {!connected && !connectStripeHref && <p className="cw2-pay-cta cw2-pay-small">{t("feesDestNone")}</p>}
        </section>
    );
}

/*
 * The mock's sizes. Desktop: 24/24/20 padding, the box 18/20. Phone (<640px):
 * tighter. Connect Stripe spans the card at every width.
 */
const PAY_CSS = `
.cw2-pay{display:flex;flex-direction:column;min-width:0;box-sizing:border-box;background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);border-radius:14px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 1px 4px rgba(0,0,0,.03);padding:24px 24px 20px;color:var(--mg-ink,#151515)}
.cw2-pay p{margin:0}
.cw2-pay-head{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.cw2-pay-mark{display:inline-flex;align-items:center;justify-content:center;flex:none;width:28px;height:28px;border-radius:8px;background:#635BFF;color:#fff}
.cw2-pay-mark svg{width:17px;height:17px}
.cw2-pay-h{margin:0;font-family:inherit;font-size:16px;font-weight:600;line-height:1.3;letter-spacing:normal;text-transform:none;color:var(--mg-ink,#18181b)}
.cw2-pay-grow{flex:1}
.cw2-pay-chip{display:inline-flex;align-items:center;gap:6px;min-height:26px;padding:0;font-size:12.5px;font-weight:500}
.cw2-pay-chip i{width:7px;height:7px;border-radius:99px;display:inline-block}
.cw2-pay-chip-ok{color:var(--mg-ok,#14653a)}
.cw2-pay-chip-ok i{background:#1a7f45}
.cw2-pay-chip-none{color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent)}
.cw2-pay-chip-none i{background:#a1a1aa}
.cw2-pay-account{margin-top:6px!important;font-size:13px;line-height:1.45;color:var(--mg-ink2,#52525b)}
.cw2-pay-box{margin-top:22px;padding:18px 20px;border-radius:12px;background:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent)}
.cw2-pay-box-label{font-size:13px;font-weight:600;color:var(--mg-ink2,#52525b)}
.cw2-pay-box-amount{margin-top:6px!important;font-size:32px;font-weight:600;line-height:1.1;letter-spacing:-.01em;font-variant-numeric:tabular-nums}
.cw2-pay-small{margin-top:4px!important;font-size:13px;line-height:1.4;color:var(--mg-ink2,#52525b)}
.cw2-pay-cta{margin-top:auto;padding-top:20px;display:flex}
.cw2-pay-btn{flex:1;display:inline-flex;align-items:center;justify-content:center;min-height:54px;padding:0 20px;box-sizing:border-box;border-radius:10px;background:var(--mg-fill,#635BFF);color:var(--mg-on-fill,#fff);border:0;font-size:15px;font-weight:600;line-height:1;text-decoration:none;white-space:nowrap;transition:background-color .15s ease}
.cw2-pay-btn:hover{color:var(--mg-on-fill,#fff);background:var(--mg-fill,#5851ea)}
.cw2-pay-btn:focus-visible{outline:3px solid var(--mg-edge,#635BFF);outline-offset:2px}
.cw2-pay-lines{margin:14px 0 0}
.cw2-pay-row{display:flex;align-items:baseline;justify-content:space-between;gap:12px;padding:9px 0;font-size:14px}
.cw2-pay-row+.cw2-pay-row{border-top:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)}
.cw2-pay-row dt{color:var(--mg-ink2,#52525b)}
.cw2-pay-row dd{margin:0;font-weight:500;font-variant-numeric:tabular-nums;white-space:nowrap}
.cw2-pay-row.cw2-pay-total{border-top:1px solid color-mix(in srgb,var(--mg-ink,#151515) 14%,transparent);font-weight:600}
.cw2-pay-total dt{color:var(--mg-ink,#18181b)}
.cw2-pay-total dd{font-weight:600}
.cw2-pay-vat{font-size:12px;color:#71717a}
/* fixed-colour: Cobuntu's own card */.cw2-prem{--cob-display:var(--premium-font-anton),Anton,'Arial Narrow',sans-serif;--cob-label:var(--premium-font-oswald),Oswald,'Arial Narrow',sans-serif;--cob-body:var(--premium-font-archivo),Archivo,system-ui,-apple-system,'Segoe UI',sans-serif;margin-top:16px;display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:14px 16px;border-radius:14px;background:#F7F0E3;border:1.5px solid #E7D8BE;color:#1C2431;font-family:var(--cob-body);color-scheme:light}
.cw2-prem-mark{width:36px;height:36px;flex:none;border-radius:10px;background:var(--mg-paper,#fff);box-shadow:0 0 0 1px #E7D8BE;display:flex;align-items:center;justify-content:center}
.cw2-prem-txt{flex:1 1 200px;min-width:0}
.cw2-prem-t{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;font-family:var(--cob-display);font-weight:400;font-size:19px;line-height:1.1;letter-spacing:.01em;text-transform:uppercase}
/* fixed-colour: Cobuntu's own card */.cw2-prem-tag{display:inline-flex;align-items:center;height:20px;padding:0 8px;border-radius:999px;background:#CE8147;color:#1C2431;font-family:var(--cob-label);font-weight:600;font-size:10.5px;letter-spacing:.1em}
/* fixed-colour: Cobuntu's own card */.cw2-prem-s{margin-top:4px!important;font-size:13px;line-height:1.4;color:#56617A}
/* fixed-colour: Cobuntu's own card */.cw2-prem-go{display:inline-flex;align-items:center;justify-content:center;min-height:44px;padding:0 18px;border-radius:10px;background:#CE8147;color:#1C2431;font-family:var(--cob-label);font-weight:600;font-size:13.5px;letter-spacing:.07em;text-transform:uppercase;text-decoration:none;white-space:nowrap;transition:background-color .15s ease}
/* fixed-colour: Cobuntu's own card */.cw2-prem-go:hover{background:#C37639;color:#1C2431}
.cw2-prem-go:focus-visible{outline:3px solid #1C2431;outline-offset:2px}
@media (max-width:639px){
  .cw2-pay{padding:18px 16px 14px}
  .cw2-pay-chip{font-size:12px}
  .cw2-pay-box{margin-top:16px;padding:14px 16px}
  .cw2-pay-box-amount{margin-top:4px!important;font-size:28px}
  .cw2-pay-cta{padding-top:16px}
  .cw2-pay-lines{margin-top:10px}
  .cw2-prem{margin-top:14px;padding:14px}
  .cw2-prem-go{flex:1 1 100%}
}
@media (prefers-reduced-motion:reduce){.cw2-pay-btn{transition:none}}
`;
