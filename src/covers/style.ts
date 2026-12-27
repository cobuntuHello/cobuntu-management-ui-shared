import { stableHash } from "../lib/stableHash";
import type { CoverComposition, CoverGround, CoverListing, CoverStyleId } from "./types";

export const COVER_COMPOSITIONS: readonly CoverComposition[] = ["seal", "masthead", "plate"];
export const COVER_GROUNDS: readonly CoverGround[] = ["brand", "deep", "page"];

/** All nine made covers, compositions first: the order the picker lists them in. */
export const COVER_STYLES: readonly CoverStyleId[] = COVER_COMPOSITIONS.flatMap((c) =>
    COVER_GROUNDS.map((g) => `${c}-${g}` as const),
);

export function isCoverStyle(value: unknown): value is CoverStyleId {
    return typeof value === "string" && (COVER_STYLES as readonly string[]).includes(value);
}

export function splitCoverStyle(style: CoverStyleId): { composition: CoverComposition; ground: CoverGround } {
    const [composition, ground] = style.split("-") as [CoverComposition, CoverGround];
    return { composition, ground };
}

/**
 * The made cover a listing shows: the host's choice when it is one of the
 * nine, otherwise the one its id picks. Seeded on the id and nothing else, so
 * a listing looks the same on every screen and keeps its cover when renamed.
 */
export function coverStyleFor(listing: Pick<CoverListing, "id" | "coverStyle">): CoverStyleId {
    if (isCoverStyle(listing.coverStyle)) return listing.coverStyle;
    const h = stableHash(listing.id || "listing");
    return `${COVER_COMPOSITIONS[h % 3]}-${COVER_GROUNDS[(h >>> 3) % 3]}`;
}
