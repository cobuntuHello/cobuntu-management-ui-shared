import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import * as React from "react";

/*
 * MediaManager with a cover (backend docs/features/listing-covers.md, phase 5):
 * a listing always has one. The first photo, or a made cover when there is no
 * photo or the host chose one; "Change cover" opens the picker. The cropper
 * and the canvas are stubbed as in MediaManager.test.tsx.
 */

vi.mock("react-easy-crop", () => ({
  default: (p: any) => {
    React.useEffect(() => {
      p.onMediaLoaded?.({ width: 340, height: 340, naturalWidth: 1500, naturalHeight: 1500 });
      p.onCropComplete?.({}, { x: 0, y: 0, width: 1500, height: 1500 });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return <div data-testid="cropper" data-image={p.image} />;
  },
}));
vi.mock("../media/mediaFrame", async (orig) => {
  const real = await orig<typeof import("../media/mediaFrame")>();
  return {
    ...real,
    readAsDataUrl: vi.fn(async (f: File) => `data:image/png;base64,${f.name}`),
    fileHasAiGeneratedLabel: vi.fn(async () => false),
    frameToDataUrl: vi.fn(async (_src: string, a: any) => ({ dataUrl: "data:image/jpeg;base64,FRAMED", width: Math.round(a.width), height: Math.round(a.height) })),
    edgeColour: vi.fn(async () => "rgb(0, 0, 0)"),
    dataUrlToFile: vi.fn(() => new File(["x"], "photo.jpg", { type: "image/jpeg" })),
  };
});

import { MediaManager, type ManagedMedia, type MediaCover } from "../media/MediaManager";
import type { CoverProduct, CoverStyleId } from "../covers";

const listing: CoverProduct = { kind: "digital", id: "p-orbital", name: "Orbital Bag", sellerName: "Ana" };
const item = (n: number): ManagedMedia => ({ id: `i${n}`, preview: `https://s/${n}.jpg`, type: "image" });

function Harness({ initial = [] as ManagedMedia[], style = null as string | null, maxItems = 8, onStyle, loadUploads }: {
  initial?: ManagedMedia[]; style?: string | null; maxItems?: number;
  onStyle?: (s: CoverStyleId | null) => void; loadUploads?: MediaCover["loadUploads"];
}) {
  const [items, setItems] = React.useState(initial);
  const [coverStyle, setCoverStyle] = React.useState<string | null>(style);
  const commit = vi.fn(async (p: any) => ({ id: `new-${items.length}`, preview: p.dataUrl, type: "image" as const }));
  return (
    <>
      <MediaManager items={items} onChange={setItems} aspect={4 / 3} maxItems={maxItems} commit={commit}
        cover={{ listing, style: coverStyle, loadUploads, onStyleChange: (s) => { setCoverStyle(s); onStyle?.(s); } }} />
      <output data-testid="order">{items.map((i) => i.id).join(",")}</output>
      <output data-testid="style">{coverStyle ?? "none"}</output>
    </>
  );
}

const madeCover = () => document.querySelector("[data-made-cover]");

/** Use photo waits for the frame to report its size, as in MediaManager.test.tsx. */
async function usePhoto() {
  const use = (await screen.findByRole("button", { name: "Use photo" })) as HTMLButtonElement;
  await waitFor(() => expect(use.disabled).toBe(false));
  fireEvent.click(use);
}

afterEach(() => { vi.unstubAllGlobals(); });

describe("MediaManager cover: none of the host's photos", () => {
  it("[ENG-007] Change cover is solid: the create pages make bg-white see-through, and it sits on a picture", () => {
    const src = readFileSync(join(__dirname, "../media/MediaManager.tsx"), "utf8");
    const button = src.slice(src.indexOf("function ChangeCoverButton"), src.indexOf("changeCover\")}"));
    expect(button).toContain("bg-[color:var(--mg-paper,#fff)]");
    expect(button).not.toMatch(/className=\{`[^`]*\bbg-white\b/);
  });

  it("shows the made cover in the cover's place, with Change cover, and still lets photos be added", () => {
    render(<Harness />);
    expect(madeCover()).not.toBeNull();
    expect(screen.getByText("Cover made for you")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Change cover" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /Add photos/ })).toBeInTheDocument();
  });

  it("choosing another made cover saves it as the listing's style", () => {
    const onStyle = vi.fn();
    render(<Harness onStyle={onStyle} />);
    fireEvent.click(screen.getByRole("button", { name: "Change cover" }));
    fireEvent.click(screen.getAllByRole("radio")[2]);
    fireEvent.click(screen.getByRole("button", { name: "Use this cover" }));
    expect(onStyle).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("button", { name: "Use this cover" })).toBeNull();
  });
});

describe("MediaManager cover: photos", () => {
  it("the first photo is the cover, as before, and its Change cover opens the picker", () => {
    render(<Harness initial={[item(1), item(2)]} />);
    expect(madeCover()).toBeNull();
    expect(screen.getAllByText("Cover")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Change cover" }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
  });

  it("a chosen made cover takes the cover's place and every photo stays, as the gallery", () => {
    render(<Harness initial={[item(1), item(2)]} style="seal-deep" />);
    expect(madeCover()).not.toBeNull();
    expect(screen.queryByText("Cover")).toBeNull();
    expect(screen.getAllByRole("button", { name: "Make cover" })).toHaveLength(2);
    expect(screen.getByText("Drag a photo to reorder.")).toBeInTheDocument();
  });

  it("making a photo the cover puts it first and lets the made cover go", () => {
    render(<Harness initial={[item(1), item(2)]} style="seal-deep" />);
    fireEvent.click(screen.getAllByRole("button", { name: "Make cover" })[1]);
    expect(screen.getByTestId("order").textContent).toBe("i2,i1");
    expect(screen.getByTestId("style").textContent).toBe("none");
    expect(madeCover()).toBeNull();
  });
});

describe("MediaManager cover: a photo from the picker", () => {
  it("a photo from the device is framed and goes first, and the made cover lets go", async () => {
    render(<Harness initial={[item(1)]} style="plate-brand" />);
    fireEvent.click(screen.getByRole("button", { name: "Change cover" }));
    fireEvent.click(screen.getByRole("tab", { name: "Upload" }));
    fireEvent.change(screen.getByTestId("cover-upload-input"), { target: { files: [new File(["x"], "mine.jpg", { type: "image/jpeg" })] } });

    // Straight to framing: the photo was already chosen in the picker.
    await usePhoto();
    await waitFor(() => expect(screen.getByTestId("order").textContent).toBe("new-1,i1"));
    expect(screen.getByTestId("style").textContent).toBe("none");
  });

  it("one of Your uploads is fetched and framed as a new upload", async () => {
    const fetchMock = vi.fn(async () => new Response(new Blob(["img"], { type: "image/jpeg" })));
    vi.stubGlobal("fetch", fetchMock);
    const loadUploads = async () => [{ url: "https://img/hanger.jpg", listingId: "p1", listingKind: "product" as const, listingName: "Clothes hanger", usedAt: "2026-11-12T10:00:00Z" }];
    render(<Harness loadUploads={loadUploads} />);

    fireEvent.click(screen.getByRole("button", { name: "Change cover" }));
    fireEvent.click(screen.getByRole("tab", { name: "Your uploads" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Clothes hanger, 12 Nov" }));
    fireEvent.click(screen.getByRole("button", { name: "Frame this photo" }));

    expect(fetchMock).toHaveBeenCalledWith("https://img/hanger.jpg");
    await usePhoto();
    await waitFor(() => expect(screen.getByTestId("order").textContent).toBe("new-0"));
  });

  it("a photo that cannot be fetched says so instead of failing silently", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    const loadUploads = async () => [{ url: "https://img/gone.jpg", listingId: "p1", listingKind: "product" as const, listingName: "Gone", usedAt: "2026-11-12T10:00:00Z" }];
    render(<Harness loadUploads={loadUploads} />);
    fireEvent.click(screen.getByRole("button", { name: "Change cover" }));
    fireEvent.click(screen.getByRole("tab", { name: "Your uploads" }));
    fireEvent.click(await screen.findByRole("radio", { name: "Gone, 12 Nov" }));
    fireEvent.click(screen.getByRole("button", { name: "Frame this photo" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("That photo could not be opened");
  });

  it("with no room left, asks for a photo to be removed instead of dropping one", () => {
    render(<Harness initial={[item(1), item(2)]} maxItems={2} style="seal-brand" />);
    fireEvent.click(screen.getByRole("button", { name: "Change cover" }));
    fireEvent.click(screen.getByRole("tab", { name: "Upload" }));
    fireEvent.change(screen.getByTestId("cover-upload-input"), { target: { files: [new File(["x"], "mine.jpg", { type: "image/jpeg" })] } });
    expect(screen.getByRole("alert")).toHaveTextContent("This listing already has 2 photos.");
    expect(screen.getByTestId("order").textContent).toBe("i1,i2");
  });
});

describe("MediaManager without a cover", () => {
  it("looks as it always did: the plain drop area when empty, no Change cover", () => {
    render(<MediaManager items={[]} onChange={vi.fn()} aspect={1} maxItems={8} commit={vi.fn()} />);
    expect(screen.getByText("Add photos")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change cover" })).toBeNull();
    expect(madeCover()).toBeNull();
  });
});

describe("MediaManager cover: the app's services", () => {
  it("takes Your uploads and the community's name from CoverPickerProvider when the host gives none", async () => {
    const { CoverPickerProvider } = await import("../covers");
    const loadUploads = vi.fn(async () => []);
    render(
      <CoverPickerProvider loadUploads={loadUploads} communityName="Pathseekers">
        <Harness />
      </CoverPickerProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Change cover" }));
    expect(screen.getByText(/in Pathseekers's colours/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("tab", { name: "Your uploads" }));
    await waitFor(() => expect(loadUploads).toHaveBeenCalled());
  });
});
