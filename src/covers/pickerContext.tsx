"use client";

import * as React from "react";
import type { CoverUpload } from "./types";

/**
 * What the cover picker needs from the app, given once where the app mounts
 * CoverBrandProvider rather than through every package's config: the
 * MediaManager that shows the picker is drawn inside the event and product
 * packages, which then need no change for it (as MediaWholePhotoProvider).
 *
 *   loadUploads    "Your uploads": GET /api/users/me/cover-uploads. Left out,
 *                  the tab is not offered.
 *   communityName  named in the picker's intro ("in Pathseekers' colours").
 */
export interface CoverPickerServices {
    loadUploads?: () => Promise<CoverUpload[]>;
    communityName?: string | null;
}

const CoverPickerContext = React.createContext<CoverPickerServices>({});

export function CoverPickerProvider({ loadUploads, communityName, children }: CoverPickerServices & { children?: React.ReactNode }) {
    const value = React.useMemo(() => ({ loadUploads, communityName }), [loadUploads, communityName]);
    return <CoverPickerContext.Provider value={value}>{children}</CoverPickerContext.Provider>;
}

export function useCoverPickerServices(): CoverPickerServices {
    return React.useContext(CoverPickerContext);
}
