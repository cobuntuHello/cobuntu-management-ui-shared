"use client";

import { type SharedT, useSharedT } from "../i18n";
import * as React from "react";
import { useState } from "react";
import { HandCoins, ChevronRight } from "lucide-react";
import { ModalIconWell, ModalCloseButton, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE } from "../ui/ModalShell";
import { resolveMoments, type DonationDraft, type DonationReceive, type SymbolFor } from "./types";
import { DonationsSection } from "./DonationsSection";
import { Collapse, Switch } from "./primitives";

/**
 * The responsive modal shell to open the settings in.
 *
 * Injected rather than taken from this package, and that is load-bearing. Each
 * management package has its OWN ModalShell: a centred dialog on desktop and a
 * bottom sheet with drag-to-dismiss on mobile. This package's own ModalShell is
 * a different component with a different API (title/subtitle/footer slots).
 * Using it here would have quietly replaced the mobile drawer on both apps,
 * which is not a change this consolidation is entitled to make.
 *
 * Both packages' shells already match this signature exactly.
 */
export type DonationsModalShell = React.ComponentType<{
  onClose: () => void;
  width?: string;
  children: React.ReactNode;
}>;

export interface DonationsFieldProps {
  donation: DonationDraft;
  onUpdate: (patch: Partial<DonationDraft>) => void;
  defaultCurrency: string;
  /** Currency code -> display symbol. See SymbolFor in ./types. */
  symbolFor: SymbolFor;
  /** "variant" for products, "ticket tier" for events. See DonationsSection. */
  tierNoun: string;
  /** The calling package's own responsive shell. */
  modalShell: DonationsModalShell;
  /** EVENTS: offer "When to ask" (sign-up / after the event). See DonationsSection. */
  showMoments?: boolean;
  /**
   * Can the host receive money right now? When not, the row offers "Connect
   * Stripe" instead of a switch, and an event that already takes donations
   * says it is not asking. Omitted = the caller does not know; the row
   * behaves as before.
   */
  receive?: DonationReceive;
  /**
   * What the ROW says as its own title. Omitted = "Donations", as before. The
   * event wizard sits the row under a "Donations" section heading of its own
   * (clean look, 16 Dec 2026), so it passes "Ask for donations" and the page
   * does not say the word twice. The dialog keeps its own title.
   */
  rowTitle?: string;
  /**
   * The row, drawn by the calling package so it matches that package's other
   * rows (the event and product wizards draw it with their own V2Row). Omitted
   * = a plain row of this file's own. The row only ever OPENS the window: the
   * on/off switch and every setting live inside it, so there is no toggle on
   * the row and nothing expands inline.
   */
  renderRow?: (row: DonationsRowProps) => React.ReactNode;
  /**
   * The Stripe + owner picture pair for the "Connect Stripe" notice in the
   * window: the host's picture on a personal listing, the community's icon on a
   * community-owned one. The package owns that component (it reads who owns
   * the listing), so it is passed in. Omitted = the Stripe tile alone.
   */
  stripePair?: React.ReactNode;
}

/** What a custom row needs to draw: a title, one line, the state on the right, and how to open. */
export interface DonationsRowProps {
  title: string;
  sub: string;
  /** "Off", "On" or "Needs Stripe". */
  value: string;
  /** The sub line is a warning (Stripe is not connected). */
  warn: boolean;
  onOpen: () => void;
}

/**
 * One-line summary of the current donation config, for the row.
 *
 * When donations are OFF this states the STATE rather than pitching the
 * feature. The row now carries its own switch, so "Let buyers add an optional
 * contribution…" read as an instruction to press something that wasn't there;
 * its neighbours ("Require approval", "Can be bought more than once") all
 * describe what they currently do.
 */
function summarize(d: DonationDraft, sym: string, t: SharedT, showMoments: boolean): string {
  if (!d.enabled) return showMoments ? t("summaryOffEvent") : t("summaryOff");
  let amounts: string;
  if (d.mode === "pwyw") {
    const min = (d.minAmount || "").trim();
    amounts = min ? t("summaryAnyMin", { min: `${sym}${min}` }) : t("anyAmount");
  } else {
    const list = d.amounts.filter((a) => a.trim());
    amounts = list.length ? list.map((a) => `${sym}${a}`).join(" · ") : t("suggestedAmounts");
  }
  if (!showMoments) return amounts;
  // Say WHEN, so the host never has to open the dialog to learn that their
  // donations also ask after the event.
  const m = resolveMoments(d.moments);
  const when = m.checkout && m.afterEvent ? t("summaryMomentsBoth") : m.checkout ? t("summaryMomentsCheckout") : t("summaryMomentsAfter");
  return `${when} · ${amounts}`;
}

/**
 * Donations on the create-wizard pricing step: ONE plain row that opens a
 * window. The on/off switch and every setting are inside the window.
 *
 * ── Why (approved mocks, 17 Dec 2026) ───────────────────────────────────────
 *
 * The row used to carry its own switch (so the window was never empty), and a
 * summary with Edit once it was on. Hosts found the card with a toggle
 * confusing: a switch on the row, settings that only exist behind another
 * control, and a summary that changed shape. Now it is the same as its
 * neighbours ("Event capacity", "Registration form"): icon, title, one line,
 * the current state on the right, a chevron. Everything about donations is
 * configured in one place, including turning them on or off.
 *
 * The window keeps a DRAFT. Save applies it, Cancel and the close button drop
 * it, so a host can open it, change their mind and leave nothing behind. (It
 * used to write through on every keystroke, which is why there was only a
 * Close button.)
 *
 * Donations remain listing-level, not per-tier: one prompt covers every tier.
 * `DonationsSection` is unchanged and keeps its `Collapse` for the manage
 * page, where it renders inside a tier card in `PriceEditModal`.
 */
export function DonationsField({
  donation, onUpdate, defaultCurrency, symbolFor, tierNoun, modalShell: ModalShell, showMoments = false, receive, rowTitle, renderRow, stripePair,
}: DonationsFieldProps) {
  const [open, setOpen] = useState(false);
  const t = useSharedT("shared.managementUi.donations");
  const sym = symbolFor(donation.currency || defaultCurrency);

  /*
   * No Stripe that takes charges: a host cannot switch donations on (the
   * server refuses it), so the row says so and the window explains and offers
   * the one step that fixes it, instead of a switch that only fails on save. A
   * host who already takes donations and lost Stripe can still switch them off.
   */
  const needsStripe = !!receive && !receive.ready;
  const blocked = needsStripe && !donation.enabled;
  const sub = blocked
    ? t("rowSubNeedsStripe")
    : needsStripe
      ? t("needsStripeEnabled")
      : donation.enabled
        ? summarize(donation, sym, t, showMoments)
        : t("rowSub", { tierNoun });
  const value = blocked ? t("stateNeedsStripe") : donation.enabled ? t("stateOn") : t("stateOff");
  const title = rowTitle ?? t("askForDonations");
  const onOpen = () => setOpen(true);

  return (
    <>
      {renderRow ? renderRow({ title, sub, value, warn: needsStripe, onOpen }) : (
        <button
          type="button"
          onClick={onOpen}
          data-testid="donations-row"
          className="group w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl bg-zinc-50 text-left transition-colors hover:bg-zinc-100 cursor-pointer"
        >
          <span className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-zinc-200 text-zinc-600">
            <HandCoins className="h-4 w-4" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-[13px] font-medium text-zinc-800">{title}</span>
            <span className={`block text-[11px] truncate ${needsStripe ? "text-amber-600" : "text-zinc-400"}`}>{sub}</span>
          </span>
          <span className="text-[13px] text-zinc-600">{value}</span>
          <ChevronRight className="h-4 w-4 shrink-0 text-zinc-300 transition-transform duration-150 group-hover:translate-x-0.5" />
        </button>
      )}

      {open && (
        <DonationsWindow
          donation={donation}
          onUpdate={onUpdate}
          defaultCurrency={defaultCurrency}
          symbolFor={symbolFor}
          tierNoun={tierNoun}
          modalShell={ModalShell}
          showMoments={showMoments}
          receive={receive}
          stripePair={stripePair}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** The window: the switch first, then the settings once it is on. */
function DonationsWindow({
  donation, onUpdate, defaultCurrency, symbolFor, tierNoun, modalShell: ModalShell, showMoments, receive, stripePair, onClose,
}: Omit<DonationsFieldProps, "rowTitle" | "renderRow"> & { showMoments: boolean; onClose: () => void }) {
  const t = useSharedT("shared.managementUi.donations");
  const [draft, setDraft] = useState<DonationDraft>(donation);
  const sym = symbolFor(draft.currency || defaultCurrency);
  const needsStripe = !!receive && !receive.ready;
  // Nothing can be switched ON without Stripe; an already-on setting can still be turned off.
  // Judged on what was SAVED, not on the draft: turning an on setting off must
  // not lock Save behind it.
  const switchLocked = needsStripe && !donation.enabled;
  const patch = (p: Partial<DonationDraft>) => setDraft((d) => ({ ...d, ...p }));
  const save = () => { onUpdate(draft); onClose(); };
  const state = switchLocked
    ? t("windowNeedsStripe")
    : draft.enabled
      ? t("windowOn", { summary: summarize(draft, sym, t, showMoments) })
      : t("windowOff");

  return (
    <ModalShell onClose={onClose} width="w-[520px]">
      {/*
        * A stable hook for partner stylesheets, so they need not find this
        * window by its icon. display: contents keeps the layout exactly as it
        * was: the shell is injected, and a real box here could change it.
        */}
      <div data-window="donations" style={{ display: "contents" }}>
      <div className="flex items-start gap-3 px-1">
        <ModalIconWell><HandCoins /></ModalIconWell>
        <div className="min-w-0 flex-1 self-center">
          <p className="text-[15px] font-semibold text-zinc-900">{t("title")}</p>
          <p className="text-[12.5px] text-zinc-500 mt-0.5 leading-snug">{t("windowIntro")}</p>
        </div>
        <ModalCloseButton onClose={onClose} label={t("close")} />
      </div>

      <div className="mt-4 px-1 space-y-3">
        {needsStripe && (
          <div role="note" data-testid="donations-stripe-notice" className="flex items-center gap-3 rounded-2xl bg-white p-3.5 shadow-sm ring-1 ring-zinc-100">
            {stripePair ?? (
              <span aria-hidden className="grid h-9 w-9 flex-none place-items-center rounded-[10px] text-[17px] font-extrabold text-[#fff]" style={{ background: "#635bff" }}>S</span>
            )}
            <div className="min-w-0 flex-1">
              <p className="text-[13.5px] font-semibold leading-snug text-zinc-900">{t("needsStripe")}</p>
              <p className="mt-0.5 text-[12px] leading-snug text-zinc-600">{t("needsStripeBody")}</p>
            </div>
            {receive?.onConnect && (
              <button
                type="button"
                onClick={receive.onConnect}
                className="flex-none h-9 rounded-[10px] px-3.5 text-[12.5px] font-semibold text-[color:var(--mg-on-fill,#fff)] cursor-pointer"
                style={{ background: "var(--mg-fill,#635bff)" }}
              >
                {t("connectStripe")}
              </button>
            )}
          </div>
        )}

        {/* The switch is the first thing in the window. */}
        <div className="flex items-center gap-4 rounded-2xl bg-white px-4 py-3.5 shadow-sm ring-1 ring-zinc-100">
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-medium text-zinc-900">{t("askForDonations")}</p>
            <p className="mt-0.5 text-[12px] text-zinc-500 leading-snug">{state}</p>
          </div>
          <Switch checked={draft.enabled} onChange={(v) => patch({ enabled: v })} disabled={switchLocked} label={t("enable")} />
        </div>

        <Collapse open={draft.enabled}>
          <div className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-zinc-100">
            {draft.enabled && (
              <DonationsSection
                donation={draft}
                onUpdate={patch}
                defaultCurrency={defaultCurrency}
                symbolFor={symbolFor}
                tierNoun={tierNoun}
                hideHeader
                showMoments={showMoments}
              />
            )}
          </div>
        </Collapse>
      </div>

      <div className="mt-6 flex items-center justify-end gap-2 px-1">
        <span className="mr-auto text-[12px] text-zinc-500">{switchLocked ? t("footerNeedsStripe") : draft.enabled ? t("footerOn") : t("footerOff")}</span>
        <button type="button" data-variant="secondary" onClick={onClose} className={MODAL_BUTTON_SECONDARY} style={MODAL_BUTTON_SECONDARY_STYLE}>
          {t("cancel")}
        </button>
        <button type="button" data-variant="primary" onClick={save} disabled={switchLocked} className={MODAL_BUTTON_PRIMARY} style={{ ...MODAL_BUTTON_PRIMARY_STYLE, ...(switchLocked ? { opacity: 0.45, cursor: "not-allowed" } : {}) }}>
          {t("save")}
        </button>
      </div>
      </div>
    </ModalShell>
  );
}
