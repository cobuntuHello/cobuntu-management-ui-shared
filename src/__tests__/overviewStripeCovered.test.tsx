/**
 * "Where the money goes" shows only what the owner paid, then a "Total fees"
 * row, and names card fees Cobuntu paid on an all-in member sale in a note
 * under Stripe instead of moving them between lines.
 *
 * Figures are Food for Thought #1 after ten tickets: the host was invoiced
 * PBN €22.08 + Cobuntu €7.60 and Stripe took €8.15 from her; Cobuntu paid the
 * €1.28 of Stripe on the one sale booked under the old all-in fee. The card
 * used to say Cobuntu €6.32 / Stripe €9.43.
 */
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import { PayoutsAndFees } from "../overview/PayoutsAndFees";
import { defaultTranslate } from "../listings/copy";
import type { OverviewMoney } from "../overview/types";

const t = (k: string, v?: Record<string, string | number>) => defaultTranslate(k, v);
const cash = (cents: number) =>
    new Intl.NumberFormat("en-GB", { style: "currency", currency: "EUR" }).format(cents / 100);

const breakdown = { vat: 6348, stripe: 815, cobuntu: 760, community: 2208, communityCut: 0, net: 30165 };
const paidOut = { scope: "user" as const, connected: true, payoutsEnabled: true, bankBrand: null, last4: null, country: null, currency: "eur" };

const money = (over: Partial<OverviewMoney> = {}): OverviewMoney => ({
    net: 30165, gross: 33948, held: 0, due: 0, paid: 30165, nextPayoutAt: null, currency: "EUR",
    breakdown, oneSale: null, free: false, stripeCovered: { amount: 128, sales: 1 },
    ...over,
});

afterEach(() => cleanup());

const renderCard = (over: Partial<OverviewMoney> = {}) =>
    render(
        <PayoutsAndFees
            money={money(over)}
            ownership="member"
            rates={{ cobuntuPct: null, communityPct: 8, sellerFeePct: 2.5, sellerFeeFixed: 0 }}
            destination={paidOut}
            t={t}
            cash={cash}
            broker={{ kind: "community", name: "PBN", imageUrl: null }}
            kind="event"
            sold={10}
        />,
    );

describe("what the host paid, and what Cobuntu covered", () => {
    it("shows Cobuntu and Stripe as charged to the host", () => {
        renderCard();
        expect(screen.getByText("€7.60")).toBeInTheDocument();
        expect(screen.getByText("€8.15")).toBeInTheDocument();
        expect(screen.queryByText("€6.32")).not.toBeInTheDocument();
        expect(screen.queryByText("€9.43")).not.toBeInTheDocument();
    });

    it("names the card fees Cobuntu covered under Stripe", () => {
        renderCard();
        expect(screen.getByText("Cobuntu covered €1.28 of card fees on 1 sale")).toBeInTheDocument();
    });

    it("says sales in the plural when it covered more than one", () => {
        renderCard({ stripeCovered: { amount: 300, sales: 3 } });
        expect(screen.getByText("Cobuntu covered €3.00 of card fees on 3 sales")).toBeInTheDocument();
    });

    it("totals every fee the host paid: commission + Cobuntu + Stripe", () => {
        const { container } = renderCard();
        const total = container.querySelector("[data-total-fees]");
        expect(total?.textContent).toContain("Total fees");
        expect(total?.textContent).toContain("€37.83");
    });

    it("has no note when Cobuntu covered nothing, or on an older backend", () => {
        const { container, unmount } = renderCard({ stripeCovered: null });
        expect(container.querySelector("[data-note]")).toBeNull();
        unmount();
        const older = renderCard({ stripeCovered: undefined });
        expect(older.container.querySelector("[data-note]")).toBeNull();
        expect(older.container.querySelector("[data-total-fees]")).not.toBeNull();
    });
});
