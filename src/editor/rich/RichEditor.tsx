"use client";

/**
 * The description editor: what is written looks as it will be read.
 *
 * It holds a document and stores markdown. Opening a description never changes
 * it: `onChange` is called only when the markdown the document stands for is
 * different from the last one, and whatever was not touched is written back
 * exactly as it was (see markdown.ts).
 *
 * Loaded on its own by ../MarkdownEditor, so a public page that imports this
 * package does not carry an editor nobody there will open.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getSchema } from "@tiptap/core";
import { Selection } from "@tiptap/pm/state";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { Image as ImageIcon } from "lucide-react";
import { useSharedT } from "../../i18n";
import { useLocale } from "../../i18n/locale";
import { LAYERS } from "../../ui/layers";
import { usePortalTarget } from "../../ui/portalContainer";
import { MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY, MODAL_BUTTON_SECONDARY_STYLE } from "../../ui/ModalShell";
import { useRichTextServices } from "../RichTextServices";
import { useImageCropHost } from "../imageCropHost";
import { ImageCropModal } from "../ImageCropModal";
import { toMarkdownSource } from "../richText";
import type { MarkdownEditorProps } from "../MarkdownEditor";
import { EditorFooter } from "../EditorFooter";
import { EmojiPanel } from "./EmojiPanel";
import { editorExtensions, TYPING_RULES, type EditorSettings } from "./extensions";
import { useKeyboardInset, usePhone, visibleBottom } from "./hooks";
import { applyLink, LinkForm, linkTarget, removeLink, type LinkTarget } from "./LinkForm";
import { parseMarkdown, serializeMarkdown, visibleLength, type MarkdownSource } from "./markdown";
import { pastedHtml, pastedText } from "./paste";
import { ACCEPTED_PHOTOS, imageFiles, usePhotos, type Uploads } from "./photos";
import { PhotoToolsContext, type PhotoTools } from "./PhotoView";
import { descriptionExtensions } from "./schema";
import { FAINT_INK, LINE, INK, MUTED_INK, RICH_TEXT_CSS, SOFT_INK, TEXT_CLASS } from "./styles";
import { Toolbar, type Panel } from "./Toolbar";
import { useMentions } from "./useMentions";

const schema = getSchema(descriptionExtensions());
/** The tools over a phone's keyboard: 44px, their padding and the line over them. */
const PINNED_HEIGHT = 57;

interface Loaded {
  /** The value as it was given, and the markdown the document stood for then. */
  stored: string;
  baseline: string;
  source: MarkdownSource;
  content: object;
}

function load(stored: string): Loaded {
  const { doc, source } = parseMarkdown(toMarkdownSource(stored), schema);
  return { stored, baseline: serializeMarkdown(doc, source), source, content: doc.toJSON() as object };
}

const hasPhoto = (editor: Editor) => {
  let found = false;
  editor.state.doc.descendants((n) => { if (n.type.name === "image") found = true; return !found; });
  return found;
};

const selectionNear = (view: Editor["view"], pos: number) => Selection.near(view.state.doc.resolve(pos));

/** What scrolls when the page around `el` does. */
function scrollParent(el: HTMLElement | null): Element {
  for (let at = el?.parentElement; at; at = at.parentElement) {
    if (at.scrollHeight > at.clientHeight && /auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return document.scrollingElement ?? document.documentElement;
}

export function RichEditor({
  value,
  onChange,
  placeholder,
  disabled = false,
  minRows = 6,
  autoFocus = false,
  maxLength = 2000,
  mentions = true,
  images = true,
  fill = false,
  actions,
  status,
  onBlur,
  onBusyChange,
}: MarkdownEditorProps) {
  const t = useSharedT("shared.managementUi.markdownEditor");
  const locale = useLocale();
  const services = useRichTextServices();
  const cropHost = useImageCropHost();
  const portalTarget = usePortalTarget();
  const phone = usePhone();
  const canMention = mentions && !disabled && !!services.searchPeople;
  const canPhoto = images && !disabled && !!services.uploadImage;

  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const pinned = useRef<HTMLDivElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const submitLink = useRef<(() => void) | null>(null);
  const [panel, setPanel] = useState<Panel | null>(null);
  const [link, setLink] = useState<LinkTarget | null>(null);
  const [uploads] = useState<Uploads>(() => new Map());

  // ── The text ──
  const [first] = useState(() => load(value));
  const loaded = useRef(first);
  /** The last markdown written, and the value the host holds for it. */
  const written = useRef({ markdown: first.baseline, value });
  /** Whether the person has been in the text: until then "where you are writing" is its end. */
  const touched = useRef(false);

  const hint = canMention ? t("startWritingMention") : placeholder || t("startWriting");
  const settings = useRef<EditorSettings>({ placeholder: hint, maxLength, openLink: () => {} });
  const handlers = useRef({ keyDown: (_: KeyboardEvent): boolean => false, addPhotos: (_: File[]) => {}, canPhoto, onChange });

  const [extensions] = useState(() => editorExtensions(() => settings.current, uploads));
  const label = t("description");
  const editorProps = useMemo(() => ({
    attributes: { class: TEXT_CLASS, role: "textbox", "aria-multiline": "true", "aria-label": label, spellcheck: "true" },
    transformPastedHTML: pastedHtml,
    clipboardTextParser: (text: string, _at: unknown, _plain: boolean, view: Editor["view"]) => pastedText(text, view.state.schema),
    handleKeyDown: (_: unknown, e: KeyboardEvent) => handlers.current.keyDown(e),
    handlePaste: (_: unknown, e: ClipboardEvent) => {
      const photos = handlers.current.canPhoto ? imageFiles(e.clipboardData?.files) : [];
      // Word and Excel put a picture of the text next to the text: the text is what was copied.
      if (!photos.length || e.clipboardData?.getData("text/plain").trim()) return false;
      handlers.current.addPhotos(photos);
      return true;
    },
    handleDrop: (view: Editor["view"], e: DragEvent, _slice: unknown, moved: unknown) => {
      if (moved || !e.dataTransfer?.files.length) return false;
      const photos = handlers.current.canPhoto ? imageFiles(e.dataTransfer.files) : [];
      if (photos.length) {
        const at = view.posAtCoords({ left: e.clientX, top: e.clientY });
        if (at) { view.dispatch(view.state.tr.setSelection(selectionNear(view, at.pos))); touched.current = true; }
        handlers.current.addPhotos(photos);
      }
      // Any other file would make the browser leave the page and open it.
      return true;
    },
  }), [label]);

  const editor = useEditor({
    // This file is only ever loaded in the browser (MarkdownEditor.tsx). Unless told so, the library
    // returns no editor on the first render inside Next.js, and everything below reads it.
    immediatelyRender: true,
    extensions,
    content: first.content,
    editable: !disabled,
    autofocus: autoFocus ? "end" : false,
    editorProps,
    // Pasted text is already read as markdown (paste.ts); a second reading would take its literal stars too.
    enablePasteRules: false,
    enableInputRules: TYPING_RULES,
    coreExtensionOptions: { clipboardTextSerializer: { blockSeparator: "\n" } },
    onFocus: () => { touched.current = true; },
    onUpdate: ({ editor: ed }) => {
      const markdown = serializeMarkdown(ed.state.doc, loaded.current.source);
      if (markdown === written.current.markdown) return;
      // Undone all the way back: the host gets the very text it gave.
      const next = markdown === loaded.current.baseline ? loaded.current.stored : markdown;
      written.current = { markdown, value: next };
      handlers.current.onChange(next);
    },
  });

  // A value that did not come from here: the host reset the draft or loaded another description.
  useEffect(() => {
    if (value === written.current.value) return;
    loaded.current = load(value);
    written.current = { markdown: loaded.current.baseline, value };
    editor.commands.setContent(loaded.current.content, { emitUpdate: false });
  }, [value, editor]);

  useEffect(() => { if (editor.isEditable === disabled) editor.setEditable(!disabled, false); }, [disabled, editor]);

  const state = useEditorState({
    editor,
    selector: ({ editor: ed }) => ({
      length: visibleLength(ed.state.doc),
      photos: hasPhoto(ed),
      focused: ed.isFocused,
      heading: ed.isActive("heading"),
      bold: ed.isActive("bold"),
      italic: ed.isActive("italic"),
      bullets: ed.isActive("bulletList"),
      numbers: ed.isActive("orderedList"),
      link: ed.isActive("link"),
    }),
  });

  const run = useCallback<React.ComponentProps<typeof Toolbar>["run"]>((step) => {
    // At once: the library's own focus waits a frame, and a quick typist's next letters would be lost.
    if (!touched.current) editor.commands.setTextSelection(editor.state.doc.content.size);
    editor.view.focus();
    step(editor.chain()).run();
  }, [editor]);

  // ── Photos ──
  const photos = usePhotos({
    editor,
    uploads,
    upload: canPhoto ? services.uploadImage : undefined,
    cropHost,
    caret: () => (touched.current ? editor.state.selection.to : null),
    text: { unsupported: t("unsupportedImage"), noRoom: t("noRoomForImage"), failed: t("imageFailed") },
  });
  useEffect(() => { onBusyChange?.(photos.storing); }, [photos.storing, onBusyChange]);

  /** The photo a file is being chosen for; null when it is a new one. */
  const replacing = useRef<number | null>(null);
  const choosePhotos = useCallback((replace: number | null = null) => {
    replacing.current = replace;
    if (files.current) { files.current.multiple = replace === null; files.current.click(); }
  }, []);

  const photoTools = useMemo<PhotoTools>(() => ({
    phone,
    disabled,
    replace: canPhoto ? choosePhotos : undefined,
    text: { photo: t("photo"), replace: t("replacePhoto"), remove: t("removePhoto"), uploading: t("uploading") },
  }), [phone, disabled, canPhoto, choosePhotos, t]);

  // ── Links ──
  const openPanel = useCallback((next: Panel | null) => {
    if (next === "link") {
      if (!touched.current) editor.commands.setTextSelection(editor.state.doc.content.size);
      setLink(linkTarget(editor));
    } else setLink(null);
    setPanel(next);
  }, [editor]);
  const closePanel = () => { openPanel(null); editor.view.focus(); };

  // ── Tools over the keyboard, on a page (a window is already sized to what is left above it) ──
  const writing = state.focused || !!panel;
  const pin = phone && !fill && !disabled && writing;
  const keyboard = useKeyboardInset(pin);

  const people = useMentions({
    editor,
    search: canMention ? services.searchPeople : undefined,
    frame,
    bottomGap: pin ? PINNED_HEIGHT : 0,
    text: { label: t("mentionSomeone"), none: t("noPeopleFound") },
  });

  useEffect(() => {
    settings.current = { placeholder: hint, maxLength, openLink: () => { if (!disabled) openPanel("link"); } };
    handlers.current = { keyDown: people.onKeyDown, addPhotos: photos.add, canPhoto, onChange };
  });
  // The hint is drawn by the editor, which has no other reason to look at it again.
  useEffect(() => { if (!editor.isDestroyed) editor.view.dispatch(editor.state.tr); }, [hint, editor]);

  // The browser keeps the caret over the keyboard, but knows nothing of the tools pinned to it.
  useEffect(() => {
    if (!pin) return;
    const follow = () => {
      if (!editor.isFocused) return;
      let bottom: number;
      try { bottom = editor.view.coordsAtPos(editor.state.selection.head).bottom; } catch { return; }
      const over = bottom - (visibleBottom() - PINNED_HEIGHT - 12);
      if (over > 0) scrollParent(frame.current).scrollBy({ top: over });
    };
    const frameId = requestAnimationFrame(follow);
    const soon = () => requestAnimationFrame(follow);
    editor.on("selectionUpdate", soon);
    editor.on("update", soon);
    return () => { cancelAnimationFrame(frameId); editor.off("selectionUpdate", soon); editor.off("update", soon); };
  }, [pin, keyboard, editor]);

  // ── Leaving the field: from the text or its tools to anywhere else ──
  const onLeave = (e: React.FocusEvent) => {
    const to = e.relatedTarget as Node | null;
    if (to && (root.current?.contains(to) || pinned.current?.contains(to))) return;
    onBlur?.();
  };

  const linkText = {
    text: t("linkText"), address: t("linkAddress"), add: t("addLink"), save: t("saveLink"), remove: t("removeLink"), cancel: t("cancel"), bad: t("badLink"),
  };
  // In a window on a phone the footer's own buttons do it, so there are never two rows of them.
  const linkInFooter = !!link && phone && fill && !!actions;
  const linkForm = link && (
    <LinkForm
      phone={phone}
      target={link}
      text={linkText}
      submitRef={linkInFooter ? submitLink : undefined}
      onCancel={closePanel}
      onSubmit={(words, href) => { applyLink(editor, link, words, href); openPanel(null); }}
      onRemove={() => { removeLink(editor, link); openPanel(null); }}
    />
  );

  // One way to add a photo at a time: the wide box while there is none, the button once there is
  // (and on a phone while writing, when the box would take what the keyboard left).
  const showBox = canPhoto && !state.photos && !(phone && writing);
  const tools = disabled ? null : phone && link ? linkForm : (
    <Toolbar
      editor={editor}
      phone={phone}
      state={state}
      panel={panel}
      setPanel={openPanel}
      run={run}
      onAddPhotos={canPhoto && !showBox ? () => choosePhotos() : undefined}
      linkForm={linkForm}
      emojiPanel={
        <EmojiPanel
          locale={locale}
          text={{
            search: t("searchEmojis"), recent: t("recentEmojis"), none: t("noEmojis"),
            groups: {
              smileys: t("emojiSmileys"), gestures: t("emojiGestures"), nature: t("emojiNature"), food: t("emojiFood"), activity: t("emojiActivity"),
              travel: t("emojiTravel"), objects: t("emojiObjects"), symbols: t("emojiSymbols"), flags: t("emojiFlags"),
            },
          }}
          onClose={closePanel}
          onPick={(emoji) => { openPanel(null); run((c) => c.insertContent({ type: "text", text: emoji })); }}
        />
      }
      text={{
        tools: t("tools"), heading: t("heading"), bold: t("bold"), italic: t("italic"), list: t("list"),
        bulletedList: t("bulletedList"), numberedList: t("numberedList"), link: t("link"), emoji: t("emoji"), addPhotos: t("addPhotos"),
      }}
    />
  );

  return (
    <div ref={root} onBlur={onLeave} data-linking={link ? "" : undefined} className={fill ? "flex h-full min-h-0 flex-1 flex-col gap-4" : undefined}>
      <style href="cobuntu-rich-text" precedence="default">{RICH_TEXT_CSS}</style>
      <div
        ref={frame}
        // A stable hook for partner stylesheets: the frame is what reads as the field.
        data-editor-frame=""
        className={`relative flex flex-col rounded-xl border bg-[color:var(--mg-paper,#fff)] transition-[border-color,box-shadow] duration-150 ${fill ? "min-h-[120px] flex-1" : ""} ${disabled ? "opacity-60" : ""}`}
        style={{
          color: INK,
          borderColor: writing && !disabled ? FAINT_INK : LINE,
          boxShadow: writing && !disabled ? `0 0 0 4px color-mix(in srgb, ${INK} 5%, transparent)` : undefined,
        }}
        onDragOver={(e) => { if (canPhoto && e.dataTransfer.types.includes("Files")) e.preventDefault(); }}
        onDrop={(e) => {
          // Dropped beside the text (on the box, on the tools); on the text the editor has taken it already.
          if (e.defaultPrevented || !e.dataTransfer.files.length) return;
          e.preventDefault();
          if (canPhoto) photos.add(imageFiles(e.dataTransfer.files));
        }}
      >
        {!phone && tools}
        <div
          className={`flex flex-col ${fill ? "min-h-0 flex-1 overflow-y-auto overscroll-contain" : ""} ${phone ? "p-3.5" : "px-5 py-[18px]"}`}
          // Under the last line is still the field.
          onMouseDown={(e) => {
            if (e.target !== e.currentTarget || disabled) return;
            e.preventDefault();
            editor.commands.focus("end");
          }}
        >
          <PhotoToolsContext.Provider value={photoTools}>
            <EditorContent
              editor={editor}
              className={`flex w-full flex-1 flex-col ${fill ? "" : "mx-auto max-w-[680px]"}`}
              style={fill ? undefined : { minHeight: Math.min(minRows, showBox ? 3 : 6) * 24 }}
            />
          </PhotoToolsContext.Provider>
        </div>
        {showBox && (
          <button
            type="button"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => choosePhotos()}
            className={`flex shrink-0 cursor-pointer items-center justify-center gap-3.5 rounded-xl border-[1.5px] border-dashed border-[color:var(--mg-track,#D4D4D8)] bg-[color:var(--mg-wash,#FAFAFA)] px-4 text-left hover:border-[color:var(--mg-ink3,#A1A1AA)] hover:bg-[color:var(--mg-well-flat,#F4F4F5)] ${phone ? "mx-3 mb-3 py-[18px]" : fill ? "mx-4 mb-4 py-5" : "mx-auto mb-5 w-[680px] max-w-[calc(100%-32px)] py-5"}`}
          >
            <ImageIcon className="h-[26px] w-[26px] shrink-0" strokeWidth={1.6} style={{ color: SOFT_INK }} aria-hidden />
            <span className="min-w-0">
              <span className="block text-[14px] font-semibold leading-5" style={{ color: INK }}>{t("addPhotos")}</span>
              <span className="block text-[13px] leading-[18px]" style={{ color: MUTED_INK }}>{phone ? t("photosHintPhone") : t("photosHint")}</span>
            </span>
          </button>
        )}
        {phone && !pin && tools && <div className="shrink-0 rounded-b-[11px] [&>*]:rounded-b-[11px]">{tools}</div>}
        {people.element}
      </div>

      {pin && portalTarget && createPortal(
        <div
          ref={pinned}
          data-editor-pinned=""
          onBlur={onLeave}
          className="fixed inset-x-0 bg-[color:var(--mg-paper,#fff)] shadow-[0_-4px_14px_rgba(0,0,0,0.06)]"
          style={{ bottom: keyboard, zIndex: LAYERS.popoverInModal }}
        >
          {tools}
        </div>,
        portalTarget,
      )}

      {canPhoto && (
        <input
          ref={files}
          type="file"
          accept={ACCEPTED_PHOTOS}
          multiple
          aria-label={t("addPhotos")}
          tabIndex={-1}
          className="hidden"
          onChange={(e) => {
            photos.add(Array.from(e.target.files ?? []), replacing.current ?? undefined);
            e.target.value = "";
          }}
        />
      )}

      <EditorFooter
        length={state.length}
        maxLength={maxLength}
        status={status}
        error={photos.error}
        inWindow={fill}
        actions={linkInFooter ? (
          <>
            <button type="button" onClick={closePanel} className={`${MODAL_BUTTON_SECONDARY} min-w-[104px] whitespace-nowrap`} style={MODAL_BUTTON_SECONDARY_STYLE}>{linkText.cancel}</button>
            <button type="button" onClick={() => submitLink.current?.()} className={`${MODAL_BUTTON_PRIMARY} min-w-[104px] whitespace-nowrap`} style={{ ...MODAL_BUTTON_PRIMARY_STYLE, color: "var(--brand-contrast, #fff)" }}>
              {link.editing ? linkText.save : linkText.add}
            </button>
          </>
        ) : actions}
      />

      {photos.cropping && (
        <ImageCropModal
          key={photos.cropping.id}
          file={photos.cropping.file}
          onCancel={photos.cropping.onCancel}
          onApply={photos.cropping.onApply}
        />
      )}
    </div>
  );
}
