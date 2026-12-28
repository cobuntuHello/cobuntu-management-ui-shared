import { describe, expect, it } from "vitest";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { MadeCoverArt, artSize, coverCopyFrom, type CoverBrand, type CoverListing } from "../../covers/server";
import type { CoverEvent, CoverProduct } from "../../covers";

/*
 * The server-drawn made cover (backend docs/features/listing-covers.md,
 * phase 6): the browser cover's compositions in what Satori can render, for
 * link previews, emails and the bell.
 */

const WORDS: Record<string, string> = {
    dateTba: "Date to be announced",
    online: "Online",
    venueAndOnline: "{venue} and online",
    by: "by {name}",
    modules: "{count} modules",
};
const copy = coverCopyFrom((key, values) =>
    WORDS[key].replace(/\{(\w+)\}/g, (_, k: string) => String(values?.[k] ?? "")),
);
const brand: CoverBrand = { brandColor: "#0f5132", bgColor: "#ffffff", textColor: "#111111" };

function draw(listing: CoverListing, width = 1200, height = 630) {
    return renderToStaticMarkup(
        <MadeCoverArt listing={listing} brand={brand} copy={copy} locale="en-GB" width={width} height={height} fontFamily="Inter" />,
    );
}

const dinner: CoverEvent = {
    kind: "event", id: "e-dinner", name: "Long Table Dinner", coverStyle: "seal-deep",
    startDate: "2027-01-16T19:00:00Z", timezone: "Europe/Lisbon", locationFormat: "PHYSICAL", venueName: "Café Lua",
};

describe("MadeCoverArt", () => {
    it("draws the host's chosen style with the listing's facts", () => {
        const html = draw(dinner);
        expect(html).toContain('data-cover="seal-deep"');
        expect(html).toContain("Long Table Dinner");
        expect(html).toContain("Café Lua");
        expect(html).toContain(">16<");
    });

    it("uses only what Satori renders: pixels, mixed colours, borders, no SVG text path", () => {
        for (const style of ["seal-brand", "masthead-deep", "plate-page"]) {
            const html = draw({ ...dinner, coverStyle: style });
            expect(html).not.toMatch(/cqmin|color-mix|textPath|inset 0 0|container-type/);
        }
    });

    it("sets the seal's name around the ring one letter at a time", () => {
        const html = draw(dinner);
        expect(html.match(/rotate\(/g)?.length ?? 0).toBeGreaterThanOrEqual(34);
    });

    it("prints no date when the date is to be announced: the calendar mark, and the line says so", () => {
        const html = draw({ ...dinner, coverStyle: "seal-brand", startDate: null });
        expect(html).toContain("Date to be announced");
        expect(html).toContain("<svg");
        expect(html).not.toContain(">16<");
    });

    it("prints no place when it is for attendees only", () => {
        expect(draw({ ...dinner, locationHidden: true })).not.toContain("Café Lua");
    });

    it("names a course's seller and its modules", () => {
        const course: CoverProduct = { kind: "course", id: "c-money", name: "Money basics", coverStyle: "masthead-page", sellerName: "Ana Lopes", moduleCount: 4 };
        const html = draw(course, 600, 600);
        expect(html).toContain("by Ana Lopes");
        expect(html).toContain("4 modules");
    });

    it("picks the browser's size from the image's shape", () => {
        expect(artSize(1200, 630)).toBe("hero");
        expect(artSize(600, 600)).toBe("card");
        expect(artSize(64, 64)).toBe("tiny");
    });
});

describe("the server entry", () => {
    /** Every module the server entry reaches through relative imports. */
    function graph(file: string, seen = new Set<string>()): Set<string> {
        if (seen.has(file)) return seen;
        seen.add(file);
        const src = readFileSync(file, "utf8");
        for (const [, spec] of src.matchAll(/from "(\.{1,2}\/[^"]+)"/g)) {
            const base = resolve(dirname(file), spec);
            const next = [".ts", ".tsx", "/index.ts"].map((ext) => base + ext).find((f) => {
                try { readFileSync(f); return true; } catch { return false; }
            });
            if (next) graph(next, seen);
        }
        return seen;
    }

    it("reaches no client component and no icon component, so a route can import it", () => {
        const files = graph(resolve(__dirname, "../../covers/server/index.ts"));
        expect(files.size).toBeGreaterThan(5);
        for (const f of files) {
            const src = readFileSync(f, "utf8");
            expect(src, f).not.toMatch(/^"use client"/m);
            expect(src, f).not.toContain("lucide-react");
        }
    });
});
