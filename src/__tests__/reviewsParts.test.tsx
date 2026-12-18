/**
 * The Reviews tab's parts, moved from the community app so a partner site can
 * draw the app's own tab. What must hold:
 *   - English with no translator, the host's words with one (same keys as the
 *     app's `eventReviews.manage`, so the app's translator drops straight in);
 *   - read-only draws no reply or hide control;
 *   - a page with no settings to point at says the owner-wide setting is off
 *     without a link and without "only the owner can change this".
 */
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import {
  ReviewsHeading, ReviewsStatusCard, OwnerOffNote, RatingSummary, ReviewsEmpty, ReviewsList,
  ManagedReviewRow, StarDisplay, afterEventDonationConfig, REVIEWS_MANAGE_COPY_EN, reviewsTranslator,
  type ManagedReview,
} from "../reviews";
import * as pkg from "../index";

afterEach(cleanup);

const review = (over: Partial<ManagedReview> = {}): ManagedReview => ({
  id: "r1", rating: 4, comment: "Great night", isAnonymous: false, createdAt: "2026-12-10T12:00:00Z",
  hidden: false, hostReply: null,
  author: { userId: "u1", name: "Ana Costa", usertag: "ana", avatarUrl: null, email: null },
  ...over,
});

/** A next-intl stand-in: known keys in Portuguese, the namespaced key for the rest (as next-intl does). */
const ptT = (key: string, vars?: Record<string, string | number>) => {
  const pt: Record<string, string> = {
    heading: "Avaliações",
    collecting: "A recolher avaliações",
    reply: "Responder",
    count: `${vars?.count} avaliações`,
  };
  return pt[key] ?? `eventReviews.manage.${key}`;
};

describe("English by default", () => {
  it("heading, status card, summary, empty state and a row all read the package's English", () => {
    render(
      <>
        <ReviewsHeading audience="attendees" />
        <ReviewsStatusCard on audience="attendees" count={2} busy={false} onChange={() => {}} />
        <RatingSummary ratings={[5, 4]} needReply={1} hiddenComments={1} />
        <ReviewsEmpty />
        <ReviewsList>
          <ManagedReviewRow review={review()} busy={false} ownerName="TEJÁ House" onPatch={async () => true} locale="en-GB" />
        </ReviewsList>
      </>,
    );
    expect(screen.getByRole("heading", { name: "Reviews" })).toBeInTheDocument();
    expect(screen.getByText(REVIEWS_MANAGE_COPY_EN.headingBodyAttendees)).toBeInTheDocument();
    expect(screen.getByText("Collecting reviews")).toBeInTheDocument();
    expect(screen.getByText("Attendees are asked the morning after the event. 2 reviews so far.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Stop asking" })).toBeInTheDocument();
    expect(screen.getByText("4.5")).toBeInTheDocument();
    expect(screen.getByText("2 reviews")).toBeInTheDocument();
    expect(screen.getByText("1 needs a reply")).toBeInTheDocument();
    expect(screen.getByText("1 comment hidden")).toBeInTheDocument();
    expect(screen.getByText("No reviews yet")).toBeInTheDocument();
    expect(screen.getByText("Reply")).toBeInTheDocument();
    expect(screen.getByText("Hide comment")).toBeInTheDocument();
    expect(screen.getByText("10 Dec 2026")).toBeInTheDocument();
    expect(screen.getAllByRole("img", { name: "4 of 5 stars" }).length).toBeGreaterThan(0);
  });

  it("plural keys follow the count", () => {
    const t = reviewsTranslator(undefined);
    expect(t("count", { count: 1 })).toBe("1 review");
    expect(t("needReply", { count: 3 })).toBe("3 need a reply");
    expect(t("soFar", { count: 1 })).toBe("1 review so far.");
  });
});

describe("the host's translator", () => {
  it("overrides the keys it carries and falls back to English for the rest", () => {
    render(
      <>
        <ReviewsHeading audience="buyers" t={ptT} />
        <ReviewsStatusCard on audience="buyers" count={0} busy={false} onChange={() => {}} t={ptT} />
        <RatingSummary ratings={[5, 5, 4]} needReply={0} hiddenComments={0} t={ptT} />
        <ul><ManagedReviewRow review={review()} busy={false} ownerName="" onPatch={async () => true} t={ptT} /></ul>
      </>,
    );
    expect(screen.getByRole("heading", { name: "Avaliações" })).toBeInTheDocument();
    expect(screen.getByText("A recolher avaliações")).toBeInTheDocument();
    expect(screen.getByText("3 avaliações")).toBeInTheDocument();
    expect(screen.getByText("Responder")).toBeInTheDocument();
    // Missing from the host: English, never the key.
    expect(screen.getByText(REVIEWS_MANAGE_COPY_EN.headingBodyBuyers)).toBeInTheDocument();
    expect(screen.getByText("Hide comment")).toBeInTheDocument();
    expect(document.body.textContent).not.toContain("eventReviews.manage");
  });

  it("the stars take their own translator (the app keeps starsOf one level up)", () => {
    render(<StarDisplay value={3.6} t={(k, v) => (k === "starsOf" ? `${v?.count} de 5 estrelas` : k)} />);
    expect(screen.getByRole("img", { name: "4 de 5 estrelas" })).toBeInTheDocument();
  });
});

describe("read-only", () => {
  it("draws the review and its reply, with no reply or hide control", () => {
    render(
      <ul>
        <ManagedReviewRow
          review={review({ hostReply: { text: "Thank you!", at: "2026-12-11T09:00:00Z" } })}
          busy={false} ownerName="TEJÁ House" onPatch={async () => true} readOnly
        />
      </ul>,
    );
    expect(screen.getByText("Great night")).toBeInTheDocument();
    expect(screen.getByText("Reply from TEJÁ House")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("a moderator gets reply, remove reply and hide", () => {
    const onPatch = vi.fn(async () => true);
    render(
      <ul>
        <ManagedReviewRow review={review({ hostReply: { text: "Thanks", at: "2026-12-11T09:00:00Z" } })} busy={false} ownerName="" onPatch={onPatch} />
      </ul>,
    );
    expect(screen.getByRole("button", { name: "Edit reply" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove reply" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Hide comment" }));
    expect(onPatch).toHaveBeenCalledWith({ hidden: true });
  });

  it("the status card shows the state but no switch, and the empty state promises no reply", () => {
    render(
      <>
        <ReviewsStatusCard on={false} audience="attendees" count={0} busy={false} onChange={() => {}} readOnly />
        <ReviewsEmpty readOnly />
        <ReviewsHeading audience="attendees" readOnly />
      </>,
    );
    expect(screen.getByText("Not collecting reviews")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(REVIEWS_MANAGE_COPY_EN.emptyBodyList)).toBeNull();
    expect(screen.queryByText(REVIEWS_MANAGE_COPY_EN.headingBodyAttendees)).toBeNull();
  });
});

describe("OwnerOffNote and where its settings live", () => {
  it("with a settings URL and a viewer who can change it: the app's link", () => {
    render(<OwnerOffNote ownerType="USER" canChange ownerSettingsHref="/settings/preferences" />);
    const link = screen.getByRole("link", { name: "Change in settings" });
    expect(link.getAttribute("href")).toBe("/settings/preferences");
  });

  it("with a settings URL and a viewer who cannot: the app's 'only leaders' wording", () => {
    render(<OwnerOffNote ownerType="COMMUNITY" canChange={false} ownerSettingsHref="https://example.test/settings" />);
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.getByTestId("reviews-owner-off").textContent).toContain("Only community leaders can change this.");
  });

  it("null: no link, and no claim about who can change it", () => {
    render(<OwnerOffNote ownerType="COMMUNITY" canChange ownerSettingsHref={null} />);
    const note = screen.getByTestId("reviews-owner-off");
    expect(screen.queryByRole("link")).toBeNull();
    expect(note.textContent).toBe(REVIEWS_MANAGE_COPY_EN.ownerOffCommunity);
    expect(note.textContent).not.toMatch(/Only/);
  });
});

describe("style hooks", () => {
  it("cards say data-emui=card; buttons say primary or quiet", () => {
    render(
      <>
        <ReviewsStatusCard on={false} audience="attendees" count={0} busy={false} onChange={() => {}} />
        <RatingSummary ratings={[4]} needReply={0} hiddenComments={0} />
        <ReviewsList><ManagedReviewRow review={review()} busy={false} ownerName="" onPatch={async () => true} /></ReviewsList>
        <ReviewsEmpty />
      </>,
    );
    expect(screen.getByTestId("reviews-status").getAttribute("data-emui")).toBe("card");
    expect(screen.getByTestId("rating-summary").getAttribute("data-emui")).toBe("card");
    expect(screen.getByTestId("reviews-list").getAttribute("data-emui")).toBe("card");
    expect(screen.getByTestId("manage-empty-state").getAttribute("data-emui")).toBe("card");
    expect(screen.getByRole("button", { name: "Start asking" }).getAttribute("data-variant")).toBe("primary");
    expect(screen.getByRole("button", { name: "Reply" }).getAttribute("data-variant")).toBe("quiet");
    expect(screen.getByRole("button", { name: "Hide comment" }).getAttribute("data-variant")).toBe("quiet");
  });
});

describe("the package root", () => {
  it("exports every part", () => {
    for (const name of ["ReviewsHeading", "ReviewsStatusCard", "OwnerOffNote", "RatingSummary", "ReviewsEmpty", "ReviewsList", "ManagedReviewRow", "StarDisplay", "afterEventDonationConfig", "reviewsTranslator", "REVIEWS_MANAGE_COPY_EN"]) {
      expect((pkg as Record<string, unknown>)[name], name).toBeDefined();
    }
  });
});

describe("afterEventDonationConfig", () => {
  it("donations off entirely: suggestions, asked after the event only", () => {
    expect(afterEventDonationConfig({ afterEvent: false, blocker: "OFF", windowEndsAt: null, config: null, currency: "EUR" })).toEqual({
      enabled: true, mode: "fixed", currency: "EUR", amounts: [500, 1000, 2000], moments: { checkout: false, afterEvent: true },
    });
  });

  it("donations already on: keeps the host's setup and adds the after-event ask", () => {
    expect(afterEventDonationConfig({
      afterEvent: false, blocker: "NOT_ASKED", windowEndsAt: null, currency: "EUR",
      config: { enabled: true, mode: "pwyw", currency: "EUR", minAmount: 300, label: "Thanks", moments: { checkout: true, afterEvent: false } },
    })).toEqual({ enabled: true, mode: "pwyw", currency: "EUR", minAmount: 300, label: "Thanks", moments: { checkout: true, afterEvent: true } });
  });
});
