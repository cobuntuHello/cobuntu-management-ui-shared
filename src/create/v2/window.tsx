"use client";

import * as React from "react";

/**
 * Turns on the playful WINDOW look for every dialog opened from inside a v2
 * create wizard (creation wizard v2, the approved boards' windows: ticket,
 * capacity, registration form, member prices, categories, tags).
 *
 * A context rather than a prop on each dialog, because the wizard's windows come
 * from several places (the shared ModalShell, each package's own Dialog) and the
 * same dialogs are also used on manage pages and in the admin, where they must
 * look as they always did. Context crosses portals, so a dialog that renders into
 * document.body still sees it.
 */
const V2WindowContext = React.createContext(false);

export function V2WindowProvider({ on = true, children }: { on?: boolean; children: React.ReactNode }) {
  return <V2WindowContext.Provider value={on}>{children}</V2WindowContext.Provider>;
}

/** True inside a v2 wizard. */
export function useV2Window(): boolean {
  return React.useContext(V2WindowContext);
}
