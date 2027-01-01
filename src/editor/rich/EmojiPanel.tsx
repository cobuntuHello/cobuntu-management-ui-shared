"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search } from "lucide-react";
import { EMOJI_GROUPS, loadEmojiNames, recentEmojis, rememberEmoji, searchEmojis, type Emoji, type EmojiGroup } from "./emoji";
import { FAINT_INK, INK, MUTED_INK } from "./styles";

export interface EmojiText { search: string; recent: string; none: string; groups: Record<EmojiGroup, string> }

const COLUMNS = 8;

/** Computers only: a phone's keyboard already has one. */
export function EmojiPanel({ locale, text, onPick, onClose }: { locale: string; text: EmojiText; onPick: (emoji: string) => void; onClose: () => void }) {
  const [names, setNames] = useState<Map<string, Emoji> | null>(null);
  const [query, setQuery] = useState("");
  const [recent] = useState(recentEmojis);
  const root = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);

  useEffect(() => { input.current?.focus({ preventScroll: true }); }, []);
  useEffect(() => {
    let here = true;
    // Without the names the emojis are still there to pick, only not to search.
    loadEmojiNames(locale).then((n) => { if (here) setNames(n); }, () => {});
    return () => { here = false; };
  }, [locale]);

  const found = useMemo(() => (names && query.trim() ? searchEmojis(names, query) : null), [names, query]);
  const pick = (emoji: string) => { rememberEmoji(emoji); onPick(emoji); };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onClose(); return; }
    if (e.key === "Enter" && e.target === input.current) { e.preventDefault(); if (found?.length) pick(found[0]); return; }
    const step = { ArrowDown: COLUMNS, ArrowUp: -COLUMNS, ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const all = Array.from(root.current!.querySelectorAll<HTMLButtonElement>("button[data-emoji]"));
    const at = all.indexOf(document.activeElement as HTMLButtonElement);
    // From the search box only Down goes to the emojis; the other arrows move in what was typed.
    if (at < 0 && e.key !== "ArrowDown") return;
    e.preventDefault();
    const to = at < 0 ? 0 : at + step;
    if (to < 0) input.current?.focus();
    else all[Math.min(to, all.length - 1)]?.focus();
  };

  const grid = (emojis: readonly string[]) => (
    <div className="grid grid-cols-8">
      {emojis.map((emoji) => {
        const name = names?.get(emoji)?.name;
        return (
          <button key={emoji} type="button" data-emoji="" tabIndex={-1} aria-label={name ?? emoji} title={name} onClick={() => pick(emoji)}
            className="grid h-[38px] cursor-pointer place-items-center rounded-lg text-[22px] leading-none hover:bg-[color:var(--mg-well-flat,#F4F4F5)] focus:bg-[color:var(--mg-track,#E9E9EC)] focus:outline-none">
            {emoji}
          </button>
        );
      })}
    </div>
  );
  const section = (key: string, label: string, emojis: readonly string[]) => (
    // Drawn as it is scrolled to: there are more than a thousand.
    <section key={key} aria-label={label} style={{ contentVisibility: "auto", containIntrinsicSize: `auto ${28 + Math.ceil(emojis.length / COLUMNS) * 38}px` }}>
      <h3 className="mx-0.5 mb-1.5 mt-3 text-[12px] font-medium leading-4" style={{ color: MUTED_INK }}>{label}</h3>
      {grid(emojis)}
    </section>
  );

  return (
    <div ref={root} onKeyDown={onKeyDown}>
      <label className="flex h-10 items-center gap-2 rounded-[10px] border border-[color:var(--mg-track,#D4D4D8)] px-3 focus-within:border-[color:var(--mg-ink,#18181B)]">
        <Search className="h-4 w-4 shrink-0" style={{ color: FAINT_INK }} aria-hidden />
        <input ref={input} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={text.search} aria-label={text.search}
          autoComplete="off" spellCheck={false}
          className="min-w-0 flex-1 border-0 bg-transparent p-0 text-[14px] outline-none placeholder:text-[color:var(--mg-ink3,#A1A1AA)]" style={{ color: INK }} />
      </label>
      <div className="-mx-1.5 max-h-[264px] overflow-y-auto overscroll-contain px-1.5">
        {found ? (
          found.length ? <div className="pt-2">{grid(found.slice(0, 160))}</div>
            : <p className="py-6 text-center text-[13px]" style={{ color: MUTED_INK }}>{text.none}</p>
        ) : (
          <>
            {recent.length > 0 && section("recent", text.recent, recent)}
            {(Object.keys(EMOJI_GROUPS) as EmojiGroup[]).map((g) => section(g, text.groups[g], EMOJI_GROUPS[g].split(" ")))}
          </>
        )}
      </div>
    </div>
  );
}
