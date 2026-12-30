"use client";

import { useRef, useLayoutEffect, useState, useCallback, useEffect, useMemo } from "react";
import { Image as ImageIcon, X } from "lucide-react";
import { useSharedT } from "../i18n";
import type { PersonSearchResult } from "../lib/searchPeople";
import { useRichTextServices, ImageUploadError } from "./RichTextServices";
import { ImageCropModal } from "./ImageCropModal";
import { useImageCropHost } from "./imageCropHost";
import {
  mentionQueryAt, mentionLabel, insertImage, mentionsToDisplay, displayToMentions, displayMentionPattern,
  imagesToDisplay, displayToImages, removeImageAt, toMarkdownSource,
} from "./richText";

export interface MarkdownEditorProps {
  value: string;
  onChange: (next: string) => void;
  placeholder?: string;
  disabled?: boolean;
  minRows?: number;
  autoFocus?: boolean;
  /** Cap on the description's length as the writer SEES it (a mention counts
   * as its `@Name`, an image as its `[Image 1]` placeholder, never the stored
   * id or URL), surfaced as an always-visible "n / max" counter. Defaults to
   * 2000 for events, products and courses alike, for every seller (a longer
   * description is not a paid perk). A host may pass a lower cap; text already
   * over the cap can still be edited, but only to shrink. */
  maxLength?: number;
  /** Offer @mentions when the host provides people search. Default on. */
  mentions?: boolean;
  /** Offer images when the host provides an uploader. Default on. */
  images?: boolean;
  /**
   * Fill the parent's height instead of growing with the text, on a flat
   * white writing surface. For an editor that IS the whole dialog
   * (DescriptionDialog): growing to a 200px cap left the rest of a tall
   * dialog empty. The parent must give it a definite height (a flex child
   * with min-h-0 is enough).
   */
  fill?: boolean;
  /**
   * Buttons for the right end of the editor's bottom row (Cancel / Done).
   * With these, "Add image" and the counter move together to the left, so a
   * dialog needs one row under the text rather than two.
   */
  actions?: React.ReactNode;
  /**
   * A small status beside the counter, e.g. <AutosaveStatus> on an editor
   * that saves itself (the manage pages' Details tab). In the bottom row, not
   * above the field, so it never claims a row of its own.
   */
  status?: React.ReactNode;
  /** The text field lost focus. An autosaving host saves right away on it. */
  onBlur?: () => void;
  /**
   * Told when an image is being stored (true) and when that ends (false), so a
   * host can hold its Done button until the picture is in. The dialog uses it.
   */
  onBusyChange?: (busy: boolean) => void;
}

/**
 * A plain-text input that looks like it understands markdown while you type
 * it: Discord/Obsidian-style live preview, not a WYSIWYG editor. The value
 * IS the markdown source (what gets saved), never HTML. The bold/italic/etc.
 * you see is a read-only overlay rendered from that same text and pinned
 * exactly on top of a transparent-text textarea, so every native textarea
 * behaviour (caret, selection, undo, spellcheck, resize) keeps working for
 * free instead of being reimplemented.
 *
 * ONE editor for events, products and courses (T-321). It used to exist as two
 * near-identical copies, in event-management-ui and product-management-ui (and
 * courses used the product one), which is how features like these drift
 * apart. Both packages now re-export this.
 *
 * @mentions and images (T-321) are TEXT conventions (see richText.ts), so the
 * overlay styles them with colour only.
 *
 * THE ONE RULE OF THE OVERLAY: it may change colour, background and stroke,
 * never a glyph's size, width or line height. The caret, the selection and
 * every click land on the invisible textarea underneath, so the moment the
 * overlay draws a character wider or taller than the textarea does, they
 * drift off the words. That is how this editor used to break (T-398): headings
 * drawn at 1.15em pushed every line below them down, real bold and monospace
 * code widened their lines, and selecting text looked like highlighting blank
 * space next to a ghost copy of the words. So bold is a faux bold (a hairline
 * stroke, same advance widths), headings are that bold at body size, code
 * keeps the body font on a tint, emphasis and quotes stay upright in a softer
 * colour (a real italic face is wider in Georgia or Times, which communities
 * can pick as their body font), and the overlay copies the textarea's own
 * computed typography (see syncOverlayBox) so a host stylesheet that resizes
 * text fields (the community app forces 16px on phones) cannot split them.
 */

const MAX_GROW_PX = 200;
/**
 * Bold that keeps every advance width: the stroke thickens the glyph in place
 * instead of switching to the wider bold face. `font-weight: inherit` undoes
 * the browser's `strong { font-weight: bolder }`.
 */
const FAUX_BOLD = "font-weight:inherit;-webkit-text-stroke:0.35px currentColor";
/**
 * Emphasis without a slant. The apps load web fonts upright only, where the
 * browser slants the upright glyphs and keeps every width; but a community can
 * pick Georgia or Times New Roman as its body font, whose real italic face is
 * up to 3% wider, and the selection drifted after every italic run (measured
 * in Chrome). Upright in a softer ink is exact in every font. The published
 * page still shows real italics.
 */
const UPRIGHT_EMPHASIS = 'class="text-zinc-500" style="font-style:normal"';
/** The textarea properties that decide where each character lands. */
const OVERLAY_MIRRORED = [
  "font-family", "font-size", "font-weight", "font-stretch", "font-feature-settings", "font-variation-settings",
  "line-height", "letter-spacing", "word-spacing", "tab-size", "text-transform",
  "padding-top", "padding-bottom", "padding-left",
] as const;
const SEARCH_DEBOUNCE_MS = 180;
const ACCEPTED_IMAGES = "image/jpeg,image/png,image/webp,image/gif";

function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function formatLine(raw: string, mentionPattern: RegExp | null, imagePattern: RegExp | null): string {
  let line = escapeHtml(raw);

  // Every multi-character delimiter (code/bold/strike, and now mentions and
  // images) is matched and immediately masked behind a placeholder token, so
  // its own literal characters can never be re-matched by a later pass. That
  // matters doubly for mentions and images: a user id or a URL routinely
  // contains `_` or `*`, which the italic pass would otherwise eat.
  const tokens: string[] = [];
  const mask = (html: string) => {
    const i = tokens.length;
    tokens.push(html);
    return `\u0000${i}\u0000`;
  };

  line = line.replace(/!\[([^\]]*)\]\((https:\/\/[^\s)]+)\)/g, (whole) =>
    mask(`<span class="text-zinc-400">${whole}</span>`),
  );
  line = line.replace(/@\[([^\]]{1,80})\]\((user:[A-Za-z0-9_-]{1,64})\)/g, (_, label, target) =>
    mask(`<span style="color: var(--brand-color, #2563eb)">@[${label}]</span><span class="text-zinc-300">(${target})</span>`),
  );
  // A mention as the editor shows it: `@Label`, coloured. Same characters as
  // the textarea underneath, so the caret stays aligned.
  // An image placeholder, `[Image 1]`: muted, on a soft fill, so it reads as
  // an object rather than prose. Colour and background only (no padding),
  // which keeps every glyph exactly over the textarea's.
  if (imagePattern) {
    line = line.replace(imagePattern, (token) =>
      mask(`<span class="rounded bg-zinc-900/[0.06] text-zinc-500">${token}</span>`),
    );
  }
  if (mentionPattern) {
    mentionPattern.lastIndex = 0;
    line = line.replace(mentionPattern, (_, lead: string, label: string) =>
      `${lead}${mask(`<span style="color: var(--brand-color, #2563eb)">@${label}</span>`)}`,
    );
  }
  // Code keeps the body font (`font: inherit` undoes the browser's monospace
  // and the 0.9em it used to be drawn at) and no padding: a tint marks it.
  line = line.replace(/`([^`\n]+)`/g, (_, inner) =>
    mask(`<span class="text-zinc-300">\`</span><code class="bg-zinc-900/5 rounded" style="font:inherit">${inner}</code><span class="text-zinc-300">\`</span>`),
  );
  line = line.replace(/\*\*(.+?)\*\*/g, (_, inner) =>
    mask(`<span class="text-zinc-300">**</span><strong class="text-zinc-900" style="${FAUX_BOLD}">${inner}</strong><span class="text-zinc-300">**</span>`),
  );
  line = line.replace(/__(.+?)__/g, (_, inner) =>
    mask(`<span class="text-zinc-300">__</span><strong class="text-zinc-900" style="${FAUX_BOLD}">${inner}</strong><span class="text-zinc-300">__</span>`),
  );
  line = line.replace(/~~(.+?)~~/g, (_, inner) =>
    mask(`<span class="text-zinc-300">~~</span><del class="text-zinc-500">${inner}</del><span class="text-zinc-300">~~</span>`),
  );

  // Emphasis is drawn upright (see UPRIGHT_EMPHASIS), never in an italic face.
  line = line
    .replace(/(?<![*\w])\*(?!\s)(.+?)(?<!\s)\*(?!\w)/g, `<span class="text-zinc-300">*</span><em ${UPRIGHT_EMPHASIS}>$1</em><span class="text-zinc-300">*</span>`)
    .replace(/(?<![_\w])_(?!\s)(.+?)(?<!\s)_(?!\w)/g, `<span class="text-zinc-300">_</span><em ${UPRIGHT_EMPHASIS}>$1</em><span class="text-zinc-300">_</span>`);

  line = line.replace(/\u0000(\d+)\u0000/g, (_, i) => tokens[Number(i)]);

  // A heading is bold at the body size, whatever its level: a bigger heading
  // here pushed every line under it out from under the caret. The published
  // page still renders it as a real heading.
  const heading = line.match(/^(#{1,3})(\s+)(.*)$/);
  if (heading) {
    return `<span class="text-zinc-300">${heading[1]}</span>${heading[2]}<span class="text-zinc-900" style="${FAUX_BOLD}">${heading[3]}</span>`;
  }
  const quote = line.match(/^(&gt;)(\s+)(.*)$/);
  if (quote) {
    return `<span class="text-zinc-300">&gt;</span>${quote[2]}<span ${UPRIGHT_EMPHASIS}>${quote[3]}</span>`;
  }
  const bullet = line.match(/^([-*])(\s+)(.*)$/);
  if (bullet) {
    return `<span class="text-zinc-300">${bullet[1]}</span>${bullet[2]}${bullet[3]}`;
  }
  const ordered = line.match(/^(\d+\.)(\s+)(.*)$/);
  if (ordered) {
    return `<span class="text-zinc-300">${ordered[1]}</span>${ordered[2]}${ordered[3]}`;
  }
  return line;
}

/**
 * Exported for tests: the overlay HTML for the text the editor shows.
 * `mentionLabels` are the labels of the mentions in it, which render as a
 * coloured `@Label`.
 */
export function renderEditorOverlay(value: string, mentionLabels: string[] = [], imageTokens: string[] = []): string {
  // The patterns are matched against HTML-escaped text, so the labels are escaped too.
  const pattern = displayMentionPattern(mentionLabels.map(escapeHtml));
  const images = imageTokens.length
    ? new RegExp(imageTokens.map(escapeHtml).sort((a, b) => b.length - a.length)
        .map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "g")
    : null;
  return value.length ? value.split("\n").map((l) => formatLine(l, pattern, images)).join("\n") : "";
}

export function MarkdownEditor({
  value: storedValue,
  onChange,
  placeholder,
  disabled,
  minRows = 6,
  autoFocus,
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
  // A description saved by the old rich-text editor is HTML; edit it as the
  // markdown it means instead of showing its tags. Unchanged until the person
  // edits it, then saved as markdown like everything else.
  const value = useMemo(() => toMarkdownSource(storedValue), [storedValue]);
  const services = useRichTextServices();
  const canMention = mentions && !!services.searchPeople;
  const canImage = images && !!services.uploadImage;

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [focused, setFocused] = useState(false);

  // ── Shown text vs stored text ──
  // `value` is the stored markdown, where a mention is `@[Label](user:<id>)`.
  // The textarea shows `display`, where it is just `@Label`: the id is for
  // storage and links, never for the person writing. Every edit is turned
  // back into markdown with the label → id pairs seen so far (kept across
  // renders, so undoing a deleted mention brings its link back too).
  const knownMentions = useRef(new Map<string, string>());
  //
  // Images get the same treatment: the textarea shows a numbered placeholder,
  // `[Image 1]`, where the value has `![](https://storage...)`, and the
  // thumbnail strip under the field shows the pictures themselves.
  const imageWord = useCallback((n: number) => t("imageToken", { n }), [t]);
  const toShown = useCallback((markdown: string) => {
    const m = mentionsToDisplay(markdown);
    const i = imagesToDisplay(m.display, imageWord);
    return { display: i.display, labels: m.labels, imageTokens: i.tokens, imageUrls: i.urls };
  }, [imageWord]);
  const { display, mentionLabels, imageTokens, imageUrls } = useMemo(() => {
    const shown = toShown(value);
    shown.labels.forEach((id, label) => knownMentions.current.set(label, id));
    return { display: shown.display, mentionLabels: [...shown.labels.keys()], imageTokens: shown.imageTokens, imageUrls: shown.imageUrls };
  }, [value, toShown]);
  const caretRef = useRef(display.length);

  /**
   * Store an edit of the shown text. False when it would pass the limit,
   * measured on what the writer sees. An edit that SHORTENS the text is always
   * allowed, so a description already over the limit can still be trimmed.
   */
  const commit = (nextDisplay: string, extra?: [string, string]): boolean => {
    if (extra) knownMentions.current.set(extra[0], extra[1]);
    const markdown = displayToMentions(displayToImages(nextDisplay, imageTokens), knownMentions.current);
    const shownLength = toShown(markdown).display.length;
    if (shownLength > maxLength && shownLength >= display.length) return false;
    onChange(markdown);
    return true;
  };

  /** The thumbnail strip's remove button: drop the n-th image and its line. */
  const removeImage = (index: number) => {
    onChange(removeImageAt(value, index));
  };

  // ── Mention picker state ──
  const [mentionAt, setMentionAt] = useState<{ start: number; query: string } | null>(null);
  const [people, setPeople] = useState<PersonSearchResult[]>([]);
  const [active, setActive] = useState(0);
  const [searched, setSearched] = useState(false);

  // ── Image state ──
  const [uploading, setUploading] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  // The image just chosen, waiting in the crop window. Nothing uploads until Apply;
  // the caret is kept because focus leaves the textarea while the window is open.
  const [pendingImage, setPendingImage] = useState<{ file: File; caret: number } | null>(null);
  // A window that hosts the editor (the description dialog) shows the crop in itself;
  // with none, the crop opens as a window over the page (the manage pages).
  const cropHost = useImageCropHost();

  // Grows with content up to MAX_GROW_PX (a nicer typing feel than a rigid
  // fixed-height box from the first keystroke), then stops and scrolls
  // internally instead of pushing the modal around it taller without bound.
  const resize = useCallback(() => {
    const el = textareaRef.current;
    if (!el) return;
    // In fill mode the height comes from the parent (h-full), and the
    // textarea scrolls on its own once the text outgrows it.
    if (fill) {
      el.style.height = "";
      el.style.overflowY = "auto";
      return;
    }
    el.style.height = "auto";
    const next = Math.min(el.scrollHeight, MAX_GROW_PX);
    el.style.height = `${next}px`;
    el.style.overflowY = el.scrollHeight > MAX_GROW_PX ? "auto" : "hidden";
  }, [fill]);

  /**
   * Give the overlay the textarea's own computed typography and text box, so
   * the two always lay text out identically. The classes set the same values
   * on both, but a host stylesheet can restyle text fields without knowing
   * about the overlay: the community app forces every textarea to 16px on
   * phones (no iOS focus zoom) while the overlay stayed at 14.5px, which put
   * every line out of step with the caret.
   */
  const syncOverlayBox = useCallback(() => {
    const ta = textareaRef.current;
    const ov = overlayRef.current;
    if (!ta || !ov) return;
    const cs = window.getComputedStyle(ta);
    for (const prop of OVERLAY_MIRRORED) {
      const v = cs.getPropertyValue(prop);
      if (v) ov.style.setProperty(prop, v);
    }
    // An always-visible scrollbar narrows the textarea's text column once it
    // scrolls; the overlay has none, so it takes that width as extra padding.
    const padRight = parseFloat(cs.getPropertyValue("padding-right"));
    if (!Number.isNaN(padRight)) {
      const borders = (parseFloat(cs.getPropertyValue("border-left-width")) || 0) + (parseFloat(cs.getPropertyValue("border-right-width")) || 0);
      const scrollbar = Math.max(0, ta.offsetWidth - ta.clientWidth - borders);
      ov.style.setProperty("padding-right", `${padRight + scrollbar}px`);
    }
  }, []);

  useLayoutEffect(() => {
    resize();
    // After resize: it decides whether the textarea scrolls (and so whether a
    // scrollbar takes width).
    syncOverlayBox();
  }, [value, resize, syncOverlayBox]);

  // A width change (rotation, a breakpoint the host restyles fields at) can
  // change the textarea's computed typography or its scrollbar.
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => syncOverlayBox());
    ro.observe(ta);
    return () => ro.disconnect();
  }, [syncOverlayBox]);

  // The overlay is pinned on top of the textarea, not inside it, so once the
  // textarea scrolls internally the overlay has to be scrolled with it.
  const handleScroll = useCallback(() => {
    if (overlayRef.current && textareaRef.current) {
      overlayRef.current.scrollTop = textareaRef.current.scrollTop;
    }
  }, []);

  /** Re-read the caret and whether it sits at the end of a half-typed `@name`. */
  const syncCaret = useCallback((text: string, caret: number) => {
    caretRef.current = caret;
    if (!canMention) return;
    const at = mentionQueryAt(text, caret);
    setMentionAt((prev) => (prev?.start === at?.start && prev?.query === at?.query ? prev : at));
  }, [canMention]);

  // Search as the query changes, debounced, cancelling the previous request.
  useEffect(() => {
    if (!canMention || !mentionAt || mentionAt.query.length < 2) {
      setPeople([]);
      setSearched(false);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => {
      services.searchPeople!(mentionAt.query, ctrl.signal)
        .then((rows) => {
          if (ctrl.signal.aborted) return;
          setPeople(rows.slice(0, 6));
          setActive(0);
          setSearched(true);
        })
        .catch(() => { if (!ctrl.signal.aborted) { setPeople([]); setSearched(true); } });
    }, SEARCH_DEBOUNCE_MS);
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, [canMention, mentionAt, services]);

  const placeCaret = (caret: number) => {
    requestAnimationFrame(() => {
      const el = textareaRef.current;
      if (!el) return;
      el.focus();
      el.setSelectionRange(caret, caret);
      caretRef.current = caret;
    });
  };

  const pick = (person: PersonSearchResult) => {
    if (!mentionAt) return;
    const label = mentionLabel(person);
    const shown = `@${label} `;
    const text = display.slice(0, mentionAt.start) + shown + display.slice(caretRef.current);
    if (!commit(text, [label, person.id])) return;
    setMentionAt(null);
    setPeople([]);
    placeCaret(mentionAt.start + shown.length);
  };

  const pickerOpen = canMention && !!mentionAt && mentionAt.query.length >= 2 && (people.length > 0 || searched);

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (!pickerOpen) return;
    if (e.key === "Escape") { e.preventDefault(); setMentionAt(null); return; }
    if (people.length === 0) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((i) => (i + 1) % people.length); return; }
    if (e.key === "ArrowUp") { e.preventDefault(); setActive((i) => (i - 1 + people.length) % people.length); return; }
    if (e.key === "Enter" || e.key === "Tab") { e.preventDefault(); pick(people[active]); }
  };

  // Choosing, pasting and dropping all end here. The type check stays first, so a
  // refused file never opens the window; an accepted one opens it (the crop step,
  // decided 2026-12-27: right after choosing, before anything uploads).
  const addImage = (file: File | null | undefined) => {
    if (!file || !canImage || uploading || pendingImage) return;
    if (!ACCEPTED_IMAGES.split(",").includes(file.type)) {
      setImageError(t("unsupportedImage"));
      return;
    }
    setImageError(null);
    const caret = caretRef.current;
    if (cropHost) {
      cropHost.request({ file, onApply: (cut) => { void uploadImage(cut, caret); }, onCancel: () => {} });
      return;
    }
    setPendingImage({ file, caret });
  };

  const uploadImage = async (file: File, caret: number) => {
    setImageError(null);
    setUploading(true);
    try {
      const url = await services.uploadImage!(file);
      const next = insertImage(display, caret, url);
      if (!commit(next.text)) {
        setImageError(t("noRoomForImage"));
        return;
      }
      // The text now shows the image as a short placeholder, not the URL just
      // inserted, so the caret goes after what the shown prefix becomes.
      const prefix = displayToMentions(displayToImages(next.text.slice(0, next.caret), imageTokens), knownMentions.current);
      placeCaret(toShown(prefix).display.length);
    } catch (err) {
      setImageError(err instanceof ImageUploadError && err.message ? err.message : t("imageFailed"));
    } finally {
      setUploading(false);
    }
  };

  useEffect(() => { onBusyChange?.(uploading); }, [uploading, onBusyChange]);

  const imageFrom = (items: FileList | null | undefined): File | null => {
    if (!items) return null;
    for (const f of Array.from(items)) if (f.type.startsWith("image/")) return f;
    return null;
  };

  const html = renderEditorOverlay(display, mentionLabels, [...imageTokens.keys()]);
  const atLimit = display.length >= maxLength;

  // Fill mode is a flat sheet of paper: white, a hairline edge, no grey fill.
  // The grey fill read as a sunken box inside the dialog; white stays readable
  // on every community theme, dark ones included, because the overlay text is
  // a fixed dark zinc.
  const surface = fill
    ? disabled
      ? "bg-white opacity-60 ring-1 ring-black/[0.07]"
      : focused
      ? "bg-white ring-1 ring-black/[0.16] shadow-[0_0_0_4px_rgba(24,24,27,0.05)]"
      : "bg-white ring-1 ring-black/[0.08] hover:ring-black/[0.12]"
    : disabled
    ? "bg-zinc-50 opacity-60"
    : focused
    ? "bg-white shadow-[0_1px_2px_rgba(16,24,32,0.04),0_0_0_4px_rgba(24,24,27,0.05)] ring-1 ring-zinc-200"
    : "bg-zinc-50 ring-1 ring-transparent hover:ring-zinc-100";

  const counter = (
    <p className={`shrink-0 whitespace-nowrap text-[11px] tabular-nums ${atLimit ? "text-red-500" : "text-zinc-400"}`}>
      {display.length} / {maxLength}
    </p>
  );

  return (
    // Fill mode: the root grows in a flex parent (flex-1) or takes a definite
    // parent height (h-full), and the textarea is pinned to the surface
    // (absolute inset-0) rather than sized by a percentage height, which
    // collapses to `rows` whenever the parent's height is not definite (a
    // sheet with only a min-height, as in the course builder).
    <div className={fill ? "flex h-full min-h-0 flex-1 flex-col" : undefined}>
      <div
        // A stable hook for partner stylesheets: the frame is what reads as the
        // field (the textarea inside stays see-through over the overlay).
        data-editor-frame=""
        className={`group relative rounded-2xl transition-all duration-150 ${surface} ${fill ? "min-h-[120px] flex-1" : ""}`}
      >
        <div
          ref={overlayRef}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words px-4 py-3.5 text-[14.5px] leading-relaxed text-zinc-800"
          dangerouslySetInnerHTML={{ __html: html || "&nbsp;" }}
        />
        <textarea
          ref={textareaRef}
          value={display}
          onChange={(e) => {
            // Over the limit: nothing is stored, so the controlled textarea
            // stays as it was (the same effect as the old maxLength attribute,
            // which can no longer be used: it would count the shown text, not
            // the stored one with its mention ids).
            if (commit(e.target.value)) syncCaret(e.target.value, e.target.selectionStart ?? e.target.value.length);
          }}
          onSelect={(e) => syncCaret(e.currentTarget.value, e.currentTarget.selectionStart ?? 0)}
          onKeyDown={onKeyDown}
          onScroll={handleScroll}
          onFocus={() => setFocused(true)}
          onBlur={() => { setFocused(false); setTimeout(() => setMentionAt(null), 150); onBlur?.(); }}
          onPaste={(e) => {
            const img = canImage ? imageFrom(e.clipboardData?.files) : null;
            if (img) { e.preventDefault(); addImage(img); }
          }}
          onDragOver={(e) => { if (canImage && e.dataTransfer?.types?.includes("Files")) e.preventDefault(); }}
          onDrop={(e) => {
            const img = canImage ? imageFrom(e.dataTransfer?.files) : null;
            if (img) { e.preventDefault(); addImage(img); }
          }}
          placeholder={placeholder}
          disabled={disabled}
          autoFocus={autoFocus}
          rows={minRows}
          spellCheck
          aria-autocomplete={canMention ? "list" : undefined}
          aria-expanded={canMention ? pickerOpen : undefined}
          // selection:text-transparent: a browser paints selected text in
          // its own highlight colour, even text that is transparent, so
          // selecting used to reveal the hidden copy as a second, offset
          // layer of words. Only the highlight shows now; the words stay the
          // overlay's.
          className={`${fill ? "absolute inset-0 h-full" : "relative"} w-full resize-none whitespace-pre-wrap break-words border-0 bg-transparent px-4 py-3.5 text-[14.5px] leading-relaxed text-transparent caret-zinc-900 outline-none placeholder:text-zinc-300 selection:bg-blue-500/25 selection:text-transparent`}
        />
      </div>

      {/* The @ picker sits IN FLOW under the field rather than floating at
          the caret: these editors live inside modals and scroll containers,
          and an absolutely positioned list is exactly what those clip. */}
      {pickerOpen && (
        <ul role="listbox" aria-label={t("mentionSomeone")}
          className="mt-1.5 overflow-hidden rounded-xl bg-white ring-1 ring-zinc-200 shadow-[0_8px_24px_-12px_rgba(16,24,32,0.25)]">
          {people.length === 0 ? (
            <li className="px-3 py-2 text-[13px] text-zinc-400">{t("noPeopleFound")}</li>
          ) : people.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                // mousedown, not click: a click lets the textarea blur first,
                // and blur closes the picker before the pick lands.
                onMouseDown={(e) => { e.preventDefault(); pick(p); }}
                onMouseEnter={() => setActive(i)}
                className={`flex w-full items-center gap-2.5 px-3 py-2 text-left text-[13.5px] cursor-pointer ${i === active ? "bg-zinc-100" : "bg-white"}`}
              >
                {p.profileImage ? (
                  <img src={p.profileImage} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
                ) : (
                  <span className="h-6 w-6 shrink-0 rounded-full bg-zinc-200" />
                )}
                <span className="min-w-0 truncate text-zinc-900">{p.name || p.usertag}</span>
                {p.usertag && <span className="min-w-0 truncate text-zinc-400">@{p.usertag}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* The pictures in the description, numbered like their placeholders in
          the text, each with a way to remove it. Without this a host saw an
          image only as a line of storage URL until the page was published. */}
      {imageUrls.length > 0 && (
        <ul aria-label={t("imagesInDescription")} className="mt-2 flex shrink-0 flex-wrap gap-2">
          {imageUrls.map((url, i) => (
            <li key={`${i}-${url}`} className="relative">
              <img
                src={url}
                alt={t("imageToken", { n: i + 1 })}
                // text-[0px]: a picture still loading (or gone) must not
                // spill its alt text over the strip; the fill marks the slot.
                className="block h-14 w-14 overflow-hidden rounded-lg bg-zinc-100 object-cover text-[0px] ring-1 ring-black/[0.08]"
              />
              <span className="pointer-events-none absolute bottom-1 left-1 rounded bg-black/55 px-1 text-[10px] font-semibold leading-4 text-[#fff] tabular-nums">
                {i + 1}
              </span>
              <button
                type="button"
                onClick={() => removeImage(i)}
                disabled={disabled}
                aria-label={t("removeImage", { n: i + 1 })}
                className="absolute -right-1.5 -top-1.5 flex h-5 w-5 cursor-pointer items-center justify-center rounded-full bg-white text-zinc-600 shadow ring-1 ring-black/10 hover:text-zinc-900 disabled:opacity-50"
              >
                <X className="h-3 w-3" strokeWidth={2.5} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* With Cancel and Done beside them the row is too wide for a phone: the image tools sit above, the
          buttons below, right-aligned (canvas: wizard description, phone). From 640px up it is one row. */}
      <div className={`${actions ? "mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" : "mt-1 flex items-center justify-between gap-3"}`}>
        <div className={`flex min-w-0 items-center gap-2.5 ${actions ? "justify-between sm:justify-start" : ""}`}>
          {canImage && (
            <>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={disabled || uploading}
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-zinc-100 px-2.5 py-1 text-[12px] font-medium text-zinc-700 hover:bg-zinc-200 disabled:opacity-50 cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5" strokeWidth={2} />
                {uploading ? t("uploadingImage") : t("addImage")}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPTED_IMAGES}
                className="hidden"
                onChange={(e) => { addImage(e.target.files?.[0]); e.target.value = ""; }}
              />
            </>
          )}
          {actions && counter}
          {actions && status}
          {imageError && <p role="alert" className="min-w-0 truncate text-[11.5px] text-red-500">{imageError}</p>}
        </div>
        {actions ? (
          <div className="flex shrink-0 items-center justify-end gap-2">{actions}</div>
        ) : status ? (
          <div className="flex shrink-0 items-center gap-3">{status}{counter}</div>
        ) : (
          counter
        )}
      </div>

      {pendingImage && (
        <ImageCropModal
          file={pendingImage.file}
          onCancel={() => setPendingImage(null)}
          onApply={(cut) => {
            const { caret } = pendingImage;
            setPendingImage(null);
            void uploadImage(cut, caret);
          }}
        />
      )}
    </div>
  );
}
