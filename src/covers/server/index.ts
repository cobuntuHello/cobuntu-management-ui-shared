/**
 * The server-drawn cover (docs/features/listing-covers.md, phase 6). Import
 * this entry, not the package root, from a route or a server module: the
 * root also exports the browser covers and the picker, which are client
 * components.
 */
export { MadeCoverArt, artSize, type MadeCoverArtProps } from "./CoverArt";
export { coverCopyFrom, type CoverTranslate } from "../words";
export { listingImage, type CoverSlot } from "../image";
export { coverFromEvent, coverFromProduct, type EventForCover, type ProductForCover } from "../adapters";
export type { CoverBrand, CoverCopy, CoverListing } from "../types";
