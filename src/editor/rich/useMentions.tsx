"use client";

/**
 * The list of people under a half-typed `@name`.
 *
 * It opens at the caret, over the text: the field can be long now, and a list
 * under it would be off the screen.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from "react";
import type { Editor } from "@tiptap/react";
import type { PersonSearchResult } from "../../lib/searchPeople";
import { mentionLabel, mentionQueryAt } from "../richText";
import { visibleBottom } from "./hooks";
import { FAINT_INK, INK, LINE, MUTED_INK } from "./styles";

const SEARCH_DEBOUNCE_MS = 180;
const WIDTH = 300;

interface Query { from: number; to: number; query: string }

/** The `@name` the caret is at the end of. */
function queryAt(editor: Editor): Query | null {
  const { selection } = editor.state;
  const { $from, empty } = selection;
  if (!empty || !$from.parent.isTextblock || $from.parent.type.spec.code) return null;
  // One character for anything that is not text, so places in it are places in the document.
  const before = $from.parent.textBetween(0, $from.parentOffset, undefined, "\ufffc");
  const at = mentionQueryAt(before, before.length);
  return at ? { from: $from.start() + at.start, to: $from.pos, query: at.query } : null;
}

export function useMentions({ editor, search, frame, bottomGap, text }: {
  editor: Editor | null;
  search?: (query: string, signal: AbortSignal) => Promise<PersonSearchResult[]>;
  frame: RefObject<HTMLElement | null>;
  /** Room taken at the bottom of the screen, by the tools over a phone's keyboard. */
  bottomGap: number;
  text: { label: string; none: string };
}) {
  const [at, setAt] = useState<Query | null>(null);
  const [people, setPeople] = useState<PersonSearchResult[]>([]);
  const [active, setActive] = useState(0);
  const [searched, setSearched] = useState(false);
  const [place, setPlace] = useState<{ left: number; top?: number; bottom?: number } | null>(null);
  /** Where Escape was pressed: that `@` stays plain text until another is typed. */
  const dismissed = useRef<number | null>(null);
  const list = useRef<HTMLUListElement>(null);

  const read = useCallback(() => {
    if (!editor || !search) return;
    const now = editor.isFocused ? queryAt(editor) : null;
    if (!now) dismissed.current = null;
    const next = now && now.from !== dismissed.current ? now : null;
    setAt((prev) => (prev?.from === next?.from && prev?.to === next?.to && prev?.query === next?.query ? prev : next));
  }, [editor, search]);

  useEffect(() => {
    if (!editor) return;
    const close = () => setAt(null);
    editor.on("transaction", read);
    editor.on("focus", read);
    editor.on("blur", close);
    return () => { editor.off("transaction", read); editor.off("focus", read); editor.off("blur", close); };
  }, [editor, read]);

  const query = at && at.query.length >= 2 ? at.query : null;
  useEffect(() => {
    if (!query || !search) { setPeople([]); setSearched(false); return; }
    const stop = new AbortController();
    const timer = setTimeout(() => {
      search(query, stop.signal).then(
        (rows) => { if (!stop.signal.aborted) { setPeople(rows.slice(0, 6)); setActive(0); setSearched(true); } },
        () => { if (!stop.signal.aborted) { setPeople([]); setSearched(true); } },
      );
    }, SEARCH_DEBOUNCE_MS);
    return () => { clearTimeout(timer); stop.abort(); };
  }, [query, search]);

  const open = !!query && (people.length > 0 || searched);

  const pick = useCallback((person: PersonSearchResult) => {
    if (!editor || !at) return;
    editor.chain().focus().insertContentAt({ from: at.from, to: at.to }, [
      { type: "mention", attrs: { id: person.id, label: mentionLabel(person) } },
      { type: "text", text: " " },
    ]).run();
    setAt(null);
  }, [editor, at]);

  const onKeyDown = (e: KeyboardEvent): boolean => {
    if (!open || !at) return false;
    if (e.key === "Escape") { dismissed.current = at.from; setAt(null); return true; }
    if (!people.length) return false;
    if (e.key === "ArrowDown") { setActive((i) => (i + 1) % people.length); return true; }
    if (e.key === "ArrowUp") { setActive((i) => (i - 1 + people.length) % people.length); return true; }
    if (e.key === "Enter" || e.key === "Tab") { pick(people[active]); return true; }
    return false;
  };

  // Under the line being written, or over it when the bottom of the screen (or the keyboard) is too near.
  const from = at?.from;
  useLayoutEffect(() => {
    const box = frame.current;
    if (!open || !editor || !box || from === undefined) { setPlace(null); return; }
    const put = () => {
      let caret: { left: number; top: number; bottom: number };
      try { caret = editor.view.coordsAtPos(from); } catch { return; }
      const edge = box.getBoundingClientRect();
      const left = Math.max(8, Math.min(caret.left - edge.left, edge.width - Math.min(WIDTH, edge.width - 16) - 8));
      const height = list.current?.offsetHeight ?? 0;
      const fits = caret.bottom + 6 + height <= visibleBottom() - bottomGap - 8 || caret.top - 6 - height < 0;
      setPlace(fits ? { left, top: caret.bottom - edge.top + 6 } : { left, bottom: edge.bottom - caret.top + 6 });
    };
    put();
    window.addEventListener("scroll", put, true);
    window.addEventListener("resize", put);
    return () => { window.removeEventListener("scroll", put, true); window.removeEventListener("resize", put); };
  }, [open, editor, from, frame, people.length, bottomGap]);

  const element = open ? (
    <ul
      ref={list}
      role="listbox"
      aria-label={text.label}
      className="absolute z-30 overflow-hidden rounded-xl border bg-[color:var(--mg-paper,#fff)] py-1 shadow-[0_12px_36px_rgba(0,0,0,0.18)]"
      style={{ borderColor: LINE, width: WIDTH, maxWidth: "calc(100% - 16px)", visibility: place ? undefined : "hidden", ...place }}
    >
      {people.length === 0 ? (
        <li className="px-3 py-2 text-[13px]" style={{ color: MUTED_INK }}>{text.none}</li>
      ) : people.map((p, i) => (
        <li key={p.id} role="option" aria-selected={i === active}>
          <button
            type="button"
            tabIndex={-1}
            // On press, not on click: a click takes the focus first, and that closes the list.
            onMouseDown={(e) => { e.preventDefault(); pick(p); }}
            onMouseEnter={() => setActive(i)}
            className={`flex min-h-11 w-full cursor-pointer items-center gap-2.5 px-3 text-left text-[13.5px] sm:min-h-9 ${i === active ? "bg-[color:var(--mg-well-flat,#F4F4F5)]" : ""}`}
          >
            {p.profileImage
              ? <img src={p.profileImage} alt="" className="h-6 w-6 shrink-0 rounded-full object-cover" />
              : <span className="h-6 w-6 shrink-0 rounded-full bg-[color:var(--mg-track,#E4E4E7)]" />}
            <span className="min-w-0 truncate" style={{ color: INK }}>{p.name || p.usertag}</span>
            {p.usertag && <span className="min-w-0 truncate" style={{ color: FAINT_INK }}>@{p.usertag}</span>}
          </button>
        </li>
      ))}
    </ul>
  ) : null;

  return { element, onKeyDown, open };
}
