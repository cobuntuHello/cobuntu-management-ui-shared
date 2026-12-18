import type { ManagedDonationStatus } from "./types";

/**
 * The config that turns the after-event ask ON from the Reviews tab, keeping
 * whatever the host already set up. Donations that were off entirely start
 * with suggestions and ask only after the event (the event is over, so a
 * sign-up ask would ask no one). Read-only fields (`available`) are left out.
 *
 * Pure, so any host can save it through its own transport.
 */
export function afterEventDonationConfig(status: ManagedDonationStatus): Record<string, unknown> {
  const c = status.config;
  if (c && c.enabled) {
    return {
      enabled: true, mode: c.mode, currency: c.currency,
      ...(c.amounts ? { amounts: c.amounts } : {}),
      ...(c.minAmount != null ? { minAmount: c.minAmount } : {}),
      ...(c.label ? { label: c.label } : {}),
      moments: { checkout: c.moments?.checkout !== false, afterEvent: true },
    };
  }
  return {
    enabled: true,
    mode: c?.mode ?? "fixed",
    currency: c?.currency || status.currency || "EUR",
    ...(c?.mode === "pwyw" ? (c.minAmount != null ? { minAmount: c.minAmount } : {}) : { amounts: c?.amounts?.length ? c.amounts : [500, 1000, 2000] }),
    ...(c?.label ? { label: c.label } : {}),
    moments: { checkout: false, afterEvent: true },
  };
}
