import * as React from "react";
import { RingText, hairline, tint, u } from "./draw";
import { Mark } from "./marks";
import type { CoverPalette } from "./palette";
import type { CoverComposition, CoverDevice, CoverFacts } from "./types";

/**
 * The three made-cover compositions. Each has ONE device (the seal, the big
 * type, the frame) and keeps everything else quiet.
 *
 *   seal      the name set around a circle, the date (or the kind's mark) inside
 *   masthead  the name large across the top, the date big in a corner
 *   plate     the name centred in a double frame, a short rule, the date and place
 *
 * Sizes: "card" for every card and thumbnail from about 100px up, "hero" for
 * wide page heroes (the seal moves beside the words), "tiny" under 100px,
 * where a cover keeps one fact: the date, or the kind's mark.
 */
export type CoverSize = "tiny" | "card" | "hero";

export interface CompositionProps {
    facts: CoverFacts;
    palette: CoverPalette;
    font: string;
    size: CoverSize;
}

const fill: React.CSSProperties = { position: "absolute", inset: 0, zIndex: 1 };
const centred: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center" };
/** Long names wrap and stop at this many lines rather than overflow the frame. */
const clamp = (lines: number): React.CSSProperties => ({
    display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden", overflowWrap: "anywhere",
});

/** The day, or day range, scaled down when it is a range. */
function dayScale(device: CoverDevice): number {
    return device.type === "date" && device.day.length > 2 ? 0.63 : 1;
}

function Seal({ facts, palette, font, size }: CompositionProps) {
    const { ink } = palette;
    const d = size === "tiny" ? 86 : 62;
    const { device } = facts;
    const centre = device.type === "date" ? (
        <div style={{ textAlign: "center", lineHeight: 0.9, color: ink }}>
            <div style={{ fontSize: `${(d * 0.3 * dayScale(device)).toFixed(2)}cqmin`, fontWeight: 700, whiteSpace: "nowrap" }}>{device.day}</div>
            <div style={{ fontSize: `${(d * 0.085).toFixed(2)}cqmin`, letterSpacing: ".12em", marginTop: `${(d * 0.03).toFixed(2)}cqmin` }}>{device.month}</div>
        </div>
    ) : (
        <Mark mark={device.mark} size={`${(d * 0.24).toFixed(2)}cqmin`} ink={ink} />
    );
    const seal = (
        <div style={{ position: "relative", width: `${d}cqmin`, height: `${d}cqmin`, flex: "none", fontFamily: font }}>
            <RingText title={facts.title} ink={ink} font={font} />
            <div style={{ ...fill, ...centred }}>{centre}</div>
        </div>
    );
    if (size === "tiny") return <div style={{ ...fill, ...centred }}>{seal}</div>;

    if (size === "hero") {
        return (
            <div style={{ ...fill, margin: u(10), display: "flex", alignItems: "center", gap: u(26), padding: `0 ${u(34)}`, boxShadow: hairline(ink) }}>
                {seal}
                <div style={{ color: ink, fontFamily: font, minWidth: 0 }}>
                    <div style={{ fontSize: u(30), fontWeight: 700, lineHeight: 1.04, ...clamp(3) }}>{facts.title}</div>
                    {facts.line && <div style={{ fontSize: u(12.5), opacity: 0.85, marginTop: u(10) }}>{facts.line}</div>}
                    {facts.detail && <div style={{ fontSize: u(12.5), opacity: 0.7 }}>{facts.detail}</div>}
                </div>
            </div>
        );
    }
    return (
        <div style={{ ...fill, inset: u(10), ...centred, flexDirection: "column", gap: u(14), boxShadow: hairline(ink) }}>
            {seal}
            <div style={{ textAlign: "center", color: ink, fontFamily: font, maxWidth: "84%" }}>
                {facts.line && <div style={{ fontSize: u(11.5), opacity: 0.85 }}>{facts.line}</div>}
                {facts.detail && <div style={{ fontSize: u(11.5), opacity: 0.7, ...clamp(1) }}>{facts.detail}</div>}
            </div>
        </div>
    );
}

/** The one fact a tiny cover keeps. */
function TinyFact({ facts, palette, font }: CompositionProps) {
    const { device } = facts;
    return (
        <div style={{ ...fill, ...centred, color: palette.ink, fontFamily: font }}>
            {device.type === "date" ? (
                <div style={{ lineHeight: 0.85, textAlign: "center" }}>
                    <div style={{ fontSize: `${(42 * dayScale(device)).toFixed(2)}cqmin`, fontWeight: 700, whiteSpace: "nowrap" }}>{device.day}</div>
                    <div style={{ fontSize: "12cqmin", letterSpacing: ".12em" }}>{device.month}</div>
                </div>
            ) : (
                <Mark mark={device.mark} size="42cqmin" ink={palette.ink} />
            )}
        </div>
    );
}

/** The masthead's corner: the big date, a product's seller, or "Date to be announced". */
function MastheadCorner({ facts }: { facts: CoverFacts }) {
    const { device } = facts;
    if (device.type === "date") {
        return (
            <div style={{ textAlign: "right", lineHeight: 0.85 }}>
                <div style={{ fontSize: u(58 * dayScale(device)), fontWeight: 700, whiteSpace: "nowrap" }}>{device.day}</div>
                <div style={{ fontSize: u(12), letterSpacing: ".14em", marginTop: u(4) }}>
                    {facts.time ? `${device.month} · ${facts.time}` : device.month}
                </div>
            </div>
        );
    }
    if (!facts.line) return null;
    if (facts.isEvent) {
        return <div style={{ textAlign: "right", fontSize: u(13), letterSpacing: ".04em", maxWidth: "50%" }}>{facts.line}</div>;
    }
    return (
        <div style={{ display: "flex", alignItems: "center", gap: u(8), fontSize: u(12), minWidth: 0 }}>
            {facts.avatarUrl && (
                <img src={facts.avatarUrl} alt="" style={{ width: u(26), height: u(26), borderRadius: "50%", objectFit: "cover", flex: "none" }} />
            )}
            <span style={clamp(1)}>{facts.line}</span>
        </div>
    );
}

function Masthead({ facts, palette, font, size }: CompositionProps) {
    const { ink } = palette;
    const place = facts.detail ? <div style={{ fontSize: u(11.5), opacity: 0.8, maxWidth: "50%", ...clamp(2) }}>{facts.detail}</div> : <span />;
    const corner = <MastheadCorner facts={facts} />;
    // Product cards carry a kind chip in their top corner: a product's title starts lower to clear it.
    const top = facts.isEvent ? 18 : 34;
    return (
        <div
            style={{
                ...fill, inset: u(10), padding: `${u(top)} ${u(18)} ${u(18)}`,
                display: "flex", flexDirection: "column", justifyContent: "space-between",
                color: ink, fontFamily: font, boxShadow: hairline(ink),
            }}
        >
            <div style={{ fontSize: u(size === "hero" ? 34 : 30), fontWeight: 700, lineHeight: 0.98, letterSpacing: "-.01em", ...clamp(4) }}>
                {facts.title}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: u(10) }}>
                {facts.isEvent ? <>{place}{corner}</> : <>{corner}{place}</>}
            </div>
        </div>
    );
}

function Plate({ facts, palette, font, size }: CompositionProps) {
    const { ink } = palette;
    return (
        <div style={{ ...fill, inset: u(10), boxShadow: hairline(ink) }}>
            <div
                style={{
                    position: "absolute", inset: u(5), padding: u(20), ...centred, flexDirection: "column", textAlign: "center",
                    color: ink, fontFamily: font, boxShadow: `inset 0 0 0 max(1px, ${u(1)}) ${tint(ink, 30)}`,
                }}
            >
                <div style={{ fontSize: u(size === "hero" ? 30 : 26), fontWeight: 700, lineHeight: 1.05, maxWidth: "90%", ...clamp(4) }}>{facts.title}</div>
                <div style={{ width: u(34), height: `max(1px, ${u(1.4)})`, background: palette.accent, margin: `${u(14)} 0` }} />
                {facts.line && <div style={{ fontSize: u(12.5), letterSpacing: ".04em" }}>{facts.line}</div>}
                {facts.detail && <div style={{ fontSize: u(12), opacity: 0.75, marginTop: u(3), ...clamp(1) }}>{facts.detail}</div>}
            </div>
        </div>
    );
}

const DRAW: Record<CoverComposition, (props: CompositionProps) => React.ReactNode> = { seal: Seal, masthead: Masthead, plate: Plate };

/**
 * A tiny cover keeps one fact. An event's tiny seal still shows its ring
 * around the date; every other tiny cover (a masthead, a plate, a product's
 * seal, whose ring would only circle its mark) draws the fact alone.
 */
export function Composition({ composition, ...props }: CompositionProps & { composition: CoverComposition }) {
    if (props.size === "tiny" && !(composition === "seal" && props.facts.isEvent)) return <TinyFact {...props} />;
    const Draw = DRAW[composition];
    return <Draw {...props} />;
}
