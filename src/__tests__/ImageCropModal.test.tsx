import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import * as React from "react";

/*
 * The crop window that opens right after a description image is chosen.
 * The cropper and the canvas are stubbed (happy-dom has neither): what matters
 * is the flow and what the editor is handed back.
 */
let media = { width: 340, height: 227, naturalWidth: 2400, naturalHeight: 1600 };
const AREA = { x: 100, y: 50, width: 2000, height: 1125 };
vi.mock("react-easy-crop", () => ({
  default: (p: any) => {
    React.useEffect(() => { p.onMediaLoaded?.(media); p.onCropComplete?.({}, AREA); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return <div data-testid="cropper" data-aspect={p.aspect} data-grid={String(p.showGrid)} />;
  },
}));
const cropImage = vi.fn();
vi.mock("../editor/cropImage", async (orig) => ({ ...(await orig<typeof import("../editor/cropImage")>()), cropImage: (...a: unknown[]) => cropImage(...a) }));

import { ImageCropModal } from "../editor/ImageCropModal";

const png = () => new File([new Uint8Array(3_000)], "photo.png", { type: "image/png" });
const cut = new File(["cut"], "photo.png", { type: "image/png" });

beforeEach(() => {
  cropImage.mockReset();
  cropImage.mockResolvedValue(cut);
  media = { width: 340, height: 227, naturalWidth: 2400, naturalHeight: 1600 };
  globalThis.URL.createObjectURL = vi.fn(() => "blob:chosen");
  globalThis.URL.revokeObjectURL = vi.fn();
});

describe("the crop window", () => {
  it("opens on 16:9 with the image's size and what it will be saved as", async () => {
    render(<ImageCropModal file={png()} onCancel={() => {}} onApply={() => {}} />);
    expect(screen.getByText("Crop image")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "16:9" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getAllByRole("radio").map((r) => r.textContent)).toEqual(["Original", "16:9", "1:1", "4:5"]);
    expect(screen.getByTestId("cropper").dataset.aspect).toBe(String(16 / 9));
    expect(await screen.findByText(/2400 x 1600 px, 3 KB.*saved as 1600 x 900 px/)).toBeInTheDocument();
    // The app's cropper pattern: a hint with Choose another, one zoom row, the file name beside the buttons.
    expect(screen.getByText("Drag to move. Pinch or scroll to zoom.")).toBeInTheDocument();
    // A phone gets the shorter line, so it stays beside Choose another.
    expect(screen.getByText("Drag to move. Pinch to zoom.").className).toContain("sm:hidden");
    expect(screen.getByRole("button", { name: "Choose another" })).toBeInTheDocument();
    expect(screen.getByRole("slider", { name: "Zoom" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reset" })).toBeInTheDocument();
    expect(screen.getByTitle("photo.png")).toBeInTheDocument();
    // The 2000 x 1125 cut is wider than 1600, so it is saved at 1600 x 900.
  });

  it("changing the shape re-frames the picture", () => {
    render(<ImageCropModal file={png()} onCancel={() => {}} onApply={() => {}} />);
    fireEvent.click(screen.getByRole("radio", { name: "1:1" }));
    expect(screen.getByRole("radio", { name: "1:1" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTestId("cropper").dataset.aspect).toBe("1");
  });

  it("Apply cuts the chosen area and hands the cut file back", async () => {
    const onApply = vi.fn();
    render(<ImageCropModal file={png()} onCancel={() => {}} onApply={onApply} />);
    await screen.findByText(/2400 x 1600/);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith(cut));
    expect(cropImage).toHaveBeenCalledWith(expect.any(File), AREA);
  });

  it("Original adds the whole image: no area, no grid, nothing cut", async () => {
    const onApply = vi.fn();
    render(<ImageCropModal file={png()} onCancel={() => {}} onApply={onApply} />);
    fireEvent.click(screen.getByRole("radio", { name: "Original" }));
    expect(screen.getByTestId("cropper").dataset.grid).toBe("false");
    expect(screen.getByText("Original keeps the whole image.")).toBeInTheDocument();
    // Nothing to pull: no zoom row. A 2400px original is shrunk to the 1600 cap, and the line says so.
    expect(screen.queryByRole("slider")).toBeNull();
    expect(screen.getByText(/shrunk to 1600 x 1067 px/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(onApply).toHaveBeenCalled());
    expect(cropImage).toHaveBeenCalledWith(expect.any(File), null);
  });

  it("Cancel and the X add nothing", () => {
    const onApply = vi.fn();
    const onCancel = vi.fn();
    render(<ImageCropModal file={png()} onCancel={onCancel} onApply={onApply} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(onCancel).toHaveBeenCalledTimes(2);
    expect(onApply).not.toHaveBeenCalled();
    expect(cropImage).not.toHaveBeenCalled();
  });

  it("says so when the image is narrow, and still lets it through", async () => {
    media = { width: 340, height: 227, naturalWidth: 640, naturalHeight: 427 };
    render(<ImageCropModal file={png()} onCancel={() => {}} onApply={() => {}} />);
    expect(await screen.findByText("This image is 640 px wide. It may look soft at full width.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Apply" })).toBeEnabled();
  });

  it("shows why and offers Try again when the cut fails; Original is still there", async () => {
    cropImage.mockRejectedValueOnce(new Error("no canvas"));
    const onApply = vi.fn();
    render(<ImageCropModal file={png()} onCancel={() => {}} onApply={onApply} />);
    await screen.findByText(/2400 x 1600/);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not crop this image. Try again, or choose Original to add it as it is.");
    expect(onApply).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(onApply).toHaveBeenCalledWith(cut));
  });

  it("Choose another swaps the picture without closing, and cuts the new one", async () => {
    const onApply = vi.fn();
    const { container } = render(<ImageCropModal file={png()} onCancel={() => {}} onApply={onApply} />);
    await screen.findByText(/2400 x 1600/);
    fireEvent.click(screen.getByRole("radio", { name: "1:1" }));
    const input = container.ownerDocument.querySelector('input[type="file"]') as HTMLInputElement;
    const other = new File([new Uint8Array(10)], "other.png", { type: "image/png" });
    fireEvent.change(input, { target: { files: [other] } });
    // A fresh start for the new picture: back on 16:9, and the footer names it.
    expect(screen.getByRole("radio", { name: "16:9" })).toHaveAttribute("aria-checked", "true");
    expect(screen.getByTitle("other.png")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await waitFor(() => expect(onApply).toHaveBeenCalled());
    expect(cropImage).toHaveBeenCalledWith(other, AREA);
  });

  it("Choose another refuses an SVG and keeps the current picture", async () => {
    const { container } = render(<ImageCropModal file={png()} onCancel={() => {}} onApply={() => {}} />);
    await screen.findByText(/2400 x 1600/);
    const input = container.ownerDocument.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["<svg/>"], "s.svg", { type: "image/svg+xml" })] } });
    expect(await screen.findByRole("alert")).toHaveTextContent("Use a JPEG, PNG, WebP or GIF image.");
    expect(screen.getByTitle("photo.png")).toBeInTheDocument();
  });

  it("Choose another can pick a GIF, which then skips the crop", async () => {
    const { container } = render(<ImageCropModal file={png()} onCancel={() => {}} onApply={() => {}} />);
    await screen.findByText(/2400 x 1600/);
    const input = container.ownerDocument.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File([new Uint8Array(4)], "loop.gif", { type: "image/gif" })] } });
    expect(await screen.findByText("Animated GIF", { selector: "h2" })).toBeInTheDocument();
    expect(screen.queryByTestId("cropper")).toBeNull();
  });

  it("uploads nothing when it is closed while the cut is still being made", async () => {
    let finish: (f: File) => void = () => {};
    cropImage.mockReturnValueOnce(new Promise<File>((r) => { finish = r; }));
    const onApply = vi.fn();
    const { unmount } = render(<ImageCropModal file={png()} onCancel={() => {}} onApply={onApply} />);
    await screen.findByText(/2400 x 1600/);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    unmount();
    finish(cut);
    await Promise.resolve();
    expect(onApply).not.toHaveBeenCalled();
  });

  it("holds every control while it is applying", async () => {
    let finish: (f: File) => void = () => {};
    cropImage.mockReturnValueOnce(new Promise<File>((r) => { finish = r; }));
    render(<ImageCropModal file={png()} onCancel={() => {}} onApply={() => {}} />);
    await screen.findByText(/2400 x 1600/);
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByRole("button", { name: "Applying" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Cancel" })).toBeDisabled();
    expect(screen.getByRole("radio", { name: "1:1" })).toBeDisabled();
    finish(cut);
  });
});

describe("an animated GIF", () => {
  const gif = () => new File([new Uint8Array(10)], "loop.gif", { type: "image/gif" });

  it("is not cropped: a short notice, then it is added as it is", () => {
    const onApply = vi.fn();
    const file = gif();
    render(<ImageCropModal file={file} onCancel={() => {}} onApply={onApply} />);
    expect(screen.getByText("Animated GIF", { selector: "h2" })).toBeInTheDocument();
    expect(screen.queryByTestId("cropper")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Add image" }));
    expect(onApply).toHaveBeenCalledWith(file);
    expect(cropImage).not.toHaveBeenCalled();
  });

  it("Cancel adds nothing", () => {
    const onApply = vi.fn();
    const onCancel = vi.fn();
    render(<ImageCropModal file={gif()} onCancel={onCancel} onApply={onApply} />);
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalled();
    expect(onApply).not.toHaveBeenCalled();
  });
});
