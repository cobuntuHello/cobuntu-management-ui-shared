"use client";

import * as React from "react";
import { useCoverBrand } from "./brand";
import { Composition, type CoverSize } from "./compositions";
import { useCoverCopy } from "./copy";
import { Paper, fontStack } from "./draw";
import { coverFacts } from "./facts";
import { listingImage } from "./image";
import { coverPalette } from "./palette";
import { coverStyleFor, splitCoverStyle } from "./style";
import type { CoverBrand, CoverListing, CoverStyleId } from "./types";

interface CoverCommonProps {
    listing: CoverListing;
    /** "card" (default) for cards and thumbnails, "hero" for wide page heroes, "tiny" under 100px. */
    size?: CoverSize;
    /** Defaults to the brand the host mounted with CoverBrandProvider. */
    brand?: CoverBrand | null;
    /**
     * Give it where the cover is the only thing naming the listing. Left out
     * (the usual case: the title is printed next to it), the cover is
     * decorative and hidden from screen readers.
     */
    alt?: string;
    /** Sizing and rounding come from the slot: the cover fills it. */
    className?: string;
}

function a11y(alt: string | undefined): React.HTMLAttributes<HTMLElement> {
    return alt ? { role: "img", "aria-label": alt } : { "aria-hidden": true };
}

/**
 * The cover fills its slot. Inline, not utility classes: the cover must lay
 * out the same in any host (an app, a server-drawn image, a test), whatever
 * CSS that host generates.
 */
const FILL: React.CSSProperties = { display: "block", width: "100%", height: "100%" };

export interface MadeCoverProps extends CoverCommonProps {
    /** Draw this one of the nine instead of the listing's own (the picker's previews). */
    coverStyle?: CoverStyleId;
}

/** The made cover alone, drawn from the listing's facts in the community's brand. */
export function MadeCover({ listing, size = "card", brand, alt, className, coverStyle }: MadeCoverProps) {
    const theme = useCoverBrand(brand);
    const { copy, locale } = useCoverCopy();
    const { composition, ground } = splitCoverStyle(coverStyle ?? coverStyleFor(listing));
    const palette = React.useMemo(() => coverPalette(theme, ground), [theme, ground]);
    const facts = React.useMemo(() => coverFacts(listing, locale, copy), [listing, locale, copy]);
    return (
        <div
            {...a11y(alt)}
            data-cover={`${composition}-${ground}`}
            className={className}
            /* isolation: the composition's layers stack with z-index 1 and 2;
               the cover keeps them to itself so a badge an app lays over the
               cover (a status pill, a price) still shows above the artwork. */
            style={{ ...FILL, position: "relative", overflow: "hidden", isolation: "isolate", containerType: "size", background: palette.ground }}
        >
            <Composition composition={composition} facts={facts} palette={palette} font={fontStack(theme.headingFont)} size={size} />
            <Paper />
        </div>
    );
}

export interface ListingCoverProps extends CoverCommonProps {
    /** Load the picture straight away: the first screen's hero. */
    priority?: boolean;
}

/**
 * What every screen shows for a listing: its own picture when it has one
 * (the same rule everywhere, see listingImage), otherwise its made cover.
 * A picture that fails to load falls back to the made cover too, so a dead
 * link never shows as a broken image.
 */
export function ListingCover({ listing, size = "card", brand, alt, className, priority }: ListingCoverProps) {
    const src = listingImage(listing, size === "hero" ? "wide" : "card");
    const [failed, setFailed] = React.useState<string | null>(null);
    if (!src || failed === src) {
        return <MadeCover listing={listing} size={size} brand={brand} alt={alt} className={className} />;
    }
    return (
        <img
            src={src}
            alt={alt ?? ""}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : undefined}
            decoding="async"
            onError={() => setFailed(src)}
            className={className}
            style={{ ...FILL, objectFit: "cover" }}
        />
    );
}
