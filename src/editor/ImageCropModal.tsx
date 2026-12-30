"use client";

import * as React from "react";
import Cropper from "react-easy-crop";
import { Crop, Image as ImageIcon, Loader2, Minus, Plus, RefreshCw, TriangleAlert } from "lucide-react";
import { useSharedT } from "../i18n";
import {
  ModalShell, MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE,
} from "../ui/ModalShell";
import {
  CROP_MAX_WIDTH, CROP_SHAPES, SMALL_IMAGE_PX, cropImage, formatBytes, isCroppable, outputSize, shapeAspect,
  type CropShape, type PixelArea,
} from "./cropImage";

/**
 * The crop step for a description image (canvas: "Modals", Crop boards, approved 2026-12-27).
 *
 * Built on the app's own croppers (the profile banner and avatar) so it feels like the rest
 * of Cobuntu: a hint line with "Choose another", a dark rounded stage with a 2px white frame
 * and the outside dimmed to 55%, ONE zoom row (minus, slider, plus, Reset), the file name
 * beside Cancel and Apply. Added on top: each shape is a chip with a rectangle drawn in that
 * shape, and a single quiet line for the sizes.
 *
 * `ImageCropForm` holds the state and hands the pieces to a host as a render prop, so the same
 * crop is shown in two places without a copy:
 *   - `ImageCropModal`: a window over the page (the manage pages, any editor with no host);
 *   - the DescriptionDialog: the dialog swaps its own content to it (no modal on a modal).
 *
 * An animated GIF cannot be cropped without losing its animation (a canvas keeps one frame),
 * so it gets a short notice in the same place and is added as it is.
 */
export interface ImageCropFormProps {
  file: File;
  /** Closed without adding anything. */
  onCancel: () => void;
  /** The file to upload: the cut image, or the original for Original and GIFs. */
  onApply: (file: File) => void | Promise<void>;
  /** The stage takes all the height its host gives it (the dialog); off, it has a fixed height. */
  fill?: boolean;
  children: (parts: ImageCropParts) => React.ReactNode;
}

export interface ImageCropParts {
  title: string;
  subtitle: string;
  body: React.ReactNode;
  footer: React.ReactNode;
  /** Cancel, unless the cut is being made right now. For a host's own X and Esc. */
  cancel: () => void;
  busy: boolean;
}

const ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const MUTED = "color-mix(in srgb, var(--text-color, #18181b) 60%, transparent)";
const HAIRLINE = "color-mix(in srgb, var(--text-color, #18181b) 18%, transparent)";

/** The shape's own proportions, drawn: so a ratio is something you see, not a number you read. */
function ShapeGlyph({ shape }: { shape: CropShape }) {
  const dims: Record<CropShape, [number, number]> = { original: [18, 13], "16:9": [18, 10.1], "1:1": [13.5, 13.5], "4:5": [11, 13.75] };
  const [w, h] = dims[shape];
  return (
    <svg width="20" height="18" viewBox="0 0 20 18" fill="none" aria-hidden="true">
      <rect x={(20 - w) / 2} y={(18 - h) / 2} width={w} height={h} rx="2" stroke="currentColor" strokeWidth="1.7" strokeDasharray={shape === "original" ? "2.2 2" : undefined} />
    </svg>
  );
}

export function ImageCropForm({ file, onCancel, onApply, fill = false, children }: ImageCropFormProps) {
  // "Choose another" swaps the file without closing; the keyed inner form starts fresh for it.
  const [current, setCurrent] = React.useState(file);
  const [seq, setSeq] = React.useState(0);
  const [refused, setRefused] = React.useState(false);
  const choose = (next: File) => {
    if (!ACCEPT.split(",").includes(next.type)) { setRefused(true); return; }
    setRefused(false);
    setCurrent(next);
    setSeq((n) => n + 1);
  };
  return <CropFormInner key={seq} file={current} refused={refused} onChooseAnother={choose} onCancel={onCancel} onApply={onApply} fill={fill}>{children}</CropFormInner>;
}

function CropFormInner({ file, refused, onChooseAnother, onCancel, onApply, fill, children }: ImageCropFormProps & { refused: boolean; onChooseAnother: (f: File) => void }) {
  const t = useSharedT("shared.managementUi.imageCrop");
  const url = useObjectUrl(file);
  const croppable = isCroppable(file);
  const [shape, setShape] = React.useState<CropShape>("16:9");
  const [crop, setCrop] = React.useState({ x: 0, y: 0 });
  const [zoom, setZoom] = React.useState(1);
  const [natural, setNatural] = React.useState<{ width: number; height: number } | null>(null);
  const [area, setArea] = React.useState<PixelArea | null>(null);
  const [applying, setApplying] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  // A cut that finishes after the host was closed must not upload anything.
  const alive = React.useRef(true);
  React.useEffect(() => () => { alive.current = false; }, []);

  const original = shape === "original";
  const aspect = original ? (natural ? natural.width / natural.height : 3 / 2) : (shapeAspect(shape) as number);

  const choose = (next: CropShape) => {
    if (applying) return;
    setShape(next);
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setFailed(false);
  };
  const cancel = () => { if (!applying) onCancel(); };

  const apply = async () => {
    if (applying) return;
    setApplying(true);
    setFailed(false);
    try {
      const out = croppable ? await cropImage(file, original ? null : area) : file;
      if (!alive.current) return;
      await onApply(out);
    } catch {
      if (!alive.current) return;
      setFailed(true);
      setApplying(false);
    }
  };

  const picker = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPT}
      className="hidden"
      onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) onChooseAnother(f); }}
    />
  );

  // ── A GIF: a short notice, then it is added as it is ──
  if (!croppable) {
    const body = (
      <div className="flex items-center gap-4">
        <div className="relative h-[88px] w-[132px] shrink-0 overflow-hidden rounded-xl bg-black">
          {url && <img src={url} alt="" className="h-full w-full object-cover" />}
          <span className="absolute bottom-2 left-2 rounded-md bg-black/65 px-1.5 py-0.5 text-[11px] font-semibold text-[#fff]">GIF</span>
        </div>
        <p className="text-[13px] leading-relaxed" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 70%, transparent)" }}>{t("gifBody")}</p>
      </div>
    );
    const footer = (
      <div className="flex justify-end gap-2">
        <button type="button" onClick={cancel} className={MODAL_BUTTON_SECONDARY} style={MODAL_BUTTON_SECONDARY_STYLE}>{t("cancel")}</button>
        <button type="button" onClick={() => void onApply(file)} className={MODAL_BUTTON_PRIMARY} style={MODAL_BUTTON_PRIMARY_STYLE}>{t("addImage")}</button>
      </div>
    );
    return <>{children({ title: t("gifTitle"), subtitle: t("gifSubtitle"), body, footer, cancel, busy: false })}</>;
  }

  // What will be saved, for the one quiet line under the chips.
  const whole = natural ? outputSize(natural.width, natural.height) : null;
  const cut = area ? outputSize(area.width, area.height) : null;
  const small = natural !== null && natural.width < SMALL_IMAGE_PX;
  const sizeLine = (() => {
    if (!natural) return "";
    const vars = { w: natural.width, h: natural.height, size: formatBytes(file.size) };
    if (original) {
      return natural.width > CROP_MAX_WIDTH && whole
        ? t("infoShrunk", { ...vars, sw: whole.width, sh: whole.height })
        : t("infoWhole", vars);
    }
    return cut ? t("infoCut", { ...vars, sw: cut.width, sh: cut.height }) : "";
  })();

  const body = (
    <div className={`flex flex-col gap-3 ${fill ? "min-h-0 flex-1" : ""}`}>
      <div className="flex shrink-0 items-center justify-between gap-3">
        <span className="text-[13px] leading-[18px]" style={{ color: MUTED }}>{original ? t("hintOriginal") : (
          // A phone has no scroll wheel, and the longer line would wrap beside the button.
          <><span className="hidden sm:inline">{t("hint")}</span><span className="sm:hidden">{t("hintPhone")}</span></>
        )}</span>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={applying}
          className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[12.5px] font-medium disabled:opacity-50"
          style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 72%, transparent)" }}
        >
          <ImageIcon className="size-3.5" />{t("chooseAnother")}
        </button>
        {picker}
      </div>

      <div className={`relative w-full overflow-hidden rounded-2xl bg-[#111] ${fill ? "min-h-[200px] flex-1" : "h-[min(40vh,290px)]"}`} data-testid="crop-area">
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
            // Original has nothing to pull: no frame and no dimming.
            style={{ cropAreaStyle: original ? { border: "none", color: "rgba(0,0,0,0)" } : { border: "2px solid rgba(255,255,255,0.95)", color: "rgba(0,0,0,0.55)" } }}
            onCropChange={original ? () => {} : setCrop}
            onZoomChange={original ? () => {} : setZoom}
            onMediaLoaded={(m) => setNatural({ width: m.naturalWidth, height: m.naturalHeight })}
            onCropComplete={(_, px) => setArea(px)}
          />
        )}
        {applying && (
          <div /* not-a-window: a loader over the photo being cropped */ className="absolute inset-0 grid place-items-center bg-black/50" aria-hidden="true">
            <Loader2 className="size-7 animate-spin text-white/90" />
          </div>
        )}
      </div>

      {!original && (
        <div className={`flex shrink-0 items-center gap-1 ${applying ? "opacity-45" : ""}`} style={{ color: MUTED }}>
          <button type="button" aria-label={t("zoomOut")} disabled={applying} onClick={() => setZoom((z) => Math.max(1, +(z - 0.2).toFixed(2)))} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full"><Minus className="size-4" /></button>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            disabled={applying}
            aria-label={t("zoom")}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="h-1 min-w-0 flex-1 cursor-pointer accent-[var(--brand-color,#18181b)]"
          />
          <button type="button" aria-label={t("zoomIn")} disabled={applying} onClick={() => setZoom((z) => Math.min(3, +(z + 0.2).toFixed(2)))} className="grid size-9 shrink-0 cursor-pointer place-items-center rounded-full"><Plus className="size-4" /></button>
          <button type="button" onClick={() => { setCrop({ x: 0, y: 0 }); setZoom(1); }} disabled={applying} className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap px-2.5 text-[12.5px] font-medium">
            <RefreshCw className="size-3.5" />{t("reset")}
          </button>
        </div>
      )}

      <div role="radiogroup" aria-label={t("shapeLabel")} className={`flex shrink-0 flex-wrap gap-2 ${applying ? "opacity-45" : ""}`}>
        {CROP_SHAPES.map((s) => {
          const on = s === shape;
          return (
            <button
              key={s}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={applying}
              onClick={() => choose(s)}
              className={`inline-flex h-9 cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-[10px] px-3 text-[13px] ${on ? "font-semibold" : "font-medium"}`}
              style={{
                background: on ? "var(--brand-color, #18181b)" : "color-mix(in srgb, var(--text-color, #18181b) 6%, transparent)",
                color: on ? "var(--brand-contrast,#fff)" : "var(--text-color, #18181b)",
              }}
            >
              <ShapeGlyph shape={s} />{s === "original" ? t("original") : s}
            </button>
          );
        })}
      </div>

      {failed ? (
        <p role="alert" className="flex shrink-0 items-start gap-2 text-[12.5px] font-medium leading-[18px] text-red-700">
          <TriangleAlert className="mt-px size-4 shrink-0" /><span>{t("failed")}</span>
        </p>
      ) : refused ? (
        <p role="alert" className="flex shrink-0 items-start gap-2 text-[12.5px] font-medium leading-[18px] text-red-700">
          <TriangleAlert className="mt-px size-4 shrink-0" /><span>{t("unsupportedImage")}</span>
        </p>
      ) : small ? (
        <p className="flex shrink-0 items-start gap-2 text-[12.5px] leading-[18px]" style={{ color: "color-mix(in srgb, var(--text-color, #18181b) 75%, transparent)" }}>
          <TriangleAlert className="mt-px size-4 shrink-0 text-amber-700" /><span>{t("smallImage", { w: natural!.width })}</span>
        </p>
      ) : (
        <p className="shrink-0 text-[12px] leading-4" style={{ color: MUTED }}>
          {/* On a phone the footer has no room for the name, so it leads this line instead. */}
          <span className="sm:hidden">{file.name}{sizeLine ? "  \u00b7  " : ""}</span>{sizeLine}
        </p>
      )}
    </div>
  );

  const footer = (
    <div className="flex items-center gap-3">
      <span className="hidden min-w-0 max-w-[180px] flex-1 truncate text-[12px] sm:block" style={{ color: MUTED }} title={file.name}>{file.name}</span>
      <div className="ml-auto flex gap-2">
        <button type="button" onClick={cancel} disabled={applying} className={`${MODAL_BUTTON_SECONDARY} disabled:opacity-50`} style={MODAL_BUTTON_SECONDARY_STYLE}>{t("cancel")}</button>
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
    </div>
  );

  return <>{children({ title: t("title"), subtitle: t("subtitle"), body, footer, cancel, busy: applying })}</>;
}

/** The crop in a window over the page: a bottom drawer on a phone, centered from 640px up. */
export interface ImageCropModalProps {
  file: File;
  onCancel: () => void;
  onApply: (file: File) => void | Promise<void>;
}

export function ImageCropModal({ file, onCancel, onApply }: ImageCropModalProps) {
  return (
    <ImageCropForm file={file} onCancel={onCancel} onApply={onApply}>
      {({ title, subtitle, body, footer, cancel }) => (
        <ModalShell plain sheetOnPhone width="w-full sm:w-[640px]" icon={<Crop />} title={title} subtitle={subtitle} onClose={cancel} footer={footer}>
          {body}
        </ModalShell>
      )}
    </ImageCropForm>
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
