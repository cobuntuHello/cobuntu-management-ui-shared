import type { ReactNode } from "react";

/**
 * One strip of figures instead of a grid of boxes.
 *
 * Four bordered boxes read as a table of cells; one hairline-divided strip reads
 * as figures. Cells wrap to two across on a phone.
 */
export type StatIcon = "views" | "attending" | "tickets" | "sold" | "conversion" | "earnings";

/*
 * Two-tone glyphs for the event cards: a tinted body and a brand-ink outline.
 * `.t` takes the tint, `.c` a solid dot of the ink.
 */
const GLYPHS: Record<StatIcon, ReactNode> = {
    views: (
        <>
            <path className="t" d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z" />
            <circle className="c" cx="12" cy="12" r="3.2" />
        </>
    ),
    attending: (
        <>
            <circle className="t" cx="9" cy="7.5" r="3.5" />
            <path className="t" d="M2.5 20v-1a5 5 0 0 1 5-5h3a5 5 0 0 1 5 5v1z" />
            <path d="M16 4.3a3.5 3.5 0 0 1 0 6.4" />
            <path d="M18.5 14.2a5 5 0 0 1 3 4.8v1" />
        </>
    ),
    tickets: (
        <>
            <path className="t" d="M5 5h14a2 2 0 0 1 2 2v2.5a2.5 2.5 0 0 0 0 5V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2.5a2.5 2.5 0 0 0 0-5V7a2 2 0 0 1 2-2z" />
            <path d="M15 5v2" />
            <path d="M15 11v2" />
            <path d="M15 17v2" />
        </>
    ),
    // A product's Sales: a shopping bag, the product page's twin of the ticket.
    sold: (
        <>
            <path className="t" d="M5 8h14l-1.2 11.1a2 2 0 0 1-2 1.9H8.2a2 2 0 0 1-2-1.9z" />
            <path d="M9 10V7a3 3 0 0 1 6 0v3" />
        </>
    ),
    // Conversion: a funnel, wide at the views and narrow at the sign-ups.
    conversion: (
        <>
            <path className="t" d="M3 4.5h18l-7 8.2V19l-4 1.8v-8.1z" />
            <path d="M3 4.5h18" />
        </>
    ),
    earnings: (
        <>
            <rect className="t" x="2" y="6" width="20" height="12" rx="2.5" />
            <circle className="c" cx="12" cy="12" r="2.8" />
            <path d="M6 10v.01" />
            <path d="M18 14v.01" />
        </>
    ),
};

/*
 * The figures sit in ONE strip with hairline dividers (the 1px grid gap over a
 * line-coloured background draws them at every breakpoint), each cell leading
 * with a small grey glyph, then the figure, then its name. Info stays flat so
 * a figure never passes for a button; the quick actions above are the light
 * grey buttons. Ink at fixed alphas rather than the community's brand colour
 * (a near-black brand turned the glyphs black, Surf Club). Literal colours,
 * like the chart beside them, so a host theme's `bg-white` or zinc remap
 * cannot repaint them.
 */
const KPI_CSS = `
.cw2-kpis{gap:1px;background:rgba(21,21,21,.08);border:1px solid rgba(21,21,21,.08);border-radius:14px;overflow:hidden;box-shadow:0 1px 2px rgba(0,0,0,.04),0 1px 4px rgba(0,0,0,.03)}
.cw2-kpi{display:flex;flex-direction:column;min-width:0;box-sizing:border-box;background:#fff;padding:14px 16px}
.cw2-kpi-g{display:block;width:18px;height:18px;flex:none;color:rgba(21,21,21,.44)}
.cw2-kpi-g .t{fill:rgba(21,21,21,.08)}
.cw2-kpi-g .c{fill:currentColor;stroke:none}
.cw2-kpi dd{order:1;margin:10px 0 0;font-size:24px;font-weight:600;line-height:1.1;letter-spacing:-.01em;font-variant-numeric:tabular-nums;color:#151515}
.cw2-kpi dt{order:2;margin-top:3px;font-size:13px;color:rgba(21,21,21,.64)}
.cw2-kpi-s{order:3;margin-top:2px;font-size:12px;line-height:1.35;color:rgba(21,21,21,.44)}
/* Five cards (an event with attendance): two across on a phone and a tablet,
   all five in a row only where each still fits a money figure at 28px. */
@media (min-width:1180px){.cw2-kpis-5{grid-template-columns:repeat(5,minmax(0,1fr))}.cw2-kpis-5>.cw2-kpi{grid-column:auto}}
@media (min-width:640px){
  .cw2-kpi{padding:20px 22px}
  .cw2-kpi-g{width:20px;height:20px}
  .cw2-kpi dd{margin-top:14px;font-size:26px}
  .cw2-kpi-s{font-size:12.5px}
}
`;

export function StatsStrip({ cells, look = "strip" }: { cells: Array<{ label: string; value: string; sub?: ReactNode; icon?: StatIcon }>; look?: "strip" | "cards" }) {
    /*
     * "cards" (feat/manage-page-redesign): separate wells, two across on a
     * phone. Events, products and courses all use them since 8 Dec 2026.
     */
    if (look === "cards") {
        return (
            <>
                <style>{KPI_CSS}</style>
                {/* Three cards (a host passing three cells)
                    sit three across, and on a phone the third takes the whole
                    second row rather than leaving half of it empty. */}
                <dl className={`cw2-kpis m-0 grid grid-cols-2 ${cells.length === 3 ? "sm:grid-cols-3" : cells.length === 5 ? "cw2-kpis-5" : "sm:grid-cols-4"}`}>
                    {cells.map((c, i) => (
                        <div
                            key={c.label}
                            className={`cw2-kpi${cells.length % 2 === 1 && i === cells.length - 1 ? (cells.length === 5 ? " col-span-2" : " col-span-2 sm:col-span-1") : ""}`}
                            data-testid="overview-kpi"
                        >
                            {c.icon ? (
                                <svg className="cw2-kpi-g" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" data-icon={c.icon}>
                                    {GLYPHS[c.icon]}
                                </svg>
                            ) : null}
                            {/* The name stays before the figure for a screen reader; `order` shows the figure first. */}
                            <dt>{c.label}</dt>
                            <dd>{c.value}</dd>
                            {c.sub ? <div className="cw2-kpi-s">{c.sub}</div> : null}
                        </div>
                    ))}
                </dl>
            </>
        );
    }
    return (
        <dl className={`grid grid-cols-2 overflow-hidden rounded-2xl border border-zinc-200/70 bg-white ${cells.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-4"}`}>
            {cells.map((c, i) => (
                <div
                    key={c.label}
                    className={`flex flex-col gap-1.5 p-4 sm:p-5 ${i % 2 === 1 ? "border-l border-zinc-200/70" : ""} ${i >= 2 ? "border-t border-zinc-200/70 sm:border-t-0" : ""} ${i > 0 ? "sm:border-l sm:border-zinc-200/70" : ""}`}
                >
                    <dt className="text-[12.5px] font-medium text-zinc-400">{c.label}</dt>
                    <dd className="m-0 text-[26px] font-semibold leading-none tracking-tight tabular-nums text-zinc-900">{c.value}</dd>
                    {c.sub ? <div className="text-[12.5px] leading-snug text-zinc-500">{c.sub}</div> : null}
                </div>
            ))}
        </dl>
    );
}
