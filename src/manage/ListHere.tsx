"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { ChevronRight, Plus, X } from "lucide-react";
import { useSharedT } from "../i18n";
import type { CategoryOption } from "../filters";
import type { MemberFee } from "../lib/memberFee";
import type { CreateKindV2 } from "../create/createWizardV2";
import { WizardButton } from "../create/CreateStepRail";
import { LiveStep, RequestSentStep } from "../create/v2/AfterCreate";
import { PackageStep, canRequest, type PackageOption, type PricedTier } from "../create/v2/PackageStep";
import { WizardMotionStyles } from "../create/v2/motion";
import { Select } from "../ui/Select";
import { LAYERS } from "../ui/layers";
import { useScrollLock } from "../ui/useScrollLock";

/**
 * "List it here" on an item's Communities tab (events, products, courses).
 *
 * The tab offers ONE community: the one whose app the host is on. Never a
 * picker of every community they belong to (that is the multi-community step,
 * planned but not built). What shows depends on that community's listing of
 * the item, read from the overview the tab already loads:
 *
 *   none / withdrawn   the card: "Ask to list it here" (or "List it here" for
 *                      someone who runs the community's listings: instant)
 *   PENDING            a row, waiting; the whole row opens Manage listing
 *   REVOKED, never     a row, they said no; the whole row opens Manage listing
 *     approved
 *   ACTIVE / PAUSED    nothing here: the community is one of the listed rows
 *
 * The button opens the creation wizard's own listing steps, full screen
 * (the user, 11 Dec 2026): the package comparison (nothing preselected, every
 * description in full, the split hidden until a pick), the category, then the
 * wizard's Request sent or live screen. Same components, same rules; nothing
 * here re-implements them.
 */

export interface ListHereCommunity {
  tag: string;
  name: string;
  iconUrl: string | null;
}

/** The item's listing in the community, as the overview read sends it. */
export interface HereListing {
  listingId: string;
  status: string;
  approvedAt: string | null;
  requestedAt?: string | null;
  packageName?: string | null;
  commissionRate?: number | null;
}

export type HereState = "ask" | "waiting" | "declined" | "listed";

/**
 * What the tab shows for the community you are on.
 *
 * REVOKED covers both "the leaders said no" and "the community dropped it
 * later"; only a listing that was never approved is a "no". One that was
 * approved and later dropped has a history on its own page, so it reads as
 * declined too rather than offering a fresh request the server would refuse
 * (a listing row already exists).
 */
export function hereStateOf(listing: HereListing | null | undefined): HereState {
  const s = String(listing?.status ?? "");
  if (!listing || s === "" || s === "CANCELLED") return "ask";
  if (s === "PENDING") return "waiting";
  if (s === "REVOKED" || s === "REJECTED") return "declined";
  return "listed";
}

/**
 * Conversion for one community's row: how many of the people who viewed the
 * item from that community went on to take it (events: sign-ups, free or
 * paid; products and courses: sales). Null when nobody viewed it, so the row
 * shows a dash, never 0% of nothing.
 */
export function conversionOf(taken: number | null | undefined, views: number | null | undefined): number | null {
  const v = Number(views ?? 0);
  if (!Number.isFinite(v) || v <= 0 || taken === null || taken === undefined) return null;
  const n = Number(taken);
  if (!Number.isFinite(n) || n < 0) return null;
  return n / v;
}

export function formatConversion(rate: number | null, locale?: string): string {
  if (rate === null) return "—";
  return new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 }).format(rate);
}

export interface ListHereTransport {
  /** The community's packages for this kind of item. Empty: nothing to compare. */
  packages(): Promise<PackageOption[]>;
  /** The community's categories for this kind of item. Empty hides the field. */
  categories(): Promise<CategoryOption[]>;
  /** Ask the community's leaders (POST …/request). */
  request(body: { packageId: string | null; categoryId: string | null }): Promise<ListHereResult>;
  /** Someone who runs the community's listings: list it now (POST …/self-list). */
  selfList(body: { categoryId: string | null }): Promise<ListHereResult>;
}

export type ListHereResult = { ok: true; listingId?: string | null } | { ok: false; message?: string };

function Avatar({ community, size = 40 }: { community: ListHereCommunity; size?: number }) {
  const initials = community.name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase() || "?";
  return community.iconUrl ? (
    <img src={community.iconUrl} alt="" className="flex-none rounded-full object-cover" style={{ width: size, height: size }} />
  ) : (
    <span
      aria-hidden="true"
      className="flex flex-none items-center justify-center rounded-full text-[13px] font-semibold"
      style={{ width: size, height: size, background: "color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent)", color: "color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent)" }}
    >
      {initials}
    </span>
  );
}

/** "Manage listing ›", the end of every community row on the tab. */
export function ManageListingCue() {
  const t = useSharedT("shared.managementUi.listHere");
  return (
    <span className="cbt-lh-cue inline-flex flex-none items-center gap-1.5 whitespace-nowrap text-[14.5px] font-semibold text-zinc-900">
      {t("manageListing")}
      <ChevronRight size={18} aria-hidden="true" className="cbt-lh-chev" style={{ color: "color-mix(in srgb,var(--mg-ink,#151515) 35%,transparent)" }} />
    </span>
  );
}

/** The small "Also sold by" label over the communities that already sell it. */
export function AlsoSoldByLabel() {
  const t = useSharedT("shared.managementUi.listHere");
  return <p className="mb-2.5 mt-7 text-[12.5px] font-medium" style={{ color: "color-mix(in srgb,var(--mg-ink,#151515) 44%,transparent)" }}>{t("alsoSoldBy")}</p>;
}

export const LIST_HERE_CSS = `
.cbt-lh-box{background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 9%,transparent);border-radius:16px;overflow:hidden}
.cbt-lh-row{display:flex;align-items:center;gap:16px;min-height:76px;padding:16px 20px;color:var(--mg-ink,#18181b);text-decoration:none;box-sizing:border-box}
a.cbt-lh-row{cursor:pointer;transition:background-color .15s ease}
a.cbt-lh-row:hover{background:color-mix(in srgb,var(--mg-ink,#151515) 2%,transparent)}
a.cbt-lh-row:focus-visible{outline:2px solid var(--brand-color,#cc8450);outline-offset:-2px}
.cbt-lh-chev{transition:transform .15s ease,color .15s ease}
a:hover .cbt-lh-chev{color:var(--mg-ink,#151515) !important;transform:translateX(2px)}
.cbt-lh-btn{all:unset;box-sizing:border-box;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:0 18px;border-radius:var(--button-radius,12px);font-size:14.5px;font-weight:600;white-space:nowrap;background:var(--brand-color,#18181b);color:var(--brand-on,#fff)}
.cbt-lh-btn:focus-visible{outline:2px solid var(--brand-color,#cc8450);outline-offset:2px}
@media (max-width:767px){
  .cbt-lh-ask{flex-wrap:wrap}
  .cbt-lh-ask .cbt-lh-btn{width:100%}
  a.cbt-lh-row{flex-wrap:wrap}
  a.cbt-lh-row .cbt-lh-cue{width:100%;justify-content:flex-end}
}
@media (prefers-reduced-motion:reduce){a.cbt-lh-row,.cbt-lh-chev{transition:none}}
`;

export interface ListHereCardProps {
  community: ListHereCommunity;
  /** Runs the community's listings: the card lists it now instead of asking. */
  canSelfList: boolean;
  onOpen: () => void;
}

/** The card for the community you are on, when it does not sell the item yet. */
export function ListHereCard({ community, canSelfList, onOpen }: ListHereCardProps) {
  const t = useSharedT("shared.managementUi.listHere");
  return (
    <div className="cbt-lh-box cbt-lh-row cbt-lh-ask" data-testid="list-here-card" data-mode={canSelfList ? "instant" : "request"}>
      <Avatar community={community} />
      <div className="min-w-0 flex-1">
        <b className="block text-[15.5px] font-semibold">
          {canSelfList ? t("instantTitle", { community: community.name }) : t("askTitle", { community: community.name })}
        </b>
        <span className="mt-0.5 block text-[13.5px] text-zinc-600">
          {canSelfList ? t("instantSub", { community: community.name }) : t("askSub")}
        </span>
      </div>
      <button type="button" className="cbt-lh-btn" onClick={onOpen} data-testid="list-here-open">
        <Plus size={16} aria-hidden="true" />
        {canSelfList ? t("instantButton") : t("askButton")}
      </button>
    </div>
  );
}

export interface ListHereStatusRowProps {
  state: "waiting" | "declined";
  community: ListHereCommunity;
  listing: HereListing;
  /** The listing's own page. Null: the row shows, but opens nothing. */
  href: string | null;
  onNavigate?: (href: string) => void;
  locale?: string;
}

/**
 * After asking: the whole row is the link to Manage listing (the user, 11 Dec
 * 2026: "make the full rows clickable and say Manage listing"). No button,
 * and no note field: the conversation is the listing's own chat.
 */
export function ListHereStatusRow({ state, community, listing, href, onNavigate, locale }: ListHereStatusRowProps) {
  const t = useSharedT("shared.managementUi.listHere");
  const date = listing.requestedAt
    ? new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric" }).format(new Date(listing.requestedAt))
    : "";
  const rate = listing.commissionRate;
  const sub = state === "declined"
    ? t("declinedSub")
    : listing.packageName && typeof rate === "number" && date
      ? t("waitingSub", { date, package: listing.packageName, rate })
      : date
        ? t("waitingSubPlain", { date })
        : "";
  const body = (
    <>
      <Avatar community={community} />
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2 text-[15.5px] font-semibold">
          <span aria-hidden="true" className="h-2 w-2 flex-none rounded-full" style={{ background: state === "waiting" ? "#d97706" : "#a1a1aa" }} />
          {state === "waiting" ? t("waitingTitle", { community: community.name }) : t("declinedTitle", { community: community.name })}
        </span>
        {sub ? <span className="mt-0.5 block text-[13.5px] text-zinc-600">{sub}</span> : null}
      </span>
      {href ? <ManageListingCue /> : null}
    </>
  );
  return (
    <div className="cbt-lh-box" data-testid="list-here-status" data-state={state}>
      {href ? (
        <a
          href={href}
          className="cbt-lh-row"
          onClick={(e) => {
            if (!onNavigate || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
            e.preventDefault();
            onNavigate(href);
          }}
        >
          {body}
        </a>
      ) : (
        <div className="cbt-lh-row">{body}</div>
      )}
    </div>
  );
}

export interface ListHereFlowProps {
  kind: CreateKindV2;
  itemName: string;
  community: ListHereCommunity;
  canSelfList: boolean;
  transport: ListHereTransport;
  /** The item's tickets / variants, to price the comparison. All free: no comparison. */
  tiers: PricedTier[];
  /** The seller's fee, from memberFeeFor. */
  fee: MemberFee;
  /** The item's public page, for the live screen (link, View page, Share). */
  viewUrl: string;
  /** The app's preview card of the item, for the live screen. */
  preview?: React.ReactNode;
  /** The listing's own page, once one exists. */
  listingHref: (listingId: string) => string | null;
  onNavigate: (href: string) => void;
  onSeePremium?: () => void;
  onClose: () => void;
  /** The listing exists now: the tab reloads its rows. */
  onListed: () => void;
}

type FlowAt = "pick" | "sent" | "live";

/** The creation wizard's listing steps, full screen, for an item that already exists. */
export function ListHereFlow(props: ListHereFlowProps) {
  const { kind, itemName, community, canSelfList, transport, tiers, fee, viewUrl, preview, listingHref, onNavigate, onSeePremium, onClose, onListed } = props;
  const t = useSharedT("shared.managementUi.listHere");
  const tp = useSharedT("shared.managementUi.createV2.package");
  const [packages, setPackages] = React.useState<PackageOption[] | null>(canSelfList ? [] : null);
  const [categories, setCategories] = React.useState<CategoryOption[]>([]);
  const [packageId, setPackageId] = React.useState<string | null>(null);
  const [categoryId, setCategoryId] = React.useState<string | null>(null);
  const [sending, setSending] = React.useState(false);
  const [error, setError] = React.useState("");
  const [at, setAt] = React.useState<FlowAt>("pick");
  const [listingId, setListingId] = React.useState<string | null>(null);
  useScrollLock(true);

  React.useEffect(() => {
    let cancelled = false;
    transport.categories().then((c) => { if (!cancelled) setCategories(Array.isArray(c) ? c : []); }).catch(() => { if (!cancelled) setCategories([]); });
    // Someone who runs the listings picks no package: the server lists it as is.
    if (!canSelfList) {
      transport.packages().then((p) => { if (!cancelled) setPackages(Array.isArray(p) ? p : []); }).catch(() => { if (!cancelled) setPackages([]); });
    }
    return () => { cancelled = true; };
  }, [transport, canSelfList]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && !sending) onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, sending]);

  // A free item has no split to compare: it skips straight to the category.
  const free = tiers.length > 0 && tiers.every((x) => x.priceMinor <= 0);
  const compare = !canSelfList && !free && (packages?.length ?? 0) > 0;
  const ready = packages !== null && (!compare || canRequest(packageId, packages));
  const picked = packages?.find((p) => p.id === packageId) ?? null;

  async function submit() {
    if (!ready || sending) return;
    setSending(true);
    setError("");
    try {
      const r = canSelfList
        ? await transport.selfList({ categoryId })
        : await transport.request({ packageId: compare ? packageId : null, categoryId });
      if (!r.ok) {
        setError(r.message || t("failed"));
        return;
      }
      setListingId(r.listingId ?? null);
      onListed();
      setAt(canSelfList ? "live" : "sent");
    } catch {
      setError(t("failed"));
    } finally {
      setSending(false);
    }
  }

  const title = canSelfList
    ? t("instantTitleFlow", { community: community.name })
    : compare ? tp("title") : t("askTitleFree", { community: community.name });
  const body = canSelfList
    ? t("instantBodyFlow", { community: community.name, name: itemName })
    : compare ? tp("body", { community: community.name, name: itemName }) : t("askBodyFree", { name: itemName });
  const manageListing = listingId ? listingHref(listingId) : null;

  const share = () => {
    const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { share?: (d: ShareData) => Promise<void> }) : null;
    if (nav?.share) { void nav.share({ title: itemName, url: viewUrl }).catch(() => undefined); return; }
    void nav?.clipboard?.writeText(viewUrl).catch(() => undefined);
  };

  const footer = at === "pick" ? (
    <>
      <span className="min-w-0 flex-1 text-[13.5px] text-zinc-600" role={error ? "alert" : undefined}>
        {error ? <span className="text-red-700">{error}</span> : compare ? (picked ? tp("selectedFooter", { package: picked.name, rate: picked.rate }) : tp("pickToContinue")) : null}
      </span>
      <WizardButton onClick={onClose} disabled={sending}>{t("cancel")}</WizardButton>
      <WizardButton primary onClick={() => void submit()} disabled={!ready || sending}>
        {canSelfList ? t("listNow") : tp("requestListing")}
      </WizardButton>
    </>
  ) : at === "sent" ? (
    <>
      <span className="min-w-0 flex-1 text-[13.5px] text-zinc-600">
        {picked ? t("sentNote", { package: picked.name, community: community.name }) : t("sentNotePlain", { community: community.name })}
      </span>
      <WizardButton primary onClick={onClose}>{t("backToCommunities")}</WizardButton>
    </>
  ) : (
    <>
      <span className="min-w-0 flex-1" />
      <WizardButton primary onClick={onClose}>{t("done")}</WizardButton>
    </>
  );

  const overlay = (
    <div
      /* not-a-window: fills the screen, a page of its own */
      role="dialog"
      aria-modal="true"
      aria-label={t("flowHeader", { name: itemName, community: community.name })}
      data-testid="list-here-flow"
      data-at={at}
      className="cw2 fixed inset-0 flex flex-col"
      style={{ zIndex: LAYERS.modal, background: "var(--mg-wash,#fdfbf9)", color: "var(--mg-ink,#18181b)" }}
    >
      <WizardMotionStyles />
      <div className="flex flex-none items-center gap-3 border-b bg-white py-3 pl-5 pr-3 md:pl-7" style={{ borderColor: "var(--mg-line,#f0ebe6)" }}>
        <Avatar community={community} size={32} />
        <span className="min-w-0 flex-1 truncate text-[14.5px] font-semibold">{t("flowHeader", { name: itemName, community: community.name })}</span>
        <button
          type="button"
          aria-label={t("close")}
          onClick={onClose}
          disabled={sending}
          className="flex h-11 w-11 flex-none cursor-pointer items-center justify-center rounded-xl text-zinc-500 hover:bg-zinc-100"
        >
          <X size={20} aria-hidden="true" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className="mx-auto w-full max-w-[880px] px-5 pb-10 pt-8 md:px-7">
          {at === "pick" && (
            <>
              <h2 className="m-0 text-[34px] font-semibold leading-tight text-zinc-900 md:text-[40px]" style={{ fontFamily: "var(--heading-font, inherit)" }}>{title}</h2>
              <p className="mt-2.5 text-[15px] leading-relaxed text-zinc-600">{body}</p>
              {compare && packages && (
                <PackageStep
                  kind={kind}
                  itemName={itemName}
                  communityName={community.name}
                  packages={packages}
                  tiers={tiers}
                  value={packageId}
                  onChange={setPackageId}
                  fee={fee}
                  {...(onSeePremium ? { onSeePremium } : {})}
                />
              )}
              {categories.length > 0 && (
                <div className="mt-6 max-w-[360px]">
                  <label className="mb-1.5 block text-[13px] font-medium text-zinc-700" id="cbt-lh-cat">{t("category", { community: community.name })}</label>
                  <Select
                    variant="wizard"
                    align="start"
                    ariaLabel={t("category", { community: community.name })}
                    value={categoryId ?? ""}
                    placeholder={t("pickCategory")}
                    onChange={(v) => setCategoryId(v || null)}
                    options={categories.map((c) => ({ value: c.id, label: c.name }))}
                    zIndex={LAYERS.popoverInModal}
                    className="w-full"
                  />
                </div>
              )}
            </>
          )}
          {at === "sent" && (
            <RequestSentStep
              kind={kind}
              name={itemName}
              communityName={community.name}
              packageName={picked?.name ?? community.name}
              packageRate={picked?.rate ?? 0}
              packageSub={itemName}
              onManage={onClose}
              onManageListing={() => { if (manageListing) onNavigate(manageListing); else onClose(); }}
            />
          )}
          {at === "live" && (
            <LiveStep
              kind={kind}
              name={itemName}
              communityName={community.name}
              preview={preview ?? <b className="block text-[15px] font-semibold">{itemName}</b>}
              link={viewUrl}
              onViewPage={() => onNavigate(viewUrl)}
              onManage={onClose}
              onShare={share}
            />
          )}
        </div>
      </div>

      <div className="flex flex-none flex-wrap items-center justify-end gap-3 border-t bg-white px-5 py-3.5 md:px-7" style={{ borderColor: "var(--mg-line,#f0ebe6)" }}>
        {footer}
      </div>
    </div>
  );

  return typeof document === "undefined" ? overlay : createPortal(overlay, document.body);
}
