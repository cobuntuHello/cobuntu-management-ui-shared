"use client";

import * as React from "react";
import Cropper from "react-easy-crop";
import {
  DndContext, KeyboardSensor, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Check, Crop, Image as ImageIcon, Loader2, Move, Minus, Plus, RefreshCw, RotateCcw, Star, TriangleAlert, Upload, X } from "lucide-react";
import { ModalShell, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE } from "../ui/ModalShell";
import { useSharedT } from "../i18n";
import { CoverPicker } from "../covers/CoverPicker";
import { MadeCover } from "../covers/ListingCover";
import { isCoverStyle } from "../covers/style";
import { useCoverPickerServices } from "../covers/pickerContext";
import type { CoverListing, CoverStyleId, CoverUpload } from "../covers/types";
import {
  bestSize, dataUrlToFile, edgeColour, fileHasAiGeneratedLabel, fitZoom, frameShape, frameToDataUrl, framedSize, previewImageStyle, readAsDataUrl, type FrameArea, type FrameKind,
} from "./mediaFrame";

/**
 * THE PHOTOS OF AN EVENT, A PRODUCT OR A COURSE: one manager for all three.
 *
 *   empty      one wide area: drop photos on it, or click to open the modal
 *   modal      drag and drop or choose, several at once; the community's
 *              rules (a notice, a tick) when it has any; each file checked
 *   framing    after the upload choice, one photo at a time at the host's
 *              shape (events square, products and courses 4:3), with the
 *              framed size shown and a size floor enforced
 *   grid       the cover first and large, the rest after; drag to reorder
 *              (keyboard too), and per photo: re-frame, replace, make cover,
 *              remove
 *
 * THE HOST DECIDES WHAT A FRAMED PHOTO BECOMES (`commit`). Events upload it
 * at once and keep the hosted URL; products keep the file and upload on
 * save. `commit` gets the photo being replaced or re-framed too, so a host
 * can treat a saved photo's new framing as a new upload. Videos (products)
 * skip framing and go through `addVideo`.
 *
 * Re-framing starts from the photo's original when this browser still has it
 * (`source`), else from what is saved, so a saved photo can be re-framed but
 * not widened past its saved frame.
 *
 * THE COVER (`cover`, backend docs/features/listing-covers.md). Given, the
 * listing always has a cover: the first photo, or a cover made from its facts
 * when it has no photo or the host chose one (`cover.style`). A made cover
 * takes the cover's place in the grid and the photos stay a gallery after it.
 * "Change cover" opens the picker: a made cover sets the style; a photo from
 * "Your uploads" or the device is framed and becomes the first photo, and
 * clears the style. Left out, nothing about the grid changes.
 */

export interface ManagedMedia {
  id: string;
  /** What the tile shows: a hosted URL, an object URL or a data URL. */
  preview: string;
  type: "image" | "video";
  /** The uncropped original, while this browser has it, for re-framing. */
  source?: string;
  /** Shown with a spinner and left out of what the host saves. */
  uploading?: boolean;
}

export interface FramedPhoto {
  dataUrl: string;
  file: File;
  width: number;
  height: number;
  /** The original it was framed from. */
  source: string;
  /** The community's tick, when it asks for one. */
  confirmed: boolean;
}

export interface MediaRules {
  /** Short side of the framed photo, in px. */
  minEdge?: number | null;
  requireConfirmation?: boolean;
  confirmationText?: string;
  notice?: string | null;
  /** Refuse files an AI tool labelled (checked on the original file). */
  blockAiLabelled?: boolean;
}

export interface MediaManagerProps<T extends ManagedMedia> {
  items: T[];
  onChange: (items: T[]) => void;
  /** Width / height of every photo: 1 for events, 4 / 3 for products and courses. */
  aspect: number;
  maxItems: number;
  /** A framed photo becomes an item. May upload; a throw shows its message. */
  commit: (photo: FramedPhoto, replacing?: T) => T | Promise<T>;
  /**
   * Given: videos are accepted too, unframed. `confirmed` is the rights tick:
   * where the rules ask for it, a video is only handed over once it is ticked
   * (the host uploads it and the backend checks the tick, as for a photo).
   */
  addVideo?: (file: File, opts: { confirmed: boolean }) => T;
  rules?: MediaRules | null;
  /**
   * A sizing hint under the drop area. Omitted = it says the shape, the best
   * size and (when the community sets one) the smallest size, worked out from
   * `aspect` and `rules.minEdge`. A host app passes it only to say something else.
   */
  hint?: string;
  disabled?: boolean;
  /**
   * Where the photo will also appear, at other shapes ("Card", 4/3). Each is
   * drawn under the frame and follows it as the host moves the photo. Omitted =
   * no previews. The host app passes only shapes it knows.
   */
  previews?: { label: string; aspect: number }[];
  /** The listing's cover and the picker. Left out: the first photo is the cover, as before. */
  cover?: MediaCover | null;
}

export interface MediaCover {
  /** The listing's facts, as the host app maps them (coverFromEvent / coverFromProduct). */
  listing: CoverListing;
  /** The stored `coverStyle`: a made cover the host chose, or null for the first photo. */
  style: string | null;
  /** A made cover picked (a style), or a photo made the cover (null). The host saves it with the listing. */
  onStyleChange: (style: CoverStyleId | null) => void;
  /** "Your uploads" in the picker. Left out: the app's CoverPickerProvider's, if any. */
  loadUploads?: () => Promise<CoverUpload[]>;
  /** The community, named in the picker's intro. Left out: the app's CoverPickerProvider's. */
  communityName?: string | null;
}

/**
 * THE WHOLE PHOTO IS THE DEFAULT (T-501, then 17 Dec 2026). The framer can zoom
 * out below "frame filled" so a photo of another shape than the frame shows
 * whole, with the strips beside it in the photo's edge colour, and it OPENS
 * that way: a landscape photo in a square frame used to be cropped without the
 * host knowing why. "Fill the frame" is one tap away.
 *
 * It was opt-in for months (an app wrapped its screens in the provider to turn
 * it on). The product decision reversed that, so the context now defaults to
 * ON. An app that wants the old behaviour (zoom stops at 1, no strips) wraps
 * its screens in `<MediaWholePhotoProvider enabled={false}>`.
 *
 * A context rather than a prop because the MediaManager is drawn inside other
 * packages (event-management-ui's form), which then need no change.
 */
const MediaWholePhotoContext = React.createContext(true);

/**
 * How the framer OPENS a photo of another shape than the frame, while the
 * whole photo is on. "whole" (default): all of it, with strips. "fill": the
 * photo fills the frame and the edges are cropped, as before 17 Dec; the host
 * can still zoom out to the whole photo (the switch and the slider reach it).
 * For a host app whose design asks for filled frames first (tejahouse.com).
 */
export type MediaFramerOpens = "whole" | "fill";
const MediaFramerOpensContext = React.createContext<MediaFramerOpens>("whole");

export function MediaWholePhotoProvider({ enabled = true, opens = "whole", children }: {
  enabled?: boolean;
  /** Where the framer starts: the whole photo (default) or the frame filled. */
  opens?: MediaFramerOpens;
  children?: React.ReactNode;
}) {
  return (
    <MediaWholePhotoContext.Provider value={enabled}>
      <MediaFramerOpensContext.Provider value={opens}>{children}</MediaFramerOpensContext.Provider>
    </MediaWholePhotoContext.Provider>
  );
}

/** "cover": one photo that goes first, from the cover picker. */
type Mode = { kind: "add" } | { kind: "cover" } | { kind: "replace"; id: string } | { kind: "reframe"; id: string };
type Queued = { key: string; name: string; src: string };

let seq = 0;
const nextKey = () => `m${Date.now().toString(36)}${(seq++).toString(36)}`;

export function MediaManager<T extends ManagedMedia>(props: MediaManagerProps<T>) {
  const { items, onChange, aspect, maxItems, commit, addVideo, rules, hint, disabled, previews, cover } = props;
  const t = useSharedT("shared.managementUi.mediaManager");
  const [mode, setMode] = React.useState<Mode | null>(null);
  const [dropped, setDropped] = React.useState<File[] | null>(null);
  const [confirmed, setConfirmed] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [over, setOver] = React.useState(false);
  // The latest list, for async commits to write into without a stale closure.
  // Updated the moment WE change it too (apply), not only on the next render:
  // a commit that resolves before the host re-renders would otherwise map
  // over the list from before the placeholder and drop it.
  const latest = React.useRef(items);
  latest.current = items;
  const apply = (next: T[]) => { latest.current = next; onChange(next); };

  const needsTick = !!rules?.requireConfirmation;
  const room = maxItems - items.length;
  const [picking, setPicking] = React.useState(false);
  const services = useCoverPickerServices();
  // The made cover is the cover when the host chose one, or there is no photo to be it.
  const madeIsCover = !!cover && (isCoverStyle(cover.style) || items.length === 0);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  function onDragEnd(e: DragEndEvent) {
    const { active, over: target } = e;
    if (!target || active.id === target.id) return;
    const from = items.findIndex((i) => i.id === active.id);
    const to = items.findIndex((i) => i.id === target.id);
    if (from >= 0 && to >= 0) onChange(arrayMove(items, from, to));
  }

  function move(id: string, to: number) {
    const from = items.findIndex((i) => i.id === id);
    if (from < 0 || to < 0 || to >= items.length) return;
    onChange(arrayMove(items, from, to));
  }

  function remove(id: string) {
    setError(null);
    onChange(items.filter((i) => i.id !== id));
  }

  /** Commit one framed photo: a placeholder at once, the host's item when it lands. */
  async function place(photo: FramedPhoto, target: Mode) {
    const replacing = target.kind === "add" || target.kind === "cover" ? undefined : latest.current.find((i) => i.id === target.id);
    const tempId = nextKey();
    const placeholder = { id: tempId, preview: photo.dataUrl, type: "image", source: photo.source, uploading: true } as T;
    apply(replacing
      ? latest.current.map((i) => (i.id === replacing.id ? placeholder : i))
      : target.kind === "cover" ? [placeholder, ...latest.current] : [...latest.current, placeholder]);
    try {
      const item = await commit(photo, replacing);
      apply(latest.current.map((i) => (i.id === tempId ? ({ ...item, source: item.source ?? photo.source } as T) : i)));
      // The photo is the cover now: a made cover chosen before no longer is.
      if (target.kind === "cover" && cover && cover.style !== null) cover.onStyleChange(null);
    } catch (err) {
      // Put back what was there, or drop the new one.
      apply(replacing
        ? latest.current.map((i) => (i.id === tempId ? replacing : i))
        : latest.current.filter((i) => i.id !== tempId));
      setError(err instanceof Error && err.message ? err.message : t("uploadFailed"));
    }
  }

  function openAdd(files?: File[]) {
    if (disabled || room <= 0) return;
    setError(null);
    setDropped(files ?? null);
    setMode({ kind: "add" });
  }

  /** A photo the picker hands over (a device file, or one of "Your uploads") is framed, then goes first. */
  function openCover(files: File[]) {
    setPicking(false);
    if (disabled) return;
    if (room <= 0) { setError(t("coverNoRoom", { max: maxItems })); return; }
    setError(null);
    setDropped(files);
    setMode({ kind: "cover" });
  }

  async function frameUpload(url: string) {
    try {
      // The bucket serves reads to any origin, so the picture can be framed
      // like a file from the device: a new upload, never the old URL reused.
      const res = await fetch(url);
      if (!res.ok) throw new Error(String(res.status));
      const blob = await res.blob();
      openCover([new File([blob], "cover", { type: blob.type || "image/jpeg" })]);
    } catch {
      setPicking(false);
      setError(t("coverLoadFailed"));
    }
  }

  /** A gallery photo made the cover: it goes first, and a chosen made cover gives way. */
  function makeCover(id: string) {
    move(id, 0);
    if (cover && cover.style !== null) cover.onStyleChange(null);
  }

  const dropProps = {
    onDragOver: (e: React.DragEvent) => { e.preventDefault(); if (!disabled && room > 0) setOver(true); },
    onDragLeave: () => setOver(false),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault();
      setOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      if (files.length) openAdd(files);
    },
  };

  const target = mode && (mode.kind === "replace" || mode.kind === "reframe") ? items.find((i) => i.id === mode.id) : undefined;

  return (
    <div className="space-y-3" data-media-manager="">
      {items.length === 0 && !cover ? (
        <button
          type="button"
          disabled={disabled}
          onClick={() => openAdd()}
          {...dropProps}
          className={`w-full rounded-2xl border-2 border-dashed px-6 py-10 flex flex-col items-center justify-center gap-3 text-center cursor-pointer transition-colors disabled:cursor-not-allowed ${over ? "border-[var(--brand-color,#18181b)] bg-zinc-100" : "border-zinc-200 bg-zinc-50 hover:border-zinc-300"}`}
          style={{ minHeight: 220 }}
        >
          <FrameOutline aspect={aspect} />
          <span className="text-[15px] font-semibold text-zinc-800">{t("addTitle")}</span>
          <span className="text-[13px] text-zinc-500">{t("addHint", { max: maxItems })}</span>
          <SizeGuide aspect={aspect} minEdge={rules?.minEdge ?? null} hint={hint} />
        </button>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>
          <SortableContext items={items.map((i) => i.id)} strategy={rectSortingStrategy}>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5" {...dropProps}>
              {cover && madeIsCover && (
                <MadeCoverSlot cover={cover} aspect={aspect} disabled={disabled} onChange={() => { setError(null); setPicking(true); }} />
              )}
              {items.map((item, index) => (
                <Tile
                  key={item.id}
                  item={item}
                  index={index}
                  aspect={aspect}
                  disabled={disabled}
                  isCover={index === 0 && !madeIsCover}
                  big={index === 0 && !madeIsCover && items.length > 1}
                  onChangeCover={cover && index === 0 && !madeIsCover ? () => { setError(null); setPicking(true); } : undefined}
                  onReframe={() => { setError(null); setMode({ kind: "reframe", id: item.id }); }}
                  onReplace={() => { setError(null); setDropped(null); setMode({ kind: "replace", id: item.id }); }}
                  onRemove={() => remove(item.id)}
                  onMakeCover={() => makeCover(item.id)}
                />
              ))}
              {room > 0 && (
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => openAdd()}
                  className={`rounded-xl border-2 border-dashed flex flex-col items-center justify-center gap-1 text-zinc-500 cursor-pointer transition-colors disabled:cursor-not-allowed ${over ? "border-[var(--brand-color,#18181b)] bg-zinc-100" : "border-zinc-200 bg-zinc-50 hover:border-zinc-300"}`}
                  style={{ aspectRatio: String(aspect) }}
                >
                  <Upload className="h-5 w-5" aria-hidden="true" />
                  <span className="text-[13px] font-semibold">{items.length === 0 ? t("addTitle") : t("addMore")}</span>
                  <span className="text-[11px] text-zinc-400">{t("count", { count: items.length, max: maxItems })}</span>
                </button>
              )}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {items.length > 1 && <p className="text-[12px] text-zinc-400">{madeIsCover ? t("reorderHintGallery") : t("reorderHint")}</p>}
      {error && <p role="alert" className="text-[13px] text-red-600">{error}</p>}

      {cover && picking && (
        <CoverPicker
          listing={{ ...cover.listing, coverStyle: cover.style }}
          aspect={aspect}
          communityName={cover.communityName ?? services.communityName}
          loadUploads={cover.loadUploads ?? services.loadUploads}
          onUseStyle={(style) => { setPicking(false); setError(null); cover.onStyleChange(style); }}
          onFrameUpload={(url) => { void frameUpload(url); }}
          onUpload={openCover}
          onClose={() => setPicking(false)}
        />
      )}

      {mode && (
        <UploadModal
          key={mode.kind === "add" || mode.kind === "cover" ? mode.kind : `${mode.kind}-${mode.id}`}
          mode={mode}
          room={mode.kind === "add" ? room : 1}
          aspect={aspect}
          maxItems={maxItems}
          rules={rules ?? null}
          needsTick={needsTick}
          confirmed={confirmed}
          onConfirmed={setConfirmed}
          initialFiles={dropped}
          reframeSource={mode.kind === "reframe" ? (target?.source ?? target?.preview) : undefined}
          hint={hint}
          previews={previews}
          allowVideo={!!addVideo && mode.kind === "add"}
          onVideo={(file) => { if (addVideo) apply([...latest.current, addVideo(file, { confirmed })]); }}
          onFramed={(photo) => { void place(photo, mode); }}
          onClose={() => { setMode(null); setDropped(null); }}
        />
      )}
    </div>
  );
}

/* ── one photo in the grid ─────────────────────────────────────────────── */

function Tile<T extends ManagedMedia>({
  item, index, aspect, disabled, isCover, big, onChangeCover, onReframe, onReplace, onRemove, onMakeCover,
}: {
  item: T; index: number; aspect: number; disabled?: boolean;
  /** The listing's cover: the first photo, unless a made cover is. */
  isCover: boolean;
  /** Drawn two by two, ahead of the rest. */
  big: boolean;
  /** "Change cover" on the cover, when the host offers the picker. */
  onChangeCover?: () => void;
  onReframe: () => void; onReplace: () => void; onRemove: () => void;
  onMakeCover: () => void;
}) {
  const t = useSharedT("shared.managementUi.mediaManager");
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: item.id, disabled: disabled || item.uploading });
  const cover = isCover;
  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    aspectRatio: String(aspect),
    zIndex: isDragging ? 10 : undefined,
    opacity: isDragging ? 0.85 : undefined,
  };
  const btn = "h-8 w-8 rounded-full bg-black/60 hover:bg-black/80 text-[#fff] flex items-center justify-center cursor-pointer transition-colors";
  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group relative overflow-hidden rounded-xl bg-zinc-100 ring-1 ring-zinc-200 ${big ? "col-span-2 row-span-2" : ""}`}
    >
      <div {...attributes} {...listeners} className="absolute inset-0 cursor-grab active:cursor-grabbing touch-none" aria-label={`${t("actions")} ${index + 1}`}>
        {item.type === "video" ? (
          <video src={item.preview} className="w-full h-full object-cover" muted playsInline />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={item.preview} alt="" draggable={false} className={`w-full h-full object-cover ${item.uploading ? "opacity-60" : ""}`} />
        )}
      </div>
      {cover && (
        <span className="pointer-events-none absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-zinc-800">{t("coverBadge")}</span>
      )}
      {item.uploading ? (
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center" aria-label={t("uploading")}>
          <Loader2 className="h-6 w-6 animate-spin text-white" aria-hidden="true" />
        </span>
      ) : !disabled && (
        <div className="absolute inset-x-2 bottom-2 flex flex-wrap items-end justify-end gap-1.5">
          {onChangeCover && <ChangeCoverButton onClick={onChangeCover} className="mr-auto" />}
          {item.type === "image" && (
            <button type="button" className={btn} onClick={onReframe} aria-label={t("recrop")} title={t("recrop")}>
              <Crop className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button type="button" className={btn} onClick={onReplace} aria-label={t("replace")} title={t("replace")}>
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          </button>
          {!cover && (
            <button type="button" className={btn} onClick={onMakeCover} aria-label={t("makeCover")} title={t("makeCover")}>
              <Star className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
          <button type="button" className={btn} onClick={onRemove} aria-label={t("remove")} title={t("remove")}>
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}


/* ── the made cover, in the cover's place ──────────────────────────────── */

function MadeCoverSlot({ cover, aspect, disabled, onChange }: {
  cover: MediaCover; aspect: number; disabled?: boolean; onChange: () => void;
}) {
  const t = useSharedT("shared.managementUi.mediaManager");
  return (
    <div className="relative col-span-2 row-span-2 overflow-hidden rounded-xl ring-1 ring-zinc-200" style={{ aspectRatio: String(aspect) }} data-made-cover="">
      <MadeCover listing={{ ...cover.listing, coverStyle: cover.style }} />
      <span className="pointer-events-none absolute left-2 top-2 z-10 rounded-full bg-white/90 px-2.5 py-1 text-[11px] font-semibold text-zinc-800">{t("madeCoverBadge")}</span>
      {!disabled && <ChangeCoverButton onClick={onChange} className="absolute bottom-2 right-2 z-10" />}
    </div>
  );
}

function ChangeCoverButton({ onClick, className = "" }: { onClick: () => void; className?: string }) {
  const t = useSharedT("shared.managementUi.mediaManager");
  // Not `bg-white`: the create pages make that class see-through, and over a
  // light cover the button disappeared. It sits on a picture, so it is solid.
  return (
    <button type="button" onClick={onClick}
      className={`flex h-11 items-center gap-1.5 rounded-full bg-[color:var(--mg-paper,#fff)] px-3.5 text-[13px] font-semibold text-zinc-900 shadow-[0_1px_4px_rgba(0,0,0,0.15)] cursor-pointer hover:bg-[color:var(--mg-well-flat,#fafafa)] ${className}`}>
      <ImageIcon className="h-4 w-4" aria-hidden="true" />
      {t("changeCover")}
    </button>
  );
}

/* ── the shape, said before a file is picked ───────────────────────────── */

/** "1:1 · Square", "4:3 · Landscape": the frame's shape in words. */
function useShapeLabel(aspect: number): string {
  const t = useSharedT("shared.managementUi.mediaManager");
  const { ratio, kind } = frameShape(aspect);
  const key: Record<FrameKind, string> = {
    square: "shapeSquare", landscape: "shapeLandscape", portrait: "shapePortrait", wide: "shapeWide", other: "shapeOther",
  };
  return t(key[kind], { ratio });
}

/** An outline in the frame's real shape, so the host sees what to prepare. */
function FrameOutline({ aspect }: { aspect: number }) {
  // Fit a 112 px tall box, no wider than 224.
  const h = aspect > 2 ? Math.round(224 / aspect) : 112;
  const w = Math.round(h * aspect);
  return (
    <span
      data-testid="frame-outline"
      className="flex items-center justify-center rounded-xl border-2 border-dashed border-zinc-300 bg-white text-zinc-300"
      style={{ width: Math.min(w, 224), height: h, aspectRatio: String(aspect) }}
    >
      <ImageIcon className="h-6 w-6" aria-hidden="true" />
    </span>
  );
}

/** The ratio, the size to aim for and the floor: before the host picks a file. */
function SizeGuide({ aspect, minEdge, hint }: { aspect: number; minEdge: number | null; hint?: string }) {
  const t = useSharedT("shared.managementUi.mediaManager");
  const shape = useShapeLabel(aspect);
  const best = bestSize(aspect);
  return (
    <span className="flex flex-col items-center gap-1" data-testid="size-guide">
      <span className="inline-flex h-6 items-center rounded-full bg-zinc-100 px-2.5 text-[12px] font-semibold text-zinc-700">{shape}</span>
      <span className="text-[13px] text-zinc-600">{hint ?? t("bestAt", { width: best.width, height: best.height })}</span>
      {minEdge ? <span className="text-[12px] text-zinc-400">{t("atLeast", { min: minEdge })}</span> : null}
    </span>
  );
}

/** One preview: the framed area drawn at another shape, following the frame live. */
function FramePreview({ label, aspect, src, area, natural, ground }: {
  label: string; aspect: number; src: string; area: FrameArea | null; natural: { width: number; height: number } | null; ground: string | null;
}) {
  const BOX_W = 176;
  const box = { width: BOX_W, height: Math.round(BOX_W / aspect) };
  const style = area && natural ? previewImageStyle(area, natural, box) : null;
  return (
    <div className="flex-none" data-testid="frame-preview">
      <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-[.07em] text-zinc-500">{label}</p>
      <div className="relative overflow-hidden rounded-xl bg-zinc-200 shadow-sm ring-1 ring-zinc-200" style={{ width: box.width, height: box.height, ...(ground ? { background: ground } : {}) }}>
        {style && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" className="absolute max-w-none" style={style} />
        )}
      </div>
    </div>
  );
}

/** Shown on the first photo framed in a session, gone after the first drag. */
let dragHintSeen = false;

/* ── the modal: choose, then frame each ────────────────────────────────── */

function UploadModal({
  mode, room, aspect, maxItems, rules, needsTick, confirmed, onConfirmed, initialFiles, reframeSource,
  allowVideo, onVideo, onFramed, onClose, hint, previews,
}: {
  hint?: string; previews?: { label: string; aspect: number }[];
  mode: Mode; room: number; aspect: number; maxItems: number; rules: MediaRules | null;
  needsTick: boolean; confirmed: boolean; onConfirmed: (v: boolean) => void;
  initialFiles: File[] | null; reframeSource?: string; allowVideo: boolean;
  onVideo: (file: File) => void; onFramed: (photo: FramedPhoto) => void; onClose: () => void;
}) {
  const t = useSharedT("shared.managementUi.mediaManager");
  const inputRef = React.useRef<HTMLInputElement | null>(null);
  const [queue, setQueue] = React.useState<Queued[]>(
    reframeSource ? [{ key: "reframe", name: "", src: reframeSource }] : [],
  );
  const [stage, setStage] = React.useState<"pick" | "frame">(reframeSource ? "frame" : "pick");
  const [at, setAt] = React.useState(0);
  const [problems, setProblems] = React.useState<string[]>([]);
  const [over, setOver] = React.useState(false);
  const single = mode.kind !== "add";

  const accept = React.useCallback(async (files: File[]): Promise<number> => {
    const notes: string[] = [];
    const picked: Queued[] = [];
    let videos = 0;
    let free = room - queue.length;
    for (const file of files) {
      if (free <= 0) { notes.push(t("tooMany", { max: maxItems })); break; }
      if (allowVideo && file.type.startsWith("video/")) {
        // A video is not framed, so there is no later step to tick in: the
        // tick has to be given before it is picked, like a photo before framing.
        if (needsTick && !confirmed) { notes.push(t("tickFirst")); continue; }
        onVideo(file); videos++; free--; continue;
      }
      if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) { notes.push(t("notImage", { name: file.name })); continue; }
      if (rules?.blockAiLabelled && (await fileHasAiGeneratedLabel(file))) { notes.push(t("aiLabelled", { name: file.name })); continue; }
      picked.push({ key: nextKey(), name: file.name, src: await readAsDataUrl(file) });
      free--;
    }
    setProblems(notes);
    setQueue((q) => [...q, ...picked]);
    // Videos only: nothing to frame.
    if (videos && !picked.length && !queue.length && !notes.length) onClose();
    return picked.length;
  }, [room, queue.length, allowVideo, onVideo, needsTick, confirmed, rules, maxItems, t, onClose]);

  // Files dropped straight on the form arrive with the modal.
  React.useEffect(() => {
    if (!initialFiles?.length) return;
    void accept(initialFiles).then((n) => {
      // The cover picker already chose the photo: straight to framing, unless
      // the community's tick still has to be given.
      if (mode.kind === "cover" && n > 0 && (!needsTick || confirmed)) { setAt(0); setStage("frame"); }
    });
    /* once */
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const tickOk = !needsTick || confirmed;
  const title = mode.kind === "replace" ? t("replaceTitle") : stage === "frame" ? t("frameTitle") : t("modalTitle");

  return (
    <ModalShell icon={<ImageIcon />} open onClose={onClose} width="md" title={title}
      subtitle={stage === "pick" && !single ? t("modalSubtitle", { max: maxItems }) : undefined}>
      {stage === "pick" ? (
        <div className="space-y-4">
          {rules?.notice && <p className="rounded-xl bg-zinc-100 px-4 py-3 text-[13px] leading-snug text-zinc-600">{rules.notice}</p>}
          {needsTick && (
            <label className="flex items-start gap-3 text-[14px] text-zinc-700 cursor-pointer">
              <input type="checkbox" checked={confirmed} onChange={(e) => onConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--brand-color,#18181b)]" />
              <span>{rules?.confirmationText}</span>
            </label>
          )}
          <div
            onDragOver={(e) => { e.preventDefault(); setOver(true); }}
            onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); void accept(Array.from(e.dataTransfer?.files ?? [])); }}
            className={`rounded-2xl border-2 border-dashed px-6 py-8 flex flex-col items-center justify-center gap-2.5 text-center transition-colors ${over ? "border-[var(--brand-color,#18181b)] bg-zinc-100" : "border-zinc-300 bg-zinc-50"}`}
            style={{ minHeight: 220 }}
          >
            <Upload className="h-8 w-8 text-zinc-400" aria-hidden="true" />
            <span className="text-[16px] font-semibold text-zinc-800">{single ? t("dropOne") : t("dropHere")}</span>
            <span className="text-[13px] text-zinc-500">{t("or")}</span>
            <button type="button" onClick={() => inputRef.current?.click()}
              className="rounded-[var(--button-radius,10px)] border border-zinc-300 bg-white px-4 py-2 text-[14px] font-semibold text-zinc-800 cursor-pointer hover:bg-zinc-50">
              {t("choose")}
            </button>
            <span className="text-[12px] text-zinc-400">{allowVideo ? t("formatsVideo") : t("formats")}</span>
            <SizeGuide aspect={aspect} minEdge={rules?.minEdge ?? null} hint={hint} />
            <input ref={inputRef} type="file" className="hidden" multiple={!single}
              accept={allowVideo ? "image/*,video/*" : "image/*"}
              onChange={(e) => { const f = Array.from(e.target.files ?? []); e.target.value = ""; void accept(f); }} />
          </div>
          {queue.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {queue.map((q) => (
                <div key={q.key} className="relative h-14 w-14 overflow-hidden rounded-lg ring-1 ring-zinc-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={q.src} alt="" className="h-full w-full object-cover" />
                  <button type="button" aria-label={t("remove")} onClick={() => setQueue((x) => x.filter((y) => y.key !== q.key))}
                    className="absolute right-0.5 top-0.5 h-5 w-5 rounded-full bg-black/60 text-[#fff] flex items-center justify-center cursor-pointer">
                    <X className="h-3 w-3" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          )}
          {queue.length > 0 && <p className="text-[13px] text-zinc-500">{t("picked", { count: queue.length })}</p>}
          {problems.map((p) => <p key={p} role="alert" className="text-[13px] text-red-600">{p}</p>)}
          {!tickOk && queue.length > 0 && <p className="text-[13px] text-zinc-500">{t("tickFirst")}</p>}
          {/* The window footer every other window has: Cancel on a muted
              fill, then the primary, right-aligned. */}
          <div className="flex justify-end gap-2 pt-1">
            <button type="button" onClick={onClose} className={MODAL_BUTTON_SECONDARY} style={MODAL_BUTTON_SECONDARY_STYLE}>
              {t("cancel")}
            </button>
            <button type="button" disabled={!queue.length || !tickOk} onClick={() => { setAt(0); setStage("frame"); }}
              className={MODAL_BUTTON_PRIMARY} style={MODAL_BUTTON_PRIMARY_STYLE}>
              {t("continue")}
            </button>
          </div>
        </div>
      ) : (
        <Framer
          key={queue[at]?.key}
          item={queue[at]}
          position={at}
          total={queue.length}
          queue={queue}
          aspect={aspect}
          minEdge={rules?.minEdge ?? null}
          previews={previews}
          needsTick={needsTick && !confirmed}
          tickText={rules?.confirmationText}
          onConfirmed={onConfirmed}
          onUse={(framed) => {
            onFramed({ ...framed, confirmed: !needsTick || confirmed });
            if (at + 1 < queue.length) setAt(at + 1); else onClose();
          }}
          onSkip={() => { if (at + 1 < queue.length) setAt(at + 1); else onClose(); }}
          onCancel={onClose}
        />
      )}
    </ModalShell>
  );
}

function Framer({
  item, position, total, queue, aspect, minEdge, previews, needsTick, tickText, onConfirmed, onUse, onSkip, onCancel,
}: {
  previews?: { label: string; aspect: number }[];
  item: Queued | undefined; position: number; total: number; queue: Queued[]; aspect: number; minEdge: number | null;
  needsTick: boolean; tickText?: string; onConfirmed: (v: boolean) => void;
  onUse: (framed: Omit<FramedPhoto, "confirmed">) => void; onSkip: () => void; onCancel: () => void;
}) {
  const t = useSharedT("shared.managementUi.mediaManager");
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [area, setArea] = React.useState<FrameArea | null>(null);
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState<string | null>(null);
  /*
   * THE WHOLE PHOTO. `fit` is the zoom at which all of the photo sits inside
   * the frame (mediaFrame.fitZoom); below 1 the cropper may zoom out to it and
   * the strips beside the photo take its edge colour (`ground`), here in the
   * preview and in the framed file alike. Before this the zoom stopped at 1,
   * so a portrait poster in a square frame always lost its top and bottom.
   */
  const [fit, setFit] = React.useState(1);
  // Strips beside a photo narrower than the frame ("x"), above and below a
  // wider one ("y"): the edges the strips touch are the ones sampled.
  const [sides, setSides] = React.useState<"x" | "y" | null>(null);
  const [ground, setGround] = React.useState<string | null>(null);
  const [natural, setNatural] = React.useState<{ width: number; height: number } | null>(null);
  const [hintShown, setHintShown] = React.useState(!dragHintSeen);
  const shape = useShapeLabel(aspect);
  const wholePhoto = React.useContext(MediaWholePhotoContext);
  const opens = React.useContext(MediaFramerOpensContext);
  const src = item?.src;
  React.useEffect(() => {
    if (!src || !sides) return;
    let live = true;
    edgeColour(src, sides).then((c) => { if (live) setGround(c); }).catch(() => {});
    return () => { live = false; };
  }, [src, sides]);
  if (!item) return null;
  const zoomedOut = zoom < 1;
  const showsWhole = fit < 1 && zoom <= fit + 0.001;
  const size = area ? framedSize(area) : null;
  const small = !!(minEdge && size && Math.min(size.width, size.height) < minEdge);
  const last = position + 1 >= total;

  async function use() {
    if (!area || !item) return;
    setBusy(true);
    setFailed(null);
    try {
      // Let the spinner paint before the synchronous canvas encode.
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(null))));
      const out = await frameToDataUrl(item.src, area);
      onUse({ ...out, file: dataUrlToFile(out.dataUrl), source: item.src });
    } catch {
      setFailed(t("uploadFailed"));
      setBusy(false);
    }
  }

  return (
    <div className="space-y-4">
      {total > 1 && (
        <div className="flex items-center justify-between">
          <div className="flex gap-1.5">
            {queue.map((q, i) => (
              <div key={q.key} className={`h-11 w-11 overflow-hidden rounded-md ${i === position ? "ring-2 ring-[var(--brand-color,#18181b)] ring-offset-2" : i < position ? "" : "opacity-50"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={q.src} alt="" className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
          <span className="text-[13px] text-zinc-500">{t("frameOf", { n: position + 1, total })}</span>
        </div>
      )}
      <span className="inline-flex h-7 items-center rounded-full bg-white px-3 text-[12px] font-semibold text-zinc-700 shadow-sm ring-1 ring-zinc-200" data-testid="shape-chip">{shape}</span>
      {/* Focusable, so the arrows move the photo and + / - zoom it. */}
      <div
        tabIndex={0}
        role="group"
        aria-label={t("frameTitle")}
        onKeyDown={(e) => {
          const step = e.shiftKey ? 40 : 10;
          if (e.key === "ArrowLeft") { e.preventDefault(); setCrop((c) => ({ ...c, x: c.x + step })); }
          else if (e.key === "ArrowRight") { e.preventDefault(); setCrop((c) => ({ ...c, x: c.x - step })); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setCrop((c) => ({ ...c, y: c.y + step })); }
          else if (e.key === "ArrowDown") { e.preventDefault(); setCrop((c) => ({ ...c, y: c.y - step })); }
          else if (e.key === "+" || e.key === "=") { e.preventDefault(); setZoom((z) => Math.min(3, +(z + 0.1).toFixed(2))); }
          else if (e.key === "-") { e.preventDefault(); setZoom((z) => Math.max(fit, +(z - 0.1).toFixed(2))); }
        }}
        className="relative w-full overflow-hidden rounded-xl bg-zinc-900 outline-none focus-visible:ring-2 focus-visible:ring-zinc-400" style={{ height: 340, ...(zoomedOut && ground ? { background: ground } : {}) }}>
        {/* restrictPosition only while the photo fills the frame: below 1 it
            would push a photo smaller than the frame off-centre. */}
        <Cropper image={item.src} crop={crop} zoom={zoom} aspect={aspect} showGrid={false}
          minZoom={fit} restrictPosition={!zoomedOut}
          onMediaLoaded={(m) => {
            setNatural({ width: m.naturalWidth, height: m.naturalHeight });
            // The app can switch the whole photo off (MediaWholePhotoProvider
            // enabled={false}): `fit` stays 1, so the zoom stops at 1 and no
            // switch shows. Otherwise a photo of another shape OPENS whole,
            // unless the app asked for the frame filled first (opens="fill"):
            // then it opens at 1 and the host can still zoom out to `fit`.
            if (!wholePhoto) return;
            const f = fitZoom(m.naturalWidth, m.naturalHeight, aspect);
            setFit(f);
            setSides(m.naturalWidth / m.naturalHeight < aspect ? "x" : "y");
            if (f < 1 && opens === "whole") { setZoom(f); setCrop({ x: 0, y: 0 }); }
          }}
          onInteractionStart={() => { dragHintSeen = true; setHintShown(false); }}
          onCropChange={setCrop} onZoomChange={setZoom} onCropComplete={(_, px) => setArea(px)} />
        {hintShown && (
          <span className="pointer-events-none absolute bottom-3.5 left-1/2 flex h-[30px] -translate-x-1/2 items-center gap-1.5 rounded-full bg-zinc-900/80 px-3 text-[12px] font-medium text-white" data-testid="drag-hint">
            <Move className="h-3.5 w-3.5" aria-hidden="true" />{t("dragToMove")}
          </span>
        )}
      </div>
      <div className="flex items-center gap-3 text-[13px] text-zinc-500">
        <button type="button" aria-label={t("zoomOut")} onClick={() => setZoom((z) => Math.max(fit, +(z - 0.1).toFixed(2)))}
          className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white text-zinc-700 shadow-sm ring-1 ring-zinc-200 cursor-pointer hover:bg-zinc-50">
          <Minus className="h-4 w-4" aria-hidden="true" />
        </button>
        <label htmlFor={`zoom-${item.key}`} className="sr-only">{t("zoom")}</label>
        <input id={`zoom-${item.key}`} type="range" min={fit} max={3} step={0.01} value={zoom}
          onChange={(e) => setZoom(Number(e.target.value))} className="flex-1 accent-[var(--brand-color,#18181b)]" />
        <button type="button" aria-label={t("zoomIn")} onClick={() => setZoom((z) => Math.min(3, +(z + 0.1).toFixed(2)))}
          className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-white text-zinc-700 shadow-sm ring-1 ring-zinc-200 cursor-pointer hover:bg-zinc-50">
          <Plus className="h-4 w-4" aria-hidden="true" />
        </button>
        <button type="button" onClick={() => { setZoom(fit < 1 ? fit : 1); setCrop({ x: 0, y: 0 }); }}
          className="flex h-9 items-center gap-1.5 rounded-[10px] bg-white px-3 text-[13px] font-medium text-zinc-700 shadow-sm ring-1 ring-zinc-200 cursor-pointer hover:bg-zinc-50">
          <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />{t("reset")}
        </button>
      </div>
      {fit < 1 && (
        <div className="grid grid-cols-2 gap-1 rounded-[10px] bg-zinc-100 p-[3px]" role="group">
          {([[false, t("fillFrame")], [true, t("fitWhole")]] as const).map(([whole, label]) => (
            <button key={String(whole)} type="button" aria-pressed={showsWhole === whole}
              onClick={() => { setZoom(whole ? fit : 1); setCrop({ x: 0, y: 0 }); }}
              className={`h-[34px] rounded-lg text-[13px] cursor-pointer ${showsWhole === whole ? "bg-white font-semibold text-zinc-900 shadow-sm ring-1 ring-zinc-200" : "font-medium text-zinc-500"}`}>
              {label}
            </button>
          ))}
        </div>
      )}
      {size && (
        <div className="flex items-center gap-2.5 text-[13px]" data-testid="export-size">
          <span className={`flex items-center gap-1.5 font-semibold ${small ? "text-amber-700" : "text-zinc-900"}`}>
            {small ? <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" /> : <Check className="h-3.5 w-3.5" aria-hidden="true" />}
            {t("exports", { width: size.width, height: size.height })}
          </span>
          <span className="flex-1" />
          <span className="text-[12px] text-zinc-500">
            {small && minEdge ? t("underMinimum", { min: minEdge }) : fit < 1 && showsWhole ? t("wholePhotoNote") : minEdge ? t("recommendedAtLeast", { min: minEdge }) : ""}
          </span>
        </div>
      )}
      {previews && previews.length > 0 && (
        <div data-testid="frame-previews">
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[.07em] text-zinc-500">{t("previewsTitle")}</p>
          <div className="flex flex-wrap items-start gap-5">
            {previews.map((p) => (
              <FramePreview key={p.label} label={p.label} aspect={p.aspect} src={item.src} area={area} natural={natural} ground={ground} />
            ))}
          </div>
          <p className="mt-2.5 text-[12px] text-zinc-500">{t("previewsNote")}</p>
        </div>
      )}
      {small && size && minEdge && (
        <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-[13px] text-red-700">
          {t("tooSmall", { width: size.width, height: size.height, min: minEdge })}
        </p>
      )}
      {needsTick && (
        <label className="flex items-start gap-3 text-[14px] text-zinc-700 cursor-pointer">
          <input type="checkbox" checked={false} onChange={(e) => onConfirmed(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[var(--brand-color,#18181b)]" />
          <span>{tickText}</span>
        </label>
      )}
      {failed && <p role="alert" className="text-[13px] text-red-600">{failed}</p>}
      <div className="flex gap-2">
        <button type="button" onClick={total > 1 ? onSkip : onCancel} disabled={busy}
          className="flex-1 rounded-[var(--button-radius,10px)] bg-zinc-100 px-4 py-3 text-[15px] font-medium text-zinc-700 cursor-pointer hover:bg-zinc-200">
          {total > 1 ? t("skip") : t("cancel")}
        </button>
        <button type="button" onClick={() => { void use(); }} disabled={busy || !area || small || needsTick}
          className="flex-1 rounded-[var(--button-radius,10px)] px-4 py-3 text-[15px] font-semibold text-white cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          style={{ background: "var(--brand-color, #18181b)" }}>
          {busy ? t("saving") : last ? t("useDone") : t("useNext")}
        </button>
      </div>
    </div>
  );
}
