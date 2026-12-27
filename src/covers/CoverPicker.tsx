"use client";

import * as React from "react";
import { Check, Image as ImageIcon, Loader2, Upload } from "lucide-react";
import { ModalShell, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE } from "../ui/ModalShell";
import { useSharedT } from "../i18n";
import { useLocale } from "../i18n/locale";
import { MadeCover } from "./ListingCover";
import { COVER_STYLES, coverStyleFor, splitCoverStyle } from "./style";
import type { CoverListing, CoverStyleId, CoverUpload } from "./types";

/**
 * THE COVER PICKER: "Change cover" on a listing's photos (backend
 * docs/features/listing-covers.md, the approved mocks P1 to P3).
 *
 *   Made for you   the nine made covers drawn from the listing's facts in the
 *                  community's brand, the listing's own first and picked
 *   Your uploads   the covers of the person's other listings; the one picked
 *                  is framed as a new upload, never reused as a hosted URL
 *   Upload         a photo from the device, framed next (today's flow)
 *
 * It only reports the choice: MediaManager owns what a choice does to the
 * photos and to the listing's `coverStyle`. A centred window from 640px up, a
 * sheet from the bottom on a phone.
 */
export interface CoverPickerProps {
    /** The listing's facts, as the host app maps them. Its pictures are not used here. */
    listing: CoverListing;
    /** Width / height of the cover: 1 for events, 4 / 3 for products and courses. */
    aspect: number;
    /** Named in the intro ("in Pathseekers' colours"). Absent: "your community's". */
    communityName?: string | null;
    /** "Your uploads". Absent: the tab is not offered. */
    loadUploads?: () => Promise<CoverUpload[]>;
    onUseStyle: (style: CoverStyleId) => void;
    onFrameUpload: (url: string) => void;
    /** Files picked on the Upload tab, for the framer. */
    onUpload: (files: File[]) => void;
    onClose: () => void;
}

type Tab = "made" | "uploads" | "upload";

const COMPOSITION_KEY = { seal: "compositionSeal", masthead: "compositionMasthead", plate: "compositionPlate" } as const;
const GROUND_KEY = { brand: "groundBrand", deep: "groundDeep", page: "groundPage" } as const;

export function CoverPicker({ listing, aspect, communityName, loadUploads, onUseStyle, onFrameUpload, onUpload, onClose }: CoverPickerProps) {
    const t = useSharedT("shared.managementUi.coverPicker");
    const own = coverStyleFor(listing);
    // The listing's own cover first, then the rest in the picker's order.
    const styles = React.useMemo(() => [own, ...COVER_STYLES.filter((s) => s !== own)], [own]);
    const [tab, setTab] = React.useState<Tab>("made");
    const [style, setStyle] = React.useState<CoverStyleId>(own);
    const [upload, setUpload] = React.useState<string | null>(null);
    const tabs: Tab[] = loadUploads ? ["made", "uploads", "upload"] : ["made", "upload"];
    const tabLabel: Record<Tab, string> = { made: t("tabMade"), uploads: t("tabUploads"), upload: t("tabUpload") };
    const isEvent = listing.kind === "event";
    const intro = communityName
        ? t(isEvent ? "madeEvent" : "madeItem", { community: communityName })
        : t(isEvent ? "madeEventNoName" : "madeItemNoName");

    const primary =
        tab === "made" ? { label: t("useStyle"), disabled: false, run: () => onUseStyle(style) }
        : tab === "uploads" ? { label: t("frameUpload"), disabled: !upload, run: () => upload && onFrameUpload(upload) }
        : null;

    const footer = (
        <div className="flex w-full justify-end gap-2">
            <button type="button" onClick={onClose} className={`${MODAL_BUTTON_SECONDARY} max-sm:h-12`} style={MODAL_BUTTON_SECONDARY_STYLE}>
                {t("cancel")}
            </button>
            {primary && (
                <button type="button" disabled={primary.disabled} onClick={primary.run}
                    className={`${MODAL_BUTTON_PRIMARY} max-sm:h-12 max-sm:flex-1`} style={MODAL_BUTTON_PRIMARY_STYLE}>
                    {primary.label}
                </button>
            )}
        </div>
    );

    return (
        <ModalShell open onClose={onClose} icon={<ImageIcon />} title={t("title")} subtitle={listing.name || undefined}
            width="w-full sm:w-[760px]" sheetOnPhone footer={footer}>
            <div role="tablist" aria-label={t("title")} className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
                {tabs.map((k) => (
                    <button key={k} type="button" role="tab" id={`cover-tab-${k}`} aria-selected={tab === k} aria-controls={`cover-panel-${k}`}
                        onClick={() => setTab(k)}
                        className={`h-11 shrink-0 whitespace-nowrap rounded-full px-4 text-[14px] font-semibold cursor-pointer transition-colors ${tab === k ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-700 hover:bg-zinc-200"}`}>
                        {tabLabel[k]}
                    </button>
                ))}
            </div>

            <div role="tabpanel" id={`cover-panel-${tab}`} aria-labelledby={`cover-tab-${tab}`} className="pt-3">
                {tab === "made" && (
                    <>
                        <p className="mb-3 text-[13px] text-zinc-500">{intro}</p>
                        <div role="radiogroup" aria-label={t("tabMade")} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                            {styles.map((s) => {
                                const { composition, ground } = splitCoverStyle(s);
                                const label = t("styleLabel", { composition: t(COMPOSITION_KEY[composition]), ground: t(GROUND_KEY[ground]) });
                                return (
                                    <Choice key={s} picked={style === s} label={s === own ? `${label}. ${t("current")}` : label}
                                        caption={label} aspect={aspect} onPick={() => setStyle(s)}>
                                        <MadeCover listing={listing} coverStyle={s} />
                                    </Choice>
                                );
                            })}
                        </div>
                    </>
                )}
                {tab === "uploads" && loadUploads && (
                    <Uploads load={loadUploads} aspect={aspect} picked={upload} onPick={setUpload} />
                )}
                {tab === "upload" && <DeviceUpload aspect={aspect} onFiles={onUpload} />}
            </div>
        </ModalShell>
    );
}

/** One tile to pick: the picked one carries a check, as picked things do everywhere. */
function Choice({ picked, label, caption, aspect, onPick, children }: {
    picked: boolean; label: string; caption: string; aspect: number; onPick: () => void; children: React.ReactNode;
}) {
    return (
        <button type="button" role="radio" aria-checked={picked} aria-label={label} onClick={onPick}
            className="group flex flex-col gap-1.5 text-left cursor-pointer">
            <span className={`relative block w-full overflow-hidden rounded-xl ring-offset-2 transition-shadow ${picked ? "ring-2 ring-[var(--brand-color,#18181b)]" : "ring-1 ring-zinc-200 group-hover:ring-zinc-300"}`}
                style={{ aspectRatio: String(aspect) }}>
                {children}
                {picked && (
                    <span className="absolute right-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--brand-color,#18181b)] text-white">
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                )}
            </span>
            <span className="text-[12px] leading-snug text-zinc-500" aria-hidden="true">{caption}</span>
        </button>
    );
}

function Uploads({ load, aspect, picked, onPick }: {
    load: () => Promise<CoverUpload[]>; aspect: number; picked: string | null; onPick: (url: string) => void;
}) {
    const t = useSharedT("shared.managementUi.coverPicker");
    const locale = useLocale();
    const [state, setState] = React.useState<{ status: "loading" } | { status: "failed" } | { status: "ready"; items: CoverUpload[] }>({ status: "loading" });
    const run = React.useCallback(() => {
        setState({ status: "loading" });
        load().then((items) => setState({ status: "ready", items }), () => setState({ status: "failed" }));
    }, [load]);
    React.useEffect(() => { run(); }, [run]);

    if (state.status === "loading") {
        return (
            <p className="flex items-center gap-2 py-10 justify-center text-[13px] text-zinc-500">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />{t("uploadsLoading")}
            </p>
        );
    }
    if (state.status === "failed") {
        return (
            <div role="alert" className="flex flex-col items-center gap-3 py-10 text-[13px] text-zinc-600">
                {t("uploadsFailed")}
                <button type="button" onClick={run} className={`${MODAL_BUTTON_SECONDARY}`} style={MODAL_BUTTON_SECONDARY_STYLE}>{t("uploadsRetry")}</button>
            </div>
        );
    }
    if (state.items.length === 0) {
        return (
            <div className="rounded-xl border border-dashed border-zinc-200 px-6 py-10 text-center">
                <p className="text-[15px] font-semibold text-zinc-800">{t("uploadsEmptyTitle")}</p>
                <p className="mt-1 text-[13px] text-zinc-500">{t("uploadsEmptyBody")}</p>
            </div>
        );
    }
    const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
    return (
        <>
            <p className="mb-3 text-[13px] text-zinc-500">{t("uploadsIntro")}</p>
            <div role="radiogroup" aria-label={t("tabUploads")} className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {state.items.map((u) => {
                    const label = t("uploadLabel", { name: u.listingName, date: day.format(new Date(u.usedAt)) });
                    return (
                        <Choice key={u.url} picked={picked === u.url} label={label} caption={label} aspect={aspect} onPick={() => onPick(u.url)}>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={u.url} alt="" loading="lazy" className="h-full w-full object-cover" />
                        </Choice>
                    );
                })}
            </div>
        </>
    );
}

function DeviceUpload({ aspect, onFiles }: { aspect: number; onFiles: (files: File[]) => void }) {
    const t = useSharedT("shared.managementUi.coverPicker");
    const m = useSharedT("shared.managementUi.mediaManager");
    const input = React.useRef<HTMLInputElement | null>(null);
    const [over, setOver] = React.useState(false);
    return (
        <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); const f = Array.from(e.dataTransfer?.files ?? []); if (f.length) onFiles(f.slice(0, 1)); }}
            className={`flex flex-col items-center justify-center gap-2.5 rounded-2xl border-2 border-dashed px-6 py-8 text-center transition-colors ${over ? "border-[var(--brand-color,#18181b)] bg-zinc-100" : "border-zinc-300 bg-zinc-50"}`}
            style={{ minHeight: aspect >= 1 ? 220 : 260 }}
        >
            <Upload className="h-8 w-8 text-zinc-400" aria-hidden="true" />
            <span className="text-[16px] font-semibold text-zinc-800">{m("dropOne")}</span>
            <span className="text-[13px] text-zinc-500">{t("uploadIntro")}</span>
            <button type="button" onClick={() => input.current?.click()}
                className="h-11 rounded-[var(--button-radius,10px)] border border-zinc-300 bg-white px-4 text-[14px] font-semibold text-zinc-800 cursor-pointer hover:bg-zinc-50">
                {m("choose")}
            </button>
            <span className="text-[12px] text-zinc-400">{m("formats")}</span>
            <input ref={input} type="file" accept="image/*" className="hidden" data-testid="cover-upload-input"
                onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; if (f.length) onFiles(f.slice(0, 1)); }} />
        </div>
    );
}
