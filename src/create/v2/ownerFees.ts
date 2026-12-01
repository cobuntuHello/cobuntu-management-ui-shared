"use client";

import { useEffect, useState } from "react";

/**
 * The fees the who-owns-this cards quote, read from the platform's fee config
 * rather than typed into copy, so the numbers on the card are the numbers the
 * sale is charged. Rates are fractions (0.015 = 1.5%); fixed amounts are cents.
 */
export interface OwnerFees {
  /** What Cobuntu keeps of a community-owned sale. */
  platformRate: number;
  /** What Cobuntu keeps of a member-seller's share. */
  memberSellerRate: number;
  memberSellerFixed: number;
  /** Stripe's card fee. */
  stripeRate: number;
  stripeFixed: number;
}

const cache = new Map<string, OwnerFees>();

function apiBase(): string {
  return (typeof process !== "undefined" && process.env?.NEXT_PUBLIC_API_URL) || "";
}

/** "1.5% + €0.25". A rate alone when there is no fixed part, and never "8.0000%". */
export function formatFeePair(rate: number, fixedCents: number, currencySymbol = "€"): string {
  const pct = `${Number((rate * 100).toFixed(2))}%`;
  if (!fixedCents) return pct;
  return `${pct} + ${currencySymbol}${(fixedCents / 100).toFixed(2)}`;
}

/**
 * The community's fee config, or null until it has loaded (or if it cannot be
 * read). Callers show a plain fallback for null instead of a made-up number.
 */
export function useOwnerFees(communityTag?: string): OwnerFees | null {
  const key = (communityTag ?? "").toLowerCase();
  const [fees, setFees] = useState<OwnerFees | null>(key ? cache.get(key) ?? null : null);
  useEffect(() => {
    if (!key || cache.has(key)) return;
    let live = true;
    fetch(`${apiBase()}/api/config/fees?communityTag=${encodeURIComponent(key)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!live || !d || typeof d.stripeRate !== "number") return;
        const next: OwnerFees = {
          platformRate: Number(d.platformRate) || 0,
          memberSellerRate: Number(d.memberSellerRate) || 0,
          memberSellerFixed: Number(d.memberSellerFixed) || 0,
          stripeRate: Number(d.stripeRate) + (Number(d.stripeTaxRate) || 0),
          stripeFixed: Number(d.stripeFixed) || 0,
        };
        cache.set(key, next);
        setFees(next);
      })
      .catch(() => undefined);
    return () => { live = false; };
  }, [key]);
  return fees;
}
