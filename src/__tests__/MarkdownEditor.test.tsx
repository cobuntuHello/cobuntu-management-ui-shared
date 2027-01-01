/**
 * The one description editor (events, products, courses; wizards and /manage).
 *
 * What is written looks as it will be read, and what is stored is markdown,
 * with two text conventions: a person is `@[Label](user:<id>)` (the feed's
 * format, routed by the id; a link only, nobody is notified) and a photo is
 * `![](https://...)` on its own line.
 */
import { describe, it, expect, vi, beforeAll } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { render, screen, fireEvent, waitFor, act, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { mentionQueryAt, mentionToken, mentionUrlTransform, MENTION_PATTERN } from "../editor/richText";
import { MarkdownEditor, type MarkdownEditorProps } from "../editor/MarkdownEditor";
import { RICH_TEXT_CSS, TEXT_CLASS } from "../editor/rich/styles";
import { RichTextServicesProvider, ImageUploadError, type RichTextServices } from "../editor/RichTextServices";
import { descriptionBox, descriptionEditor, descriptionText, loadDescriptionEditor, rewriteDescription, typeInDescription } from "../testing/descriptionEditor";

/*
 * Every photo passes the crop window first, so these choose one and press Apply. The
 * cropper and the canvas are stubbed (happy-dom has neither); the file comes straight back.
 */
vi.mock("react-easy-crop", () => ({
  default: (p: any) => {
    useEffect(() => { p.onMediaLoaded?.({ width: 340, height: 227, naturalWidth: 2400, naturalHeight: 1600 }); p.onCropComplete?.({}, { x: 0, y: 0, width: 2400, height: 1350 }); }, []); // eslint-disable-line react-hooks/exhaustive-deps
    return <div data-testid="cropper" />;
  },
}));
vi.mock("../editor/cropImage", async (orig) => ({ ...(await orig<typeof import("../editor/cropImage")>()), cropImage: async (f: File) => f }));

beforeAll(() => loadDescriptionEditor());

const ana = { id: "u_ana-1", name: "Ana Costa", usertag: "anacosta", profileImage: null };
const file = (name = "photo.png", type = "image/png") => new File([new Uint8Array([1, 2, 3])], name, { type });

function Harness({ services, initial = "", onValue, ...props }: { services?: RichTextServices; initial?: string; onValue?: (v: string) => void } & Partial<MarkdownEditorProps>) {
  const [v, setV] = useState(initial);
  const editor = <MarkdownEditor value={v} onChange={(n) => { onValue?.(n); setV(n); }} {...props} />;
  return (
    <>
      {services ? <RichTextServicesProvider value={services}>{editor}</RichTextServicesProvider> : editor}
      <output data-testid="value">{v}</output>
    </>
  );
}
const value = () => screen.getByTestId("value").textContent;
const type = (text: string, at?: number) => act(async () => typeInDescription(text, document, at));
const press = (key: string) => act(async () => { fireEvent.keyDown(descriptionBox(), { key }); });
const choose = (...files: File[]) => act(async () => {
  fireEvent.change(document.querySelector('input[type="file"]')!, { target: { files } });
});
const apply = () => act(async () => { fireEvent.click(screen.getByRole("button", { name: "Apply" })); });
/** happy-dom has no phone: say this one is. */
function onPhone() {
  const real = window.matchMedia;
  window.matchMedia = ((q: string) => ({ matches: q.includes("639px"), media: q, addEventListener() {}, removeEventListener() {} })) as any;
  return () => { window.matchMedia = real; };
}

describe("text conventions", () => {
  it("finds the half-typed @query ending at the caret, and nothing else", () => {
    expect(mentionQueryAt("Meet @an", 8)).toEqual({ start: 5, query: "an" });
    expect(mentionQueryAt("@ana", 4)).toEqual({ start: 0, query: "ana" });
    // An email is not a mention: its @ follows a letter.
    expect(mentionQueryAt("write to ana@cobuntu.com", 24)).toBeNull();
    expect(mentionQueryAt("Meet @ana ", 10)).toBeNull();
  });

  it("builds the feed's token, with a label that cannot break the brackets", () => {
    expect(mentionToken(ana)).toBe("@[Ana Costa](user:u_ana-1)");
    expect(mentionToken({ id: "x1", name: "Ana [the] Costa\n", usertag: null })).toBe("@[Ana the Costa](user:x1)");
    expect(mentionToken({ id: "x2", name: null, usertag: "rui" })).toBe("@[rui](user:x2)");
    expect(`Hi ${mentionToken(ana)}`.match(MENTION_PATTERN)).toHaveLength(1);
  });

  it("maps a mention target to the member page by id, and leaves other URLs alone", () => {
    expect(mentionUrlTransform("user:u_ana-1")).toBe("/members/u_ana-1");
    expect(mentionUrlTransform("https://cobuntu.com")).toBeNull();
    expect(mentionUrlTransform("user:../../admin")).toBeNull();
  });
});

describe("opening and changing a description", () => {
  const SAVED = "## Title\n\n* old *style* list\n* two\n\nHi @[Ana Costa](user:u_ana-1)\n\n| a | b |\n|---|---|\n| 1 | 2 |";

  it("opening one never changes it", async () => {
    const onValue = vi.fn();
    render(<Harness initial={SAVED} onValue={onValue} />);
    await act(async () => { descriptionEditor().commands.focus(); });
    expect(onValue).not.toHaveBeenCalled();
  });

  it("shows what the markdown means, not its symbols", async () => {
    render(<Harness initial={"## Title\n**Bold** and @[Ana Costa](user:u_ana-1)\n![](https://x.test/a.png)"} />);
    expect(screen.getByRole("heading", { name: "Title" })).toBeInTheDocument();
    expect(descriptionBox().querySelector("strong")).toHaveTextContent("Bold");
    expect(descriptionBox().querySelector("[data-mention]")).toHaveTextContent("@Ana Costa");
    expect(await screen.findByRole("img", { name: "Photo in the description" })).toHaveAttribute("src", "https://x.test/a.png");
    expect(descriptionText()).not.toContain("**");
  });

  it("an edit changes its own line and leaves the rest as it was", async () => {
    render(<Harness initial={SAVED} />);
    await type(" new", 6);
    expect(value()).toBe(SAVED.replace("Title", "Title new"));
  });

  it("undone all the way back, the host gets the very text it gave, old HTML included", async () => {
    const html = "<p>Why&nbsp;&amp;&nbsp;How</p>";
    render(<Harness initial={html} />);
    expect(descriptionText()).toBe("Why & How");
    await type("!");
    expect(value()).toBe("Why & How!");
    await act(async () => { descriptionEditor().commands.undo(); });
    expect(value()).toBe(html);
  });

  it("takes a value the host sets later, without telling it back", async () => {
    const onChange = vi.fn();
    const { rerender } = render(<MarkdownEditor value="One" onChange={onChange} />);
    await act(async () => { rerender(<MarkdownEditor value="Two" onChange={onChange} />); });
    expect(descriptionText()).toBe("Two");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("a read-only one has no tools and cannot be written in", () => {
    render(<Harness initial="Text" disabled services={{ uploadImage: vi.fn() }} />);
    expect(screen.queryByRole("toolbar")).toBeNull();
    expect(screen.queryByText("Add photos")).toBeNull();
    expect(descriptionBox()).toHaveAttribute("contenteditable", "false");
  });

  it("tells the host when the person leaves it, but not when they only use its tools", async () => {
    const onBlur = vi.fn();
    render(<Harness initial="Text" onBlur={onBlur} />);
    fireEvent.blur(descriptionBox(), { relatedTarget: screen.getByRole("button", { name: "Bold" }) });
    expect(onBlur).not.toHaveBeenCalled();
    fireEvent.blur(descriptionBox(), { relatedTarget: null });
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

describe("the tools", () => {
  const select = (from: number, to: number) => act(async () => {
    descriptionEditor().commands.setTextSelection({ from, to });
    descriptionBox().dispatchEvent(new FocusEvent("focus"));
  });
  const click = (name: string, role = "button") => act(async () => { fireEvent.click(screen.getByRole(role, { name })); });

  it("every one says what it is", () => {
    render(<Harness services={{ uploadImage: vi.fn() }} initial="![](https://x.test/a.png)" />);
    const tools = within(screen.getByRole("toolbar", { name: "Text tools" })).getAllByRole("button");
    expect(tools.map((b) => b.textContent)).toEqual(["Heading", "Bold", "Italic", "List", "Link", "Emoji", "Add photos"]);
  });

  it("write what they say, and take it back", async () => {
    render(<Harness initial="Hello" />);
    await select(1, 6);
    await click("Bold");
    expect(value()).toBe("**Hello**");
    expect(screen.getByRole("button", { name: "Bold" })).toHaveAttribute("aria-pressed", "true");
    await click("Bold");
    await click("Italic");
    expect(value()).toBe("*Hello*");
    await click("Italic");
    await click("Heading");
    expect(value()).toBe("## Hello");
    await click("Heading");
    await click("List");
    await click("Numbered list", "menuitemradio");
    expect(value()).toBe("1. Hello");
    expect(screen.queryByRole("menu")).toBeNull();
  });

  it("Link: puts the address on the words chosen, and refuses what is not one", async () => {
    render(<Harness initial="Read this" />);
    await select(6, 10);
    await click("Link");
    const [text, address] = within(screen.getByRole("group", { name: "Add link" })).getAllByRole("textbox") as HTMLInputElement[];
    expect(text.value).toBe("this");
    fireEvent.change(address, { target: { value: "nonsense" } });
    await click("Add link");
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a full link");
    fireEvent.change(address, { target: { value: "cobuntu.com/a" } });
    await click("Add link");
    expect(value()).toBe("Read [this](https://cobuntu.com/a)");
    expect(screen.queryByRole("group")).toBeNull();
  });

  it("Link: with the caret in one, changes it or takes it off", async () => {
    render(<Harness initial="Read [this](https://a.test) now" />);
    await select(8, 8);
    await click("Link");
    const [text, address] = within(screen.getByRole("group", { name: "Save link" })).getAllByRole("textbox") as HTMLInputElement[];
    expect([text.value, address.value]).toEqual(["this", "https://a.test"]);
    fireEvent.change(text, { target: { value: "that" } });
    await click("Save link");
    expect(value()).toBe("Read [that](https://a.test) now");
    await select(8, 8);
    await click("Link");
    await click("Remove link");
    expect(value()).toBe("Read that now");
  });

  it("Emoji: finds one by name and puts it where the caret is", async () => {
    render(<Harness initial="Party" />);
    await click("Emoji");
    const search = screen.getByRole("textbox", { name: "Search emojis" });
    // By its label: asking for the role would look at every one of a thousand emojis, each time.
    await waitFor(() => expect(document.querySelector('[data-emoji][aria-label="grinning face"]')).not.toBeNull());
    fireEvent.change(search, { target: { value: "party popper" } });
    await act(async () => { fireEvent.keyDown(search, { key: "Enter" }); });
    expect(value()).toBe("Party🎉");
    expect(screen.queryByRole("textbox", { name: "Search emojis" })).toBeNull();
  });

  it("on a phone there is no Emoji, its keyboard has one, and photos come first", () => {
    const back = onPhone();
    render(<Harness services={{ uploadImage: vi.fn() }} initial="![](https://x.test/a.png)" />);
    expect(within(screen.getByRole("toolbar")).getAllByRole("button").map((b) => b.textContent)).toEqual(["Add photos", "Heading", "Bold", "Italic", "List", "Link"]);
    back();
  });
});

describe("people", () => {
  it("without a search there is no list", async () => {
    render(<Harness />);
    await type("@ana");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("offers people for an @query and inserts the chosen one", async () => {
    const searchPeople = vi.fn(async () => [ana]);
    render(<Harness services={{ searchPeople }} />);
    await act(async () => { descriptionEditor().view.focus(); });
    await type("Meet @an");
    await screen.findByRole("option", { name: /Ana Costa/ });
    expect(searchPeople).toHaveBeenCalledWith("an", expect.any(AbortSignal));
    await press("Enter");
    // Stored with the id, shown without it.
    expect(value()).toBe("Meet @[Ana Costa](user:u_ana-1) ");
    expect(descriptionText()).toBe("Meet @Ana Costa ");
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("keeps a saved name linked while you write around it, and Backspace takes it whole", async () => {
    render(<Harness initial="Hi @[Ana Costa](user:u_ana-1)" />);
    await type(", welcome");
    expect(value()).toBe("Hi @[Ana Costa](user:u_ana-1), welcome");
    await act(async () => { descriptionEditor().commands.setTextSelection(5); });
    await press("Backspace");
    expect(value()).toBe("Hi , welcome");
  });

  it("says so when nobody matches; Escape closes the list and nothing else", async () => {
    const outside = vi.fn();
    window.addEventListener("keydown", (e) => { if (!e.defaultPrevented) outside(); }, { once: true });
    render(<Harness services={{ searchPeople: vi.fn(async () => []) }} />);
    await act(async () => { descriptionEditor().view.focus(); });
    await type("@zz");
    await screen.findByText("No one found");
    await press("Escape");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(outside).not.toHaveBeenCalled();
  });
});

describe("the limit", () => {
  it("is 2000 by default, counted on what the writer SEES", () => {
    render(<Harness initial="@[Ana Costa](user:u_ana-1)" />);
    expect(screen.getByText("10 / 2000")).toBeInTheDocument();
  });

  it("stops an edit that passes it", async () => {
    render(<Harness initial="@[Ana Costa](user:u_ana-1)" maxLength={16} />);
    await type(" hello");
    expect(value()).toBe("@[Ana Costa](user:u_ana-1) hello");
    await type("!");
    expect(value()).toBe("@[Ana Costa](user:u_ana-1) hello");
  });

  it("text already over it can be shortened, never lengthened", async () => {
    render(<Harness initial="abcdefghij" maxLength={5} />);
    await type("k");
    expect(value()).toBe("abcdefghij");
    await act(async () => { descriptionEditor().commands.deleteRange({ from: 9, to: 11 }); });
    expect(value()).toBe("abcdefgh");
  });
});

describe("photos", () => {
  it("without an uploader there is nothing to add them with", () => {
    render(<Harness />);
    expect(screen.queryByText("Add photos")).toBeNull();
  });

  it("the wide box offers it until there is one, then the button does", async () => {
    render(<Harness services={{ uploadImage: vi.fn(async () => "https://x.test/1.png") }} initial="Lunch" />);
    expect(screen.getByRole("button", { name: /Add photos.*Drag them here/ })).toBeInTheDocument();
    expect(within(screen.getByRole("toolbar")).queryByText("Add photos")).toBeNull();
    await choose(file());
    await apply();
    await waitFor(() => expect(within(screen.getByRole("toolbar")).getByText("Add photos")).toBeInTheDocument());
    expect(screen.queryByText(/Drag them here/)).toBeNull();
  });

  it("a chosen one is cropped, shown at once, and written only when it is stored", async () => {
    let store: (url: string) => void = () => {};
    const uploadImage = vi.fn(() => new Promise<string>((ok) => { store = ok; }));
    const onBusyChange = vi.fn();
    render(<Harness services={{ uploadImage }} initial="Lunch" onBusyChange={onBusyChange} />);
    const chosen = file();
    await choose(chosen);
    // Nothing is sent until the crop window is applied.
    expect(uploadImage).not.toHaveBeenCalled();
    await apply();
    expect(uploadImage).toHaveBeenCalledWith(chosen);
    expect(screen.getByText("Uploading")).toBeInTheDocument();
    expect(value()).toBe("Lunch");
    expect(onBusyChange).toHaveBeenLastCalledWith(true);
    await act(async () => { store("https://x.test/1.png"); });
    expect(value()).toBe("Lunch\n\n![](https://x.test/1.png)");
    expect(screen.queryByText("Uploading")).toBeNull();
    expect(onBusyChange).toHaveBeenLastCalledWith(false);
  });

  it("several are cropped one after the other and stay in order", async () => {
    const uploadImage = vi.fn(async (f: File) => `https://x.test/${f.name}`);
    render(<Harness services={{ uploadImage }} initial={"A\nB"} />);
    await act(async () => { descriptionEditor().commands.setTextSelection(2); descriptionEditor().view.dom.dispatchEvent(new FocusEvent("focus")); });
    await choose(file("1.png"), file("2.png"));
    await apply();
    await apply();
    await waitFor(() => expect(value()).toBe("A\n\n![](https://x.test/1.png)\n\n![](https://x.test/2.png)\n\nB"));
  });

  it("takes a pasted one too", async () => {
    render(<Harness services={{ uploadImage: vi.fn(async () => "https://x.test/p.png") }} />);
    await act(async () => { fireEvent.paste(descriptionBox(), { clipboardData: { files: [file("p.png")], getData: () => "" } }); });
    await apply();
    await waitFor(() => expect(value()).toBe("![](https://x.test/p.png)"));
  });

  it("Remove takes it out; Replace swaps it where it is", async () => {
    render(<Harness services={{ uploadImage: vi.fn(async () => "https://x.test/new.png") }} initial={"A\n\n![](https://x.test/a.png)\n\nB"} />);
    const pick = () => act(async () => { descriptionEditor().commands.setNodeSelection(3); });
    await pick();
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Replace" })); });
    await choose(file());
    await apply();
    await waitFor(() => expect(value()).toBe("A\n\n![](https://x.test/new.png)\n\nB"));
    await pick();
    await act(async () => { fireEvent.click(await screen.findByRole("button", { name: "Remove" })); });
    expect(value()).toBe("A\nB");
  });

  it("shows the server's reason when one is refused, and leaves nothing behind", async () => {
    const uploadImage = vi.fn(async () => { throw new ImageUploadError("That image is larger than 10 MB.", 413); });
    render(<Harness services={{ uploadImage }} initial="x" />);
    await choose(file("b.jpg", "image/jpeg"));
    await apply();
    expect(await screen.findByRole("alert")).toHaveTextContent("That image is larger than 10 MB.");
    expect(value()).toBe("x");
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("Cancel in the crop window adds nothing and sends nothing", async () => {
    const uploadImage = vi.fn(async () => "https://x.test/c.png");
    render(<Harness services={{ uploadImage }} initial="x" />);
    await choose(file("c.png"));
    expect(screen.getByText("Crop image")).toBeInTheDocument();
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Cancel" })); });
    expect(screen.queryByText("Crop image")).toBeNull();
    expect(uploadImage).not.toHaveBeenCalled();
    expect(value()).toBe("x");
  });

  it("an animated GIF is not cropped", async () => {
    const uploadImage = vi.fn(async () => "https://x.test/loop.gif");
    render(<Harness services={{ uploadImage }} />);
    const gif = file("loop.gif", "image/gif");
    await choose(gif);
    expect(screen.queryByTestId("cropper")).toBeNull();
    await act(async () => { fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add image" })); });
    await waitFor(() => expect(uploadImage).toHaveBeenCalledWith(gif));
  });

  it("refuses an SVG, and still takes the good ones chosen with it", async () => {
    render(<Harness services={{ uploadImage: vi.fn(async () => "https://x.test/1.png") }} />);
    await choose(file("s.svg", "image/svg+xml"), file("1.png"));
    expect(screen.getByRole("alert")).toHaveTextContent("Use a JPEG, PNG, WebP or GIF image.");
    await apply();
    await waitFor(() => expect(value()).toBe("![](https://x.test/1.png)"));
  });

  it("undo takes one out, and redo brings it back stored", async () => {
    render(<Harness services={{ uploadImage: vi.fn(async () => "https://x.test/1.png") }} initial="A" />);
    await choose(file());
    await apply();
    await waitFor(() => expect(value()).toContain("1.png"));
    await act(async () => { descriptionEditor().commands.undo(); });
    expect(value()).toBe("A");
    await act(async () => { descriptionEditor().commands.redo(); });
    expect(value()).toContain("1.png");
    expect(screen.queryByText("Uploading")).toBeNull();
  });
});

describe("the empty part of the field", () => {
  it("is the text's own, so a click there writes", () => {
    // No layout in this test, so the rule itself: without it the text is as tall as its lines.
    expect(RICH_TEXT_CSS).toMatch(new RegExp(`\\.${TEXT_CLASS}\\{flex:1 0 auto;`));
  });

  it("no class is put together while the app runs: Tailwind reads the source and would give it no style", () => {
    const dir = join(__dirname, "../editor");
    const files = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx"));
    expect(files.length).toBeGreaterThan(5);
    const built = files.filter((f) => /\[[^\]\s`"']*\$\{[^}]*\}[^\]\s`"']*\]:/.test(readFileSync(join(dir, f), "utf8")));
    expect(built).toEqual([]);
  });
});

describe("on a phone's page", () => {
  it("the tools move over the keyboard while writing, and back after", async () => {
    const back = onPhone();
    render(<Harness initial="Text" />);
    expect(document.querySelector("[data-editor-pinned]")).toBeNull();
    await act(async () => { descriptionEditor().view.focus(); });
    const pinned = document.querySelector("[data-editor-pinned]");
    expect(within(pinned as HTMLElement).getByRole("toolbar")).toBeInTheDocument();
    expect(screen.getAllByRole("toolbar")).toHaveLength(1);
    await act(async () => { descriptionEditor().view.dom.blur(); });
    expect(document.querySelector("[data-editor-pinned]")).toBeNull();
    back();
  });
});

describe("one services context across package copies", () => {
  it("is registered on globalThis under a shared symbol", () => {
    const key = Symbol.for("cobuntu.management-ui-shared.richTextServices");
    expect((globalThis as any)[key]).toBeTruthy();
  });
});

describe("rewriteDescription (the helper other packages test with)", () => {
  it("replaces the text as typing would", async () => {
    render(<Harness initial="Old" />);
    await act(async () => rewriteDescription("New"));
    expect(value()).toBe("New");
  });
});
