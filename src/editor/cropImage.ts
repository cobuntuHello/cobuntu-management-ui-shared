/**
 * The crop step for images added to a description (events, products and
 * courses share the one editor, so this is the one place it lives).
 *
 * Three rules decided with the product owner (2026-12-27):
 *  - the window opens right after the image is chosen, before anything uploads;
 *  - an animated GIF is never cropped (re-drawing it on a canvas keeps only the
 *    first frame), it is added as it is;
 *  - the output keeps the file's own format, so a PNG or WebP with a
 *    transparent background does not turn black. The older `frameToDataUrl`
 *    always writes a JPEG, which is right for photos and wrong here.
 *
 * Pure helpers sit on top and the canvas work at the bottom, so the sizes and
 * names are unit-tested without a canvas (happy-dom has none).
 */

/** Wider than this is shrunk. The description column is about 720px, so 1600 stays sharp on a 2x screen. */
export const CROP_MAX_WIDTH = 1600;
/** Under this width the window says the image may look soft at full width. */
export const SMALL_IMAGE_PX = 800;
const JPEG_QUALITY = 0.9;

export type CropShape = "original" | "16:9" | "1:1" | "4:5";
export const CROP_SHAPES: CropShape[] = ["original", "16:9", "1:1", "4:5"];

export interface PixelArea { x: number; y: number; width: number; height: number }

/** The frame's width over its height, or null for Original (the image's own). */
export function shapeAspect(shape: CropShape): number | null {
  switch (shape) {
    case "16:9": return 16 / 9;
    case "1:1": return 1;
    case "4:5": return 4 / 5;
    default: return null;
  }
}

/** The size a crop of `width` x `height` is saved at: capped at 1600 wide, never enlarged. */
export function outputSize(width: number, height: number): { width: number; height: number } {
  const w = Math.max(1, Math.round(width));
  const h = Math.max(1, Math.round(height));
  if (w <= CROP_MAX_WIDTH) return { width: w, height: h };
  return { width: CROP_MAX_WIDTH, height: Math.max(1, Math.round((h * CROP_MAX_WIDTH) / w)) };
}

/** Animated formats skip the window; everything else the editor accepts is cropped. */
export function isCroppable(file: Pick<File, "type">): boolean {
  return file.type === "image/jpeg" || file.type === "image/png" || file.type === "image/webp";
}

/** "3.1 MB", "96 KB": how big the chosen file is, for the line under the picture. */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

const EXTENSION: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** `photo.png` stays `photo.png`; the name keeps its stem so the stored file is recognisable. */
export function croppedName(original: string, type: string): string {
  const stem = original.replace(/\.[^.]+$/, "") || "image";
  return `${stem}.${EXTENSION[type] ?? "jpg"}`;
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("image failed to load"));
    img.src = src;
  });
}

function toBlob(canvas: HTMLCanvasElement, type: string): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("could not encode the image"))), type, type === "image/png" ? undefined : JPEG_QUALITY);
  });
}

/**
 * Cut `area` (in the image's own pixels) out of `file` and save it at most
 * 1600px wide, in the file's own format. `area` null means the whole image
 * (Original): an image already narrow enough is returned untouched, so a
 * small file is not re-encoded for nothing.
 */
export async function cropImage(file: File, area: PixelArea | null): Promise<File> {
  const url = URL.createObjectURL(file);
  try {
    const image = await loadImage(url);
    const src = area ?? { x: 0, y: 0, width: image.naturalWidth, height: image.naturalHeight };
    if (!area && image.naturalWidth <= CROP_MAX_WIDTH) return file;
    const x = Math.max(0, Math.round(src.x));
    const y = Math.max(0, Math.round(src.y));
    const w = Math.max(1, Math.min(Math.round(src.width), image.naturalWidth - x));
    const h = Math.max(1, Math.min(Math.round(src.height), image.naturalHeight - y));
    const out = outputSize(w, h);
    const canvas = document.createElement("canvas");
    canvas.width = out.width;
    canvas.height = out.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("no canvas");
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(image, x, y, w, h, 0, 0, out.width, out.height);
    const wanted = isCroppable(file) ? file.type : "image/jpeg";
    const blob = await toBlob(canvas, wanted);
    // Label the file with what the browser ACTUALLY encoded. Safari cannot write
    // WebP and quietly hands back a PNG (transparency intact); named and stored as
    // WebP, its content type would be a lie to everything that reads it later.
    const type = blob.type || wanted;
    return new File([blob], croppedName(file.name, type), { type });
  } finally {
    URL.revokeObjectURL(url);
  }
}
