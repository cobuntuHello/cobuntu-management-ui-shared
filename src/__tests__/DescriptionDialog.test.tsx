/**
 * The shared description dialog (events, products, courses). It edits a
 * draft: Done hands it over, Cancel drops it, and Esc / a backdrop click only
 * dismiss while nothing has been typed, so a stray click cannot lose writing.
 */
import { beforeAll, describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, act, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";
import { DescriptionDialog } from "../editor/DescriptionDialog";
import { RichTextServicesProvider } from "../editor/RichTextServices";
import { descriptionBox, descriptionText, loadDescriptionEditor, rewriteDescription } from "../testing/descriptionEditor";

beforeAll(() => loadDescriptionEditor());

/*
 * The crop step is a second step of THIS window, not a window over it. The cropper and
 * the canvas are stubbed (happy-dom has neither): what matters is the flow.
 */
vi.mock("react-easy-crop", () => ({
  default: (p: any) => {
    useEffect(() => { p.onMediaLoaded?.({ width: 340, height: 227, naturalWidth: 2400, naturalHeight: 1600 }); p.onCropComplete?.({}, { x: 0, y: 0, width: 2400, height: 1350 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return <div data-testid="cropper" />;
  },
}));
vi.mock("../editor/cropImage", async (orig) => ({ ...(await orig<typeof import("../editor/cropImage")>()), cropImage: async (f: File) => f }));

function setup(over: Partial<React.ComponentProps<typeof DescriptionDialog>> = {}) {
  const onCancel = vi.fn();
  const onDone = vi.fn();
  const props = {
    open: true,
    title: "Description",
    subtitle: "What will customers get?",
    value: "Saved text",
    placeholder: "Write your product description...",
    cancelLabel: "Cancel",
    doneLabel: "Done",
    onCancel,
    onDone,
    ...over,
  };
  const utils = render(<DescriptionDialog {...props} />);
  return { ...utils, onCancel, onDone, props };
}

const box = () => descriptionBox(screen.getByRole("dialog"));
const text = () => descriptionText(screen.getByRole("dialog"));
const write = (words: string) => act(async () => rewriteDescription(words, screen.getByRole("dialog")));
const backdrop = () => screen.getByTestId("description-dialog-backdrop");
function clickBackdrop() {
  fireEvent.mouseDown(backdrop());
  fireEvent.click(backdrop());
}

describe("DescriptionDialog", () => {
  it("renders the title, subtitle and saved text, and the X every window has", () => {
    setup();
    expect(screen.getByRole("dialog", { name: "Description" })).toBeTruthy();
    expect(screen.getByText("What will customers get?")).toBeTruthy();
    expect(text()).toBe("Saved text");
    expect(screen.getByRole("button", { name: "Close" })).toBeTruthy();
  });

  it("puts the counter and both buttons in one row under the text", () => {
    setup();
    const cancel = screen.getByRole("button", { name: "Cancel" });
    const row = cancel.parentElement!.parentElement!;
    expect(row.textContent).toContain("10 / 2000");
    expect(row.contains(screen.getByRole("button", { name: "Done" }))).toBe(true);
  });

  it("Done hands over the draft; Cancel drops it", async () => {
    const { onDone, onCancel } = setup();
    await write("New text");
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledWith("New text");
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("Esc and a backdrop click dismiss while nothing has been typed", () => {
    const { onCancel } = setup();
    fireEvent.keyDown(window, { key: "Escape" });
    clickBackdrop();
    expect(onCancel).toHaveBeenCalledTimes(2);
  });

  it("Esc and a backdrop click do NOT discard typed text", async () => {
    const { onCancel } = setup();
    await write("Half a sentence");
    fireEvent.keyDown(window, { key: "Escape" });
    clickBackdrop();
    expect(onCancel).not.toHaveBeenCalled();
    expect(text()).toBe("Half a sentence");
  });

  it("a press that starts in the panel and ends on the backdrop does not close", () => {
    const { onCancel } = setup();
    fireEvent.mouseDown(box());
    fireEvent.click(backdrop());
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("re-seeds from the saved value each time it opens", async () => {
    const { rerender, props } = setup();
    await write("Abandoned draft");
    rerender(<DescriptionDialog {...props} open={false} />);
    rerender(<DescriptionDialog {...props} open />);
    expect(text()).toBe("Saved text");
  });

  it("shows the busy label and blocks Done while saving", () => {
    setup({ busy: true, busyLabel: "Saving..." });
    const done = screen.getByRole("button", { name: "Saving..." }) as HTMLButtonElement;
    expect(done.disabled).toBe(true);
  });

  it("renders nothing when closed", () => {
    setup({ open: false });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("keeps the counter on one line beside the buttons", () => {
    setup();
    // A wrapped "268 / 2000" is what once clipped Done on a phone.
    expect(screen.getByText("10 / 2000").className).toContain("whitespace-nowrap");
    expect(screen.getByRole("button", { name: "Done" }).className).toContain("whitespace-nowrap");
  });

  it("on a phone, a link's own buttons take the place of the window's", async () => {
    const real = window.matchMedia;
    window.matchMedia = ((q: string) => ({ matches: q.includes("639px"), media: q, addEventListener() {}, removeEventListener() {} })) as any;
    const { onCancel } = setup();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Link" })); });
    expect(screen.queryByRole("button", { name: "Done" })).toBeNull();
    const [words, address] = within(screen.getByRole("group", { name: "Add link" })).getAllByRole("textbox");
    fireEvent.change(words, { target: { value: "site" } });
    fireEvent.change(address, { target: { value: "https://a.test" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Add link" })); });
    expect(text()).toBe("Saved textsite");
    expect(screen.getByRole("button", { name: "Done" })).toBeTruthy();
    expect(onCancel).not.toHaveBeenCalled();
    window.matchMedia = real;
  });
});

describe("DescriptionDialog: the crop step", () => {
  const png = () => new File([new Uint8Array([1, 2, 3])], "photo.png", { type: "image/png" });

  function withUploads(uploadImage: (f: File) => Promise<string>, over: Partial<React.ComponentProps<typeof DescriptionDialog>> = {}) {
    const onCancel = vi.fn();
    const onDone = vi.fn();
    const utils = render(
      <RichTextServicesProvider value={{ uploadImage }}>
        <DescriptionDialog open title="Description" subtitle="What will customers get?" value="Lunch" placeholder="Write..." cancelLabel="Cancel" doneLabel="Done" onCancel={onCancel} onDone={onDone} {...over} />
      </RichTextServicesProvider>,
    );
    return { ...utils, onCancel, onDone };
  }
  const choose = async (file = png()) => {
    const input = screen.getByRole("dialog").querySelector('input[type="file"]') as HTMLInputElement;
    await act(async () => { fireEvent.change(input, { target: { files: [file] } }); });
  };

  it("swaps this same window to the crop, with no second window, and keeps the draft", async () => {
    withUploads(vi.fn(async () => "https://x.test/a.png"));
    await write("Lunch with notes");
    await choose();
    // One window, now titled for the crop; the writing step is hidden but still mounted.
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    expect(screen.getByRole("heading", { name: "Crop image" })).toBeTruthy();
    expect(screen.getByTestId("cropper")).toBeTruthy();
    expect(text()).toBe("Lunch with notes");
    expect(box().closest(".hidden")).not.toBeNull();
  });

  it("Cancel goes back to writing and keeps the draft; the dialog itself stays open", async () => {
    const { onCancel } = withUploads(vi.fn(async () => "https://x.test/a.png"));
    await write("Keep me");
    await choose();
    // The hidden writing step still has its own Cancel in the DOM; the crop step's comes first.
    fireEvent.click(within(screen.getByRole("dialog")).getAllByRole("button", { name: "Cancel" })[0]);
    expect(screen.queryByTestId("cropper")).toBeNull();
    expect(screen.getByRole("heading", { name: "Description" })).toBeTruthy();
    expect(text()).toBe("Keep me");
    expect(box().closest(".hidden")).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("the X and Esc on the crop step go back to writing too, not out of the dialog", async () => {
    const { onCancel } = withUploads(vi.fn(async () => "https://x.test/a.png"));
    await choose();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("heading", { name: "Description" })).toBeTruthy();
    await choose();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("heading", { name: "Description" })).toBeTruthy();
    expect(screen.queryByTestId("cropper")).toBeNull();
    expect(onCancel).not.toHaveBeenCalled();
  });

  it("a click outside does nothing on the crop step", async () => {
    const { onCancel } = withUploads(vi.fn(async () => "https://x.test/a.png"));
    await choose();
    clickBackdrop();
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByTestId("cropper")).toBeTruthy();
  });

  it("Apply uploads, returns to writing with the picture in, and holds Done until it is stored", async () => {
    let finish: (url: string) => void = () => {};
    const uploadImage = vi.fn(() => new Promise<string>((r) => { finish = r; }));
    const { onDone } = withUploads(uploadImage);
    await choose();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Apply" })); });
    await waitFor(() => expect(uploadImage).toHaveBeenCalledTimes(1));
    // Back on the writing step, the picture still going up: Done waits so it is not lost.
    expect(screen.queryByTestId("cropper")).toBeNull();
    expect((screen.getByRole("button", { name: "Done" }) as HTMLButtonElement).disabled).toBe(true);
    await act(async () => { finish("https://x.test/a.png"); });
    await waitFor(() => expect((screen.getByRole("button", { name: "Done" }) as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(onDone).toHaveBeenCalledWith("Lunch\n\n![](https://x.test/a.png)");
  });

  it("with several photos, each has its turn in the same window", async () => {
    const uploadImage = vi.fn(async (f: File) => `https://x.test/${f.name}`);
    const { onDone } = withUploads(uploadImage);
    const input = screen.getByRole("dialog").querySelector('input[type="file"]') as HTMLInputElement;
    const named = (name: string) => new File([new Uint8Array([1])], name, { type: "image/png" });
    await act(async () => { fireEvent.change(input, { target: { files: [named("1.png"), named("2.png")] } }); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Apply" })); });
    // The second is up at once, on a crop of its own.
    expect(screen.getByTestId("cropper")).toBeTruthy();
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Apply" })); });
    expect(screen.queryByTestId("cropper")).toBeNull();
    await waitFor(() => expect(uploadImage).toHaveBeenCalledTimes(2));
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Done" })); });
    expect(onDone).toHaveBeenCalledWith("Lunch\n\n![](https://x.test/1.png)\n\n![](https://x.test/2.png)");
  });

  it("an animated GIF shows its notice in this window and is added as it is", async () => {
    const uploadImage = vi.fn(async () => "https://x.test/loop.gif");
    withUploads(uploadImage);
    const gif = new File([new Uint8Array([1])], "loop.gif", { type: "image/gif" });
    await choose(gif);
    expect(screen.getByRole("heading", { name: "Animated GIF" })).toBeTruthy();
    expect(screen.queryByTestId("cropper")).toBeNull();
    await act(async () => { fireEvent.click(within(screen.getByRole("dialog")).getAllByRole("button", { name: "Add image" })[0]); });
    await waitFor(() => expect(uploadImage).toHaveBeenCalledWith(gif));
  });
});
