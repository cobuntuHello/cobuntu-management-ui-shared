import * as React from "react";
import { formatMoney } from "../overview/format";
import { useSharedT } from "../i18n";

/**
 * Money in the READER's locale: "30,00 €" for a Portuguese host, "€30.00" in
 * English.
 *
 * formatMoney defaults to en-GB, so the Affiliates tab printed "€30.00" and
 * "€4.50" inside an otherwise Portuguese page (Impact Hub Porto, 28 Nov 2026).
 * The locale comes from the host's copy, `shared.managementUi.locale`, which
 * the community app sets per messages/<locale>.json (pt-PT, de, ...).
 *
 * The host translator is used as is, so a host without the key answers with
 * the KEY ("shared.managementUi.locale") or something else that is not a
 * language tag. Anything Intl does not accept falls back to en-GB, never a
 * thrown RangeError in the middle of a money view.
 */
export function safeLocale(candidate: string | null | undefined, fallback = "en-GB"): string {
    if (!candidate || typeof candidate !== "string") return fallback;
    try {
        return Intl.NumberFormat.supportedLocalesOf([candidate]).length > 0 ? candidate : fallback;
    } catch {
        return fallback;
    }
}

/** A `(cents) => string` formatter in the host's locale and this view's currency. */
export function useMoney(currency = "EUR"): (cents: number) => string {
    const t = useSharedT("shared.managementUi");
    const locale = safeLocale(t("locale"));
    return React.useCallback((cents: number) => formatMoney(cents, currency, locale), [currency, locale]);
}
