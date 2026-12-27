"use client";

import { createContext, createElement, useContext, type ReactNode } from "react";
import type { CoverBrand } from "./types";

/**
 * The community's brand for every cover below. The host app mounts it once
 * with the community's theme; a cover can still take a `brand` prop (the
 * admin previewing another community, a test).
 */
const CoverBrandContext = createContext<CoverBrand | null>(null);

/** With no provider and no prop: a neutral dark brand on a white page. */
export const NEUTRAL_COVER_BRAND: CoverBrand = { brandColor: "#1f2937" };

export function CoverBrandProvider({ brand, children }: { brand: CoverBrand | null | undefined; children?: ReactNode }) {
    return createElement(CoverBrandContext.Provider, { value: brand ?? null }, children);
}

export function useCoverBrand(override?: CoverBrand | null): CoverBrand {
    const fromHost = useContext(CoverBrandContext);
    return override ?? fromHost ?? NEUTRAL_COVER_BRAND;
}
