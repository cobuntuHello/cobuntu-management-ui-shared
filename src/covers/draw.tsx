import * as React from "react";
import { CalendarDays, FileText, GraduationCap, Package } from "lucide-react";
import type { CoverMark } from "./types";

/*
 * The drawing parts every made cover shares. Sizes are in container units
 * (cqmin, a hundredth of the cover's shorter side; the cover root sets
 * `container-type: size`), so one cover fits any slot without measuring it.
 * The designs were drawn on a 300px tile, so `u(px)` turns a size on that
 * tile into container units.
 */

/** A size drawn on the 300px design tile, in container units. */
export function u(px: number): string {
    return `${+(px / 3).toFixed(3)}cqmin`;
}

/** The community's heading font, then the app's, then the system's. */
export function fontStack(headingFont: string | null | undefined): string {
    const f = headingFont?.trim();
    if (!f) return "var(--heading-font, system-ui), system-ui, sans-serif";
    const family = /[,'"]/.test(f) ? f : `"${f}"`;
    return `${family}, system-ui, sans-serif`;
}

/** `ink` at `pct`% over transparent: hairlines and faint frames. */
export function tint(ink: string, pct: number): string {
    return `color-mix(in srgb, ${ink} ${pct}%, transparent)`;
}

/** A thin hairline inset in the cover. */
export function hairline(ink: string): string {
    return `inset 0 0 0 max(1px, ${u(1)}) ${tint(ink, 55)}`;
}

const GRAIN =
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='180' height='180'>" +
    "<filter id='p'><feTurbulence type='fractalNoise' baseFrequency='1.1' numOctaves='3' stitchTiles='stitch'/>" +
    "<feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 .5 0'/></filter>" +
    "<rect width='100%' height='100%' filter='url(%23p)'/></svg>\")";

const layer: React.CSSProperties = { position: "absolute", inset: 0, pointerEvents: "none", zIndex: 2 };

/** Paper grain and a soft vignette over the flat ground: what makes it read as print. */
export function Paper() {
    return (
        <>
            <span aria-hidden style={{ ...layer, backgroundImage: GRAIN, mixBlendMode: "soft-light", opacity: 0.7 }} />
            <span aria-hidden style={{ ...layer, background: "radial-gradient(120% 90% at 50% 40%, transparent 55%, rgba(0,0,0,.12) 100%)" }} />
        </>
    );
}

const MARKS: Record<CoverMark, typeof CalendarDays> = {
    calendar: CalendarDays,
    digital: FileText,
    physical: Package,
    course: GraduationCap,
};

/** A mark in the ink, `size` a CSS length. */
export function Mark({ mark, size, ink }: { mark: CoverMark; size: string; ink: string }) {
    const Icon = MARKS[mark];
    return <Icon aria-hidden color={ink} strokeWidth={1.4} style={{ width: size, height: size, flex: "none" }} />;
}

/** The ring's radius and the text's floor, in the seal's 100-unit box. */
const RING_RADIUS = 42;
const RING_MIN_CHARS = 34;

/**
 * The listing's name set around a circle, repeated until it closes the ring.
 * Drawn in a 100-unit box that scales with the seal.
 */
export function RingText({ title, ink, font }: { title: string; ink: string; font: string }) {
    const id = `cover-ring-${React.useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
    const unit = `${title.toLocaleUpperCase()}  ·  `;
    let text = unit;
    while (text.length < RING_MIN_CHARS) text += unit;
    const circumference = 2 * Math.PI * RING_RADIUS;
    const fontSize = Math.min(circumference / (text.length * 0.72), RING_RADIUS * 0.2);
    const r = RING_RADIUS;
    return (
        <svg aria-hidden viewBox="0 0 100 100" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", overflow: "visible" }}>
            <defs>
                <path id={id} d={`M 50,50 m -${r},0 a ${r},${r} 0 1,1 ${2 * r},0 a ${r},${r} 0 1,1 -${2 * r},0`} />
            </defs>
            <text fill={ink} fontWeight={600} fontSize={fontSize} style={{ fontFamily: font }}>
                <textPath href={`#${id}`} textLength={circumference - fontSize} lengthAdjust="spacing">
                    {text}
                </textPath>
            </text>
        </svg>
    );
}
