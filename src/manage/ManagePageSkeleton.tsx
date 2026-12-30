"use client";

import * as React from "react";

/**
 * The /manage page while the item loads (Dec 2026, the approved board "Manage
 * page loading skeleton"): the page's own shape in soft grey bones with a slow
 * shimmer, in place of a lone spinner.
 *
 * It mirrors the loaded page block for block, so when the data lands each bone
 * is replaced where it stands and nothing jumps:
 *   - the breadcrumbs and Preview;
 *   - the kind badge (two rows tall from 768px), the title, and the facts
 *     under it (an event: owner, when, where, state; a product or a course:
 *     owner, state);
 *   - the action buttons and the tabs;
 *   - the three access cards, the figure cards (five for an event, four for a
 *     product or a course), the chart and the payouts card.
 *
 * Literal colours, like the cards it stands in for, so a host theme cannot
 * repaint it. The shimmer stops for anyone who asks for reduced motion.
 */
export interface ManagePageSkeletonProps {
  kind: "event" | "product" | "course";
  /** Read to a screen reader while the page loads. Defaults to "Loading". */
  label?: string;
  className?: string;
}

const CSS = `
.cbtm-sk{display:block;color-scheme:light}
.cbtm-sk-b{display:block;border-radius:8px;background:linear-gradient(90deg,#efeff1 0%,#f7f7f8 40%,#efeff1 80%);background-size:200% 100%;animation:cbtm-sk 1.4s ease-in-out infinite}
@keyframes cbtm-sk{0%{background-position:100% 0}100%{background-position:-100% 0}}
@media (prefers-reduced-motion:reduce){.cbtm-sk-b{animation:none;background:var(--mg-well-flat,#efeff1)}}
.cbtm-sk-card{background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);border-radius:14px;padding:16px;box-sizing:border-box;min-width:0}
.cbtm-sk-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
.cbtm-sk-head{display:flex;gap:16px;margin-top:20px}
.cbtm-sk-badge{width:56px;height:56px;border-radius:15px;flex:none}
.cbtm-sk-titles{flex:1;min-width:0;display:flex;flex-direction:column;gap:8px}
.cbtm-sk-t2{display:block}
.cbtm-sk-facts{display:flex;flex-direction:column;gap:14px;margin-top:20px}
.cbtm-sk-fact{display:flex;align-items:center;gap:12px}
.cbtm-sk-fact>div{display:flex;flex-direction:column;gap:7px}
.cbtm-sk-acts{display:flex;gap:8px;margin-top:22px;overflow:hidden}
.cbtm-sk-acts>*{flex:none}
.cbtm-sk-tabs{display:flex;gap:22px;margin-top:24px;padding-bottom:13px;border-bottom:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);overflow:hidden}
.cbtm-sk-tabs>*{flex:none}
.cbtm-sk-acc{display:grid;grid-template-columns:1fr;gap:12px;margin-top:20px}
.cbtm-sk-acc .cbtm-sk-card{display:flex;gap:14px;align-items:center}
.cbtm-sk-acc .cbtm-sk-card>div{flex:1;display:flex;flex-direction:column;gap:8px}
.cbtm-sk-kpis{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:12px}
.cbtm-sk-kpis .cbtm-sk-card>*+*{margin-top:10px}
.cbtm-sk-kpis .cbtm-sk-card>:nth-child(2){margin-top:14px}
.cbtm-sk-lower{display:grid;grid-template-columns:1fr;gap:20px;margin-top:20px}
.cbtm-sk-bars{display:flex;align-items:flex-end;gap:6px;height:150px;margin-top:24px}
.cbtm-sk-bars>*{flex:1;border-radius:4px 4px 0 0}
.cbtm-sk-pay{display:flex;justify-content:space-between;padding:12px 0;border-top:1px solid color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent)}
@media (min-width:640px){
  .cbtm-sk-kpis{gap:14px}
  .cbtm-sk-kpis-4{grid-template-columns:repeat(4,minmax(0,1fr))}
  .cbtm-sk-card{padding:20px}
}
@media (min-width:768px){
  .cbtm-sk-head{gap:24px;margin-top:28px}
  .cbtm-sk-badge{width:120px;height:120px;border-radius:24px}
  .cbtm-sk-t2{display:none}
  .cbtm-sk-facts{flex-direction:row;flex-wrap:wrap;gap:16px 40px;margin-top:24px}
  .cbtm-sk-acts{gap:10px;margin-top:28px}
  .cbtm-sk-tabs{gap:32px;margin-top:30px}
  .cbtm-sk-acc{grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin-top:24px}
  .cbtm-sk-lower{grid-template-columns:1fr 1fr}
  .cbtm-sk-bars{height:190px}
}
@media (min-width:1180px){.cbtm-sk-kpis-5{grid-template-columns:repeat(5,minmax(0,1fr))}}
`;

/** One bone. Width as CSS (px or %), height in px. */
function B({ w, h, r = 8, className }: { w: string; h: number; r?: number; className?: string }) {
  return <span className={`cbtm-sk-b${className ? ` ${className}` : ""}`} style={{ width: w, height: h, borderRadius: r }} />;
}

function Fact({ lines }: { lines: 1 | 2 }) {
  return (
    <div className="cbtm-sk-fact">
      <B w="44px" h={44} r={12} />
      <div>
        <B w="130px" h={14} r={6} />
        {lines === 2 ? <B w="90px" h={11} r={6} /> : null}
      </div>
    </div>
  );
}

const BARS = [20, 34, 28, 46, 40, 58, 36, 62, 50, 70, 44, 66, 54, 72, 48, 60, 38, 52];
const ACTIONS = [104, 118, 126, 116, 122, 96];
const TABS = [70, 92, 56, 56, 48, 72, 62, 58, 54, 52];

export function ManagePageSkeleton({ kind, label = "Loading", className }: ManagePageSkeletonProps) {
  const isEvent = kind === "event";
  const kpis = isEvent ? 5 : 4;
  return (
    <div
      className={`cbtm-sk${className ? ` ${className}` : ""}`}
      role="status"
      aria-busy="true"
      aria-label={label}
      data-testid="manage-skeleton"
      data-kind={kind}
    >
      <style>{CSS}</style>
      <div aria-hidden="true">
        <div className="cbtm-sk-row">
          <B w="min(320px,60%)" h={16} r={6} />
          <B w="120px" h={44} r={10} />
        </div>

        <div className="cbtm-sk-head">
          {/* Sized by its class: 56px, two rows tall (120px) from 768px. */}
          <span className="cbtm-sk-b cbtm-sk-badge" />
          <div className="cbtm-sk-titles">
            <B w="min(620px,90%)" h={44} />
            <B w="60%" h={30} r={6} className="cbtm-sk-t2" />
            <div className="cbtm-sk-facts" data-testid="manage-skeleton-facts">
              <Fact lines={2} />
              {isEvent ? <Fact lines={2} /> : null}
              {isEvent ? <Fact lines={1} /> : null}
              <Fact lines={1} />
            </div>
          </div>
        </div>

        <div className="cbtm-sk-acts">
          {ACTIONS.map((w, i) => <B key={i} w={`${w}px`} h={44} r={10} />)}
        </div>
        <div className="cbtm-sk-tabs">
          {TABS.map((w, i) => <B key={i} w={`${w}px`} h={14} r={6} />)}
        </div>

        <div className="cbtm-sk-acc">
          {[0, 1, 2].map((i) => (
            <div key={i} className="cbtm-sk-card">
              <B w="52px" h={52} r={14} />
              <div>
                <B w="40%" h={11} r={6} />
                <B w="65%" h={20} r={6} />
                <B w="80%" h={11} r={6} />
              </div>
            </div>
          ))}
        </div>

        <div className={`cbtm-sk-kpis cbtm-sk-kpis-${kpis}`} data-testid="manage-skeleton-kpis">
          {Array.from({ length: kpis }, (_, i) => (
            <div key={i} className="cbtm-sk-card">
              <B w="48px" h={48} r={13} />
              <B w="55%" h={28} r={6} />
              <B w="70%" h={12} r={6} />
            </div>
          ))}
        </div>

        <div className="cbtm-sk-lower">
          <div className="cbtm-sk-card">
            <div className="cbtm-sk-row">
              <B w="110px" h={18} r={6} />
              <B w="min(260px,55%)" h={36} r={10} />
            </div>
            <div className="cbtm-sk-bars">
              {BARS.map((h, i) => <span key={i} className="cbtm-sk-b" style={{ height: `${h}%` }} />)}
            </div>
          </div>
          <div className="cbtm-sk-card">
            <B w="90px" h={18} r={6} />
            <div style={{ height: 22 }} />
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="cbtm-sk-pay">
                <B w="40%" h={12} r={6} />
                <B w="18%" h={12} r={6} />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
