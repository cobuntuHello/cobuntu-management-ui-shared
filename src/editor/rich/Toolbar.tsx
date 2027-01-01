"use client";

/**
 * The row of tools. Every one says what it is (no icon-only buttons): most of
 * the people writing here have never used an editor's toolbar.
 *
 * On a computer it sits over the text and wraps when a language needs more
 * room; on a phone it sits under it, near the thumb and the keyboard, as one
 * row to swipe.
 */
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Editor } from "@tiptap/react";
import { Bold, Check, ChevronDown, Heading, Image as ImageIcon, Italic, Link2, List, ListOrdered, Smile, type LucideIcon } from "lucide-react";
import { BRAND_INK, FAINT_INK, INK, LINE, SOFT_INK } from "./styles";

/** Keeps the caret where it is: a button must not take the focus from the text. */
const keepFocus = (e: React.MouseEvent) => e.preventDefault();

export interface ToolbarState {
  heading: boolean;
  bold: boolean;
  italic: boolean;
  bullets: boolean;
  numbers: boolean;
  link: boolean;
}

export type Panel = "list" | "link" | "emoji";

export interface ToolbarText {
  tools: string; heading: string; bold: string; italic: string; list: string; bulletedList: string; numberedList: string;
  link: string; emoji: string; addPhotos: string;
}

interface Props {
  editor: Editor;
  phone: boolean;
  state: ToolbarState;
  text: ToolbarText;
  panel: Panel | null;
  setPanel: (panel: Panel | null) => void;
  /** Run something on the text, with the caret where the person left it. */
  run: (step: (chain: ReturnType<Editor["chain"]>) => ReturnType<Editor["chain"]>) => void;
  /** Absent when photos cannot be added, or the wide box already offers it. */
  onAddPhotos?: () => void;
  /** The link form and the emoji panel, drawn under their button on a computer. */
  linkForm: ReactNode;
  emojiPanel: ReactNode;
}

const WIDTHS: Record<Panel, number> = { list: 190, link: 372, emoji: 344 };

export function Toolbar({ phone, state, text, panel, setPanel, run, onAddPhotos, linkForm, emojiPanel }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const [left, setLeft] = useState(0);

  // A press anywhere else closes what is open. A press on the text also moves the caret there, as it should.
  useEffect(() => {
    if (!panel || (phone && panel === "link")) return;
    const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setPanel(null); };
    document.addEventListener("pointerdown", close, true);
    return () => document.removeEventListener("pointerdown", close, true);
  }, [panel, phone, setPanel]);

  // Under its button, and never past the edge of the field. It can also be opened from the keyboard.
  useLayoutEffect(() => {
    const button = panel && root.current?.querySelector(`[data-opens="${panel}"]`);
    if (!button) return;
    const box = root.current!.getBoundingClientRect();
    setLeft(Math.max(8, Math.min(button.getBoundingClientRect().left - box.left, box.width - WIDTHS[panel] - 8)));
  }, [panel]);

  const toggle = (which: Panel) => () => setPanel(panel === which ? null : which);

  const tool = (Icon: LucideIcon, label: string, on: boolean, onClick: () => void, opens?: Panel) => (
    <button
      type="button"
      aria-pressed={opens ? undefined : on}
      aria-expanded={opens ? panel === opens : undefined}
      data-opens={opens}
      onMouseDown={keepFocus}
      onClick={onClick}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-[9px] text-[13px] font-medium leading-none ${phone ? "h-11 px-[11px]" : "h-9 px-2.5"} ${on || (opens && panel === opens) ? "bg-[color:var(--mg-track,#E9E9EC)]" : "hover:bg-[color:var(--mg-well-flat,#F4F4F5)]"}`}
      style={{ color: INK }}
    >
      <Icon className="h-4 w-4" style={{ color: on ? INK : SOFT_INK }} aria-hidden />
      {label}
      {opens === "list" && <ChevronDown className="h-[13px] w-[13px]" style={{ color: FAINT_INK }} aria-hidden />}
    </button>
  );

  const photos = onAddPhotos && (
    <button
      type="button"
      onMouseDown={keepFocus}
      onClick={onAddPhotos}
      className={`inline-flex shrink-0 cursor-pointer items-center gap-[7px] whitespace-nowrap rounded-[10px] border-[1.5px] bg-[color:var(--mg-paper,#fff)] text-[13px] font-semibold leading-none hover:bg-[color:var(--mg-well-flat,#FAFAFA)] ${phone ? "mr-1 h-11 px-3.5" : "ml-auto h-9 px-[13px]"}`}
      style={{ borderColor: BRAND_INK, color: BRAND_INK }}
    >
      <ImageIcon className="h-[17px] w-[17px]" aria-hidden />
      {text.addPhotos}
    </button>
  );

  const list = state.bullets || state.numbers;
  const tools = (
    <>
      {tool(Heading, text.heading, state.heading, () => run((c) => c.toggleHeading({ level: 2 })))}
      {tool(Bold, text.bold, state.bold, () => run((c) => c.toggleBold()))}
      {tool(Italic, text.italic, state.italic, () => run((c) => c.toggleItalic()))}
      {tool(List, text.list, list, toggle("list"), "list")}
      {tool(Link2, text.link, state.link, toggle("link"), "link")}
      {!phone && emojiPanel !== null && tool(Smile, text.emoji, false, toggle("emoji"), "emoji")}
    </>
  );

  const option = (Icon: LucideIcon, label: string, on: boolean, onClick: () => void) => (
    <button
      type="button"
      role="menuitemradio"
      aria-checked={on}
      onMouseDown={keepFocus}
      onClick={() => { onClick(); setPanel(null); }}
      className={`flex w-full cursor-pointer items-center gap-2.5 whitespace-nowrap rounded-lg px-2.5 text-left text-[13px] font-medium hover:bg-[color:var(--mg-well-flat,#F4F4F5)] ${phone ? "h-11" : "h-9"}`}
      style={{ color: INK }}
    >
      <Icon className="h-4 w-4 shrink-0" style={{ color: SOFT_INK }} aria-hidden />
      <span className="flex-1">{label}</span>
      {on && <Check className="h-4 w-4 shrink-0" aria-hidden />}
    </button>
  );

  const popover = "absolute z-20 rounded-[14px] border bg-[color:var(--mg-paper,#fff)] shadow-[0_12px_36px_rgba(0,0,0,0.18)]";
  const place = (which: Panel): React.CSSProperties => ({
    left, width: WIDTHS[which], maxWidth: "calc(100% - 16px)", borderColor: LINE,
    ...(phone ? { bottom: "calc(100% + 6px)" } : { top: "calc(100% - 1px)" }),
  });

  return (
    <div ref={root} className="relative shrink-0" data-editor-tools="">
      {phone ? (
        <div className="relative overflow-hidden rounded-b-[inherit] bg-[color:var(--mg-paper,#fff)]" style={{ borderTop: `1px solid ${LINE}` }}>
          <div role="toolbar" aria-label={text.tools} data-sheet-drag="off" className="cobuntu-tools flex items-center gap-0.5 overflow-x-auto overscroll-x-contain py-1.5 pl-1.5 pr-9">
            {photos}{tools}
          </div>
          <span aria-hidden className="pointer-events-none absolute inset-y-0 right-0 w-9 bg-gradient-to-r from-transparent to-[color:var(--mg-paper,#fff)]" />
        </div>
      ) : (
        <div role="toolbar" aria-label={text.tools} className="flex flex-wrap items-center gap-0.5 rounded-t-[11px] bg-[color:var(--mg-paper,#fff)] px-2 py-[7px]" style={{ borderBottom: `1px solid ${LINE}` }}>
          {tools}{photos}
        </div>
      )}
      {panel === "list" && (
        <div role="menu" aria-label={text.list} className={`${popover} p-1.5`} style={place("list")}>
          {option(List, text.bulletedList, state.bullets, () => run((c) => c.toggleBulletList()))}
          {option(ListOrdered, text.numberedList, state.numbers, () => run((c) => c.toggleOrderedList()))}
        </div>
      )}
      {panel === "link" && !phone && <div className={`${popover} p-3.5`} style={place("link")}>{linkForm}</div>}
      {panel === "emoji" && !phone && <div className={`${popover} p-3.5`} style={place("emoji")}>{emojiPanel}</div>}
    </div>
  );
}
