import type { CoverCopy } from "./types";

/**
 * A translator for the "shared.managementUi.cover" keys: next-intl's `t` on
 * the server, the package's `useSharedT` in the browser.
 */
export type CoverTranslate = (key: string, values?: Record<string, string | number>) => string;

/** The cover's words from a translator, so the browser and the server word a cover the same way. */
export function coverCopyFrom(t: CoverTranslate): CoverCopy {
    return {
        dateTba: t("dateTba"),
        online: t("online"),
        venueAndOnline: (venue) => t("venueAndOnline", { venue }),
        by: (name) => t("by", { name }),
        modules: (count) => t("modules", { count }),
        minRead: (count) => t("minRead", { count }),
    };
}
