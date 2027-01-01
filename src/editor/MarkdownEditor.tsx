"use client";

import { useEffect, useRef, useSyncExternalStore, type ComponentType, type ReactNode } from "react";
import { useSharedT } from "../i18n";
import { EditorFooter } from "./EditorFooter";
import { richTextToPlain, toMarkdownSource } from "./richText";

export interface MarkdownEditorProps {
  /** Markdown. It is changed only by an edit, never by being opened. */
  value: string;
  onChange: (next: string) => void;
  /** The hint in an empty field. Where people can be mentioned the editor's own is shown instead, which says so. */
  placeholder?: string;
  disabled?: boolean;
  /** Lines of room an empty field has, up to 6. The field then grows with the text. */
  minRows?: number;
  autoFocus?: boolean;
  /**
   * Cap on the description's length as the writer SEES it (a mention counts as
   * its `@Name`, a photo as one, never the stored id or address), shown as an
   * "n / max" counter. Defaults to 2000 for events, products and courses
   * alike, for every seller (a longer description is not a paid perk). Text
   * already over the cap can still be edited, but only to shrink.
   */
  maxLength?: number;
  /** Offer @mentions when the host provides people search. Default on. */
  mentions?: boolean;
  /** Offer photos when the host provides an uploader. Default on. */
  images?: boolean;
  /**
   * Fill the parent's height, scrolling inside, instead of growing with the
   * text: for an editor that IS the whole window (DescriptionDialog). The
   * parent must give it a definite height (a flex child with min-h-0 is enough).
   */
  fill?: boolean;
  /** Buttons for the right end of the row under the text (Cancel / Done). */
  actions?: ReactNode;
  /** A small status beside the counter, e.g. <AutosaveStatus> on an editor that saves itself. */
  status?: ReactNode;
  /** The person left the field and its tools. An autosaving host saves right away on it. */
  onBlur?: () => void;
  /**
   * Told when a photo is being stored (true) and when that ends (false), so a
   * host can hold its Done button until it is in. The dialog uses it.
   */
  onBusyChange?: (busy: boolean) => void;
}

/*
 * The one description editor, for events, products and courses, in the wizards
 * and on the manage pages of both apps (T-321).
 *
 * What is written looks as it will be read, and what is stored is markdown.
 * This file is only the door: the editor itself is big, and this package is
 * imported by public pages where nobody writes anything, so it is fetched when
 * the first one is about to be shown.
 */
let Rich: ComponentType<MarkdownEditorProps> | null = null;
let failed = false;
let loading: Promise<void> | null = null;
const waiting = new Set<() => void>();

/** Fetch the editor ahead of time, so a window that will hold one opens ready. */
export function preloadDescriptionEditor(): Promise<void> {
  loading ??= import("./rich/RichEditor").then(
    (m) => { Rich = m.RichEditor; failed = false; },
    // Offline, or a new version replaced the files while the page was open. The next one to open tries again.
    () => { failed = true; loading = null; },
  ).then(() => waiting.forEach((tell) => tell()));
  return loading;
}

const subscribe = (tell: () => void) => { waiting.add(tell); return () => { waiting.delete(tell); }; };
const read = () => (Rich ? "ready" : failed ? "failed" : "loading");

export function MarkdownEditor(props: MarkdownEditorProps) {
  const state = useSyncExternalStore(subscribe, read, () => "loading" as const);
  useEffect(() => { void preloadDescriptionEditor(); }, []);
  if (state === "ready" && Rich) return <Rich {...props} />;
  return <PlainEditor {...props} loading={state === "loading"} />;
}

/**
 * Until the editor is there: the text, as tall as it will be. If it cannot be
 * fetched at all: the markdown itself, so nobody is ever kept from writing.
 */
function PlainEditor({ value, onChange, placeholder, disabled, minRows = 6, maxLength = 2000, fill, actions, status, onBlur, loading }: MarkdownEditorProps & { loading: boolean }) {
  const t = useSharedT("shared.managementUi.markdownEditor");
  const box = useRef<HTMLTextAreaElement>(null);
  const text = toMarkdownSource(value);
  const minHeight = Math.min(minRows, 6) * 24 + 36;

  useEffect(() => {
    if (loading || fill || !box.current) return;
    box.current.style.height = "auto";
    box.current.style.height = `${box.current.scrollHeight}px`;
  }, [text, loading, fill]);

  const field = "w-full whitespace-pre-wrap rounded-xl border-0 bg-transparent p-3.5 text-[15px] leading-6 text-[color:var(--mg-ink,#27272A)] outline-none [overflow-wrap:anywhere] sm:px-5 sm:py-[18px]";
  return (
    <div className={fill ? "flex h-full min-h-0 flex-1 flex-col gap-4" : undefined}>
      <div data-editor-frame="" className={`relative flex flex-col overflow-hidden rounded-xl border border-[color:var(--mg-line,#E4E4E7)] bg-[color:var(--mg-paper,#fff)] ${fill ? "min-h-[120px] flex-1" : ""}`} aria-busy={loading || undefined}>
        {loading ? (
          <div className={`${field} ${fill ? "min-h-0 flex-1 overflow-hidden" : "mx-auto max-w-[720px]"}`} style={{ minHeight }}>{richTextToPlain(text)}</div>
        ) : (
          <textarea
            ref={box}
            aria-label={t("description")}
            value={text}
            onChange={(e) => { if (e.target.value.length <= maxLength || e.target.value.length < text.length) onChange(e.target.value); }}
            onBlur={() => onBlur?.()}
            placeholder={placeholder || t("startWriting")}
            disabled={disabled}
            className={`${field} resize-none placeholder:text-[color:var(--mg-ink3,#A1A1AA)] ${fill ? "min-h-0 flex-1" : ""}`}
            style={{ minHeight }}
          />
        )}
      </div>
      <EditorFooter length={text.length} maxLength={maxLength} status={status} actions={actions} inWindow={!!fill} />
    </div>
  );
}
