/**
 * THE LISTING PAGE WHILE IT LOADS (merged design).
 *
 * The page used to say "Loading…" on a blank page, then draw itself in
 * pieces: the banner and tracker first, then, a beat later, the packages, the
 * splits and the footer, with the footer empty and Submit greyed out and the
 * tiles saying "Not agreed yet" before the reads behind them had answered.
 * This draws the page's own shape instead (the trail, the banner, the
 * tracker, the three tiles, a section and the footer), and ListingPageV2
 * keeps it up until the first screen has everything it shows
 * (`firstScreenReady`), so the page appears once, whole.
 *
 * Shapes only: no words, no numbers, nothing a reader could take for data.
 * The shimmer stops for people who ask for less motion.
 */
import type { CSSProperties } from "react";

export const SKELETON_CSS = `
@keyframes cbtm-sk{to{transform:translateX(100%)}}
.cbtm-sk{display:flex;flex-direction:column;gap:14px}
.cbtm-sk-b{position:relative;overflow:hidden;display:block;flex:none;border-radius:10px;background:color-mix(in srgb,var(--cbtl-ink) 7%,transparent)}
.cbtm-sk-b::after{content:"";position:absolute;inset:0;transform:translateX(-100%);background:linear-gradient(90deg,transparent,color-mix(in srgb,var(--cbtl-card) 60%,transparent),transparent);animation:cbtm-sk 1.4s ease-in-out infinite}
.cbtm-sk-row{display:flex;align-items:center;gap:10px;min-width:0}
.cbtm-sk-card{display:flex;flex-direction:column;gap:12px;padding:18px 20px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius)}
.cbtm-sk-ban{display:flex;gap:32px;align-items:center;min-height:260px;box-sizing:border-box;padding:30px 36px;border-radius:var(--cbtl-radius);background:color-mix(in srgb,var(--cbtl-ink) 5%,transparent)}
.cbtm-sk-trk{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px;justify-items:center}
.cbtm-sk-strip{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius)}
.cbtm-sk-strip>span{display:flex;align-items:center;gap:12px;padding:16px 18px}
.cbtm-sk-strip>span+span{border-left:1px solid var(--cbtl-line)}
.cbtm-sk-foot{position:sticky;bottom:max(12px,env(safe-area-inset-bottom));display:flex;align-items:center;gap:14px;margin:24px -20px 0;padding:12px 20px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:18px}
.cbtm-sk[data-size="drawer"] .cbtm-sk-ban{min-height:0;padding:16px 18px;gap:14px;border-radius:14px}
@media (max-width:640px){
  /* The trail is shorter on a phone, and the host's buttons get their own row, as on the page. */
  .cbtm-sk-trail{flex-wrap:wrap;row-gap:12px}
  .cbtm-sk-trail>.cbtm-sk-b:nth-child(4){display:none}
  .cbtm-sk-trail>.cbtm-sk-b:nth-child(3){width:auto!important;flex:1 1 0;min-width:0}
  .cbtm-sk-trail>.cbtm-sk-gap{flex:1 0 100%!important;height:0}
  .cbtm-sk-ban{padding:22px 20px}
  .cbtm-sk-ban>.cbtm-sk-b:last-child{width:96px!important;height:96px!important;align-self:flex-start}
  .cbtm-sk-strip{grid-template-columns:1fr}
  .cbtm-sk-strip>span+span{border-left:0;border-top:1px solid var(--cbtl-line)}
  .cbtm-sk-foot{margin:24px -12px 0;padding:10px 12px}
}
@media (prefers-reduced-motion:reduce){.cbtm-sk-b::after{animation:none;display:none}}
`;

/** One grey block of the given size. */
function B({ w, h, r, style }: { w: number | string; h: number; r?: number; style?: CSSProperties }) {
    return <span className="cbtm-sk-b" style={{ width: w, height: h, ...(r != null ? { borderRadius: r } : null), ...style }} />;
}

/** The banner's shape: badge, two title lines, the date, the stamp's square. */
function BannerShape({ size }: { size: "page" | "drawer" }) {
    const page = size === "page";
    return (
        <span className="cbtm-sk-ban">
            <span style={{ flex: "1 1 0", minWidth: 0, display: "flex", flexDirection: "column", gap: page ? 18 : 10 }}>
                <B w={page ? 190 : 120} h={page ? 32 : 26} r={999} />
                <span style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                    <B w="78%" h={page ? 44 : 22} />
                    <B w="52%" h={page ? 44 : 22} />
                </span>
                <B w={page ? 260 : 150} h={12} />
            </span>
            <B w={page ? 200 : 72} h={page ? 200 : 72} r={page ? 100 : 36} />
        </span>
    );
}

export function ListingSkeleton({ size, label, footer }: { size: "page" | "drawer"; label: string; footer?: boolean }) {
    const page = size === "page";
    return (
        <div className="cbtm-sk" data-size={size} role="status" aria-busy="true" aria-label={label} data-testid="listing-skeleton">
            {page ? (
                // The trail and the host's buttons.
                <span className="cbtm-sk-row cbtm-sk-trail" style={{ marginBottom: 4 }}>
                    <B w={36} h={36} r={18} />
                    <B w={70} h={14} />
                    <B w={180} h={14} />
                    <B w={200} h={14} />
                    <span className="cbtm-sk-gap" style={{ flex: 1 }} />
                    <B w={110} h={44} r={12} />
                    <B w={90} h={44} r={12} />
                </span>
            ) : (
                <span className="cbtm-sk-row" style={{ justifyContent: "space-between" }}>
                    <B w={140} h={16} />
                    <B w={32} h={32} r={16} />
                </span>
            )}
            <BannerShape size={size} />
            {page && (
                <>
                    {/* Where it is now: four steps. */}
                    <span className="cbtm-sk-card">
                        <B w={120} h={12} />
                        <span className="cbtm-sk-trk">
                            {[0, 1, 2, 3].map((i) => (
                                <span key={i} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                                    <B w={52} h={52} r={14} />
                                    <B w={70} h={14} />
                                    <B w={50} h={12} />
                                </span>
                            ))}
                        </span>
                    </span>
                    {/* The three tiles: terms, sales, add-ons. */}
                    <span className="cbtm-sk-strip">
                        {[0, 1, 2].map((i) => (
                            <span key={i}>
                                <B w={40} h={40} r={10} />
                                <span style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                                    <B w="45%" h={12} />
                                    <B w="70%" h={16} />
                                </span>
                            </span>
                        ))}
                    </span>
                </>
            )}
            {/* One section: its head and two rows. */}
            <span style={{ display: "flex", flexDirection: "column", gap: 12, marginTop: page ? 14 : 4 }}>
                <span className="cbtm-sk-row" style={{ gap: 14 }}>
                    <B w={page ? 56 : 36} h={page ? 56 : 36} r={page ? 16 : 11} />
                    <span style={{ display: "flex", flexDirection: "column", gap: 8, flex: 1 }}>
                        <B w={page ? 220 : 140} h={page ? 26 : 16} />
                        <B w={page ? 300 : 180} h={12} />
                    </span>
                </span>
                <span className="cbtm-sk-card">
                    <B w="100%" h={14} />
                    <B w="82%" h={14} />
                    <B w="64%" h={14} />
                </span>
            </span>
            {page && footer && (
                <span className="cbtm-sk-foot">
                    <B w={110} h={12} />
                    <span style={{ flex: 1 }} />
                    <B w={150} h={48} r={12} />
                </span>
            )}
        </div>
    );
}
