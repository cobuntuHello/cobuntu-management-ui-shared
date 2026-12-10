/**
 * The listing page's loading skeleton (merged design; skeleton.tsx and THE
 * FIRST SCREEN in ListingPageV2.tsx).
 *
 * What it pins: the page never shows itself half-made. Before, the listing read
 * alone put the page up, and the footer, Submit and the tiles filled in (or sat
 * greyed out saying "Not agreed yet") while the packages and their splits were
 * still on their way. Now the page's shape stands in until every read the first
 * screen draws from has answered, then the page shows once, whole, and stays.
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act, waitFor } from "@testing-library/react";
import { FIRST_SCREEN_WAIT_MS, ListingPageV2 } from "../listings/v2/ListingPageV2";
import { SKELETON_CSS } from "../listings/v2/skeleton";
import type { ListingTransport } from "../listings/v2/transport";

function deferred<T>() {
    let resolve!: (v: T) => void;
    const promise = new Promise<T>((r) => { resolve = r; });
    return { promise, resolve };
}

const LISTING = {
    id: "lst", status: "ACTIVE", isHidden: false, commissionRate: 15, isPaid: true, listingPrice: { amount: 30, currency: "EUR" },
    createdAt: "2026-11-05T16:58:00Z", approvedAt: "2026-11-05T18:20:00Z", packageId: "co", package: { id: "co", name: "Co-run" },
    community: { id: "pbn", name: "PBN", communityTag: "pbn", iconUrl: null },
    requestedBy: { id: "hub", name: "Impact Hub Porto", usertag: "impacthub", profileImage: null },
    event: { id: "evt", name: "Food for Thought #2", slug: "fft-2", startDate: "2026-12-18T12:30:00Z", endDate: "2026-12-18T14:00:00Z", capacity: 40, images: [] },
};
const PACKAGES = [
    { id: "self", name: "Self-run", rate: 8, description: "We list it." },
    { id: "co", name: "Co-run", rate: 15, description: "Venue and sign-ups." },
];

/** A seller's transport whose packages and per-package money reads answer only when the test says so. */
function transport(opts: { packages?: Promise<any>; pkgMoney?: Promise<any> } = {}) {
    const t: ListingTransport & Record<string, any> = {
        listing: vi.fn(async () => LISTING),
        proposals: vi.fn(async () => []),
        topics: vi.fn(async () => []),
        // The listing's own money read answers at once; a read for one package waits on `pkgMoney`.
        money: vi.fn(async (o?: { packageId?: string }) => (o?.packageId && opts.pkgMoney ? opts.pkgMoney : null)),
        packages: vi.fn(() => opts.packages ?? Promise.resolve(PACKAGES)),
        setStatus: vi.fn(async () => {}),
        setHidden: vi.fn(async () => {}),
        propose: vi.fn(async () => {}),
        respond: vi.fn(async () => {}),
        openTopic: vi.fn(async () => {}),
        comment: vi.fn(async () => {}),
        setTopicDone: vi.fn(async () => {}),
        listingAddons: vi.fn(async () => ({ currency: "EUR", catalog: [], selections: [] })),
    };
    return t;
}

const mount = (t: ListingTransport, extra: Record<string, unknown> = {}) =>
    render(<ListingPageV2 transport={t} seat="seller" kind="event" backHref="/back" design="merged" {...extra} />);

const skeleton = () => screen.queryByTestId("listing-skeleton");
const title = () => screen.queryByRole("heading", { level: 1, name: "Food for Thought #2" });

afterEach(() => { vi.useRealTimers(); });

describe("the listing page's loading skeleton", () => {
    it("shows the page's shape, not a 'Loading' line, while the listing loads", () => {
        mount(transport());
        const sk = skeleton();
        expect(sk).toBeTruthy();
        expect(sk!.getAttribute("role")).toBe("status");
        expect(sk!.getAttribute("aria-busy")).toBe("true");
        // Its name is the page's "Loading" word, for screen readers; it shows no text.
        expect(sk!.getAttribute("aria-label")).toBe("Loading…");
        expect(sk!.textContent).toBe("");
        // The seller's page has a footer, so its skeleton draws one.
        expect(sk!.querySelector(".cbtm-sk-foot")).toBeTruthy();
    });

    it("holds the page back until the packages are in, then shows it whole", async () => {
        const packages = deferred<any>();
        const t = transport({ packages: packages.promise });
        mount(t);
        // The listing answers, the packages don't yet: still the skeleton, no half page.
        await waitFor(() => expect(t.packages).toHaveBeenCalled());
        expect(skeleton()).toBeTruthy();
        expect(title()).toBeNull();
        await act(async () => { packages.resolve(PACKAGES); });
        await screen.findByRole("heading", { level: 1, name: "Food for Thought #2" });
        expect(skeleton()).toBeNull();
    });

    it("waits for each package's split too, not just the package list", async () => {
        const pkgMoney = deferred<any>();
        const t = transport({ pkgMoney: pkgMoney.promise });
        mount(t);
        await waitFor(() => expect(t.money).toHaveBeenCalledWith({ packageId: "self" }));
        expect(skeleton()).toBeTruthy();
        expect(title()).toBeNull();
        await act(async () => { pkgMoney.resolve(null); });
        await screen.findByRole("heading", { level: 1, name: "Food for Thought #2" });
        expect(skeleton()).toBeNull();
    });

    it("shows the page anyway when a side read hangs", async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        const t = transport({ packages: new Promise(() => {}) });
        mount(t);
        await waitFor(() => expect(t.packages).toHaveBeenCalled());
        expect(skeleton()).toBeTruthy();
        await act(async () => { vi.advanceTimersByTime(FIRST_SCREEN_WAIT_MS + 10); });
        await waitFor(() => expect(title()).toBeTruthy());
        expect(skeleton()).toBeNull();
    });

    it("never comes back once the page has shown, even when the reads start over", async () => {
        const first = transport();
        const view = mount(first);
        await screen.findByRole("heading", { level: 1, name: "Food for Thought #2" });
        // A new transport starts every read again; the packages now hang.
        const again = transport({ packages: new Promise(() => {}) });
        view.rerender(<ListingPageV2 transport={again} seat="seller" kind="event" backHref="/back" design="merged" />);
        await waitFor(() => expect(again.packages).toHaveBeenCalled());
        expect(skeleton()).toBeNull();
        expect(title()).toBeTruthy();
    });

    it("draws the side panel's smaller shape, with no footer, in the drawer", () => {
        mount(transport(), { layout: "drawer", seat: "community" });
        const sk = skeleton();
        expect(sk?.getAttribute("data-size")).toBe("drawer");
        expect(sk!.querySelector(".cbtm-sk-foot")).toBeNull();
    });

    it("leaves the classic page as it was (host apps on the classic design)", () => {
        render(<ListingPageV2 transport={transport()} seat="seller" kind="event" backHref="/back" />);
        expect(skeleton()).toBeNull();
        expect(screen.getByText("Loading…")).toBeTruthy();
    });

    it("keeps the trail inside a phone's width: a shorter trail, the buttons on their own row", () => {
        expect(SKELETON_CSS).toMatch(/\.cbtm-sk-trail\{flex-wrap:wrap/);
        expect(SKELETON_CSS).toMatch(/\.cbtm-sk-trail>\.cbtm-sk-gap\{flex:1 0 100%/);
        mount(transport());
        expect(skeleton()!.querySelector(".cbtm-sk-trail .cbtm-sk-gap")).toBeTruthy();
    });

    it("stops the shimmer for people who ask for less motion", () => {
        expect(SKELETON_CSS).toMatch(/@media \(prefers-reduced-motion:reduce\)\{\.cbtm-sk-b::after\{animation:none/);
    });
});
