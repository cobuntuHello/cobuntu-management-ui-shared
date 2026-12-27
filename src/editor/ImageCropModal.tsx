"use client";

import * as React from "react";
import Cropper from "react-easy-crop";
import { Crop, Loader2, Minus, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import { useSharedT } from "../i18n";
import {
  ModalShell, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE,
} from "../ui/ModalShell";
import {
  CROP_SHAPES, SMALL_IMAGE_PX, cropImage, formatBytes, isCroppable, outputSize, shapeAspect,
  type CropShape, type PixelArea,
} from "./cropImage";

/**
 * The window that opens right after a description image is chosen, before
 * anything uploads (canvas: "Modals", Crop boards, approved 2026-12-27).
 *
 *   - Original / 16:9 / 1:1 / 4:5, the three ratios the feed's crop already
 *     offers plus the image's own. Drag to move, zoom to fit.
 *   - Cancel adds nothing. Apply hands back the cut file; the editor uploads it.
 *   - A GIF cannot be cropped without losing its animation, so it gets a short
 *     notice and is added as it is.
 *
 * A bottom drawer on a phone, a centered window from 640px up.
 */
export interface ImageCropModalProps {
  file: File;
  /** Closed without adding anything. */
  onCancel: () => void;
  /** The file to upload: the cut image, or the original for Original and GIFs. */
  onApply: (file: File) => void | Promise<void>;
}

const WIDTH = "w-full sm:w-[640px]";

export function ImageCropModal({ file, onCancel, onApply }: ImageCropModalProps) {
  return isCroppable(file)
    ? <CropWindow file={file} onCancel={onCancel} onApply={onApply} />
    : <GifNotice file={file} onCancel={onCancel} onApply={onApply} />;
}

function GifNotice({ file, onCancel, onApply }: ImageCropModalProps) {
  const t = useSharedT("shared.managementUi.imageCrop");
  const url = useObjectUrl(file);
  return (
    <ModalShell
      plain
      sheetOnPhone
      width={WIDTH}
      icon={<Crop />}
      title={t("gifTitle")}
      subtitle={t("gifSubtitle")}
      onClose={onCancel}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} className={MODAL_BUTTON_SECONDARY} style={MODAL_BUTTON_SECONDARY_STYLE}>{t("cancel")}</button>
          <button type="button" onClick={() => void onApply(file)} className={MODAL_BUTTON_PRIMARY} style={MODAL_BUTTON_PRIMARY_STYLE}>{t("addImage")}</button>
        </div>
      }
    >
      <div className="flex items-center gap-4">
        <div className="relative h-[88px] w-[132px] shrink-0 overflow-hidden rounded-xl bg-black">
          {url && <img src={url} alt="" className="h-full w-full object-cover" />}
          <span className="absolute bottom-2 left-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-white">GIF</span>
        </div>
        <p className="text-[13px] leading-relaxed" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 70%, transparent)" }}>{t("gifBody")}</p>
      </div>
    </ModalShell>
  );
}

function CropWindow({ file, onCancel, onApply }: ImageCropModalProps) {
  const t = useSharedT("shared.managementUi.imageCrop");
  const url = useObjectUrl(file);
  const [shape, setShape] = React.useState<CropShape>("16:9");
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [natural, setNatural] = React.useState<{ width: number; height: number } | null>(null);
  const [area, setArea] = React.useState<PixelArea | null>(null);
  const [applying, setApplying] = React.useState(false);
  const [failed, setFailed] = React.useState(false);

  const original = shape === "original";
  const aspect = original ? (natural ? natural.width / natural.height : 3 / 2) : (shapeAspect(shape) as number);

  const choose = (next: CropShape) => {
    if (applying) return;
    setShape(next);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setFailed(false);
  };
  const reset = () => { setCrop({ x: 0, y: 0 }); setZoom(1); };

  const apply = async () => {
    if (applying) return;
    setApplying(true);
    setFailed(false);
    try {
      const out = await cropImage(file, original ? null : area);
      await onApply(out);
    } catch {
      setFailed(true);
      setApplying(false);
    }
  };

  // What will be saved, for the line under the picture.
  const saved = original
    ? (natural ? outputSize(natural.width, natural.height) : null)
    : (area ? outputSize(area.width, area.height) : null);
  const small = natural !== null && natural.width < SMALL_IMAGE_PX;
  const muted = "color-mix(in srgb, var(--text-color, #18181b) 60%, transparent)";

  return (
    <ModalShell
      plain
      sheetOnPhone
      width={WIDTH}
      icon={<Crop />}
      title={t("title")}
      subtitle={t("subtitle")}
      onClose={() => { if (!applying) onCancel(); }}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onCancel} disabled={applying} className={`${MODAL_BUTTON_SECONDARY} disabled:opacity-50`} style={MODAL_BUTTON_SECONDARY_STYLE}>{t("cancel")}</button>
          <button
            type="button"
            onClick={() => void apply()}
            disabled={applying || (!original && !area)}
            className={`${MODAL_BUTTON_PRIMARY} min-w-[104px] disabled:opacity-70`}
            style={MODAL_BUTTON_PRIMARY_STYLE}
          >
            {applying && <Loader2 className="size-3.5 animate-spin" />}
            {applying ? t("applying") : failed ? t("tryAgain") : t("apply")}
          </button>
        </div>
      }
    >
      <div className="flex flex-col gap-3.5">
        <div role="radiogroup" aria-label={t("shapeLabel")} className={`flex overflow-hidden rounded-[10px] border ${applying ? "opacity-45" : ""}`} style={{ borderColor: "color-mix(in srgb, var(--text-color, #18181b) 18%, transparent)" }}>
          {CROP_SHAPES.map((s, i) => {
            const on = s === shape;
            return (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={on}
                disabled={applying}
                onClick={() => choose(s)}
                className={`h-9 flex-1 cursor-pointer text-[13px] ${on ? "font-semibold text-white" : "font-medium"} ${i ? "border-l" : ""}`}
                style={{
                  background: on ? "var(--brand-color, #18181b)" : "transparent",
                  color: on ? "#fff" : "var(--text-color, #18181b)",
                  borderColor: "color-mix(in srgb, var(--text-color, #18181b) 18%, transparent)",
                }}
              >
                {s === "original" ? t("original") : s}
              </button>
            );
          })}
        </div>

        <div className="relative h-[min(46vh,340px)] w-full overflow-hidden rounded-xl bg-black" data-testid="crop-area">
          {url && (
            <Cropper
              image={url}
              crop={crop}
              zoom={zoom}
              aspect={aspect}
              minZoom={1}
              maxZoom={3}
              showGrid={!original}
              restrictPosition
              onCropChange={original ? () => {} : setCrop}
              onZoomChange={original ? () => {} : setZoom}
              onMediaLoaded={(m) => setNatural({ width: m.naturalWidth, height: m.naturalHeight })}
              onCropComplete={(_, px) => setArea(px)}
            />
          )}
        </div>

        <div className="flex items-start justify-between gap-3 text-[12px] leading-4" style={{ color: muted }}>
          <span>{natural ? t("info", { w: natural.width, h: natural.height, size: formatBytes(file.size) }) : ""}</span>
          <span className="text-right">
            {saved ? (original && natural && natural.width <= saved.width ? t("addedAsIs") : t("savedAs", { w: saved.width, h: saved.height })) : ""}
          </span>
        </div>

        {original ? (
          <p className="text-[12px] leading-[18px]" style={{ color: muted }}>{t("originalHint")}</p>
        ) : (
          <div className={applying ? "opacity-45" : ""}>
            <div className="mb-1.5 flex items-center justify-between">
              <span className="text-[13px] font-medium">{t("zoom")}</span>
              <button type="button" onClick={reset} disabled={applying} className="inline-flex cursor-pointer items-center gap-1.5 text-[12px] font-medium" style={{ color: muted }}>
                <RefreshCw className="size-3.5" />{t("reset")}
              </button>
            </div>
            <div className="flex items-center gap-2.5" style={{ color: muted }}>
              <button type="button" aria-label={t("zoomOut")} disabled={applying} onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)))} className="cursor-pointer"><Minus className="size-4" /></button>
              <input
                type="range"
                min={1}
                max={3}
                step={0.01}
                value={zoom}
                disabled={applying}
                aria-label={t("zoom")}
                onChange={(e) => setZoom(Number(e.target.value))}
                className="h-1 flex-1 cursor-pointer accent-[var(--brand-color,#18181b)]"
              />
              <button type="button" aria-label={t("zoomIn")} disabled={applying} onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))} className="cursor-pointer"><Plus className="size-4" /></button>
            </div>
            {!small && !failed && <p className="mt-3 text-[12px] leading-4" style={{ color: muted }}>{t("dragHint")}</p>}
          </div>
        )}

        {small && !failed && (
          <p className="flex items-start gap-2 text-[12.5px] leading-[18px]" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 75%, transparent)" }}>
            <TriangleAlert className="mt-px size-4 shrink-0 text-amber-700" />
            <span>{t("smallImage", { w: natural!.width })}</span>
          </p>
        )}
        {failed && (
          <p role="alert" className="flex items-start gap-2 text-[12.5px] font-medium leading-[18px] text-red-700">
            <TriangleAlert className="mt-px size-4 shrink-0" />
            <span>{t("failed")}</span>
          </p>
        )}
      </div>
    </ModalShell>
  );
}

/** A blob URL for the chosen file, released when the window closes. */
function useObjectUrl(file: File): string | null {
  const [url, setUrl] = React.useState<string | null>(null);
  React.useEffect(() => {
    const u = URL.createObjectURL(file);
    setUrl(u);
    return () => URL.revokeObjectURL(u);
  }, [file]);
  return url;
}
