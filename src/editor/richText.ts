/**
 * Mentions and images in a markdown description (T-321), as plain text.
 *
 * The description editor's value IS its markdown source, so both features are
 * text conventions rather than editor state:
 *
 *   - a mention is `@[Label](user:<id>)`, the format the feed already stores.
 *     It carries the immutable user id, so the link survives a handle change
 *     (links route by id, never by the handle snapshot), and a label that is
 *     only display text, snapshotted when the mention was written.
 *   - an image is ordinary markdown, `![](https://...)`, on its own line.
 *
 * Pure functions only, so the editor and its tests share one definition.
 */

/** One mention in stored text. Global: use with matchAll / replace. */
export const MENTION_PATTERN = /@\[([^\]\n]{1,80})\]\(user:([A-Za-z0-9_-]{1,64})\)/g;

/** One markdown image in stored text. Global: use with matchAll / replace. */
export const IMAGE_PATTERN = /!\[([^\]\n]*)\]\((https:\/\/[^\s)]+)\)/g;

export interface MentionPerson {
  id: string;
  name: string | null;
  usertag: string | null;
}

/**
 * The half-typed mention ending at the caret, if any: an `@` at the start of
 * the text or after whitespace / an opening bracket, then at least one
 * character that cannot end a word. Returns where the `@` sits, so the
 * completed token can replace exactly that span.
 *
 * Deliberately NOT a match for an email address ("ana@cobuntu.com"): the `@`
 * there follows a letter, not whitespace.
 */
export function mentionQueryAt(text: string, caret: number): { start: number; query: string } | null {
  const before = text.slice(0, caret);
  const m = before.match(/(^|[\s(])@([^\s@[\]()]{1,40})$/u);
  if (!m) return null;
  const query = m[2];
  return { start: caret - query.length - 1, query };
}

/** The label a mention of this person shows. Brackets and newlines cannot appear in it. */
export function mentionLabel(person: MentionPerson): string {
  return (person.name || person.usertag || "")
    .replace(/[[\]\n\r]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80) || "someone";
}

/** The stored token for a person. */
export function mentionToken(person: MentionPerson): string {
  return `@[${mentionLabel(person)}](user:${person.id})`;
}

/**
 * Replace the half-typed `@query` (from `start` to `caret`) with the person's
 * token plus a space, and say where the caret goes next.
 */
export function insertMention(
  text: string, start: number, caret: number, person: MentionPerson,
): { text: string; caret: number } {
  const token = `${mentionToken(person)} `;
  return { text: text.slice(0, start) + token + text.slice(caret), caret: start + token.length };
}

/**
 * Stored markdown → what the editor SHOWS: every mention token becomes plain
 * `@Label`, and the label → id pairs come back so the edit can be turned into
 * stored markdown again.
 *
 * The editor used to show the token itself, so tagging someone put
 * `(user:bb05b515-...)` in front of the host while they wrote. The id is
 * storage, not prose.
 */
export function mentionsToDisplay(markdown: string): { display: string; labels: Map<string, string> } {
  const labels = new Map<string, string>();
  const display = markdown.replace(MENTION_PATTERN, (_, label: string, id: string) => {
    labels.set(label, id);
    return `@${label}`;
  });
  return { display, labels };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * What the editor shows → stored markdown: every `@Label` whose label is a
 * known mention becomes its token again. Longest labels first, so "Ana Costa"
 * wins over "Ana". A label edited by even one character no longer matches, so
 * that mention simply turns back into plain text, which is what deleting into
 * it should do.
 *
 * `mentionsToDisplay(displayToMentions(d, labels).display)` is `d` itself, so a
 * controlled textarea keeps its caret across the round trip.
 */
export function displayToMentions(display: string, labels: Map<string, string>): string {
  const pattern = displayMentionPattern([...labels.keys()]);
  if (!pattern) return display;
  return display.replace(pattern, (_, lead: string, label: string) => `${lead}@[${label}](user:${labels.get(label)})`);
}

/**
 * Matches a shown `@Label` for any of `labels`: group 1 is the character
 * before the `@` (start of text, or anything that is not part of a word or an
 * email), group 2 the label. Null when there are no labels.
 */
export function displayMentionPattern(labels: string[]): RegExp | null {
  if (labels.length === 0) return null;
  const names = [...labels].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return new RegExp(`(^|[^\\p{L}\\p{N}_@])@(${names.join("|")})(?![\\p{L}\\p{N}_])`, "gu");
}

/**
 * Insert an image at the caret, on a line of its own (markdown renders an
 * image mid-sentence inline, which is never what a host adding a photo wants).
 */
export function insertImage(text: string, caret: number, url: string): { text: string; caret: number } {
  const before = text.slice(0, caret);
  const after = text.slice(caret);
  const lead = before.length === 0 || before.endsWith("\n") ? "" : "\n";
  const trail = after.startsWith("\n") ? "" : "\n";
  const block = `${lead}![](${url})${trail}`;
  return { text: before + block + after, caret: before.length + block.length };
}

/**
 * Stored markdown → what the editor SHOWS for images: each `![alt](url)`
 * becomes a short numbered placeholder, `[Image 1]`, `[Image 2]` (the word
 * comes from `label`, so it is translated). The long storage URL was the only
 * thing a host saw of a picture while writing.
 *
 * Numbers follow the order the images appear in, so they match the thumbnail
 * strip under the editor. `tokens` maps each placeholder back to its URL.
 */
export function imagesToDisplay(
  markdown: string,
  label: (n: number) => string,
): { display: string; tokens: Map<string, string>; urls: string[] } {
  const tokens = new Map<string, string>();
  const urls: string[] = [];
  const display = markdown.replace(IMAGE_PATTERN, (_m, _alt: string, url: string) => {
    urls.push(url);
    const token = `[${label(urls.length)}]`;
    tokens.set(token, url);
    return token;
  });
  return { display, tokens, urls };
}

/**
 * The reverse: every placeholder still in the shown text becomes its stored
 * image again. A placeholder edited by even one character no longer matches
 * and stays plain text, so the image is gone, which is what deleting into it
 * should do.
 */
export function displayToImages(display: string, tokens: Map<string, string>): string {
  if (tokens.size === 0) return display;
  const names = [...tokens.keys()].sort((a, b) => b.length - a.length).map(escapeRegExp);
  return display.replace(new RegExp(names.join("|"), "g"), (token) => `![](${tokens.get(token)})`);
}

/** The text without its `n`-th image (0-based) or the line break that held it. */
export function removeImageAt(markdown: string, index: number): string {
  let i = -1;
  return markdown.replace(/(^|\n)!\[[^\]\n]*\]\((https:\/\/[^\s)]+)\)(?=\n|$)\n?|!\[[^\]\n]*\]\((https:\/\/[^\s)]+)\)/g, (m, lead: string | undefined) => {
    i += 1;
    if (i !== index) return m;
    // A whole image line goes with its newline; keep the line break before it.
    return lead ?? "";
  });
}

/*
 * Descriptions written before the markdown editor were saved as HTML by the
 * old rich-text editor (`<p>Why&nbsp;&amp;&nbsp;How</p>`). The editor is a
 * plain textarea over markdown, so it showed those tags and entities as text.
 * Every description box goes through MarkdownEditor, so the conversion lives
 * here once: an HTML value is shown (and, once edited, saved) as markdown.
 * Regex-only on purpose: it runs during server rendering too, where there is
 * no DOM to parse with.
 */
const LEGACY_HTML_TAG = /<\/?(?:p|br|div|span|strong|b|em|i|u|s|strike|del|ul|ol|li|h[1-6]|a|img|blockquote|pre|code)\b[^>]*>/i;

/** True when a stored description is the old editor's HTML, not markdown. */
export function looksLikeLegacyHtml(text: string | null | undefined): boolean {
  return !!text && LEGACY_HTML_TAG.test(text);
}

function decodeEntities(s: string): string {
  return s
    // The old editor wrote spaces as &nbsp; and sometimes as the character itself.
    .replace(/&nbsp;|&#160;|&#xa0;|\u00a0/gi, " ")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    // Last, so "&amp;lt;" becomes the text "&lt;", not "<".
    .replace(/&amp;/gi, "&");
}

const attr = (tag: string, name: string): string | null => {
  const m = tag.match(new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i"));
  return m ? (m[2] ?? m[3] ?? "") : null;
};

/** The old editor's HTML as the markdown the editor writes today. */
export function legacyHtmlToMarkdown(html: string): string {
  let s = html.replace(/\r\n?/g, "\n").replace(/\n/g, " ");
  // Lists first, while each <li> still knows which list it is in.
  s = s.replace(/<(ol|ul)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, kind: string, inner: string) => {
    let n = 0;
    const items = inner.replace(/<li\b([^>]*)>([\s\S]*?)<\/li>/gi, (_m, attrs: string, body: string) => {
      // The old editor wrote bullets as <ol><li data-list="bullet">.
      const bullet = kind.toLowerCase() === "ul" || /data-list\s*=\s*["']bullet/i.test(attrs);
      n += 1;
      return `\n${bullet ? "-" : `${n}.`} ${body.trim()}`;
    });
    return `\n${items}\n\n`;
  });
  s = s
    .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, l: string, t: string) => `\n${"#".repeat(Number(l))} ${t.trim()}\n\n`)
    .replace(/<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>/gi, (_, t: string) => `\n> ${t.trim()}\n\n`)
    .replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (m, attrs: string, t: string) => {
      const href = attr(`<a ${attrs}>`, "href");
      return href ? `[${t}](${href})` : t;
    })
    .replace(/<img\b[^>]*>/gi, (tag) => {
      const src = attr(tag, "src");
      return src && /^https?:\/\//i.test(src) ? `![](${src})` : "";
    })
    .replace(/<(strong|b)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t: string, t: string) => (t.trim() ? `**${t}**` : t))
    .replace(/<(em|i)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t: string, t: string) => (t.trim() ? `*${t}*` : t))
    .replace(/<(s|strike|del)\b[^>]*>([\s\S]*?)<\/\1>/gi, (_, _t: string, t: string) => (t.trim() ? `~~${t}~~` : t))
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(p|div|pre)>/gi, "\n\n")
    .replace(/<[^>]+>/g, "");
  return decodeEntities(s)
    .split("\n")
    .map((l) => l.replace(/[ \t]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/** A stored description as markdown, whichever editor wrote it. */
export function toMarkdownSource(text: string | null | undefined): string {
  if (!text) return "";
  return looksLikeLegacyHtml(text) ? legacyHtmlToMarkdown(text) : text;
}

/**
 * For any PLAIN-TEXT rendering of a description (cards, search, link
 * previews, calendar files, the wizard's description row): a mention reads as
 * `@Label` and an image disappears. Without this a card printed the stored
 * `@[Ana Costa](user:u_ana-1)` and `![](https://storage...)` verbatim.
 */
export function richTextToPlain(text: string): string {
  return toMarkdownSource(text)
    .replace(IMAGE_PATTERN, " ")
    .replace(MENTION_PATTERN, (_, label: string) => `@${label}`);
}

/** Where a mention token links: the member page by immutable id. */
export function mentionHref(id: string): string {
  return `/members/${encodeURIComponent(id)}`;
}

/**
 * For a markdown renderer's URL transform: `user:<id>` (a mention) becomes the
 * member page, anything else is left to the renderer's own sanitiser. Without
 * this, a renderer that strips unknown protocols (react-markdown does) turns
 * every mention into a dead link.
 */
export function mentionUrlTransform(url: string): string | null {
  const m = /^user:([A-Za-z0-9_-]{1,64})$/.exec(url);
  return m ? mentionHref(m[1]) : null;
}
