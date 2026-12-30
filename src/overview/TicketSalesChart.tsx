"use client";

import { useMemo, useState } from "react";
import type { EventExtras, OverviewStats } from "./types";
import { formatCount } from "./format";

type T = (key: string, vars?: Record<string, string | number>) => string;
type Period = "7" | "30" | "all";
type Measure = "tickets" | "revenue";

/**
 * The event Overview's sales chart (feat/manage-page-redesign, the approved
 * board "Overview — header novo, 4 KPIs, gráfico aprovado").
 *
 * - How full the event is: places taken of the capacity, sold vs given away.
 * - One bar per day (paid, live sales from the overview read's `daily`),
 *   stacked: the owning community's own listing at the bottom, every other
 *   community on top, so a host sees at a glance how much the partners bring.
 * - Tickets or revenue (gross), over 7 days, 30 days or everything. "All"
 *   longer than 13 weeks is drawn week by week so the bars stay readable.
 *
 * Every bar is a button: hover, focus or tap shows that day's split.
 */
export interface TicketSalesChartProps {
  stats: OverviewStats;
  extras?: EventExtras;
  t: T;
  locale: string;
  cash: (n: number) => string;
  /** Opens the Communities tab. Omitted, the link is not shown. */
  onSeeCommunities?: () => void;
  /** Opens the Share dialog, from the empty state before the first sale. Omitted, no button. */
  onShare?: () => void;
  /**
   * A product or a course: the same chart in its own words ("Sales", "Students",
   * "Share the course"). Absent: an event's tickets.
   */
  item?: "product" | "course";
  /** Today, for tests. */
  now?: Date;
}

interface Bucket {
  key: string;
  /** The first day of the bucket, UTC. */
  start: Date;
  own: number;
  other: number;
}

const DAY = 864e5;
const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const utcDay = (d: Date) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));

/** A round ceiling for the axis: 1, 2 or 5 times a power of ten. */
export function niceMax(v: number): number {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

/** The buckets for a period, oldest first, own and other split. */
export function salesBuckets(
  stats: OverviewStats,
  period: Period,
  measure: Measure,
  now: Date = new Date(),
): { buckets: Bucket[]; weekly: boolean } {
  const ownerId = stats.owner?.kind === "community" ? stats.owner.communityId ?? null : null;
  const own = ownerId ? (stats.listings ?? []).find((l) => l.communityId === ownerId) : undefined;
  /*
   * An event's count is its SIGN-UPS when the backend sends them: everyone
   * who signed up through a page, free or paid. Paid sales alone left a free
   * event's chart empty over 64 sign-ups (Finance Social Club, Dec 2026).
   * Revenue stays the paid sales' gross.
   */
  const signupMode = measure === "tickets" && stats.signupsDaily !== undefined;
  const pick = (d: { sold: number; gross: number }) => (measure === "tickets" ? d.sold : d.gross);
  const total = signupMode
    ? new Map((stats.signupsDaily ?? []).map((d) => [d.day, d.signups]))
    : new Map((stats.daily ?? []).map((d) => [d.day, pick(d)]));
  const mine = signupMode
    ? new Map((own?.signupsDaily ?? []).map((d) => [d.day, d.signups]))
    : new Map((own?.daily ?? []).map((d) => [d.day, pick(d)]));

  const today = utcDay(now);
  const firstDay = [stats.daily?.[0]?.day, stats.signupsDaily?.[0]?.day].filter((d): d is string => !!d).sort()[0];
  const first = firstDay ? new Date(`${firstDay}T00:00:00Z`) : today;
  const span = period === "7" ? 7 : period === "30" ? 30 : Math.max(1, Math.round((today.getTime() - first.getTime()) / DAY) + 1);
  const start = new Date(today.getTime() - (span - 1) * DAY);
  const weekly = period === "all" && span > 91;

  const buckets: Bucket[] = [];
  for (let i = 0; i < span; i++) {
    const d = new Date(start.getTime() + i * DAY);
    const k = isoDay(d);
    const t = total.get(k) ?? 0;
    const o = own ? Math.min(t, mine.get(k) ?? 0) : t;
    if (weekly) {
      const last = buckets[buckets.length - 1];
      if (last && (d.getTime() - last.start.getTime()) / DAY < 7) {
        last.own += o;
        last.other += t - o;
        continue;
      }
    }
    buckets.push({ key: k, start: d, own: o, other: t - o });
  }
  return { buckets, weekly };
}

/** The ghost bars behind the empty state: a chart's shape, no data. */
const GHOST = [18, 26, 22, 34, 30, 40, 28, 46, 38, 52, 44, 36, 58, 48, 42, 62, 54, 46, 66, 58, 50, 70, 60, 52, 74, 64, 56, 68, 60, 50];

export function TicketSalesChart({ stats, extras, t, locale, cash, onSeeCommunities, onShare, item, now }: TicketSalesChartProps) {
  /* An event on a backend that sends sign-ups counts those (see salesBuckets). */
  const signups = !item && stats.signupsDaily !== undefined ? stats.signups ?? 0 : null;
  /* The words that name what is counted: sign-ups, tickets, sales or students. */
  const words = item === "course"
    ? { title: "overviewChartTitleItem", units: "overviewStudents", none: "overviewChartNoSalesTitleCourse", share: "overviewChartShareCourse", sold: "overviewStudents" }
    : item === "product"
      ? { title: "overviewChartTitleItem", units: "overviewSales", none: "overviewChartNoSalesTitleItem", share: "overviewChartShareProduct", sold: "overviewSales" }
      : signups !== null
        ? { title: "overviewChartTitleSignups", units: "overviewSignups", none: "overviewChartNoSignupsTitle", share: "overviewChartShare", sold: "overviewSignups" }
        : { title: "overviewChartTitle", units: "overviewChartTickets", none: "overviewChartNoSalesTitle", share: "overviewChartShare", sold: "overviewChartTicketsSold" };
  const [period, setPeriod] = useState<Period>("30");
  const [measure, setMeasure] = useState<Measure>("tickets");
  const [active, setActive] = useState<number | null>(null);

  const { buckets, weekly } = useMemo(() => salesBuckets(stats, period, measure, now), [stats, period, measure, now]);
  const max = niceMax(Math.max(0, ...buckets.map((b) => b.own + b.other)));
  const fmt = (n: number) => (measure === "tickets" ? formatCount(n, locale) : cash(n));

  const ownerId = stats.owner?.kind === "community" ? stats.owner.communityId ?? null : null;
  const ownListing = ownerId ? (stats.listings ?? []).find((l) => l.communityId === ownerId) : undefined;
  const split = !!ownListing && (stats.listings ?? []).some((l) => l.communityId !== ownerId);
  const ownName = ownListing?.communityName ?? stats.owner?.name ?? "";
  /* The legend's counts: sign-ups for an event that has them, else sales. */
  const counted = signups ?? stats.sold;
  const ownCounted = signups !== null ? ownListing?.signups ?? 0 : ownListing?.sold ?? 0;

  const going = extras?.going;
  const capacity = extras?.capacity ?? null;
  const given = stats.given ?? 0;
  const left = capacity !== null && going !== undefined ? Math.max(0, capacity - going) : null;
  const pct = capacity && going !== undefined ? Math.min(100, (going / capacity) * 100) : null;

  const dayLabel = (d: Date) => new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
  const longLabel = (d: Date) =>
    new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(d);
  const every = Math.max(1, Math.ceil(buckets.length / 5));
  const peak = buckets.reduce((best, b, i) => (b.own + b.other > (buckets[best]?.own ?? 0) + (buckets[best]?.other ?? 0) ? i : best), 0);
  const describe = (b: Bucket) => {
    const when = weekly ? t("overviewChartWeekOf", { date: dayLabel(b.start) }) : longLabel(b.start);
    const total = b.own + b.other;
    return split
      ? t("overviewChartBarSplit", { when, total: fmt(total), own: fmt(b.own), community: ownName, other: fmt(b.other) })
      : t("overviewChartBar", { when, total: fmt(total) });
  };
  const shown = active ?? null;
  /*
   * No bars to draw: the empty state of the 7 Dec 2026 mock, ghost bars under
   * a card that says so and offers Share, instead of empty axes. Either nothing
   * ever sold, or nothing sold in the period picked (then it points at a
   * longer one, and the legend below still counts every sale).
   */
  const neverSold = signups !== null
    ? signups === 0 && (stats.sold ?? 0) === 0
    : (stats.sold ?? 0) === 0 && !(stats.daily ?? []).some((d) => d.sold > 0);
  const periodEmpty = buckets.every((b) => b.own + b.other === 0);
  const showZero = neverSold || periodEmpty;

  return (
    <section data-emui="card" className="cw2-sales" aria-labelledby="cw2-sales-h">
      <style>{SALES_CSS}</style>
      <div className="flex flex-wrap items-center gap-3">
        <h2 id="cw2-sales-h" className="cw2-card-h">{t(words.title)}</h2>
        <span className="flex-1" />
        <div className="cw2-seg" role="group" aria-label={t("overviewChartMeasure")}>
          {(["tickets", "revenue"] as Measure[]).map((m) => (
            <button key={m} type="button" aria-pressed={measure === m} onClick={() => setMeasure(m)}>
              {m === "tickets" ? t(words.units) : t("overviewChartRevenue")}
            </button>
          ))}
        </div>
        <div className="cw2-seg" role="group" aria-label={t("overviewChartPeriod")}>
          {(["7", "30", "all"] as Period[]).map((p) => (
            <button key={p} type="button" aria-pressed={period === p} onClick={() => { setPeriod(p); setActive(null); }}>
              {p === "7" ? t("overviewChart7") : p === "30" ? t("overviewChart30") : t("overviewChartAll")}
            </button>
          ))}
        </div>
      </div>

      {going !== undefined && (
        <div className="mt-5">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1 text-[13px]">
            <span className="cw2-sales-strong">
              {capacity !== null
                ? t("overviewChartPlacesTaken", { going: formatCount(going, locale), capacity: formatCount(capacity, locale) })
                : t("overviewChartAttending", { going: formatCount(going, locale) })}
            </span>
            <span className="text-zinc-300" aria-hidden="true">·</span>
            <span className="font-semibold text-zinc-800">
              {signups !== null
                ? stats.given !== undefined
                  ? t("overviewChartSignedUpGiven", { signups: formatCount(signups, locale), given: formatCount(given, locale) })
                  : t("overviewChartSignedUp", { signups: formatCount(signups, locale) })
                : stats.given !== undefined
                  ? t("overviewChartSoldGiven", { sold: formatCount(stats.sold, locale), given: formatCount(given, locale) })
                  : t("overviewChartSold", { sold: formatCount(stats.sold, locale) })}
            </span>
            <span className="flex-1" />
            {left !== null && <span className="text-[12px] text-zinc-600">{t("overviewChartLeft", { count: formatCount(left, locale) })}</span>}
          </div>
          {pct !== null && (
            <div
              role="progressbar"
              aria-label={t("overviewChartPlacesAria")}
              aria-valuemin={0}
              aria-valuemax={capacity ?? 0}
              aria-valuenow={going}
              className="cw2-sales-track"
            >
              <div className="cw2-sales-fill" style={{ width: `${pct}%` }}><span aria-hidden="true" /></div>
            </div>
          )}
        </div>
      )}

      {showZero ? (
        <div className="cw2-sales-zero" data-testid="sales-chart-empty">
          <div className="cw2-sales-ghost" aria-hidden="true">
            {GHOST.map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}
          </div>
          <div className="cw2-sales-zero-wrap">
            <div className="cw2-sales-zero-box">
              <span className="cw2-sales-zero-ico" aria-hidden="true">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><line x1="4" y1="20" x2="20" y2="20" /><rect x="6" y="11" width="3" height="6" rx="1" /><rect x="11" y="7" width="3" height="10" rx="1" /><rect x="16" y="13" width="3" height="4" rx="1" /></svg>
              </span>
              <p className="cw2-sales-zero-t">{t(neverSold ? words.none : signups !== null && measure === "tickets" ? "overviewChartPeriodNoSignupsTitle" : "overviewChartPeriodEmptyTitle")}</p>
              <p className="cw2-sales-zero-s">{t(signups !== null && measure === "tickets"
                ? (neverSold || period === "all" ? "overviewChartNoSignupsBody" : "overviewChartPeriodNoSignupsBody")
                : (neverSold || period === "all" ? "overviewChartNoSalesBody" : "overviewChartPeriodEmptyBody"))}</p>
              {onShare && (
                <button type="button" data-variant="quiet" className="cw2-sales-share" onClick={onShare}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8" /><polyline points="16 6 12 2 8 6" /><line x1="12" y1="2" x2="12" y2="15" /></svg>
                  {t(words.share)}
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <figure className="cw2-sales-plot" aria-label={t("overviewChartAria")}>
          <div className="cw2-sales-axis" aria-hidden="true">
            {[0, 0.5, 1].map((f) => (
              <span key={f} style={{ bottom: `calc(28px + ${f} * (100% - 40px))` }}>{measure === "tickets" ? formatCount(max * f, locale) : ""}</span>
            ))}
          </div>
          <div className="cw2-sales-area">
            {[0.5, 1].map((f) => (
              <span key={f} aria-hidden="true" className="cw2-sales-grid" style={{ bottom: `calc(28px + ${f} * (100% - 40px))` }} />
            ))}
            <span aria-hidden="true" className="cw2-sales-base" />
            <div className="cw2-sales-bars">
              {buckets.map((b, i) => {
                const total = b.own + b.other;
                const h = (v: number) => `${(v / max) * 100}%`;
                return (
                  <button
                    key={b.key}
                    type="button"
                    className="cw2-sales-bar"
                    aria-label={describe(b)}
                    data-active={shown === i || undefined}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    onClick={() => setActive(i)}
                  >
                    <span className="cw2-sales-stack" style={{ height: h(total) }}>
                      {split && b.other > 0 && <span className="cw2-sales-other" style={{ flexGrow: b.other }} />}
                      {(split ? b.own : total) > 0 && <span className="cw2-sales-own" style={{ flexGrow: split ? b.own : total }} />}
                    </span>
                    {i % every === 0 && <span className="cw2-sales-x" aria-hidden="true">{dayLabel(b.start)}</span>}
                  </button>
                );
              })}
            </div>
            {shown !== null && buckets[shown] && (
              <div className="cw2-sales-tip" role="status" style={{ left: `${Math.min(82, Math.max(18, ((shown + 0.5) / buckets.length) * 100))}%` }}>
                {describe(buckets[shown])}
              </div>
            )}
          </div>
        </figure>
      )}

      {!neverSold && (
        <div className="cw2-sales-legend">
          {split ? (
            <>
              <span><i className="cw2-sales-own" aria-hidden="true" />{ownName} <b>{formatCount(ownCounted, locale)}</b></span>
              <span><i className="cw2-sales-other" aria-hidden="true" />{t("overviewChartOthers")} <b>{formatCount(Math.max(0, counted - ownCounted), locale)}</b></span>
            </>
          ) : (
            <span><i className="cw2-sales-own" aria-hidden="true" />{t(words.sold)} <b>{formatCount(counted, locale)}</b></span>
          )}
          <span className="flex-1" />
          {onSeeCommunities && (
            <button type="button" data-variant="quiet" className="cw2-sales-link" onClick={onSeeCommunities}>{t("overviewChartSeeCommunities")}</button>
          )}
        </div>
      )}
      {/* Peak marker for screen readers, which cannot scan the bars. */}
      {buckets[peak] && buckets[peak].own + buckets[peak].other > 0 && (
        <p className="sr-only">{t("overviewChartPeak", { bar: describe(buckets[peak]) })}</p>
      )}
    </section>
  );
}

const SALES_CSS = `
/* Card titles in the BODY font (Dec 2026). An h2 takes the community's
   heading font from the host (h1-h6 {font-family:var(--heading-font)}), and a
   display face like Bebas shouted "TICKET SALES" in capitals at card size. */
.cw2-card-h{margin:0;font-family:inherit;font-size:16px;font-weight:600;line-height:1.3;letter-spacing:normal;text-transform:none;color:var(--mg-ink,#18181b)}
.cw2-sales{display:flex;flex-direction:column;min-width:0;box-sizing:border-box;background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);border-radius:14px;box-shadow:0 1px 2px rgba(0,0,0,.04),0 1px 4px rgba(0,0,0,.03);padding:24px 24px 20px}
.cw2-seg{display:inline-flex;padding:3px;border-radius:10px;background:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent)}
.cw2-seg button{border:0;background:transparent;min-height:36px;padding:0 13px;border-radius:8px;font:inherit;font-size:13px;font-weight:500;color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);cursor:pointer}
.cw2-seg button[aria-pressed=true]{background:var(--mg-paper,#fff);color:var(--mg-ink,#151515);box-shadow:0 1px 2px rgba(0,0,0,.08)}
.cw2-seg button:focus-visible{outline:3px solid var(--brand-color,#cc8450);outline-offset:1px}
.cw2-sales-strong{font-weight:600;color:color-mix(in srgb,var(--brand-color,#cc8450) 78%,var(--mg-ink,#000))}
.cw2-sales-track{position:relative;margin-top:10px;height:8px;border-radius:999px;background:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent)}
.cw2-sales-fill{position:relative;height:100%;border-radius:999px;background:var(--brand-color,#cc8450);overflow:hidden}
.cw2-sales-fill span{display:none}
.cw2-sales-plot{position:relative;display:flex;gap:10px;margin:24px 0 0;flex:1 1 auto;min-height:220px}
.cw2-sales-axis{position:relative;width:26px;flex:none;font-size:11px;color:#71717a;text-align:right}
.cw2-sales-axis span{position:absolute;right:0;transform:translateY(50%)}
.cw2-sales-area{position:relative;flex:1;min-width:0}
.cw2-sales-grid{position:absolute;left:0;right:0;border-top:1px dashed color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)}
.cw2-sales-base{position:absolute;left:0;right:0;bottom:28px;height:1px;background:color-mix(in srgb,var(--mg-ink,#151515) 12%,transparent)}
.cw2-sales-bars{position:absolute;inset:0;display:flex;gap:4px;align-items:stretch}
.cw2-sales-bar{position:relative;flex:1;min-width:0;border:0;background:transparent;padding:12px 0 28px;cursor:pointer;display:flex;flex-direction:column;justify-content:flex-end;border-radius:8px}
.cw2-sales-bar[data-active]{background:color-mix(in srgb,var(--brand-color,#cc8450) 7%,var(--mg-paper,#fff))}
.cw2-sales-bar:focus-visible{outline:3px solid var(--brand-color,#cc8450);outline-offset:1px}
.cw2-sales-stack{display:flex;flex-direction:column;border-radius:5px 5px 0 0;overflow:hidden;min-height:0}
.cw2-sales-own{display:block;background:var(--brand-color,#cc8450)}
.cw2-sales-other{display:block;background:color-mix(in srgb,var(--brand-color,#cc8450) 45%,var(--mg-paper,#fff))}
.cw2-sales-x{position:absolute;bottom:6px;left:0;font-size:11px;color:#71717a;white-space:nowrap}
.cw2-sales-tip{position:absolute;top:0;transform:translate(-50%,-100%);max-width:240px;padding:9px 12px;border-radius:12px;background:#18181b;color:#fff;font-size:12px;line-height:1.45;pointer-events:none;z-index:2;white-space:normal}
.cw2-sales-zero{position:relative;margin-top:24px;flex:1 1 auto;min-height:230px}
.cw2-sales-ghost{position:absolute;inset:0;display:flex;gap:3px;align-items:flex-end;border-bottom:1px solid color-mix(in srgb,var(--mg-ink,#151515) 12%,transparent)}
.cw2-sales-ghost i{flex:1;min-width:0;border-radius:4px 4px 0 0;background:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent)}
.cw2-sales-zero-wrap{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;padding:0 24px}
.cw2-sales-zero-box{display:flex;flex-direction:column;align-items:center;text-align:center;max-width:320px;padding:20px 24px;border-radius:14px;background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);box-shadow:0 1px 3px #00000005,0 2px 7px #00000008,0 7px 29px #0000000d}
.cw2-sales-zero-ico{width:44px;height:44px;border-radius:999px;background:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent);color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);display:flex;align-items:center;justify-content:center}
.cw2-sales-zero-t{margin:12px 0 0;font-size:16px;font-weight:600;color:var(--mg-ink,#18181b)}
.cw2-sales-zero-s{margin:4px 0 0;font-size:13px;line-height:1.45;color:var(--mg-ink2,#52525b)}
.cw2-sales-share{margin-top:16px;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 18px;border-radius:10px;background:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent);color:var(--mg-ink,#151515);border:0;font:inherit;font-size:14px;font-weight:500;cursor:pointer;transition:background-color .15s ease}
.cw2-sales-share:hover{background:color-mix(in srgb,var(--mg-ink,#151515) 7%,transparent)}
.cw2-sales-share:focus-visible{outline:3px solid var(--brand-color,#cc8450);outline-offset:2px}
.cw2-sales-legend{display:flex;flex-wrap:wrap;align-items:center;gap:10px 20px;margin-top:16px;padding-top:12px;border-top:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);font-size:13px;color:var(--mg-ink,#18181b)}
.cw2-sales-legend>span{display:inline-flex;align-items:center;gap:8px}
.cw2-sales-legend i{width:12px;height:12px;border-radius:4px;display:inline-block}
.cw2-sales-link{border:0;background:transparent;padding:0;min-height:44px;font:inherit;font-size:13px;font-weight:600;color:color-mix(in srgb,var(--brand-color,#cc8450) 78%,var(--mg-ink,#000));cursor:pointer;text-decoration:underline;text-underline-offset:3px}
@media (max-width:639px){
  .cw2-sales{padding:18px 16px 14px}
  .cw2-sales-plot{min-height:180px}
  .cw2-sales-bars{gap:2px}
  .cw2-sales-zero{margin-top:18px;min-height:200px}
  .cw2-sales-zero-wrap{padding:0 12px}
  .cw2-sales-zero-box{padding:16px}
  .cw2-sales-zero-t{font-size:15px}
  .cw2-sales-share{align-self:stretch;margin-top:14px}
}
@media (prefers-reduced-motion:reduce){.cw2-sales-share{transition:none}}
`;
