"use client";

import * as React from "react";
import { Check, ChevronRight, Clock, Copy, ExternalLink, Lock, Send, Settings, Share2, Store } from "lucide-react";
import { useSharedT } from "../../i18n";
import type { CreateKindV2 } from "../createWizardV2";
import { CreateTracker } from "./CreateTracker";
import { CelebrationBadge, ConfettiRain } from "./Celebration";
import { WizardMotionStyles } from "./motion";

/**
 * The steps that exist once the item does (creation wizard v2):
 *
 *   created  a member's own item: congratulations, but NOT live. Only its
 *            hosts can open it until a community lists it, so the step says
 *            so, shows the four-stage tracker and offers View + Manage. No
 *            Get tickets, no link, no Share: none of them work yet.
 *   live     the community's own item, live on create: preview with the real
 *            buy button, the link to copy, View + Manage + Share. The end.
 *   sent     the listing request went out: package, tracker at review, and
 *            two cards, Manage (the item) and Manage listing (the package and
 *            the leaders' chat). No footer buttons.
 *
 * The item's preview card is the app's own (it knows how its events and
 * products look); these components frame it. Footer buttons stay with the
 * wizard's footer and keep their usual design.
 */

type Tile = { icon: React.ReactNode; tint: string; label: string; onClick: () => void };

/** A big tap target with an icon: View page, Manage, Share. */
function ActionTile({ icon, tint, label, onClick }: Tile) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-interactive
      className="cw2-card flex h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 whitespace-nowrap px-3.5 text-left text-sm font-semibold text-zinc-900"
    >
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[13px]" style={{ background: tint }}>
        {icon}
      </span>
      {label}
    </button>
  );
}

/** A place to go next, with one line of what is there. */
function NavCard({ icon, tint, title, sub, onClick }: Omit<Tile, "label"> & { title: string; sub: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-interactive
      className="cw2-card flex min-h-[72px] min-w-0 flex-1 cursor-pointer items-center gap-3 px-4 py-3.5 text-left"
    >
      <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[13px]" style={{ background: tint }}>
        {icon}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <b className="text-[15px] font-semibold text-zinc-900">{title}</b>
        <span className="text-xs leading-snug text-zinc-500">{sub}</span>
      </span>
      <ChevronRight size={16} className="flex-none text-zinc-400" />
    </button>
  );
}

/** The community's heading font, as every shared heading uses it. */
export const HEADING: React.CSSProperties = { fontFamily: "var(--heading-font, inherit)" };

function Hero({ title, body, icon }: { title: string; body: string; icon?: React.ReactNode }) {
  return (
    <div className="mt-7 flex items-center gap-4">
      <span className="mx-1.5 my-1.5">
        <CelebrationBadge>
          {icon ?? <Check size={34} strokeWidth={3} />}
        </CelebrationBadge>
      </span>
      <div>
        <h2 className="m-0 text-3xl font-semibold leading-tight text-zinc-900" style={HEADING}>{title}</h2>
        <p className="mt-1 text-sm text-zinc-600">{body}</p>
      </div>
    </div>
  );
}

const MANAGE_TINT = "var(--mg-tile,#f3e8ff)";
const VIEW_TINT = "var(--mg-tile,#dbeafe)";

export interface CreatedStepProps {
  kind: CreateKindV2;
  name: string;
  /** The app's preview card for the item, shown the way it will look. */
  preview: React.ReactNode;
  onViewPage: () => void;
  onManage: () => void;
}

export function CreatedStep({ kind, name, preview, onViewPage, onManage }: CreatedStepProps) {
  const t = useSharedT("shared.managementUi.createV2.created");
  const tt = useSharedT("shared.managementUi.createV2.tracker");
  return (
    <div className="cw2 relative">
      <WizardMotionStyles />
      <ConfettiRain />
      <Hero title={t("title")} body={kind === "event" ? t("bodyEvent", { name }) : t("bodyOther", { name, kind })} />
      <p className="mt-6 text-[12.5px] font-medium text-zinc-400">{tt("heading")}</p>
      <CreateTracker kind={kind} position={{ at: 1, listIt: "next" }} className="cw2-rise mt-2.5" />
      <div className="cw2-rise cw2-tilt mt-[18px] rounded-[14px] border p-3.5" style={{ background: "var(--mg-paper,#fff)", borderColor: "color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)" }}>
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-zinc-600">
          <Lock size={13} />
          {t("privateNote")}
        </p>
        {preview}
      </div>
      <div className="cw2-rise mt-3.5 flex gap-2.5">
        <ActionTile icon={<ExternalLink size={18} className="text-[color:var(--mg-tile-ink,var(--color-blue-700))]" />} tint={VIEW_TINT} label={t("viewPage", { kind })} onClick={onViewPage} />
        <ActionTile icon={<Settings size={18} className="text-[color:var(--mg-tile-ink,var(--color-purple-700))]" />} tint={MANAGE_TINT} label={t("manage", { kind })} onClick={onManage} />
      </div>
    </div>
  );
}

export interface LiveStepProps {
  kind: CreateKindV2;
  name: string;
  communityName: string;
  /** The app's public preview card, with its real buy button. */
  preview: React.ReactNode;
  /** The item's public link, shown with Copy. */
  link: string;
  onViewPage: () => void;
  onManage: () => void;
  onShare: () => void;
}

export function LiveStep({ kind, name, communityName, preview, link, onViewPage, onManage, onShare }: LiveStepProps) {
  const t = useSharedT("shared.managementUi.createV2.live");
  const [copied, setCopied] = React.useState(false);
  const copy = () => {
    void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => undefined);
  };
  return (
    <div className="cw2 relative">
      <WizardMotionStyles />
      <ConfettiRain />
      <Hero
        title={t("title")}
        body={kind === "event" ? t("bodyEvent", { name, community: communityName }) : t("bodyOther", { name, community: communityName, kind })}
      />
      <div className="cw2-rise cw2-tilt mt-[18px] rounded-[14px] border p-3.5" style={{ background: "var(--mg-paper,#fff)", borderColor: "color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)" }}>
        {preview}
        <div className="mt-2.5 flex h-11 items-center gap-2.5 rounded-xl bg-zinc-900 py-0 pl-4 pr-2 text-white">
          <span className="min-w-0 flex-1 truncate text-sm">{link}</span>
          <button
            type="button"
            onClick={copy}
            className="flex h-8 items-center gap-1.5 rounded-lg bg-white/15 px-3.5 text-xs font-medium"
          >
            {copied ? <Check size={13} /> : <Copy size={13} />}
            {copied ? t("copied") : t("copy")}
          </button>
        </div>
      </div>
      <div className="cw2-rise mt-3.5 flex gap-2.5">
        <ActionTile icon={<ExternalLink size={18} className="text-[color:var(--mg-tile-ink,var(--color-blue-700))]" />} tint={VIEW_TINT} label={t("viewPage")} onClick={onViewPage} />
        <ActionTile icon={<Settings size={18} className="text-[color:var(--mg-tile-ink,var(--color-purple-700))]" />} tint={MANAGE_TINT} label={t("manage", { kind })} onClick={onManage} />
        <ActionTile icon={<Share2 size={18} className="text-[color:var(--mg-tile-ink,var(--color-pink-700))]" />} tint="var(--mg-tile,#fce7f3)" label={t("share")} onClick={onShare} />
      </div>
    </div>
  );
}

export interface WaitingStepProps {
  kind: CreateKindV2;
  name: string;
  communityName: string;
  /** The app's preview card for the item. */
  preview: React.ReactNode;
  onManage: () => void;
}

/**
 * The item exists, but the SERVER says its listing is waiting for the
 * community's leaders. Shown instead of LiveStep when the create response's
 * listing status is PENDING, so the confirmation follows what the server did
 * and never claims "live" over a queue.
 *
 * A community's own item self-lists and never lands here, so this is the
 * safety net for a mismatch between what the browser believed about the
 * creator's role and what the server saw. No package, no link, no Share:
 * nothing about it works until it is approved.
 */
export function WaitingStep({ kind, name, communityName, preview, onManage }: WaitingStepProps) {
  const t = useSharedT("shared.managementUi.createV2.waiting");
  return (
    <div className="cw2 relative">
      <WizardMotionStyles />
      <Hero title={t("title")} body={t("body", { name, community: communityName })} icon={<Clock size={34} strokeWidth={3} />} />
      <div className="cw2-rise cw2-tilt mt-[18px] rounded-[14px] border p-3.5" style={{ background: "var(--mg-paper,#fff)", borderColor: "color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)" }}>
        <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-zinc-600">
          <Lock size={13} />
          {t("privateNote")}
        </p>
        {preview}
      </div>
      <div className="cw2-rise mt-3.5 flex gap-2.5">
        <ActionTile icon={<Settings size={18} className="text-[color:var(--mg-tile-ink,var(--color-purple-700))]" />} tint={MANAGE_TINT} label={t("manage", { kind })} onClick={onManage} />
      </div>
    </div>
  );
}

export interface RequestSentStepProps {
  kind: CreateKindV2;
  name: string;
  communityName: string;
  packageName: string;
  /** The package's rate, percent. */
  packageRate: number;
  /** One line under the package name, e.g. the item's name and date. */
  packageSub: string;
  onManage: () => void;
  onManageListing: () => void;
}

export function RequestSentStep({ kind, name, communityName, packageName, packageRate, packageSub, onManage, onManageListing }: RequestSentStepProps) {
  const t = useSharedT("shared.managementUi.createV2.sent");
  return (
    <div className="cw2 relative">
      <WizardMotionStyles />
      <ConfettiRain seed={23} />
      <div className="relative mt-7 flex h-[110px] justify-center">
        <CelebrationBadge size={92} seed={9}>
          <span className="cw2-plane">
            <Send size={34} strokeWidth={2.2} />
          </span>
        </CelebrationBadge>
      </div>
      <h2 className="m-0 mt-3.5 text-center text-[34px] font-semibold text-zinc-900" style={HEADING}>{t("title")}</h2>
      <p className="mt-2 text-center text-[15px] text-zinc-600">{t("body", { community: communityName, name })}</p>
      <div className="cw2-card cw2-rise mt-7 overflow-hidden">
        <div className="flex items-center gap-3.5 border-b border-zinc-100 px-[18px] py-3.5" style={{ background: "var(--mg-wash,#fbf6f1)" }}>
          <span className="flex h-10 w-10 flex-none items-center justify-center rounded-[13px]" style={{ background: "var(--cw2-wash)", color: "var(--cw2-ink)" }}>
            <Store size={18} />
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <b className="text-sm font-medium text-zinc-900">{t("packageName", { name: packageName })}</b>
            <span className="text-xs text-zinc-500">{packageSub}</span>
          </span>
          <b className="text-[26px] font-semibold" style={{ ...HEADING, color: "var(--cw2-ink)" }}>
            {packageRate}%
          </b>
        </div>
        <div className="px-3.5 pb-3.5 pt-1">
          <CreateTracker kind={kind} position={{ at: 2, listIt: "sent" }} className="mt-2.5" />
        </div>
      </div>
      <div className="cw2-rise mt-3.5 flex gap-2.5">
        <NavCard
          icon={<Settings size={18} className="text-[color:var(--mg-tile-ink,var(--color-purple-700))]" />}
          tint={MANAGE_TINT}
          title={t("manageItem", { kind })}
          sub={t("manageItemSub", { kind })}
          onClick={onManage}
        />
        <NavCard
          icon={<Store size={18} style={{ color: "var(--cw2-ink)" }} />}
          tint="var(--cw2-wash)"
          title={t("manageListing")}
          sub={t("manageListingSub")}
          onClick={onManageListing}
        />
      </div>
    </div>
  );
}
