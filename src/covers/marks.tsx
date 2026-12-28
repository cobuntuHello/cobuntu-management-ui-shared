import * as React from "react";
import type { CoverMark } from "./types";

/*
 * The marks a cover shows where an event shows its date, as plain SVG so
 * one drawing serves the browser cover and the server-drawn image (Satori
 * renders plain SVG elements but not icon components).
 *
 * Paths from Lucide (ISC licence, https://lucide.dev): calendar-days,
 * file-text, package, graduation-cap and newspaper, on Lucide's 24-unit grid.
 */
type MarkNode =
    | ["path", { d: string }]
    | ["rect", { x: number; y: number; width: number; height: number; rx: number }]
    | ["polyline", { points: string }];

const MARK_NODES: Record<CoverMark, readonly MarkNode[]> = {
    calendar: [
        ["path", { d: "M8 2v4" }],
        ["path", { d: "M16 2v4" }],
        ["rect", { x: 3, y: 4, width: 18, height: 18, rx: 2 }],
        ["path", { d: "M3 10h18" }],
        ["path", { d: "M8 14h.01" }],
        ["path", { d: "M12 14h.01" }],
        ["path", { d: "M16 14h.01" }],
        ["path", { d: "M8 18h.01" }],
        ["path", { d: "M12 18h.01" }],
        ["path", { d: "M16 18h.01" }],
    ],
    digital: [
        ["path", { d: "M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2z" }],
        ["path", { d: "M14 2v5a1 1 0 0 0 1 1h5" }],
        ["path", { d: "M10 9H8" }],
        ["path", { d: "M16 13H8" }],
        ["path", { d: "M16 17H8" }],
    ],
    physical: [
        ["path", { d: "M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z" }],
        ["path", { d: "M12 22V12" }],
        ["polyline", { points: "3.29 7 12 12 20.71 7" }],
        ["path", { d: "m7.5 4.27 9 5.15" }],
    ],
    course: [
        ["path", { d: "M21.42 10.922a1 1 0 0 0-.019-1.838L12.83 5.18a2 2 0 0 0-1.66 0L2.6 9.08a1 1 0 0 0 0 1.832l8.57 3.908a2 2 0 0 0 1.66 0z" }],
        ["path", { d: "M22 10v6" }],
        ["path", { d: "M6 12.5V16a6 3 0 0 0 12 0v-3.5" }],
    ],
    article: [
        ["path", { d: "M15 18h-5" }],
        ["path", { d: "M18 14h-8" }],
        ["path", { d: "M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-4 0v-9a2 2 0 0 1 2-2h2" }],
        ["rect", { x: 10, y: 6, width: 8, height: 4, rx: 1 }],
    ],
};

/**
 * A mark in the ink. `size` is a CSS length in the browser (container units)
 * and a number of pixels on the server, where Satori needs fixed sizes.
 * `data-cover-mark` names the mark, so a host can tell which one a cover drew
 * without depending on how it is drawn.
 */
export function Mark({ mark, size, ink }: { mark: CoverMark; size: string | number; ink: string }) {
    return (
        <svg
            aria-hidden
            data-cover-mark={mark}
            viewBox="0 0 24 24"
            width={typeof size === "number" ? size : undefined}
            height={typeof size === "number" ? size : undefined}
            fill="none"
            stroke={ink}
            strokeWidth={1.4}
            strokeLinecap="round"
            strokeLinejoin="round"
            style={{ width: size, height: size, flex: "none" }}
        >
            {MARK_NODES[mark].map(([tag, attrs], i) => React.createElement(tag, { key: i, ...attrs }))}
        </svg>
    );
}
