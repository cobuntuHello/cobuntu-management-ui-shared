"use client";

import type { CSSProperties, ReactNode } from "react";
import { CONFETTI } from "./motion";

/**
 * The celebrations of the v2 create wizard: a tilted badge in the accent with
 * a burst of shapes around it, and a short confetti fall over the top of the
 * step. Decoration only (aria-hidden); the heading next to it says what
 * happened. Plays once on mount; reduced motion shows the badge, still.
 */

/** Deterministic, so server and client render the same pieces. */
function seeded(seed: number) {
  let x = seed;
  return () => {
    x = (x * 1103515245 + 12345) % 2147483648;
    return x / 2147483648;
  };
}

/** Inline styles that carry CSS custom properties (--x, --d, ...). */
const css = (o: Record<string, string | number>) => o as CSSProperties;

const STAR = "M12 1.5l2.6 7.9 7.9 2.6-7.9 2.6L12 22.5l-2.6-7.9L1.5 12l7.9-2.6z";

function Burst({ seed, radius }: { seed: number; radius: [number, number] }) {
  const r = seeded(seed);
  const pieces = Array.from({ length: 14 }, (_, i) => {
    const a = (2 * Math.PI * i) / 14 + r() * 0.3;
    const d = radius[0] + r() * (radius[1] - radius[0]);
    return { i, x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d), rot: Math.round(r() * 90), color: CONFETTI[i % CONFETTI.length] ?? "#cc8450" };
  });
  return (
    <>
      {pieces.map(({ i, x, y, rot, color }) =>
        i % 4 === 0 ? (
          <svg key={i} className="cw2-burst" width={14} height={14} viewBox="0 0 24 24" style={css({ "--x": `${x - 7}px`, "--y": `${y - 7}px`, color })}>
            <path fill="currentColor" d={STAR} />
          </svg>
        ) : (
          <i
            key={i}
            className="cw2-burst"
            style={css({
              "--x": `${x}px`, "--y": `${y}px`, "--r": `${rot}deg`,
              width: i % 4 === 3 ? 4 : 8, height: i % 4 === 3 ? 13 : 8,
              borderRadius: i % 4 === 1 ? 999 : 2, background: color,
            })}
          />
        ),
      )}
    </>
  );
}

/** The step's hero badge: whatever icon the step passes, in the accent. */
export function CelebrationBadge({ children, size = 76, seed = 3 }: { children: ReactNode; size?: number; seed?: number }) {
  return (
    <span aria-hidden className="relative flex-none" style={{ width: size, height: size }}>
      <Burst seed={seed} radius={[size * 0.62, size * 0.86]} />
      <span className="cw2-badge absolute inset-0 flex items-center justify-center overflow-hidden" style={{ borderRadius: size * 0.32 }}>
        {children}
      </span>
    </span>
  );
}

/** A short confetti fall across the top of the step, once. */
export function ConfettiRain({ seed = 11 }: { seed?: number }) {
  const r = seeded(seed);
  const drops = Array.from({ length: 36 }, (_, i) => {
    const w = 6 + Math.floor(r() * 6);
    return {
      i,
      left: `${Math.round(r() * 1000) / 10}%`,
      w,
      h: i % 3 ? w : w * 2,
      radius: i % 4 === 0 ? 999 : 2,
      d: `${(2.2 + r() * 1.2).toFixed(2)}s`,
      wait: `${(r() * 0.9).toFixed(2)}s`,
      dx: `${Math.round((r() - 0.5) * 120)}px`,
      rot: `${Math.round(360 + r() * 540)}deg`,
      color: CONFETTI[i % CONFETTI.length] ?? "#cc8450",
    };
  });
  return (
    <div aria-hidden className="cw2-rain">
      {drops.map((d) => (
        <i
          key={d.i}
          className="cw2-drop"
          style={css({
            left: d.left, width: d.w, height: d.h, borderRadius: d.radius, background: d.color,
            "--d": d.d, "--w": d.wait, "--dx": d.dx, "--rot": d.rot,
          })}
        />
      ))}
    </div>
  );
}
