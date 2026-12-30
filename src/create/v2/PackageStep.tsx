"use client";

import * as React from "react";
import { CreditCard, Sparkles, Store, X } from "lucide-react";
import { useSharedT } from "../../i18n";
import { formatFixedFee, type MemberFee } from "../../lib/memberFee";
import { WizardButton } from "../CreateStepRail";
import type { CreateKindV2 } from "../createWizardV2";
import { Select } from "../../ui/Select";
import { CobuntuMark } from "../../listings/ui/marks";
import { CreateTracker } from "./CreateTracker";
import { WizardMotionStyles } from "./motion";
import { keepPercent, splitSale } from "./split";

/**
 * Choose a package (creation wizard v2, step 5): a comparison table, picked
 * by the host on purpose.
 *
 * Rules the user set (28 Nov 2026), each of which is the point:
 *
 *   - NOTHING IS PRESELECTED, even with one package. Hosts skip screens; a
 *     package is a service they are buying from the community, so it has to
 *     be a decision. `value` starts null and the wizard keeps Request listing
 *     off until a pick (`canRequest`).
 *   - Every package's description shows IN FULL, as /apply's tier cards do:
 *     no clamp, no read more. They are the terms.
 *   - Many tiers: a menu, never a switcher. Many packages: the table scrolls
 *     sideways past three.
 *   - The money split stays blurred until a pick, then shows where each sale
 *     goes, computed by the same rule as checkout (split.ts).
 *   - The Choose buttons are the wizard's own buttons (WizardButton), in
 *     their usual design.
 */
export interface PackageOption {
  id: string;
  name: string;
  /** Percent of each sale the community takes. */
  rate: number;
  /** The community's own words, shown in full (line breaks kept). */
  description?: string | null;
}

export interface PricedTier {
  id: string;
  name: string;
  /** Smallest unit of `currency`. */
  priceMinor: number;
  currency: string;
}

export interface PackageStepProps {
  kind: CreateKindV2;
  itemName: string;
  communityName: string;
  packages: PackageOption[];
  /** The item's tickets / variants, to price the comparison. */
  tiers: PricedTier[];
  value: string | null;
  onChange: (packageId: string) => void;
  /** The seller's fee (Premium or not), from memberFeeFor. */
  fee: MemberFee;
  /** Shown when the seller is not on Premium. */
  onSeePremium?: () => void;
}

/** True once the host has actively picked a package that is still on offer. */
export function canRequest(value: string | null, packages: PackageOption[]): boolean {
  return value !== null && packages.some((p) => p.id === value);
}

export function PackageStep({ kind, itemName, communityName, packages, tiers, value, onChange, fee, onSeePremium }: PackageStepProps) {
  const t = useSharedT("shared.managementUi.createV2.package");
  const tt = useSharedT("shared.managementUi.createV2.tracker");
  const priced = tiers.filter((x) => x.priceMinor > 0);
  const menu = priced.length > 0 ? priced : tiers;
  const [tierId, setTierId] = React.useState<string | null>(menu[0]?.id ?? null);
  const tier = menu.find((x) => x.id === tierId) ?? menu[0];
  const currency = tier?.currency ?? fee.currency;
  const money = (minor: number) => formatFixedFee(minor, currency);
  const picked = packages.find((p) => p.id === value) ?? null;
  const [upsellHidden, setUpsellHidden] = React.useState(false);

  const cols = packages.length;
  const colWidth = cols > 3 ? "150px" : "minmax(0,1fr)";
  const grid = { gridTemplateColumns: `112px repeat(${cols}, ${colWidth})` };
  const cell = (selected: boolean, extra = "") => `px-4 py-3.5 border-t border-zinc-100 ${extra}` + (selected ? " bg-[color:var(--mg-wash,#fbf3ec)]" : " bg-white");

  return (
    <div className="cw2 relative">
      <WizardMotionStyles />
      <p className="mt-6 text-[12.5px] font-medium text-zinc-400">{tt("heading")}</p>
      <CreateTracker kind={kind} position={{ at: 1, listIt: "now" }} className="cw2-rise mt-2.5" />

      {menu.length > 1 && tier && (
        <div className="cw2-card cw2-rise mt-5 flex h-[54px] items-center gap-2.5 px-3.5">
          <span className="text-xs text-zinc-500">{t("ticket", { kind })}</span>
          {/* The card is the field's frame, so the trigger drops its own edge. */}
          <Select
            variant="wizard"
            align="start"
            ariaLabel={t("ticket", { kind })}
            value={tier.id}
            onChange={setTierId}
            options={menu.map((x) => ({ value: x.id, label: `${x.name} · ${formatFixedFee(x.priceMinor, x.currency)}` }))}
            className="min-w-0 flex-1"
            style={{ border: 0, boxShadow: "none", background: "transparent", padding: 0, fontSize: 15, fontWeight: 600 }}
          />
        </div>
      )}

      <div className="mt-6 flex items-baseline gap-2">
        <p className="m-0 flex-1 text-[12.5px] font-medium text-zinc-400">{t("compare")}</p>
        <span className="text-xs text-zinc-500">{t("offered", { count: cols, community: communityName })}</span>
      </div>
      <div className="cw2-card mt-2.5 overflow-x-auto">
        <div role="radiogroup" aria-label={t("compare")} className="grid min-w-max sm:min-w-0" style={grid}>
          <div className="bg-[color:var(--mg-wash,#fbf6f1)]" />
          {packages.map((p) => (
            <div key={p.id} className="flex items-center gap-2 bg-[color:var(--mg-wash,#fbf6f1)] px-4 py-4">
              <span className="h-2 w-2 flex-none rounded-full" style={{ background: "var(--cw2-accent)" }} />
              <b className="text-lg font-semibold text-zinc-900" style={{ fontFamily: "var(--heading-font, inherit)" }}>{p.name}</b>
            </div>
          ))}

          <Label>{t("rate")}</Label>
          {packages.map((p) => (
            <div key={p.id} className={cell(p.id === value)}>
              <span className="text-3xl font-semibold text-zinc-900" style={{ fontFamily: "var(--heading-font, inherit)" }}>{p.rate}%</span>
            </div>
          ))}

          <Label>{t("communityTakes")}</Label>
          {packages.map((p) => (
            <div key={p.id} className={cell(p.id === value, "text-[15px] text-zinc-700")}>
              {money(splitSale(tier?.priceMinor ?? 0, p.rate, fee).community)}
            </div>
          ))}

          <Label>{t("youKeep")}</Label>
          {packages.map((p) => (
            <div key={p.id} className={cell(p.id === value, "text-base font-bold text-green-800")}>
              {money(splitSale(tier?.priceMinor ?? 0, p.rate, fee).keep)}
            </div>
          ))}

          <Label>{t("whatYouGet")}</Label>
          {packages.map((p) => (
            <div key={p.id} className={cell(p.id === value, "whitespace-pre-line text-sm leading-relaxed text-zinc-700")}>
              {p.description ?? ""}
            </div>
          ))}

          <div className="border-t border-zinc-100 bg-white" />
          {packages.map((p) => (
            <div key={p.id} role="radio" aria-checked={p.id === value} className={cell(p.id === value, "flex items-center")}>
              <WizardButton primary={p.id === value} onClick={() => onChange(p.id)}>
                {p.id === value ? t("selected") : t("choose")}
              </WizardButton>
            </div>
          ))}
        </div>
      </div>

      <p className="mb-0 mt-7 text-[12.5px] font-medium text-zinc-400">
        {picked ? t("whereSaleGoesWith", { package: picked.name }) : t("whereSaleGoes")}
      </p>
      {tier && (picked ? (
        <SaleSplitCard
          kind={kind}
          communityName={communityName}
          packageName={picked.name}
          rate={picked.rate}
          priceMinor={tier.priceMinor}
          fee={fee}
          money={money}
          t={t}
        />
      ) : (
        <div className="relative mt-2.5">
          <div aria-hidden className="pointer-events-none select-none opacity-55 blur-[5px]">
            <SaleSplitCard kind={kind} communityName={communityName} packageName="" rate={packages[0]?.rate ?? 0} priceMinor={tier.priceMinor} fee={fee} money={money} t={t} />
          </div>
          <div className="absolute inset-0 flex items-center justify-center p-4">
            <span className="rounded-2xl border border-zinc-200 bg-white px-[18px] py-3.5 text-center text-sm font-semibold shadow-lg">
              {t("pickToSee", { price: money(tier.priceMinor), kind })}
            </span>
          </div>
        </div>
      ))}

      {!fee.premium && onSeePremium && !upsellHidden && tier && tier.priceMinor > 0 && (
        <PremiumUpsell
          more={money(splitSale(tier.priceMinor, (picked ?? packages[0])?.rate ?? 0, fee).cobuntu)}
          price={money(tier.priceMinor)}
          kind={kind}
          onSeePremium={onSeePremium}
          onHide={() => setUpsellHidden(true)}
          t={t}
        />
      )}
    </div>
  );
}

function Label({ children }: { children: React.ReactNode }) {
  return <div className="border-t border-zinc-100 bg-white px-4 py-3.5 text-[13px] font-medium text-zinc-500">{children}</div>;
}

type T = ReturnType<typeof useSharedT>;

function SaleSplitCard({ kind, communityName, packageName, rate, priceMinor, fee, money, t }: {
  kind: CreateKindV2; communityName: string; packageName: string; rate: number; priceMinor: number; fee: MemberFee;
  money: (minor: number) => string; t: T;
}) {
  const s = splitSale(priceMinor, rate, fee);
  const total = Math.max(s.price, 1);
  const R = 65;
  const C = 2 * Math.PI * R;
  const parts = [
    { v: s.keep, color: "var(--mg-ok,#2f7a57)" },
    { v: s.community, color: "var(--cw2-accent)" },
    { v: s.processing, color: "#635bff" },
    // fixed-colour: a slice of the split bar, not text
    { v: s.cobuntu, color: "#4a5260" },
  ];
  let offset = 0;
  const rows = [
    { dot: "var(--cw2-accent)", icon: <Store size={16} />, title: t("communityLine", { community: communityName, package: packageName }), sub: t("communityLineSub", { rate }), amount: `−${money(s.community)}` },
    { dot: "#635bff", icon: <CreditCard size={16} />, title: t("stripe"), sub: t("stripeSub", { rate: fee.processing.rate, fixed: formatFixedFee(fee.processing.fixedCents, fee.currency) }), amount: `−${money(s.processing)}` },
    ...(fee.premium ? [] : [{ dot: "#4a5260", icon: <Sparkles size={16} />, title: t("cobuntuFee"), sub: t("cobuntuFeeSub", { rate: fee.rate, fixed: formatFixedFee(fee.fixedCents, fee.currency) }), amount: `−${money(s.cobuntu)}` }]),
  ];
  return (
    <div className="cw2-card mt-2.5 flex flex-wrap items-center gap-6 px-[18px] pb-3 pt-[18px]">
      <div className="relative h-[150px] w-[150px] flex-none">
        <svg width={150} height={150} viewBox="0 0 150 150" role="img" aria-label={t("ringLabel")}>
          {parts.map(({ v, color }, i) => {
            const len = (v / total) * C;
            const el = (
              <circle
                key={i}
                className="cw2-draw"
                cx={75} cy={75} r={R} fill="none" stroke={color} strokeWidth={20}
                strokeDasharray={`${len.toFixed(2)} ${C.toFixed(2)}`}
                strokeDashoffset={(-offset).toFixed(2)}
                transform="rotate(-90 75 75)"
                style={{ animationDelay: `${i * 0.15}s`, transition: "stroke-dasharray .6s ease, stroke-dashoffset .6s ease" }}
              />
            );
            offset += len;
            return el;
          })}
        </svg>
        <span className="absolute inset-0 flex flex-col items-center justify-center gap-px">
          <span className="text-[11px] text-zinc-500">{t("keep")}</span>
          <b className="text-[22px] font-bold text-zinc-900">{money(s.keep)}</b>
          <span className="text-[11px] text-zinc-500">{keepPercent(s)}%</span>
        </span>
      </div>
      <div className="flex min-w-[240px] flex-1 flex-col gap-1.5">
        {rows.map((r) => (
          <div key={r.title} className="cw2-rise flex items-center gap-3 rounded-[14px] bg-[color:var(--mg-wash,#faf7f4)] px-3 py-2.5">
            <span className="h-2 w-2 flex-none rounded-full" style={{ background: r.dot }} />
            <span className="flex h-[30px] w-[30px] flex-none items-center justify-center rounded-full border border-zinc-100 bg-white text-zinc-600">{r.icon}</span>
            <span className="flex min-w-0 flex-1 flex-col gap-px">
              <b className="text-sm font-medium text-zinc-900">{r.title}</b>
              <span className="text-xs text-zinc-500">{r.sub}</span>
            </span>
            <b className="text-sm font-semibold text-zinc-700">{r.amount}</b>
          </div>
        ))}
        <div className="cw2-rise flex items-center gap-3 rounded-[14px] px-3 py-2.5" style={{ background: "var(--mg-ok-wash,#eef7f1)", boxShadow: "inset 0 -3px 0 #d5ecdd" }}>
          <span className="h-2 w-2 flex-none rounded-full bg-[#2f7a57]" />
          <span className="flex min-w-0 flex-1 flex-col gap-px">
            <b className="text-sm font-medium text-zinc-900">{t("keep")}</b>
            <span className="text-xs text-zinc-500">{t("keepSub", { pct: keepPercent(s), kind })}</span>
          </span>
          <b className="text-base font-bold text-green-800">{money(s.keep)}</b>
        </div>
      </div>
    </div>
  );
}

/*
 * The one Cobuntu-branded block in the wizard (16 Dec 2026): Premium belongs to
 * the person's Cobuntu account, not to the community, so it wears Cobuntu's own
 * look (cream ground, navy ink, terracotta call to action, the real mark) and
 * ignores the community theme. Everything else in the wizard stays neutral.
 * The tokens come from the /premium page and are scoped to this block only.
 * Fonts fall back to the system stack where Anton / Oswald are not loaded.
 */
const PREMIUM = { navy: "#1C2431", terra: "#CE8147", cream: "#F7F0E3", line: "#E7D8BE", muted: "#6B7287" };
const ANTON = 'Anton, Impact, "Arial Narrow", sans-serif';
const OSWALD = 'Oswald, "Arial Narrow", sans-serif';

function PremiumUpsell({ more, price, kind, onSeePremium, onHide, t }: {
  more: string; price: string; kind: CreateKindV2; onSeePremium: () => void; onHide: () => void; t: T;
}) {
  return (
    <div
      data-testid="premium-upsell"
      className="mt-3.5 flex flex-col gap-3.5 rounded-2xl border p-[18px] sm:flex-row sm:items-center sm:gap-5 sm:px-[22px] sm:py-5"
      style={{
        background: PREMIUM.cream,
        borderColor: PREMIUM.line,
        color: PREMIUM.navy,
        boxShadow: "0 1px 0 var(--mg-shine,rgba(255,255,255,.8)) inset, 0 1px 2px rgba(28,36,49,.08), 0 2px 6px rgba(28,36,49,.06), 0 14px 28px -14px rgba(28,36,49,.28)",
      }}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <CobuntuMark size={32} />
          <span className="flex-1 text-[11px] font-medium uppercase" style={{ fontFamily: OSWALD, letterSpacing: ".12em", color: PREMIUM.muted }}>{t("premiumLabel")}</span>
          <button type="button" onClick={onHide} aria-label={t("dismiss")} className="flex h-11 w-11 items-center justify-center sm:hidden" style={{ color: PREMIUM.muted }}>
            <X size={16} />
          </button>
        </div>
        <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-3.5">
          <span className="text-4xl uppercase leading-none sm:text-[44px]" style={{ fontFamily: ANTON, color: PREMIUM.navy }}>+{more}</span>
          <span className="text-[13.5px] leading-snug">{t("premiumMore", { price, kind })}</span>
        </div>
      </div>
      <div className="flex flex-col gap-1.5 sm:items-end">
        <button
          type="button"
          onClick={onSeePremium}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] px-[22px] text-[13px] font-semibold uppercase sm:w-auto"
          style={{
            fontFamily: OSWALD,
            letterSpacing: ".14em",
            background: PREMIUM.terra,
            color: PREMIUM.navy,
            boxShadow: "0 1px 0 var(--mg-shine,rgba(255,255,255,.35)) inset, 0 2px 4px rgba(28,36,49,.25), 0 10px 18px -8px rgba(28,36,49,.45)",
          }}
        >
          {t("seePremium")}
        </button>
        <button type="button" onClick={onHide} className="hidden h-11 items-center gap-1.5 px-2 text-[12.5px] sm:inline-flex" style={{ color: PREMIUM.muted }}>
          <X size={14} />
          {t("dismiss")}
        </button>
      </div>
    </div>
  );
}
