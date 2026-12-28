import * as React from "react";
import { mixRgb, parseCssColor, rgbToHex } from "../../lib/color";
import { coverFacts } from "../facts";
import { Mark } from "../marks";
import { coverPalette, type CoverPalette } from "../palette";
import { coverStyleFor, splitCoverStyle } from "../style";
import type { CoverBrand, CoverComposition, CoverCopy, CoverDevice, CoverFacts, CoverListing } from "../types";
import { GRAIN_PNG } from "./grain";

/*
 * The made cover for the server-drawn image (Satori, through next/og): link
 * previews, JSON-LD, emails and the notification bell. The same compositions,
 * facts and palette as the browser cover (compositions.tsx), drawn with what
 * Satori renders:
 *
 *   browser                         here
 *   container units (cqmin)         pixels: the image's size is known
 *   color-mix() hairlines           the ink mixed into the ground beforehand
 *   inset box-shadow frames         borders
 *   SVG textPath ring               one rotated letter at a time
 *   feTurbulence grain              a tiled noise PNG (grain.ts)
 *
 * Satori lays out flex only: every box with more than one child says so.
 * It also fails the whole image on a picture it cannot load, so the caller
 * passes the seller's photo already loaded (a data URL) or none.
 */

export interface MadeCoverArtProps {
    listing: CoverListing;
    brand: CoverBrand;
    copy: CoverCopy;
    locale: string;
    width: number;
    height: number;
    /** A family the image loaded in weights 400 and 700. */
    fontFamily: string;
}

type ArtSize = "tiny" | "card" | "hero";

/** The browser's sizes, chosen from the image's shape: wide link previews draw the hero layout. */
export function artSize(width: number, height: number): ArtSize {
    if (Math.min(width, height) < 100) return "tiny";
    return width / height >= 1.5 ? "hero" : "card";
}

interface Ctx {
    facts: CoverFacts;
    palette: CoverPalette;
    font: string;
    size: ArtSize;
    /** A size drawn on the 300px design tile, in this image's pixels (the browser's `u`). */
    u: (px: number) => number;
    /** Hundredths of the image's shorter side (the browser's cqmin). */
    cq: (n: number) => number;
    /** The ink at `pct`% over the ground (the browser's `tint`). */
    tint: (pct: number) => string;
}

const centred: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center" };
const clamp = (lines: number): React.CSSProperties => ({
    display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: lines, overflow: "hidden",
});

function dayScale(device: CoverDevice): number {
    return device.type === "date" && device.day.length > 2 ? 0.63 : 1;
}

/** The thin frame every composition sits in, `inset` from the edge. */
function frame(c: Ctx, inset: number, pct = 55): React.CSSProperties {
    return { position: "absolute", left: inset, top: inset, right: inset, bottom: inset, border: `${Math.max(1, c.u(1))}px solid ${c.tint(pct)}` };
}

/** The listing's name around a circle, a letter at a time (Satori has no textPath). */
function Ring({ title, d, ink, font }: { title: string; d: number; ink: string; font: string }) {
    const unit = `${title.toLocaleUpperCase()}  ·  `;
    let text = unit;
    while (text.length < 34) text += unit;
    const letters = Array.from(text);
    // The browser's ring, in its 100-unit box: radius 42, letters sized to close it.
    const r = 0.42 * d;
    const fs = (Math.min((2 * Math.PI * 42) / (letters.length * 0.72), 42 * 0.2) * d) / 100;
    const step = 360 / letters.length;
    return (
        <>
            {letters.map((ch, i) => (
                <div
                    key={i}
                    style={{
                        position: "absolute", left: 0, top: 0, width: d, height: d, display: "flex", justifyContent: "center",
                        // Starts at the left, as the browser's path does, and runs clockwise.
                        transform: `rotate(${(-90 + (i + 0.5) * step).toFixed(2)}deg)`,
                    }}
                >
                    <div style={{ marginTop: d / 2 - r - fs * 0.8, fontSize: fs, lineHeight: 1, fontWeight: 700, color: ink, fontFamily: font }}>
                        {ch === " " ? "\u00a0" : ch}
                    </div>
                </div>
            ))}
        </>
    );
}

function SealDisc(c: Ctx, d: number) {
    const { facts, palette, font } = c;
    const { device } = facts;
    const centre = device.type === "date" ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 0.9, color: palette.ink, fontFamily: font }}>
            <div style={{ fontSize: d * 0.3 * dayScale(device), fontWeight: 700 }}>{device.day}</div>
            <div style={{ fontSize: d * 0.085, letterSpacing: d * 0.085 * 0.12, marginTop: d * 0.03 }}>{device.month}</div>
        </div>
    ) : (
        <Mark mark={device.mark} size={Math.round(d * 0.24)} ink={palette.ink} />
    );
    return (
        <div style={{ position: "relative", width: d, height: d, flex: "none", display: "flex" }}>
            <Ring title={facts.title} d={d} ink={palette.ink} font={font} />
            <div style={{ position: "absolute", left: 0, top: 0, width: d, height: d, ...centred }}>{centre}</div>
        </div>
    );
}

function Seal(c: Ctx) {
    const { facts, palette, font, size, u, cq } = c;
    const ink = palette.ink;
    if (size === "tiny") return <div style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, ...centred }}>{SealDisc(c, cq(86))}</div>;
    if (size === "hero") {
        return (
            <div style={{ ...frame(c, u(10)), display: "flex", alignItems: "center", padding: `0 ${u(34)}px` }}>
                {SealDisc(c, cq(62))}
                <div style={{ display: "flex", flexDirection: "column", marginLeft: u(26), color: ink, fontFamily: font, flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: u(30), fontWeight: 700, lineHeight: 1.04, ...clamp(3) }}>{facts.title}</div>
                    {facts.line && <div style={{ fontSize: u(12.5), opacity: 0.85, marginTop: u(10) }}>{facts.line}</div>}
                    {facts.detail && <div style={{ fontSize: u(12.5), opacity: 0.7 }}>{facts.detail}</div>}
                </div>
            </div>
        );
    }
    return (
        <div style={{ ...frame(c, u(10)), ...centred, flexDirection: "column" }}>
            {SealDisc(c, cq(62))}
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center", marginTop: u(14), color: ink, fontFamily: font, maxWidth: "84%" }}>
                {facts.line && <div style={{ fontSize: u(11.5), opacity: 0.85 }}>{facts.line}</div>}
                {facts.detail && <div style={{ fontSize: u(11.5), opacity: 0.7, ...clamp(1) }}>{facts.detail}</div>}
            </div>
        </div>
    );
}

function TinyFact(c: Ctx) {
    const { facts, palette, font, cq } = c;
    const { device } = facts;
    return (
        <div style={{ position: "absolute", left: 0, top: 0, right: 0, bottom: 0, ...centred, color: palette.ink, fontFamily: font }}>
            {device.type === "date" ? (
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", lineHeight: 0.85 }}>
                    <div style={{ fontSize: cq(42 * dayScale(device)), fontWeight: 700 }}>{device.day}</div>
                    <div style={{ fontSize: cq(12), letterSpacing: cq(12) * 0.12 }}>{device.month}</div>
                </div>
            ) : (
                <Mark mark={device.mark} size={Math.round(cq(42))} ink={palette.ink} />
            )}
        </div>
    );
}

function MastheadCorner(c: Ctx) {
    const { facts, u } = c;
    const { device } = facts;
    if (device.type === "date") {
        return (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", lineHeight: 0.85 }}>
                <div style={{ fontSize: u(58 * dayScale(device)), fontWeight: 700 }}>{device.day}</div>
                <div style={{ fontSize: u(12), letterSpacing: u(12) * 0.14, marginTop: u(4) }}>
                    {facts.time ? `${device.month} · ${facts.time}` : device.month}
                </div>
            </div>
        );
    }
    if (!facts.line) return null;
    if (facts.isEvent) {
        return <div style={{ display: "flex", textAlign: "right", fontSize: u(13), letterSpacing: u(13) * 0.04, maxWidth: "50%" }}>{facts.line}</div>;
    }
    return (
        <div style={{ display: "flex", alignItems: "center", fontSize: u(12), minWidth: 0 }}>
            {facts.avatarUrl && (
                <img src={facts.avatarUrl} alt="" width={u(26)} height={u(26)} style={{ borderRadius: u(13), objectFit: "cover", marginRight: u(8) }} />
            )}
            <div style={{ ...clamp(1) }}>{facts.line}</div>
        </div>
    );
}

function Masthead(c: Ctx) {
    const { facts, palette, font, size, u } = c;
    const place = facts.detail ? <div style={{ fontSize: u(11.5), opacity: 0.8, maxWidth: "50%", ...clamp(2) }}>{facts.detail}</div> : <div />;
    const corner = MastheadCorner(c) ?? <div />;
    // Product cards carry a kind chip in their top corner: a product's title starts lower to clear it.
    const top = facts.isEvent ? 18 : 34;
    return (
        <div
            style={{
                ...frame(c, u(10)), padding: `${u(top)}px ${u(18)}px ${u(18)}px`,
                display: "flex", flexDirection: "column", justifyContent: "space-between", color: palette.ink, fontFamily: font,
            }}
        >
            {/* The tight leading clips a last line's descenders (g, y) at the clamp: a little room below keeps them. */}
            <div style={{ fontSize: u(size === "hero" ? 34 : 30), fontWeight: 700, lineHeight: 0.98, letterSpacing: -0.01 * u(30), paddingBottom: u(4), ...clamp(4) }}>
                {facts.title}
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
                {facts.isEvent ? <>{place}{corner}</> : <>{corner}{place}</>}
            </div>
        </div>
    );
}

function Plate(c: Ctx) {
    const { facts, palette, font, size, u } = c;
    return (
        <div style={{ ...frame(c, u(10)), display: "flex" }}>
            <div
                style={{
                    ...frame(c, u(5), 30), padding: u(20), ...centred, flexDirection: "column", textAlign: "center",
                    color: palette.ink, fontFamily: font,
                }}
            >
                <div style={{ fontSize: u(size === "hero" ? 30 : 26), fontWeight: 700, lineHeight: 1.05, maxWidth: "90%", ...clamp(4) }}>{facts.title}</div>
                <div style={{ width: u(34), height: Math.max(1, u(1.4)), background: palette.accent, margin: `${u(14)}px 0` }} />
                {facts.line && <div style={{ fontSize: u(12.5), letterSpacing: u(12.5) * 0.04 }}>{facts.line}</div>}
                {facts.detail && <div style={{ fontSize: u(12), opacity: 0.75, marginTop: u(3), ...clamp(1) }}>{facts.detail}</div>}
            </div>
        </div>
    );
}

const DRAW: Record<CoverComposition, (c: Ctx) => React.ReactNode> = { seal: Seal, masthead: Masthead, plate: Plate };

/**
 * The listing's made cover at `width` x `height` pixels: its chosen style, or
 * the one its id picks, in the community's brand. Drawing the listing's own
 * picture instead, when it has one (`listingImage`), is the caller's step:
 * it loads the picture first and falls back to this when it cannot.
 */
export function MadeCoverArt({ listing, brand, copy, locale, width, height, fontFamily }: MadeCoverArtProps) {
    const { composition, ground } = splitCoverStyle(coverStyleFor(listing));
    const palette = coverPalette(brand, ground);
    const inkRgb = parseCssColor(palette.ink)!;
    const groundRgb = parseCssColor(palette.ground)!;
    const side = Math.min(width, height);
    const c: Ctx = {
        facts: coverFacts(listing, locale, copy),
        palette,
        font: fontFamily,
        size: artSize(width, height),
        u: (px) => +((px * side) / 300).toFixed(2),
        cq: (n) => +((n * side) / 100).toFixed(2),
        tint: (pct) => rgbToHex(mixRgb(inkRgb, groundRgb, pct / 100)),
    };
    // A tiny cover keeps one fact; an event's tiny seal keeps its ring (compositions.tsx).
    const body = c.size === "tiny" && !(composition === "seal" && c.facts.isEvent) ? TinyFact(c) : DRAW[composition](c);
    return (
        <div
            data-cover={`${composition}-${ground}`}
            style={{ position: "relative", display: "flex", width, height, overflow: "hidden", background: palette.ground }}
        >
            {body}
            <div style={{ position: "absolute", left: 0, top: 0, width, height, backgroundImage: `url(${GRAIN_PNG})`, backgroundRepeat: "repeat", backgroundSize: "96px 96px", mixBlendMode: "soft-light", opacity: 0.7 }} />
            <div style={{ position: "absolute", left: 0, top: 0, width, height, backgroundImage: "radial-gradient(ellipse at 50% 40%, rgba(0,0,0,0) 55%, rgba(0,0,0,0.12) 100%)" }} />
        </div>
    );
}
