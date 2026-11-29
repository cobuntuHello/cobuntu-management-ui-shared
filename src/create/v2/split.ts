import type { MemberFee } from "../../lib/memberFee";

/**
 * Where one sale goes, in the smallest unit of its currency.
 *
 * The same rule the package picker (PackagePicker CommissionCard) and checkout
 * apply, written once for the v2 package step:
 *
 *   community   = the community's rate, of the price
 *   processing  = Stripe's estimate, of the price, ON TOP of Cobuntu's fee
 *   cobuntu     = Cobuntu's rate, of the member's SHARE (price - community),
 *                 plus its fixed part; 0 for a Premium seller
 *   keep        = what is left
 *
 * A free price takes nothing from anyone, fixed parts included.
 */
export interface SaleSplit {
  price: number;
  community: number;
  processing: number;
  cobuntu: number;
  keep: number;
}

export function splitSale(priceMinor: number, communityRate: number, fee: MemberFee): SaleSplit {
  if (!(priceMinor > 0)) return { price: 0, community: 0, processing: 0, cobuntu: 0, keep: 0 };
  const community = Math.round((priceMinor * communityRate) / 100);
  const share = priceMinor - community;
  const cobuntu = fee.premium ? 0 : Math.round((share * fee.rate) / 100) + fee.fixedCents;
  const processing = Math.round((priceMinor * fee.processing.rate) / 100) + fee.processing.fixedCents;
  const keep = Math.max(priceMinor - community - cobuntu - processing, 0);
  return { price: priceMinor, community, processing, cobuntu, keep };
}

/** "87.5": the share of the price the seller keeps, one decimal. */
export function keepPercent(split: SaleSplit): string {
  if (split.price <= 0) return "100";
  const pct = Math.round((split.keep / split.price) * 1000) / 10;
  return Number.isInteger(pct) ? String(pct) : pct.toFixed(1);
}
