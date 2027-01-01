/**
 * The emojis on offer, with names and search words in the reader's language.
 * Each language is its own small file, fetched when the panel first opens.
 */
import { EMOJI_GROUPS, type EmojiGroup } from "./list";

export { EMOJI_GROUPS, type EmojiGroup };

export interface Emoji {
  emoji: string;
  name: string;
  /** Name and words, without accents or capitals, each word after a space. */
  search: string;
}

const NAMES: Record<string, () => Promise<{ default: string }>> = {
  ca: () => import("./ca"), cs: () => import("./cs"), da: () => import("./da"), de: () => import("./de"),
  el: () => import("./el"), en: () => import("./en"), es: () => import("./es"), fi: () => import("./fi"),
  fr: () => import("./fr"), hu: () => import("./hu"), it: () => import("./it"), ja: () => import("./ja"),
  ko: () => import("./ko"), nl: () => import("./nl"), no: () => import("./no"), pl: () => import("./pl"),
  pt: () => import("./pt"), "pt-BR": () => import("./pt-BR"), ro: () => import("./ro"), ru: () => import("./ru"),
  sv: () => import("./sv"), tr: () => import("./tr"), uk: () => import("./uk"), zh: () => import("./zh"),
};

/** "pt-BR" has its own file, "pt-PT" is `pt`, Norwegian is "nb" to Intl and `no` here. */
const fileFor = (locale: string) => {
  const language = locale.split("-")[0].replace(/^n[bn]$/, "no");
  return NAMES[locale] ?? NAMES[language] ?? NAMES.en;
};

const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const REGIONAL_A = 0x1f1e6;
/** "PT" for a flag, null for everything else. Intl knows every country's name, so flags need no data. */
const countryOf = (emoji: string): string | null => {
  const points = Array.from(emoji, (c) => c.codePointAt(0)! - REGIONAL_A);
  return points.length === 2 && points.every((p) => p >= 0 && p < 26)
    ? String.fromCharCode(65 + points[0], 65 + points[1]) : null;
};

const loaded = new Map<string, Promise<Map<string, Emoji>>>();

export function loadEmojiNames(locale: string): Promise<Map<string, Emoji>> {
  let names = loaded.get(locale);
  if (!names) {
    names = fileFor(locale)().then(({ default: text }) => {
      const lines = text.split("\n");
      let countries: Intl.DisplayNames | null = null;
      try { countries = new Intl.DisplayNames([locale, "en"], { type: "region" }); } catch { /* the code is shown */ }
      const out = new Map<string, Emoji>();
      let line = 0;
      for (const list of Object.values(EMOJI_GROUPS)) {
        for (const emoji of list.split(" ")) {
          const country = countryOf(emoji);
          const [name, words = ""] = country ? [countries?.of(country) ?? country, country] : (lines[line++] ?? "").split("|");
          out.set(emoji, { emoji, name, search: ` ${plain(`${name} ${words}`).replace(/[\s,]+/g, " ")}` });
        }
      }
      return out;
    });
    // A dropped connection must not leave the search broken for good.
    names.catch(() => loaded.delete(locale));
    loaded.set(locale, names);
  }
  return names;
}

/** Every word typed must start a word; Chinese, Japanese and Korean have no spaces, so there it may sit anywhere. */
export function searchEmojis(names: Map<string, Emoji>, query: string): string[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const anywhere = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u1100-\u11ff]/.test(query);
  const found = [...names.values()].filter((e) => words.every((w) => e.search.includes(anywhere ? w : ` ${w}`)));
  const first = ` ${words[0]}`;
  return [...found.filter((e) => e.search.startsWith(first)), ...found.filter((e) => !e.search.startsWith(first))].map((e) => e.emoji);
}

const RECENT = "cobuntu.recentEmojis";
const RECENT_MAX = 16;

export function recentEmojis(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
    return Array.isArray(list) ? list.filter((e): e is string => typeof e === "string").slice(0, RECENT_MAX) : [];
  } catch { return []; }
}

export function rememberEmoji(emoji: string): void {
  try { localStorage.setItem(RECENT, JSON.stringify([emoji, ...recentEmojis().filter((e) => e !== emoji)].slice(0, RECENT_MAX))); } catch { /* private window */ }
}
