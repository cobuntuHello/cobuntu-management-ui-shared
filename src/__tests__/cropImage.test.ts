import { afterEach, describe, it, expect, vi } from "vitest";
import {
  CROP_MAX_WIDTH, CROP_SHAPES, cropImage, croppedName, formatBytes, isCroppable, outputSize, shapeAspect,
} from "../editor/cropImage";

/*
 * The numbers behind the crop window: which shapes it offers, how big a cut is
 * saved, which files skip it. The canvas work itself (drawing and encoding) is
 * not run here: happy-dom has no canvas.
 */
describe("the crop shapes", () => {
  it("offers Original first, then the feed's three ratios", () => {
    expect(CROP_SHAPES).toEqual(["original", "16:9", "1:1", "4:5"]);
  });

  it("maps each shape to its width over height; Original has none of its own", () => {
    expect(shapeAspect("16:9")).toBeCloseTo(16 / 9);
    expect(shapeAspect("1:1")).toBe(1);
    expect(shapeAspect("4:5")).toBeCloseTo(0.8);
    expect(shapeAspect("original")).toBeNull();
  });
});

describe("the saved size", () => {
  it("never enlarges a small cut", () => {
    expect(outputSize(640, 360)).toEqual({ width: 640, height: 360 });
    expect(outputSize(1600, 900)).toEqual({ width: 1600, height: 900 });
  });

  it("shrinks a wide cut to 1600 and keeps its shape", () => {
    expect(CROP_MAX_WIDTH).toBe(1600);
    expect(outputSize(2400, 1350)).toEqual({ width: 1600, height: 900 });
    expect(outputSize(3200, 3200)).toEqual({ width: 1600, height: 1600 });
  });

  it("rounds, and never returns an empty image", () => {
    expect(outputSize(1000.4, 562.6)).toEqual({ width: 1000, height: 563 });
    expect(outputSize(0, 0)).toEqual({ width: 1, height: 1 });
  });
});

describe("which files get the window", () => {
  it("crops JPEG, PNG and WebP", () => {
    for (const type of ["image/jpeg", "image/png", "image/webp"]) expect(isCroppable({ type })).toBe(true);
  });

  it("never crops a GIF: a canvas keeps only its first frame", () => {
    expect(isCroppable({ type: "image/gif" })).toBe(false);
  });
});

describe("the saved file", () => {
  it("keeps the name's stem and the format's own extension", () => {
    expect(croppedName("photo.png", "image/png")).toBe("photo.png");
    expect(croppedName("IMG_0042.HEIC.jpeg", "image/jpeg")).toBe("IMG_0042.HEIC.jpg");
    expect(croppedName("scan", "image/webp")).toBe("scan.webp");
    expect(croppedName("", "image/png")).toBe("image.png");
  });

  it("says how big the chosen file is", () => {
    expect(formatBytes(3.1 * 1024 * 1024)).toBe("3.1 MB");
    expect(formatBytes(96 * 1024)).toBe("96 KB");
    expect(formatBytes(10)).toBe("1 KB");
  });
});

describe("the file handed to the upload", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  /** A browser whose canvas writes `encodes`, whatever it is asked for. */
  function browserThatEncodes(encodes: (asked: string) => string) {
    vi.stubGlobal("Image", class { naturalWidth = 2400; naturalHeight = 1600; onload?: () => void; set src(_: string) { queueMicrotask(() => this.onload?.()); } });
    vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:x");
    vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    const real = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation(((tag: string) => tag !== "canvas" ? real(tag) : {
      getContext: () => ({ drawImage: () => {} }),
      toBlob: (cb: (b: Blob) => void, asked: string) => cb(new Blob(["x"], { type: encodes(asked) })),
    }) as never);
  }
  const webp = () => new File(["w"], "pic.webp", { type: "image/webp" });
  const area = { x: 0, y: 0, width: 1000, height: 1000 };

  it("keeps the format it was chosen in", async () => {
    browserThatEncodes((asked) => asked);
    const out = await cropImage(webp(), area);
    expect([out.name, out.type]).toEqual(["pic.webp", "image/webp"]);
  });

  it("is labelled PNG in Safari, which cannot write WebP and hands back a PNG", async () => {
    browserThatEncodes(() => "image/png");
    const out = await cropImage(webp(), area);
    expect([out.name, out.type]).toEqual(["pic.png", "image/png"]);
  });
});
