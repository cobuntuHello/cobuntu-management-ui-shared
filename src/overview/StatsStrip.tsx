import type { ReactNode } from "react";

/**
 * One strip of figures instead of a grid of boxes.
 *
 * Four bordered boxes read as a table of cells; one hairline-divided strip reads
 * as figures. Cells wrap to two across on a phone.
 */
export type StatIcon = "views" | "attending" | "tickets" | "sold" | "conversion" | "earnings";

/*
 * BARE FIGURES (Dec 2026, option B of the calm Overview mock). The figures
 * were cards, each led by a coloured icon well; with the access cards above,
 * the quick actions and the tabs, the whole Overview asked to be clicked. Now
 * each figure stands on the page with nothing around it: the number, its name
 * under it, the small line under that. No box, no icon, no hover, no pointer,
 * so a figure never passes for a button. `icon` still names the measure (as
 * data-icon) for anyone who reads the cells.
 */
const KPI_CSS = `
.cw2-kpis{gap:24px 20px}
.cw2-kpi{display:flex;flex-direction:column;min-width:0}
.cw2-kpi dd{order:1;margin:0;font-size:28px;font-weight:600;line-height:1.05;letter-spacing:-.025em;font-variant-numeric:tabular-nums;color:var(--mg-ink,#151515)}
.cw2-kpi dt{order:2;margin-top:8px;font-size:13px;font-weight:500;color:var(--mg-ink2,#3f3f46)}
.cw2-kpi-s{order:3;margin-top:2px;font-size:12px;line-height:1.35;color:color-mix(in srgb,var(--mg-ink,#151515) 44%,transparent)}
/* Five figures (an event with attendance): two across on a phone and a tablet,
   all five in a row only where each still fits a money figure. */
@media (min-width:1180px){.cw2-kpis-5{grid-template-columns:repeat(5,minmax(0,1fr))}.cw2-kpis-5>.cw2-kpi{grid-column:auto}}
@media (min-width:640px){
  .cw2-kpis{gap:28px 32px}
  .cw2-kpi dd{font-size:36px}
  .cw2-kpi dt{margin-top:10px;font-size:13.5px}
  .cw2-kpi-s{margin-top:3px;font-size:12.5px}
}
`;

export function StatsStrip({ cells, look = "strip" }: { cells: Array<{ label: string; value: string; sub?: ReactNode; icon?: StatIcon }>; look?: "strip" | "cards" }) {
    /*
     * "cards": the Overview's figures, bare (see KPI_CSS), two across on a
     * phone. Events, products and courses all use them.
     */
    if (look === "cards") {
        return (
            <>
                <style>{KPI_CSS}</style>
                {/* Three cards (a host passing three cells)
                    sit three across, and on a phone the third takes the whole
                    second row rather than leaving half of it empty. */}
                <dl data-emui="card" className={`cw2-kpis m-0 grid grid-cols-2 ${cells.length === 3 ? "sm:grid-cols-3" : cells.length === 5 ? "cw2-kpis-5" : "sm:grid-cols-4"}`}>
                    {cells.map((c, i) => (
                        <div
                            key={c.label}
                            className={`cw2-kpi${cells.length % 2 === 1 && i === cells.length - 1 ? (cells.length === 5 ? " col-span-2" : " col-span-2 sm:col-span-1") : ""}`}
                            data-icon={c.icon}
                            data-testid="overview-kpi"
                        >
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
