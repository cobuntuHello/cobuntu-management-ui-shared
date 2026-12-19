import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import * as React from "react";

/*
 * MediaManager: the photos of an event, a product or a course. Pick or drop
 * several, frame each one after, then reorder, re-frame, replace or remove.
 * The cropper and the canvas are stubbed: happy-dom has no canvas, and what
 * matters here is the flow and what the host is handed.
 */

let cropPx = { x: 0, y: 0, width: 1500, height: 1500 };
// The photo's own size, as the cropper reports it once loaded (square unless a test says).
let mediaPx = { width: 340, height: 340, naturalWidth: 1500, naturalHeight: 1500 };
vi.mock("react-easy-crop", () => ({
  default: (p: any) => {
    React.useEffect(() => { p.onMediaLoaded?.(mediaPx); p.onCropComplete?.({}, cropPx); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return (
      <div data-testid="cropper" data-image={p.image} data-aspect={p.aspect}
        data-zoom={p.zoom} data-min-zoom={p.minZoom} data-restrict={String(p.restrictPosition)} />
    );
  },
}));
vi.mock("../media/mediaFrame", async (orig) => {
  const real = await orig<typeof import("../media/mediaFrame")>();
  return {
    ...real,
    readAsDataUrl: vi.fn(async (f: File) => `data:image/png;base64,${f.name}`),
    fileHasAiGeneratedLabel: vi.fn(async (f: File) => f.name.startsWith("ai")),
    frameToDataUrl: vi.fn(async (_src: string, a: any) => ({ dataUrl: "data:image/jpeg;base64,FRAMED", width: Math.round(a.width), height: Math.round(a.height) })),
    edgeColour: vi.fn(async () => "rgb(74, 15, 26)"),
    dataUrlToFile: vi.fn(() => new File(["x"], "photo.jpg", { type: "image/jpeg" })),
  };
});

import { MediaManager, MediaWholePhotoProvider, type ManagedMedia, type MediaRules } from "../media/MediaManager";

const RULES: MediaRules = {
  minEdge: 1080,
  requireConfirmation: true,
  confirmationText: "I hold the rights to these images, and none is AI-generated.",
  notice: "High-resolution photos only.",
  blockAiLabelled: true,
};
const photo = (name: string) => new File(["bytes"], name, { type: "image/jpeg" });
const item = (n: number): ManagedMedia => ({ id: `i${n}`, preview: `https://s/${n}.jpg`, type: "image" });

function Harness({ initial = [] as ManagedMedia[], rules = null as MediaRules | null, commit, onChange }: {
  initial?: ManagedMedia[]; rules?: MediaRules | null; commit?: any; onChange?: (x: ManagedMedia[]) => void;
}) {
  const [items, setItems] = React.useState(initial);
  const c = commit ?? vi.fn(async (p: any) => ({ id: `new-${Math.random()}`, preview: p.dataUrl, type: "image" as const }));
  return (
    <MediaManager items={items} onChange={(x) => { setItems(x); onChange?.(x); }} aspect={1} maxItems={8} commit={c} rules={rules} />
  );
}

function VideoHarness({ rules, addVideo }: { rules: MediaRules | null; addVideo: (f: File, o: { confirmed: boolean }) => ManagedMedia }) {
  const [items, setItems] = React.useState<ManagedMedia[]>([]);
  return <MediaManager items={items} onChange={setItems} aspect={1} maxItems={8} commit={vi.fn()} rules={rules} addVideo={addVideo} />;
}
const video = (name: string) => new File(["bytes"], name, { type: "video/mp4" });

function pick(files: File[]) {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  fireEvent.change(input, { target: { files } });
}

beforeEach(() => {
  cropPx = { x: 0, y: 0, width: 1500, height: 1500 };
  mediaPx = { width: 340, height: 340, naturalWidth: 1500, naturalHeight: 1500 };
});

describe("MediaManager: a photo of another shape than the frame", () => {
  async function frameOne(opted = true, opens?: "whole" | "fill") {
    render(<MediaWholePhotoProvider enabled={opted} opens={opens}><Harness /></MediaWholePhotoProvider>);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    pick([photo("poster.jpg")]);
    await screen.findByText("1 photo ready");
    fireEvent.click(screen.getByRole("button", { name: "Continue to framing" }));
    return screen.findByTestId("cropper");
  }

  it("a portrait poster in a square frame OPENS showing all of it, and can fill the frame and go back", async () => {
    // 1080 × 1350 (4:5): the whole poster fits a square at zoom 0.8. The whole photo is the default.
    mediaPx = { width: 272, height: 340, naturalWidth: 1080, naturalHeight: 1350 };
    const cropper = await frameOne();
    await waitFor(() => expect(cropper.getAttribute("data-min-zoom")).toBe("0.8"));
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("0.8"));
    // Below "filled" the photo may sit inside the frame, centred.
    expect(screen.getByTestId("cropper").getAttribute("data-restrict")).toBe("false");
    expect((screen.getByLabelText("Zoom") as HTMLInputElement).min).toBe("0.8");

    fireEvent.click(screen.getByRole("button", { name: "Fill the frame" }));
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1"));
    expect(screen.getByTestId("cropper").getAttribute("data-restrict")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Show the whole photo" }));
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("0.8"));
  });

  it('opens="fill": the poster OPENS filling the frame, and the host can still show all of it', async () => {
    mediaPx = { width: 272, height: 340, naturalWidth: 1080, naturalHeight: 1350 };
    const cropper = await frameOne(true, "fill");
    // The whole photo stays reachable: the zoom may go down to 0.8...
    await waitFor(() => expect(cropper.getAttribute("data-min-zoom")).toBe("0.8"));
    expect((screen.getByLabelText("Zoom") as HTMLInputElement).min).toBe("0.8");
    // ...but it opens at 1, the frame filled, the photo kept inside it.
    expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1");
    expect(screen.getByTestId("cropper").getAttribute("data-restrict")).toBe("true");

    fireEvent.click(screen.getByRole("button", { name: "Show the whole photo" }));
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("0.8"));
  });

  it("an app can switch the whole photo off: zoom stops at 1, no switch, position kept inside", async () => {
    mediaPx = { width: 272, height: 340, naturalWidth: 1080, naturalHeight: 1350 };
    const cropper = await frameOne(false);
    await screen.findByLabelText("Zoom");
    expect(cropper.getAttribute("data-min-zoom")).toBe("1");
    expect(cropper.getAttribute("data-restrict")).toBe("true");
    expect((screen.getByLabelText("Zoom") as HTMLInputElement).min).toBe("1");
    expect(screen.queryByRole("button", { name: "Show the whole photo" })).toBeNull();
  });

  it("a photo already the frame's shape offers nothing to zoom out to", async () => {
    const cropper = await frameOne();
    await waitFor(() => expect(cropper.getAttribute("data-min-zoom")).toBe("1"));
    expect(screen.queryByRole("button", { name: "Show the whole photo" })).toBeNull();
  });
});

describe("MediaManager", () => {
  it("starts as one wide drop area that opens the upload modal", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    expect(screen.getByText("Drop photos here")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Choose from your device" })).toBeTruthy();
  });

  it("frames each picked photo after the choice, and hands every one to the host", async () => {
    const commit = vi.fn(async (p: any) => ({ id: `new-${commit.mock.calls.length}`, preview: p.dataUrl, type: "image" as const }));
    const onChange = vi.fn();
    render(<Harness commit={commit} onChange={onChange} />);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    pick([photo("a.jpg"), photo("b.jpg")]);
    await screen.findByText("2 photos ready");
    fireEvent.click(screen.getByRole("button", { name: "Continue to framing" }));
    expect(await screen.findByText("1 of 2")).toBeTruthy();
    expect(screen.getByTestId("cropper").getAttribute("data-aspect")).toBe("1");
    fireEvent.click(screen.getByRole("button", { name: "Use and next" }));
    expect(await screen.findByText("2 of 2")).toBeTruthy();
    // The new frame reports its size after it mounts; Use waits for it.
    const use = screen.getByRole("button", { name: "Use photo" }) as HTMLButtonElement;
    await waitFor(() => expect(use.disabled).toBe(false));
    fireEvent.click(use);
    await waitFor(() => expect(commit).toHaveBeenCalledTimes(2));
    expect(commit.mock.calls[0][0]).toMatchObject({ width: 1500, height: 1500, confirmed: true, source: "data:image/png;base64,a.jpg" });
    await waitFor(() => expect(onChange.mock.calls.at(-1)![0]).toHaveLength(2));
  });

  it("with a community's rules: the notice, the tick before framing, AI-labelled files refused, the size floor", async () => {
    cropPx = { x: 0, y: 0, width: 900, height: 900 };
    render(<Harness rules={RULES} />);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    expect(screen.getByText(RULES.notice!)).toBeTruthy();
    pick([photo("ai-render.jpg"), photo("real.jpg")]);
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.getByText(/ai-render\.jpg: this file says it was made with AI/)).toBeTruthy();
    await screen.findByText("1 photo ready");
    const go = screen.getByRole("button", { name: "Continue to framing" }) as HTMLButtonElement;
    expect(go.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: RULES.confirmationText }));
    expect(go.disabled).toBe(false);
    fireEvent.click(go);
    expect(await screen.findByText(/This frame would be 900 × 900/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Use photo" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("a video waits for the rights tick, then reaches the host with it", async () => {
    const addVideo = vi.fn((f: File, _o: { confirmed: boolean }) => ({ id: `v-${f.name}`, preview: "blob:v", type: "video" as const }));
    render(<VideoHarness rules={RULES} addVideo={addVideo} />);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    pick([video("recap.mp4")]);
    expect(await screen.findByText("Tick the box above first.")).toBeTruthy();
    expect(addVideo).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox", { name: RULES.confirmationText }));
    pick([video("recap.mp4")]);
    await waitFor(() => expect(addVideo).toHaveBeenCalledTimes(1));
    expect(addVideo.mock.calls[0][1]).toEqual({ confirmed: true });
  });

  it("without rules a video goes straight to the host, unticked", async () => {
    const addVideo = vi.fn((f: File, _o: { confirmed: boolean }) => ({ id: `v-${f.name}`, preview: "blob:v", type: "video" as const }));
    render(<VideoHarness rules={null} addVideo={addVideo} />);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    pick([video("recap.mp4")]);
    await waitFor(() => expect(addVideo).toHaveBeenCalledTimes(1));
    expect(addVideo.mock.calls[0][1]).toEqual({ confirmed: false });
  });

  it("each photo: make cover, remove, replace and re-frame", async () => {
    const onChange = vi.fn();
    render(<Harness initial={[item(1), item(2), item(3)]} onChange={onChange} />);
    expect(screen.getAllByText("Cover")).toHaveLength(1);
    fireEvent.click(screen.getAllByRole("button", { name: "Make cover" })[1]);
    expect(onChange.mock.calls.at(-1)![0].map((x: ManagedMedia) => x.id)).toEqual(["i3", "i1", "i2"]);
    fireEvent.click(screen.getAllByRole("button", { name: "Remove" })[2]);
    expect(onChange.mock.calls.at(-1)![0].map((x: ManagedMedia) => x.id)).toEqual(["i3", "i1"]);

    fireEvent.click(screen.getAllByRole("button", { name: "Replace" })[0]);
    expect(screen.getByText("Replace photo")).toBeTruthy();
    expect(screen.getByText("Drop a photo here")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));

    fireEvent.click(screen.getAllByRole("button", { name: "Re-frame" })[1]);
    const cropper = await screen.findByTestId("cropper");
    expect(cropper.getAttribute("data-image")).toBe("https://s/1.jpg");
  });

  it("a host that fails to keep a photo gets it back out, with the reason", async () => {
    const commit = vi.fn(async () => { throw new Error("This image is 800 × 800 pixels."); });
    render(<Harness commit={commit} />);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    pick([photo("a.jpg")]);
    await screen.findByText("1 photo ready");
    fireEvent.click(screen.getByRole("button", { name: "Continue to framing" }));
    fireEvent.click(await screen.findByRole("button", { name: "Use photo" }));
    expect(await screen.findByText("This image is 800 × 800 pixels.")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Add photos/ })).toBeTruthy();
  });
});

describe("MediaManager: the shape and size are said before a file is picked", () => {
  it("the empty area draws the frame's shape and states the ratio, the best size and the floor", () => {
    render(<Harness rules={RULES} />);
    expect(screen.getByTestId("frame-outline")).toBeTruthy();
    expect(screen.getByText("1:1 · Square")).toBeTruthy();
    expect(screen.getByText("Best at 1600 × 1600 px")).toBeTruthy();
    expect(screen.getByText("At least 1080 px on the short side")).toBeTruthy();
  });

  it("says nothing about a floor the community did not set, and says 4:3 for a landscape frame", () => {
    render(<MediaManager items={[]} onChange={() => {}} aspect={4 / 3} maxItems={8} commit={vi.fn()} />);
    expect(screen.getByText("4:3 · Landscape")).toBeTruthy();
    expect(screen.getByText("Best at 1600 × 1200 px")).toBeTruthy();
    expect(screen.queryByText(/at least/i)).toBeNull();
  });

  it("a host's own hint replaces the worked-out size", () => {
    render(<MediaManager items={[]} onChange={() => {}} aspect={1} maxItems={8} commit={vi.fn()} hint="Best at 2000 × 2000" />);
    expect(screen.getByText("Best at 2000 × 2000")).toBeTruthy();
    expect(screen.queryByText("Best at 1600 × 1600 px")).toBeNull();
  });
});

describe("MediaManager: framing", () => {
  async function frame(extra: Partial<React.ComponentProps<typeof MediaManager>> = {}) {
    render(<MediaManager items={[]} onChange={() => {}} aspect={1} maxItems={8} commit={vi.fn()} {...(extra as any)} />);
    fireEvent.click(screen.getByRole("button", { name: /Add photos/ }));
    pick([photo("a.jpg")]);
    await screen.findByText("1 photo ready");
    fireEvent.click(screen.getByRole("button", { name: "Continue to framing" }));
    return screen.findByTestId("cropper");
  }

  it("shows the ratio chip, the first-use drag hint and the live export size", async () => {
    await frame();
    expect(screen.getByTestId("shape-chip").textContent).toBe("1:1 · Square");
    expect(screen.getByTestId("drag-hint")).toBeTruthy();
    expect(await screen.findByText("Exports 1500 × 1500 px")).toBeTruthy();
  });

  it("zooms with the buttons and Reset puts it back", async () => {
    const cropper = await frame();
    const zoom = screen.getByLabelText("Zoom") as HTMLInputElement;
    fireEvent.change(zoom, { target: { value: "1.5" } });
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1.5"));
    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }));
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1.6"));
    fireEvent.click(screen.getByRole("button", { name: "Zoom out" }));
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1.5"));
    fireEvent.click(screen.getByRole("button", { name: "Reset" }));
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1"));
    expect(cropper).toBeTruthy();
  });

  it("the keyboard zooms the framed photo", async () => {
    await frame();
    const group = screen.getByRole("group", { name: "Frame your photo" });
    fireEvent.keyDown(group, { key: "+" });
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1.1"));
    fireEvent.keyDown(group, { key: "-" });
    await waitFor(() => expect(screen.getByTestId("cropper").getAttribute("data-zoom")).toBe("1"));
  });

  it("under the floor: the export line warns and Use photo stays off", async () => {
    cropPx = { x: 0, y: 0, width: 900, height: 900 };
    await frame({ rules: { minEdge: 1080 } });
    expect(await screen.findByText("Under the 1080 px minimum")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Use photo" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("draws the previews a host asks for, under the frame", async () => {
    await frame({ previews: [{ label: "Card", aspect: 4 / 3 }] });
    const box = screen.getByTestId("frame-previews");
    expect(within(box).getByText("Card")).toBeTruthy();
    expect(screen.getByText("Previews update as you move the photo.")).toBeTruthy();
  });
});
