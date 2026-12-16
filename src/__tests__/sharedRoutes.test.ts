import { describe, it, expect, vi, afterEach } from "vitest";
import { searchPeople, lookupUsertag } from "../lib/searchPeople";
import { fetchCommunityRoster } from "../lib/communityRoster";
import { createRichTextServices } from "../editor/RichTextServices";
import { discountCodesApi } from "../discountCodes/api";
import type { SharedRoutes } from "../lib/sharedRoutes";

/**
 * T-518: a page on a partner site (tejahouse.com) reaches Cobuntu through the
 * partner contract, never the app's routes. The host app passes the contract's
 * URLs (SharedRoutesProvider); every shared call then uses them, and with no
 * routes nothing changes.
 */

const API = "https://api.test";
const ROUTES: SharedRoutes = {
  memberSearch: "/api/cobuntu/me/events/e1/manage/people/search",
  userByTag: (t) => `/api/cobuntu/me/events/e1/manage/people/by-tag/${t}`,
  roster: "/api/cobuntu/me/events/e1/manage/roster",
  descriptionImages: "/api/cobuntu/me/events/e1/manage/description-images",
};

function stubFetch(body: any, ok = true) {
  const f = vi.fn(async (_url: string, _init?: RequestInit) => ({ ok, status: ok ? 200 : 404, json: async () => body }) as any);
  vi.stubGlobal("fetch", f);
  return f;
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("shared calls with the host app's routes", () => {
  it("people search goes to the given member search, even with no community (never all of Cobuntu)", async () => {
    const f = stubFetch({ members: [{ id: "u1", name: "Ana", usertag: "ana", profileImage: null }, { id: "me", name: "Me", usertag: "me", profileImage: null }] });
    const found = await searchPeople({ apiBaseUrl: API, communityTag: null, query: "a", excludeUserIds: ["x"], currentUserId: "me", routes: ROUTES });
    expect(f.mock.calls[0][0]).toBe(`${ROUTES.memberSearch}?q=a&excludeUserIds=x`);
    expect(found.map((p) => p.id)).toEqual(["u1"]);
  });

  it("the exact @usertag lookup and the roster use the given URLs", async () => {
    const f = stubFetch({ id: "z1", name: "Zoe", usertag: "zoe", profileImage: null });
    const zoe = await lookupUsertag({ apiBaseUrl: API, query: "@Zoe", routes: ROUTES });
    expect(f.mock.calls[0][0]).toBe(ROUTES.userByTag("zoe"));
    expect(zoe?.id).toBe("z1");

    const g = stubFetch({ members: [] });
    await fetchCommunityRoster({ apiBaseUrl: API, communityTag: "teja", routes: ROUTES });
    expect(g.mock.calls[0][0]).toBe(ROUTES.roster);
  });

  it("the editor's image upload and mentions use the given URLs", async () => {
    const f = stubFetch({ url: "https://cdn/x.png" });
    const services = createRichTextServices({ apiBaseUrl: API, routes: ROUTES });
    const url = await services.uploadImage!(new File(["x"], "x.png", { type: "image/png" }));
    expect(f.mock.calls[0][0]).toBe(ROUTES.descriptionImages);
    expect(url).toBe("https://cdn/x.png");

    const g = stubFetch({ members: [] });
    await services.searchPeople!("an", new AbortController().signal);
    expect(String(g.mock.calls[0][0])).toContain(ROUTES.memberSearch);
  });

  it("discount codes use the given collection URL", async () => {
    const f = stubFetch({ codes: [] });
    await discountCodesApi.list({ apiBaseUrl: API, communityTag: "teja", item: { kind: "event", id: "e1" }, url: "/api/cobuntu/me/events/e1/manage/discount-codes" });
    expect(f.mock.calls[0][0]).toBe("/api/cobuntu/me/events/e1/manage/discount-codes");
  });
});

describe("shared calls with no routes: the app's own, unchanged", () => {
  it("builds the app's URLs", async () => {
    const f = stubFetch({ members: [] });
    await searchPeople({ apiBaseUrl: API, communityTag: "teja", query: "a" });
    await fetchCommunityRoster({ apiBaseUrl: API, communityTag: "teja" });
    await discountCodesApi.list({ apiBaseUrl: API, communityTag: "teja", item: { kind: "event", id: "e1" } });
    const urls = f.mock.calls.map((c) => String(c[0]));
    expect(urls[0]).toBe(`${API}/api/communities/teja/members/search?q=a`);
    expect(urls[1]).toContain(`${API}/api/communities/teja/memberships?`);
    expect(urls[2]).toBe(`${API}/api/communities/teja/events/e1/discount-codes`);
  });
});
