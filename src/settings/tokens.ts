/*
 * Colours for the Settings drawer and its modals, from the community's theme
 * tokens only, so they read in any community's colours and on a dark page. The
 * fallbacks are the plain light look the admin (which sets no tokens) gets.
 */
export const INK = "var(--text-color, #18181b)";
export const MUTED = "color-mix(in srgb, var(--text-color, #18181b) 58%, transparent)";
/** Disabled text and quiet glyphs (chevrons). */
export const FAINT = "color-mix(in srgb, var(--text-color, #18181b) 36%, transparent)";
/** Card and panel borders. */
export const HAIRLINE = "color-mix(in srgb, var(--text-color, #18181b) 10%, transparent)";
/** Between rows inside a card. */
export const DIVIDER = "color-mix(in srgb, var(--text-color, #18181b) 6%, transparent)";
export const SURFACE = "var(--bg-color, #ffffff)";
/** The drawer body behind the cards: a step off the page colour. */
export const SOFT = "color-mix(in srgb, var(--text-color, #18181b) 4%, var(--bg-color, #ffffff))";
export const BRAND = "var(--brand-color, #18181b)";
export const ERROR = "#b42318";

/** A keyboard focus ring in the brand colour, drawn inside the element. */
export const FOCUS_RING =
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[color:var(--brand-color,#18181b)]";
