import { render, screen, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import { GatePage } from "../ui/GatePage";

describe("GatePage", () => {
  // ─── community_private ─────────────────────────────────────────────
  it("community_private: headlines with community name + sign-in CTA", () => {
    render(
      <GatePage
        gate={{ kind: "community_private", communityName: "PBN" }}
        returnTo="/events/sfn-01"
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: /PBN is a private community/i,
      }),
    ).toBeInTheDocument();
    const signIn = screen.getByRole("link", { name: /sign in/i });
    expect(signIn).toHaveAttribute(
      "href",
      "/login?returnTo=%2Fevents%2Fsfn-01",
    );
  });

  it("wears the 404/403 family look: 401 signed out, 403 once signed in or on the wrong tier", () => {
    const { rerender } = render(<GatePage gate={{ kind: "community_private", communityName: "PBN" }} returnTo="/feed" />);
    expect(screen.getByText("401")).toBeInTheDocument();
    rerender(<GatePage gate={{ kind: "community_private", communityName: "PBN" }} returnTo="/feed" viewerLoggedIn />);
    expect(screen.getByText("403")).toBeInTheDocument();
    rerender(
      <GatePage
        gate={{ kind: "wrong_tier", communityName: "PBN", requiredTiers: [{ id: "t1", name: "Gold" }] }}
        returnTo="/feed"
      />,
    );
    expect(screen.getByText("403")).toBeInTheDocument();
  });

  it("shows a monogram when the community has no logo", () => {
    render(<GatePage gate={{ kind: "community_private", communityName: "PBN" }} returnTo="/feed" />);
    expect(screen.getByText("P")).toBeInTheDocument();
  });

  it("community_private: shows secondary 'Apply to join' CTA for anonymous viewers", () => {
    render(
      <GatePage
        gate={{ kind: "community_private", communityName: "PBN" }}
        returnTo="/feed"
      />,
    );
    const apply = screen.getByRole("link", { name: /apply to join$/i });
    expect(apply).toHaveAttribute("href", "/apply?returnTo=%2Ffeed");
  });

  it("community_private + viewerLoggedIn: primary CTA flips to 'Apply to join $community', secondary hidden", () => {
    // Logged-in non-member can't be helped by /login (their auth already
    // works). Short-circuit to the apply form so they don't bounce off
    // the login page and back here.
    render(
      <GatePage
        gate={{ kind: "community_private", communityName: "PBN" }}
        returnTo="/events/sfn-01"
        viewerLoggedIn
      />,
    );
    const primary = screen.getByRole("link", { name: /apply to join PBN/i });
    expect(primary).toHaveAttribute(
      "href",
      "/apply?returnTo=%2Fevents%2Fsfn-01",
    );
    // No separate secondary "Apply" CTA — the primary already does it.
    // The muted "Back to {community}" escape button is always present, so
    // the link count is primary + back = 2.
    const allLinks = screen.getAllByRole("link");
    expect(allLinks).toHaveLength(2);
    expect(screen.getByRole("link", { name: /back to PBN/i })).toHaveAttribute("href", "/hub");
  });

  // ─── accessibility-aware secondary CTA ─────────────────────────────
  // A private community's accessibility (OPEN / APPLICATION / INVITE_ONLY)
  // is independent of its visibility, but the gate previously showed the
  // same "Apply to join" CTA regardless — a dead end under INVITE_ONLY,
  // since /apply hard-blocks the APPLY intent server-side (assertJoinable).
  describe("accessibility prop", () => {
    it('INVITE_ONLY: no "Apply to join" secondary CTA — applying is blocked server-side', () => {
      render(
        <GatePage
          gate={{ kind: "community_private", communityName: "PBN" }}
          returnTo="/feed"
          accessibility="INVITE_ONLY"
        />,
      );
      expect(screen.queryByRole("link", { name: /apply to join/i })).not.toBeInTheDocument();
      expect(screen.getByText(/invite from an existing member/i)).toBeInTheDocument();
      // Only the primary sign-in + the "Back to" escape hatch remain.
      expect(screen.getAllByRole("link")).toHaveLength(2);
    });

    it("INVITE_ONLY + viewerLoggedIn: primary CTA stays 'Sign in', does not route to /apply", () => {
      // Unlike OPEN/APPLICATION, a logged-in non-member here has nowhere
      // self-serve to go — /apply would reject them too.
      render(
        <GatePage
          gate={{ kind: "community_private", communityName: "PBN" }}
          returnTo="/feed"
          accessibility="INVITE_ONLY"
          viewerLoggedIn
        />,
      );
      const primary = screen.getByRole("link", { name: /^sign in$/i });
      expect(primary).toHaveAttribute("href", "/login?returnTo=%2Ffeed");
    });

    it('OPEN: secondary CTA relabels to "Join now" (no review step to "apply" into)', () => {
      render(
        <GatePage
          gate={{ kind: "community_private", communityName: "PBN" }}
          returnTo="/feed"
          accessibility="OPEN"
        />,
      );
      const cta = screen.getByRole("link", { name: /join now/i });
      expect(cta).toHaveAttribute("href", "/apply?returnTo=%2Ffeed");
      expect(screen.getByText(/join instantly/i)).toBeInTheDocument();
    });

    it("OPEN + viewerLoggedIn: primary CTA reads 'Join {community}', not 'Apply to join {community}'", () => {
      render(
        <GatePage
          gate={{ kind: "community_private", communityName: "PBN" }}
          returnTo="/feed"
          accessibility="OPEN"
          viewerLoggedIn
        />,
      );
      expect(screen.getByRole("link", { name: /^join pbn$/i })).toHaveAttribute(
        "href",
        "/apply?returnTo=%2Ffeed",
      );
    });

    it("accessibility omitted: unchanged 'Apply to join' behaviour (back-compat for admin / event-ui)", () => {
      render(
        <GatePage
          gate={{ kind: "community_private", communityName: "PBN" }}
          returnTo="/feed"
        />,
      );
      expect(screen.getByRole("link", { name: /apply to join$/i })).toBeInTheDocument();
    });

    it("the dead-end applies to every member-gated variant, not just community_private — INVITE_ONLY drops it on channel_members_only too", () => {
      render(
        <GatePage
          gate={{ kind: "channel_members_only", communityName: "Bela Escala", channelName: "#leaders" }}
          returnTo="/feed?channel=leaders-id"
          accessibility="INVITE_ONLY"
        />,
      );
      expect(screen.queryByRole("link", { name: /apply to join/i })).not.toBeInTheDocument();
    });
  });

  // ─── page_members_only ─────────────────────────────────────────────
  it("page_members_only: headlines with page name, not community name", () => {
    render(
      <GatePage
        gate={{
          kind: "page_members_only",
          communityName: "Café Owners",
          pageName: "Marketplace",
        }}
        returnTo="/marketplace"
      />,
    );
    expect(
      screen.getByRole("heading", { name: /Marketplace is for members/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/join Café Owners to see Marketplace/i)).toBeInTheDocument();
  });

  // ─── entity_members_only ───────────────────────────────────────────
  it("entity_members_only event: copy uses event title + entity type 'event'", () => {
    render(
      <GatePage
        gate={{
          kind: "entity_members_only",
          communityName: "PBN",
          entityName: "Q3 Strategy Session",
          entityType: "event",
        }}
        returnTo="/events/q3-strategy"
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: /Q3 Strategy Session is for members/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/this event/i)).toBeInTheDocument();
  });

  it("entity_members_only product: copy says 'this product'", () => {
    render(
      <GatePage
        gate={{
          kind: "entity_members_only",
          communityName: "Dimmo",
          entityName: "Mentor 1:1 Pack",
          entityType: "product",
        }}
        returnTo="/marketplace/mentor-pack"
      />,
    );
    expect(screen.getByText(/this product/i)).toBeInTheDocument();
  });

  // ─── channel_members_only ──────────────────────────────────────────
  it("channel_members_only: copy uses channel name + 'read' verb", () => {
    render(
      <GatePage
        gate={{
          kind: "channel_members_only",
          communityName: "Bela Escala",
          channelName: "#leaders",
        }}
        returnTo="/feed?channel=leaders-id"
      />,
    );
    expect(
      screen.getByRole("heading", { name: /#leaders is for members/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/read #leaders/i)).toBeInTheDocument();
  });

  // ─── wrong_tier ────────────────────────────────────────────────────
  it("wrong_tier single tier: collapses to one-line summary + shows tier in list with price", () => {
    render(
      <GatePage
        gate={{
          kind: "wrong_tier",
          communityName: "Bela Escala",
          channelName: "#gold-mentorship",
          requiredTiers: [
            { id: "seg-1", name: "Gold", priceLabel: "€50/month" },
          ],
        }}
        returnTo="/feed?channel=gold-mentorship-id"
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: /#gold-mentorship is for the Gold tier/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Gold")).toBeInTheDocument();
    expect(screen.getByText("€50/month")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /upgrade now/i }),
    ).toHaveAttribute(
      "href",
      expect.stringContaining("/membership?returnTo="),
    );
  });

  it("wrong_tier multiple tiers: generalises headline + renders all tiers", () => {
    render(
      <GatePage
        gate={{
          kind: "wrong_tier",
          communityName: "Bela Escala",
          channelName: "#vip",
          requiredTiers: [
            { id: "seg-1", name: "Gold", priceLabel: "€50/month" },
            { id: "seg-2", name: "Platinum", priceLabel: "€100/month" },
          ],
        }}
        returnTo="/feed?channel=vip-id"
      />,
    );
    expect(
      screen.getByRole("heading", {
        name: /#vip is for a higher membership tier/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Gold")).toBeInTheDocument();
    expect(screen.getByText("Platinum")).toBeInTheDocument();
    expect(screen.getByText("€50/month")).toBeInTheDocument();
    expect(screen.getByText("€100/month")).toBeInTheDocument();
  });

  it("wrong_tier: NO 'Apply to join' secondary CTA (viewer is already a member)", () => {
    render(
      <GatePage
        gate={{
          kind: "wrong_tier",
          communityName: "Bela Escala",
          channelName: "#gold-mentorship",
          requiredTiers: [{ id: "seg-1", name: "Gold" }],
        }}
        returnTo="/feed"
      />,
    );
    expect(screen.queryByRole("link", { name: /apply to join/i })).not.toBeInTheDocument();
  });

  // ─── Optional props ────────────────────────────────────────────────
  it("renders communityLogoUrl when provided, linked to the home route", () => {
    render(
      <GatePage
        gate={{ kind: "community_private", communityName: "PBN" }}
        returnTo="/"
        communityLogoUrl="https://cdn.example/pbn-logo.png"
      />,
    );
    const img = screen.getByAltText(/PBN logo/i);
    expect(img).toHaveAttribute("src", "https://cdn.example/pbn-logo.png");
    // The logo is an escape hatch — clickable back to /hub (default).
    expect(img.closest("a")).toHaveAttribute("href", "/hub");
  });

  it("renders a muted 'Back to {community}' escape button (default /hub, overridable)", () => {
    const { rerender } = render(
      <GatePage gate={{ kind: "page_members_only", communityName: "PBN", pageName: "Members" }} returnTo="/members" />,
    );
    expect(screen.getByRole("link", { name: /back to PBN/i })).toHaveAttribute("href", "/hub");
    rerender(
      <GatePage gate={{ kind: "page_members_only", communityName: "PBN", pageName: "Members" }} returnTo="/members" homeHref="/" />,
    );
    expect(screen.getByRole("link", { name: /back to PBN/i })).toHaveAttribute("href", "/");
  });

  it("applies brandColor to the primary CTA background", () => {
    render(
      <GatePage
        gate={{ kind: "community_private", communityName: "Bela Escala" }}
        returnTo="/"
        brandColor="#D4AF37"
      />,
    );
    const cta = screen.getByRole("link", { name: /sign in/i });
    expect(cta).toHaveStyle({ backgroundColor: "#D4AF37" });
  });

  it("defaults to a light zinc surface when no theme is passed (admin / un-themed communities unchanged)", () => {
    const { container } = render(
      <GatePage gate={{ kind: "community_private", communityName: "PBN" }} returnTo="/" />,
    );
    const surface = container.firstChild as HTMLElement;
    // zinc-50 bg / zinc-900 text — the previous hardcoded look, preserved.
    expect(surface).toHaveStyle({ backgroundColor: "#fafafa", color: "#18181b" });
  });

  it("applies a passed community theme to the surface, headline font, and CTA text", () => {
    const { container } = render(
      <GatePage
        gate={{ kind: "page_members_only", communityName: "Bela Escala", pageName: "Members" }}
        returnTo="/members"
        bgColor="#0A0A0A"
        textColor="#E0E0E0"
        headingFont="Playfair Display"
        brandColor="#D4AF37"
        brandTextColor="#0A0A0A"
      />,
    );
    const surface = container.firstChild as HTMLElement;
    // Dark community (e.g. Bela Escala) → the gate matches its theme.
    expect(surface).toHaveStyle({ backgroundColor: "#0A0A0A", color: "#E0E0E0" });
    expect(
      screen.getByRole("heading", { name: /Members is for members/i }),
    ).toHaveStyle({ fontFamily: "Playfair Display" });
    const cta = screen.getByRole("link", { name: /sign in/i });
    expect(cta).toHaveStyle({ backgroundColor: "#D4AF37", color: "#0A0A0A" });
  });

  it("honors custom signInHref / upgradeHref / applyHref overrides", () => {
    // Community-app could mount /signin instead of /login, /tiers instead
    // of /membership, etc. The component must respect overrides.
    render(
      <GatePage
        gate={{ kind: "community_private", communityName: "PBN" }}
        returnTo="/events/sfn-01"
        signInHref="/signin"
        applyHref="/join"
      />,
    );
    expect(
      screen.getByRole("link", { name: /^sign in$/i }),
    ).toHaveAttribute("href", "/signin?returnTo=%2Fevents%2Fsfn-01");
    expect(
      screen.getByRole("link", { name: /^apply to join$/i }),
    ).toHaveAttribute("href", "/join?returnTo=%2Fevents%2Fsfn-01");
  });

  it("returnTo with special characters is URL-encoded safely (no open-redirect surface)", () => {
    // Defense check: returnTo carries through verbatim to the FE; the
    // backend (PR-2.5) handles the actual open-redirect sanitization.
    // This component must at minimum URL-encode the value so query-string
    // injection isn't trivially possible.
    render(
      <GatePage
        gate={{ kind: "community_private", communityName: "PBN" }}
        returnTo="/events/abc?utm_source=ig&q=hello world"
      />,
    );
    const signIn = screen.getByRole("link", { name: /sign in/i });
    expect(signIn.getAttribute("href")).toContain(encodeURIComponent("/events/abc?utm_source=ig&q=hello world"));
    // No raw `&` or `?` from the returnTo bleeds through into the
    // outer query string.
    expect(signIn.getAttribute("href")).not.toContain("&utm_source");
  });

  // ─── not_in_membership (page tier allow-list, Option B) ────────────
  it("not_in_membership: says the page is not included, names no tier, offers no upgrade, only the way back", () => {
    render(
      <GatePage
        gate={{ kind: "not_in_membership", communityName: "PBN", pageName: "Blog" }}
        returnTo="/blog"
        viewerLoggedIn
      />,
    );
    expect(
      screen.getByRole("heading", { name: /Blog is not included in your membership/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Ask the PBN team if you think you should have access/i)).toBeInTheDocument();
    expect(screen.getByText("403")).toBeInTheDocument();
    // No upgrade, no sign-in, no apply: nothing true to offer.
    expect(screen.queryByRole("link", { name: /upgrade/i })).toBeNull();
    expect(screen.queryByRole("link", { name: /sign in|apply|join/i })).toBeNull();
    expect(screen.getByRole("link", { name: /back to PBN/i })).toHaveAttribute("href", "/hub");
  });
});
