"use client";

/*
 * "use client" IS LOAD-BEARING. This module calls createContext when it
 * loads, and src/index.ts re-exports it, so any server-only module in a host
 * app that imports anything from the package root (the community app's
 * lib/nav-build.ts, reached from its blog share image) evaluated it under
 * React's server build, which has no createContext: "(0, f.createContext) is
 * not a function" and the app's production build failed (17 Dec 2026). As a
 * client module the server only sees a reference. Every module here that
 * creates a context carries the directive; contextModulesUseClient.test.ts
 * checks they all do.
 */
import { createContext, createElement, useContext, type ReactNode } from "react";

/**
 * WHERE THE SHARED PICKERS AND EDITOR CALL, WHEN THE HOST APP SAYS (T-518).
 *
 * The people pickers, the guest roster and the description editor's image
 * upload build Cobuntu app URLs by default (`${apiBaseUrl}/api/...`). A page
 * running on a partner site (tejahouse.com) cannot reach those: it talks to
 * Cobuntu through the partner contract, by its own proxy. The host app that
 * renders the page (the event package's partner client) passes the contract's
 * URLs here, once, and every picker inside uses them.
 *
 * This package knows nothing about partners: it only takes URLs. With no
 * routes given, every call is exactly what it was.
 *
 * With routes, people search is ALWAYS the given member search, even where
 * the app would search all of Cobuntu (the editor's mentions): a partner page
 * searches its own community and nobody else.
 */
export interface SharedRoutes {
  /** GET ?q=&excludeUserIds= -> { members: [{ id, name, usertag, profileImage }] } */
  memberSearch: string;
  /** GET -> { id, name, usertag, profileImage } | 404: someone found by their exact @usertag. */
  userByTag: (usertag: string) => string;
  /** GET -> the community roster, in the shape GET /communities/:tag/memberships answers. */
  roster: string;
  /** POST multipart `image` -> { url } */
  descriptionImages: string;
}

const SharedRoutesContext = createContext<SharedRoutes | null>(null);

export function SharedRoutesProvider({ routes, children }: { routes: SharedRoutes | null | undefined; children?: ReactNode }) {
  return createElement(SharedRoutesContext.Provider, { value: routes ?? null }, children);
}

/** The routes the host app passed, or null: build the app's own URLs. */
export function useSharedRoutes(): SharedRoutes | null {
  return useContext(SharedRoutesContext);
}
