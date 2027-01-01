"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { Editor } from "@tiptap/react";
import { MODAL_BUTTON_PRIMARY, MODAL_BUTTON_PRIMARY_STYLE, MODAL_BUTTON_SECONDARY } from "../../ui/ModalShell";
import { isSafeHref } from "./schema";
import { INK, LINE } from "./styles";

export interface LinkText { text: string; address: string; add: string; save: string; remove: string; cancel: string; bad: string }

/** What the link tool acts on: the link the caret is in, the words selected, or nothing yet. */
export interface LinkTarget { from: number; to: number; text: string; href: string; editing: boolean }

export function linkTarget(editor: Editor): LinkTarget {
  const editing = editor.isActive("link");
  if (editing) editor.commands.extendMarkRange("link");
  const { from, to } = editor.state.selection;
  const text = editor.state.doc.textBetween(from, to, " ", (n) => (n.type.name === "mention" ? `@${n.attrs.label}` : ""));
  const href = editing ? String(editor.getAttributes("link").href ?? "") : "";
  return { from, to, text, href: href || (/^https?:\/\/\S+$/i.test(text) ? text : ""), editing };
}

/** "cobuntu.com" and "ana@cobuntu.com" are what people type; null when it is neither that nor a full address. */
export function fullAddress(typed: string): string | null {
  const href = typed.trim();
  if (!href || /\s/.test(href)) return null;
  if (isSafeHref(href)) return /^(https?:\/\/|mailto:)[^/]/i.test(href) ? href : null;
  if (/^[^@/:]+@[^@/:]+\.[^@/:.]+$/.test(href)) return `mailto:${href}`;
  return /^[\w-]+(\.[\w-]+)+([/?#:]\S*)?$/u.test(href) || /^[\p{L}\p{N}-]+(\.[\p{L}\p{N}-]+)+([/?#:]\S*)?$/u.test(href) ? `https://${href}` : null;
}

export function applyLink(editor: Editor, target: LinkTarget, text: string, href: string): void {
  const words = text.trim() || href.replace(/^mailto:/i, "");
  editor.view.focus();
  // Unchanged words keep their own formatting; new ones are written in their place.
  if (target.to > target.from && words === target.text.trim()) {
    editor.chain().setTextSelection(target).setLink({ href }).setTextSelection(target.to).run();
    return;
  }
  const { schema, doc } = editor.state;
  const link = schema.marks.link.create({ href });
  const marks = doc.resolve(target.from).marks().filter((m) => m.type.name !== "link");
  editor.chain().command(({ tr }) => {
    tr.replaceWith(target.from, target.to, schema.text(words, link.addToSet(marks)));
    // What is typed next is not part of the link.
    tr.removeStoredMark(schema.marks.link);
    return true;
  }).run();
}

export function removeLink(editor: Editor, target: LinkTarget): void {
  editor.view.focus();
  editor.chain().setTextSelection(target).unsetLink().setTextSelection(target.to).run();
}

interface Props {
  phone: boolean;
  target: LinkTarget;
  text: LinkText;
  onSubmit: (text: string, href: string) => void;
  onRemove: () => void;
  onCancel: () => void;
  /**
   * Given when the window's own footer holds the buttons (phones): it is handed
   * what "Add link" does, and the form shows none itself.
   */
  submitRef?: React.RefObject<(() => void) | null>;
}

/** Two fields and one button, under the Link tool on a computer and in place of the tools on a phone. */
export function LinkForm({ phone, target, text, onSubmit, onRemove, onCancel, submitRef }: Props) {
  const bare = !!submitRef;
  const [words, setWords] = useState(target.text);
  const [href, setHref] = useState(target.href);
  const [bad, setBad] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  const second = useRef<HTMLInputElement>(null);
  const id = useId();

  // The words are usually selected already, so the address is what is left to give.
  useEffect(() => { (target.text ? second : first).current?.focus({ preventScroll: true }); }, [target]);

  const submit = () => {
    const full = fullAddress(href);
    if (!full) { setBad(true); second.current?.focus(); return; }
    onSubmit(words, full);
  };
  useEffect(() => {
    if (!submitRef) return;
    submitRef.current = submit;
    return () => { submitRef.current = null; };
  });

  const field = (label: string, value: string, set: (v: string) => void, ref: React.RefObject<HTMLInputElement | null>, address: boolean) => (
    <div className="min-w-0 flex-1">
      <label htmlFor={`${id}-${address}`} className="mb-1.5 block text-[13px] font-semibold leading-[18px]" style={{ color: INK }}>{label}</label>
      <input
        id={`${id}-${address}`}
        ref={ref}
        value={value}
        onChange={(e) => { set(e.target.value); setBad(false); }}
        type="text"
        inputMode={address ? "url" : undefined}
        autoCapitalize={address ? "none" : undefined}
        autoCorrect={address ? "off" : undefined}
        spellCheck={!address}
        autoComplete="off"
        placeholder={address ? "https://" : undefined}
        aria-invalid={address && bad ? true : undefined}
        aria-describedby={address && bad ? `${id}-bad` : undefined}
        className="block h-11 w-full rounded-[10px] border border-[color:var(--mg-track,#D4D4D8)] bg-[color:var(--mg-paper,#fff)] px-3 text-[16px] outline-none placeholder:text-[color:var(--mg-ink3,#A1A1AA)] focus:border-[1.5px] focus:border-[color:var(--mg-ink,#18181B)] sm:text-[14px]"
        style={{ color: INK }}
      />
    </div>
  );

  const quiet = `${MODAL_BUTTON_SECONDARY} whitespace-nowrap`;
  return (
    // Not a <form>: the editor often sits inside the wizard's own, and a form cannot hold another.
    <div
      role="group"
      aria-label={target.editing ? text.save : text.add}
      className={phone ? "flex flex-col gap-3 bg-[color:var(--mg-paper,#fff)] p-3" : "flex flex-col gap-3"}
      style={phone ? { borderTop: `1px solid ${LINE}` } : undefined}
      onKeyDown={(e) => {
        // Closes this, not the window around it.
        if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onCancel(); }
        if (e.key === "Enter" && e.target instanceof HTMLInputElement) { e.preventDefault(); e.stopPropagation(); submit(); }
      }}
    >
      <div className={phone ? "flex gap-2.5" : "flex flex-col gap-3"}>
        {field(text.text, words, setWords, first, false)}
        {field(text.address, href, setHref, second, true)}
      </div>
      {bad && <p id={`${id}-bad`} role="alert" className="text-[12.5px] leading-[18px] text-red-600">{text.bad}</p>}
      {(!bare || target.editing) && (
        <div className="flex flex-wrap items-center justify-end gap-2 pt-0.5">
          {target.editing && (
            <button type="button" onClick={onRemove} className={`${quiet} mr-auto bg-[color:var(--mg-well-flat,#F1F1F2)]`} style={{ color: INK }}>{text.remove}</button>
          )}
          {phone && !bare && <button type="button" onClick={onCancel} className={`${quiet} bg-[color:var(--mg-well-flat,#F1F1F2)]`} style={{ color: INK }}>{text.cancel}</button>}
          {!bare && (
            <button type="button" onClick={submit} className={`${MODAL_BUTTON_PRIMARY} whitespace-nowrap`} style={{ ...MODAL_BUTTON_PRIMARY_STYLE, color: "var(--brand-contrast, #fff)" }}>
              {target.editing ? text.save : text.add}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
