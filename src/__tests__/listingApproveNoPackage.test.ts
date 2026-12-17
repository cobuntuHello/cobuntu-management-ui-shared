/**
 * Approve when no package is offered (4 Dec 2026), and Approve on free member
 * events.
 *
 * David asked TEJÁ House to carry a paid event. TEJÁ offers its only EVENT
 * package to its Circle tier, and David is not in it, so the bar offered only
 * "Pick a package", whose sheet was empty: a dead end. Core now says what
 * approving applies (`approveAtRate`, the community's standard rate) when the
 * seller is offered nothing, and the bar offers a primary "Approve at 0%".
 *
 * The same rule hid Approve on every FREE member event (`rate == null &&
 * kind === "event"`), which needs no terms at all.
 */
import { describe, it, expect } from "vitest";
import { decisionOf, type DecisionInput } from "../listings/v2/decision";
import { derive, type Snapshot } from "../listings/v2/derive";
import { makeSay } from "../listings/v2/copy";
import { ownerListingActions, reviewerListingActions } from "../listings/listingTransitions";

const say = makeSay();

function snap(o: Partial<Snapshot> = {}): Snapshot {
    return {
        seat: "community", kind: "event", status: "PENDING", isHidden: false, rate: null, paid: true, proposals: [], sellerUserId: "david",
        booking: null, money: null, topics: [], approvedAt: null, capacity: null, names: { community: "TEJÁ House", seller: "David" }, ...o,
    };
}

/** The bar as ListingPageV2 builds it: derive first, then the decision over it. */
function bar(o: Partial<Snapshot> & { approveAtRate?: number | null } = {}, over: Partial<DecisionInput> = {}) {
    const s = snap(o);
    const d = derive(s, say);
    const status = s.status;
    const x: DecisionInput = {
        seat: s.seat, kind: s.kind, status, isHidden: false, rate: s.rate, packageName: null, agreedAt: null,
        approvedAt: null, createdAt: "2026-12-02T09:00:00Z", sold: 0, names: s.names, room: null, rejectionReason: null, d,
        can: { decideBooking: false, setHidden: true, respond: true, propose: true, setStatus: true },
        reviewer: reviewerListingActions(status as any), owner: ownerListingActions(status as any),
        approveAtRate: s.approveAtRate, paid: s.paid,
        ...over,
    };
    return { d, decision: decisionOf(x, say) };
}

describe("a paid event whose seller is offered no package", () => {
    it("the community approves at the standard rate: Approve at 0% is the main move, no package to pick", () => {
        const { decision } = bar({ approveAtRate: 0 });
        expect(decision.tone).toBe("you");
        expect(decision.title).toBe("Ready to publish");
        expect(decision.sub).toBe("At TEJÁ House's standard commission.");
        const approve = decision.moves.find((m) => m.id === "approve");
        expect(approve).toMatchObject({ label: "Approve at 0%", primary: true });
        expect(approve?.disabled).toBeFalsy();
        expect(decision.moves.map((m) => m.id)).not.toContain("pickPackage");
    });

    it("says a standard rate above 0% in the button", () => {
        const { decision } = bar({ approveAtRate: 12 });
        expect(decision.moves.find((m) => m.id === "approve")?.label).toBe("Approve at 12%");
    });

    it("the standard rate wins over an unagreed rate left on the row: it is what approving applies", () => {
        const { decision } = bar({ rate: 8, approveAtRate: 0 });
        expect(decision.moves.find((m) => m.id === "approve")?.label).toBe("Approve at 0%");
        expect(decision.sub).toBe("At TEJÁ House's standard commission.");
    });

    it("nothing blocks it: the terms are not missing, and the checklist says what it goes live on", () => {
        const { d } = bar({ approveAtRate: 0 });
        expect(d.approveNeedsTerms).toBe(false);
        expect(d.blockers).toEqual([]);
        expect(d.checks).toContainEqual({ ok: true, text: "Commission: no commission on event tickets", step: 2 });
        expect(d.steps.money.tone).toBe("done");
    });

    it("the seller waits for the community, with no package to pick", () => {
        const { decision } = bar({ seat: "seller", approveAtRate: 0 });
        expect(decision.tone).toBe("them");
        expect(decision.title).toBe("TEJÁ House publishes it next");
        expect(decision.sub).toBe("At TEJÁ House's standard commission.");
        expect(decision.moves.map((m) => m.id)).toEqual(["withdraw"]);
    });

    it("even if a host passes a stale derive, the decision itself does not ask for a package", () => {
        const s = snap();
        const d = { ...derive(s, say), approveNeedsTerms: true };
        const decision = decisionOf({
            seat: "community", kind: "event", status: "PENDING", isHidden: false, rate: null, packageName: null, agreedAt: null,
            approvedAt: null, createdAt: null, sold: 0, names: s.names, room: null, rejectionReason: null, d,
            can: { decideBooking: false, setHidden: true, respond: true, propose: true, setStatus: true },
            reviewer: reviewerListingActions("PENDING" as any), owner: ownerListingActions("PENDING" as any),
            approveAtRate: 0,
        }, say);
        expect(decision.moves.find((m) => m.id === "approve")?.label).toBe("Approve at 0%");
    });
});

describe("a paid event whose seller IS offered packages: unchanged", () => {
    it("asks the community to pick a package first, with no Approve", () => {
        const { d, decision } = bar({ approveAtRate: null });
        expect(d.approveNeedsTerms).toBe(true);
        expect(decision.title).toBe("Pick a package to agree the terms");
        expect(decision.moves.map((m) => [m.id, !!m.primary])).toEqual([["changeTerms", false], ["decline", false], ["pickPackage", true]]);
    });

    it("asks the seller to pick how the community lists it", () => {
        const { decision } = bar({ seat: "seller" });
        expect(decision.title).toBe("Pick how TEJÁ House lists it");
        expect(decision.moves.map((m) => m.id)).toEqual(["withdraw", "pickPackage"]);
    });
});

describe("a free member event", () => {
    it("shows Approve: there are no terms to agree", () => {
        const { d, decision } = bar({ paid: false });
        expect(d.approveNeedsTerms).toBe(false);
        expect(decision.title).toBe("Ready to publish");
        expect(decision.moves.find((m) => m.id === "approve")).toMatchObject({ label: "Approve & publish", primary: true });
        expect(decision.moves.find((m) => m.id === "approve")?.disabled).toBeFalsy();
    });

    it("says nothing is sold rather than naming a commission", () => {
        expect(bar({ paid: false }).decision.sub).toBe("Nothing is sold, so there is nothing to split.");
        expect(bar({ seat: "seller", paid: false }).decision.sub).toBe("Nothing is sold, so there is nothing to split.");
    });
});

describe("a rate the seller agreed on the community's host link (Gili's 25% at TEJÁ, 17 Dec 2026)", () => {
    it("the community reads it as the seller's agreed rate, never as its standard commission", () => {
        const { decision } = bar({ approveAtRate: 25 }, { hostAgreedRate: 25 });
        expect(decision.moves.find((m) => m.id === "approve")?.label).toBe("Approve at 25%");
        expect(decision.sub).toBe("At the 25% David agreed on your host link.");
    });

    it("the seller reads the terms they agreed", () => {
        const { decision } = bar({ seat: "seller", approveAtRate: 25 }, { hostAgreedRate: 25 });
        expect(decision.sub).toBe("At 25%.");
    });

    it("a rate approving applies that is not the agreed one stays the standard commission", () => {
        const { decision } = bar({ approveAtRate: 0 }, { hostAgreedRate: 25 });
        expect(decision.sub).toBe("At TEJÁ House's standard commission.");
    });
});
