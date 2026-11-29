import * as React from "react";
import { formatCount, formatMoney, formatNumber } from "../overview/format";
import { useSharedT } from "./index";
import { getSharedT } from "./core";

/**
 * The READER's locale, for every money figure and number this package prints.
 *
 * formatMoney and formatCount default to en-GB, so a Portuguese host read
 * "€30.00" on the Affiliates tab and "A COMUNIDADE FICA COM €0.00" on the
 * Overview, inside otherwise Portuguese pages (Impact Hub Porto, 28 and 29 Nov
 * 2026). The locale comes from the host's copy, `shared.managementUi.locale`,
 * which the community app sets per messages/<locale>.json (pt-PT, de-DE, ...).
 * A host with no copy provider gets the package English, whose value is en-GB.
 */

const accepted = new Map<string, boolean>();

/**
 * The candidate when Intl accepts it as a language tag, else the fallback.
 *
 * The host translator is used as is, so a host without the key answers with
 * the KEY ("shared.managementUi.locale") or something else that is not a
 * language tag. Anything Intl does not accept falls back, never a thrown
 * RangeError in the middle of a money view. Answers are cached: the listing
 * page's helpers ask once per figure.
 */
export function safeLocale(candidate: string | null | undefined, fallback = "en-GB"): string {
    if (!candidate || typeof candidate !== "string") return fallback;
    let ok = accepted.get(candidate);
    if (ok === undefined) {
        try {
            ok = Intl.NumberFormat.supportedLocalesOf([candidate]).length > 0;
        } catch {
            ok = false;
        }
        accepted.set(candidate, ok);
    }
    return ok ? candidate : fallback;
}

/**
 * The host's locale, or `override` when a caller passes a valid one.
 *
 * Components that already took a `locale` prop keep it: `useLocale(props.locale)`
 * honours what the host passed and fills in the host's copy when it passed
 * nothing, which is what the community app does on the manage page.
 */
export function useLocale(override?: string | null): string {
    const t = useSharedT("shared.managementUi");
    const host = safeLocale(t("locale"));
    return override ? safeLocale(override, host) : host;
}

/**
 * The host's locale outside a component, for plain helpers (the listing page's
 * money and percent). Reads the translator ManagementCopyProvider mirrors
 * during render (see getSharedT); a host with no provider gets en-GB.
 */
export function currentLocale(): string {
    return safeLocale(getSharedT("shared.managementUi")("locale"));
}

/** A `(cents) => string` formatter in the host's locale and this view's currency. */
export function useMoney(currency = "EUR", override?: string | null): (cents: number) => string {
    const locale = useLocale(override);
    return React.useCallback((cents: number) => formatMoney(cents, currency, locale), [currency, locale]);
}

/**
 * Counts and decimals in the host's locale: `num(12345)` is "12 345" in pt-PT,
 * "12,345" in en-GB; `num(6.5, { maximumFractionDigits: 1 })` is "6,5".
 */
export function useNumber(override?: string | null): (n: number, options?: Intl.NumberFormatOptions) => string {
    const locale = useLocale(override);
    return React.useCallback(
        (n: number, options?: Intl.NumberFormatOptions) => (options ? formatNumber(n, locale, options) : formatCount(n, locale)),
        [locale],
    );
}
