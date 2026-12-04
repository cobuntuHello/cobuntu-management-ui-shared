/**
 * The Overview, the Ledger and the listing page print money and numbers in the
 * READER's locale (29 Nov 2026).
 *
 * Impact Hub Porto's Portuguese Overview read "A COMUNIDADE FICA COM €0.00"
 * and "de €0.00 recebidos": the community app passes no `locale` to
 * ManageOverview, so it printed en-GB. The locale now comes from the host's
 * copy (`shared.managementUi.locale`), the way the Affiliates tab got it in
 * 0.154.1. A host with no copy provider keeps en-GB; an explicit `locale` prop
 * still wins.
 */
import * as React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { ManagementCopyProvider } from "../i18n";
import { createSharedTranslator } from "../i18n/core";
import { MANAGEMENT_UI_MESSAGES_EN } from "../i18n/messages.en";
import { currentLocale, safeLocale, useLocale, useMoney, useNumber } from "../i18n/locale";
import { safeLocale as referralsSafeLocale, useMoney as referralsUseMoney } from "../referrals/money";
import { ManageOverview } from "../overview/ManageOverview";
import { TrendChart } from "../overview/TrendChart";
import { formatPercent } from "../overview/format";
import { ManageLedger } from "../ledger/ManageLedger";
import type { ItemLedger, LedgerMovement } from "../ledger/types";
import { defaultTranslate } from "../listings/copy";
import { money, percent } from "../listings/v2/format";
import type { OverviewStats } from "../overview/types";

/** The package English with only the locale swapped, as a Portuguese host would answer. */
function hostWith(locale: string) {
    const en = createSharedTranslator(MANAGEMENT_UI_MESSAGES_EN);
    return (key: string, values?: Record<string, unknown>) =>
        (key === "shared.managementUi.locale" ? locale : en(key, values as never));
}

const PT = hostWith("pt-PT");
const inPt = (ui: React.ReactElement) => render(<ManagementCopyProvider t={PT as never}>{ui}</ManagementCopyProvider>);

/*
 * Intl writes pt-PT's groups and the space before € as a no-break space
 * (U+00A0; some ICU builds use U+202F). SP matches either, or a plain
 * space where Testing Library has collapsed it.
 */
const SP = "[\\u00a0\\u202f ]";
/** A pattern with `_` where Intl puts its no-break space. */
const re = (pattern: string) => new RegExp(pattern.replace(/_/g, SP));

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);

const stats = (over: Partial<OverviewStats> = {}): OverviewStats => ({
    kind: "product",
    viewerRole: "community-leader",
    money: { net: 0, gross: 0, held: 0, due: 0, paid: 0, nextPayoutAt: null, currency: "EUR" },
    sold: 0,
    views: { total: 12345, unattributed: 0 },
    weekly: [],
    listings: [{
        listingId: "l1", communityId: "c1", communityName: "Impact Hub Porto", communityTag: "impact-hub-porto",
        status: "ACTIVE", commissionRate: 12.5, views: 800, sold: 100, gross: 0, net: 0,
    }],
    ...over,
});

const overview = (props: Record<string, unknown> = {}) =>
    <ManageOverview stats={stats()} listingHref={() => "#"} t={t} {...props} />;

/**
 * The hero's big figure: the paragraph right under its label. The label is
 * also a column header in the listings table, so the hero's is the <p>.
 */
function headline(label: string): string {
    const el = screen.getAllByText(label).find((n) => n.tagName === "P");
    return el?.nextElementSibling?.textContent ?? "";
}

afterEach(() => {
    cleanup();
    // currentResolved (the listing page's helpers read it) back to the default English.
    render(<ManagementCopyProvider><div /></ManagementCopyProvider>);
    cleanup();
});

describe("the Overview in a Portuguese host", () => {
    it("the headline money reads 0,00 €, and its sub-line too", () => {
        inPt(overview());
        expect(headline("The community keeps")).toMatch(re("^0,00_€$"));
        expect(screen.getByText(re("^of 0,00_€ taken, after fees$"))).toBeInTheDocument();
        expect(document.body.textContent).not.toContain("€0.00");
    });

    it("a count uses Portuguese grouping", () => {
        inPt(overview());
        expect(screen.getByText(re("^12_345$"))).toBeInTheDocument();
        expect(screen.queryByText("12,345")).not.toBeInTheDocument();
    });

    it("percentages use the Portuguese decimal comma (conversion, commission)", () => {
        inPt(overview());
        expect(screen.getAllByText("12,5%").length).toBeGreaterThan(0);
        expect(document.body.textContent).toContain("12,5% commission");
        expect(document.body.textContent).not.toContain("12.5%");
    });

    it("an explicit locale prop still wins over the host's", () => {
        inPt(overview({ locale: "en-GB" }));
        expect(headline("The community keeps")).toBe("€0.00");
    });

    it("an explicit locale Intl refuses falls back to the host's, never a RangeError", () => {
        inPt(overview({ locale: "not a locale" }));
        expect(headline("The community keeps")).toMatch(re("^0,00_€$"));
    });
});

describe("the Overview with no copy provider", () => {
    it("stays en-GB: €0.00 and 12,345", () => {
        render(overview());
        expect(headline("The community keeps")).toBe("€0.00");
        expect(screen.getByText("12,345")).toBeInTheDocument();
        expect(screen.getAllByText("12.5%").length).toBeGreaterThan(0);
    });

    it("a host that answers the locale with its own key gets en-GB", () => {
        const echo = (key: string) => key;
        render(<ManagementCopyProvider t={echo as never}>{overview()}</ManagementCopyProvider>);
        expect(headline("The community keeps")).toBe("€0.00");
    });
});

describe("the trend chart prints its readout and scale in the host's locale", () => {
    const weekly = [
        { week: "2026-11-09", views: 9000, sold: 0, net: 0 },
        { week: "2026-11-16", views: 12000, sold: 2, net: 123456 },
    ];

    it("Portuguese: grouped views, the scale's top, money", () => {
        inPt(<TrendChart weekly={weekly} t={t} />);
        const fig = document.querySelector("figure")!.textContent ?? "";
        expect(fig).toMatch(re("12_000"));
        // The views scale tops out at a round 20 000.
        expect(screen.getByText(re("^20_000$"))).toBeInTheDocument();
        expect(fig).toMatch(re("1234,56_€"));
    });

    it("English without a provider", () => {
        render(<TrendChart weekly={weekly} t={t} />);
        expect(screen.getByText("20,000")).toBeInTheDocument();
        expect(document.querySelector("figure")!.textContent).toContain("€1,234.56");
    });
});

describe("the Ledger in a Portuguese host", () => {
    const movement = (over: Partial<LedgerMovement> = {}): LedgerMovement => ({
        key: "k1", kind: "sale", at: "2026-08-12T10:00:00.000Z", currency: "EUR", sign: 1,
        gross: 1999, communityCut: 200, sellerNet: 1642, status: "ESCROW",
        discount: { code: "SUMMER20", percentOff: 12.5, amount: 250, memberDiscount: 0, listUnitPrice: null },
        ...over,
    });
    const ledger: ItemLedger = { kind: "product", currency: "EUR", movements: [movement()] };

    it("money and the discount percent read Portuguese", () => {
        inPt(<ManageLedger ledger={ledger} t={defaultTranslate} />);
        const body = document.body.textContent ?? "";
        expect(body).toMatch(re("19,99_€"));
        expect(body).toContain("SUMMER20, 12,5% off");
        expect(body).not.toContain("€19.99");
    });

    it("stays en-GB with no provider", () => {
        render(<ManageLedger ledger={ledger} t={defaultTranslate} />);
        expect(document.body.textContent).toContain("€19.99");
    });
});

describe("the listing page's money and percent helpers", () => {
    it("read the host's locale once a provider has rendered", () => {
        inPt(<div />);
        expect(currentLocale()).toBe("pt-PT");
        expect(money(1698)).toMatch(re("^16,98_€$"));
        expect(percent(12.5)).toBe("12,5%");
        // An explicit locale still wins.
        expect(money(1698, "EUR", "en-GB")).toBe("€16.98");
    });

    it("are en-GB with no provider", () => {
        expect(currentLocale()).toBe("en-GB");
        expect(money(1698)).toBe("€16.98");
        expect(percent(12.5)).toBe("12.5%");
        expect(percent(10)).toBe("10%");
    });
});

describe("the hooks", () => {
    function Probe() {
        const locale = useLocale();
        const cash = useMoney("EUR");
        const num = useNumber();
        return <p data-testid="probe">{[locale, cash(3000), num(12345), num(6.5, { maximumFractionDigits: 1 })].join(" | ")}</p>;
    }

    it("useLocale, useMoney and useNumber follow the host", () => {
        inPt(<Probe />);
        expect(screen.getByTestId("probe").textContent).toMatch(re("^pt-PT \\| 30,00_€ \\| 12_345 \\| 6,5$"));
    });

    it("and default to en-GB", () => {
        render(<Probe />);
        expect(screen.getByTestId("probe").textContent).toBe("en-GB | €30.00 | 12,345 | 6.5");
    });

    it("the referrals path still exports the same helpers", () => {
        expect(referralsSafeLocale).toBe(safeLocale);
        expect(referralsUseMoney).toBe(useMoney);
    });

    it("formatPercent keeps decimals only when there are some", () => {
        expect(formatPercent(8, "en-GB")).toBe("8%");
        expect(formatPercent(6.5, "pt-PT")).toBe("6,5%");
        expect(formatPercent(0, "en-GB", 1, 1)).toBe("0.0%");
    });
});
