/**
 * Money in the READER's locale for the Affiliates tab: "30,00 €" for a
 * Portuguese host, "€30.00" in English.
 *
 * The helpers moved to i18n/locale so the Overview, the Ledger and the listing
 * page share them; this path stays for the referrals components and anyone
 * who imported it here.
 */
export { safeLocale, useMoney } from "../i18n/locale";
