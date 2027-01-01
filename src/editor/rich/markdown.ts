/**
 * Markdown in, editor document out, and back.
 *
 * What is stored never changed: a description is markdown, with the two text
 * conventions of ../richText.ts (`@[Label](user:<id>)` and `![](https://...)`).
 * The editor shows it as it will look, so something has to translate both ways,
 * and that translation is where a visual editor usually damages text: it opens
 * a description, understands most of it, and writes its own version back.
 *
 * Three things keep that from happening here.
 *
 *  1. The parser is the one the published page uses (micromark with GFM, under
 *     react-markdown), so the editor and the page never disagree about what a
 *     line means.
 *  2. Whatever the person did not touch is written back from the ORIGINAL text,
 *     character for character: `parseMarkdown` remembers the source of every
 *     line and block, keyed by its content (so undo finds it again), and
 *     `serializeMarkdown` uses it. What the editor cannot show (a table, a
 *     footnote) becomes a block holding its own source, never a guess.
 *  3. Every result is parsed again and compared with the document. If a stray
 *     character would change the meaning, the text is written with escapes.
 *
 * ── A line is a paragraph ──────────────────────────────────────────────────
 *
 * Hosts press Enter and expect a new line, and the page keeps it (the app's
 * preserveLineBreaks). So each LINE is a paragraph node with no space around
 * it, and a blank line is an empty one. Enter does what it always did, on a
 * phone too (where there is no Shift+Enter), and every tool acts on the line
 * the caret is in rather than on a whole block of them.
 */
import { fromMarkdown } from "mdast-util-from-markdown";
import { gfmFromMarkdown } from "mdast-util-gfm";
import { gfm } from "micromark-extension-gfm";
import type { Node as PMNode, Schema, Mark } from "@tiptap/pm/model";
import type { List, Nodes, Paragraph, PhrasingContent, RootContent } from "mdast";

/** One stretch of the original text and the node(s) it became. */
interface Chunk {
  keys: string[];
  raw: string;
  /** The original text between this chunk and the next, and the blank lines it stood for. */
  gap: string;
  blanks: number;
  next: string | null;
}

/** The original text of a parsed description, by the content of its first node. */
export type MarkdownSource = Map<string, Chunk[]>;

export interface ParsedMarkdown {
  doc: PMNode;
  source: MarkdownSource;
}

/** Something the editor has no way to show; the block keeps its own source instead. */
class Unsupported extends Error {}

const toTree = (markdown: string) =>
  fromMarkdown(markdown, { extensions: [gfm()], mdastExtensions: [gfmFromMarkdown()] });

const MENTION_URL = /^user:([A-Za-z0-9_-]{1,64})$/;

// ── Parsing ─────────────────────────────────────────────────────────────────

const textOf = (node: Nodes): string =>
  "value" in node ? node.value : "children" in node ? (node.children as Nodes[]).map(textOf).join("") : "";

/** The lines of a paragraph: one node each, an image always on its own. */
function inlineLines(children: PhrasingContent[], schema: Schema): PMNode[] {
  const lines: PMNode[] = [];
  let current: PMNode[] = [];
  const endLine = () => {
    // A paragraph has no blank lines inside, so an empty one here is only the
    // break beside an image.
    if (current.some((n) => !n.isText || n.text!.trim())) lines.push(schema.nodes.paragraph.create(null, current));
    current = [];
  };
  const text = (value: string, marks: readonly Mark[]) => { if (value) current.push(schema.text(value, marks)); };

  const walk = (nodes: PhrasingContent[], marks: readonly Mark[]) => {
    const inside = (n: { children: PhrasingContent[] }, mark: Mark) => walk(n.children, mark.addToSet(marks));
    for (const n of nodes) {
      switch (n.type) {
        case "text":
        // The page shows typed HTML as the text it is, so the editor does too.
        case "html":
          n.value.split("\n").forEach((part, i) => { if (i) endLine(); text(part, marks); });
          break;
        case "break": endLine(); break;
        case "strong": inside(n, schema.marks.bold.create()); break;
        case "emphasis": inside(n, schema.marks.italic.create()); break;
        case "delete": inside(n, schema.marks.strike.create()); break;
        case "inlineCode": text(n.value, schema.marks.code.create().addToSet(marks)); break;
        case "link": {
          const id = MENTION_URL.exec(n.url)?.[1];
          const before = current[current.length - 1];
          if (id && before?.isText && before.text!.endsWith("@")) {
            current.pop();
            text(before.text!.slice(0, -1), before.marks);
            current.push(schema.nodes.mention.create({ id, label: textOf(n) }, null, marks));
          } else {
            inside(n, schema.marks.link.create({ href: n.url, title: n.title ?? null }));
          }
          break;
        }
        case "image":
          if (n.title) throw new Unsupported();
          endLine();
          lines.push(schema.nodes.image.create({ src: n.url, alt: n.alt || null }));
          break;
        default: throw new Unsupported();
      }
    }
  };
  walk(children, []);
  endLine();
  return lines;
}

function listNode(list: List, schema: Schema): PMNode {
  const items = list.children.map((item) => {
    if (item.checked != null) throw new Unsupported();
    const blocks = blocksOf(item.children, schema).flat();
    if (!blocks.length) blocks.push(schema.nodes.paragraph.create());
    if (blocks[0].type !== schema.nodes.paragraph) throw new Unsupported();
    return schema.nodes.listItem.create(null, blocks);
  });
  const spread = !!list.spread;
  return list.ordered
    ? schema.nodes.orderedList.create({ start: list.start ?? 1, spread }, items)
    : schema.nodes.bulletList.create({ spread }, items);
}

function blockNodes(node: RootContent, schema: Schema): PMNode[] {
  switch (node.type) {
    case "paragraph": return inlineLines(node.children, schema);
    case "heading": {
      const lines = inlineLines(node.children, schema);
      if (lines.some((l) => l.type !== schema.nodes.paragraph)) throw new Unsupported();
      if (!lines.length) return [schema.nodes.heading.create({ level: node.depth })];
      return lines.map((l) => schema.nodes.heading.create({ level: node.depth }, l.content));
    }
    case "list": return [listNode(node, schema)];
    case "blockquote": {
      const inner = blocksOf(node.children, schema).flat();
      return [schema.nodes.blockquote.create(null, inner.length ? inner : [schema.nodes.paragraph.create()])];
    }
    case "code":
      if (node.meta) throw new Unsupported();
      return [schema.nodes.codeBlock.create({ language: node.lang ?? null }, node.value ? schema.text(node.value) : null)];
    case "thematicBreak": return [schema.nodes.horizontalRule.create()];
    default: throw new Unsupported();
  }
}

/** Blank lines the text has between two blocks, past the ones markdown needs there. */
const blanksBetween = (a: PMNode, b: PMNode, newlines: number) => Math.max(0, newlines - gapNeeded(a, b));

/** The nodes of each block, with an empty paragraph for every blank line, in front of the block after it. */
function blocksOf(children: RootContent[], schema: Schema): PMNode[][] {
  const out: PMNode[][] = [];
  let last: { node: PMNode; line: number } | null = null;
  for (const child of children) {
    const nodes = blockNodes(child, schema);
    if (!nodes.length) continue;
    const blanks: number = last ? blanksBetween(last.node, nodes[0], child.position!.start.line - last.line) : 0;
    out.push([...Array.from({ length: blanks }, () => schema.nodes.paragraph.create()), ...nodes]);
    last = { node: nodes[nodes.length - 1], line: child.position!.end.line };
  }
  return out;
}

/**
 * True when some formatting in this paragraph runs over a line break, so its
 * lines cannot stand alone. An address the parser linked by itself has no
 * position, and never spans lines.
 */
const spansLines = (p: Paragraph) =>
  p.children.some((n) => n.type !== "text" && n.type !== "break" && !!n.position && n.position.start.line !== n.position.end.line);

export function parseMarkdown(markdown: string, schema: Schema): ParsedMarkdown {
  const text = markdown.replace(/\r\n?/g, "\n");
  const nodes: PMNode[] = [];
  const chunks: Chunk[] = [];
  let last: { node: PMNode; line: number; end: number } | null = null;

  for (const child of toTree(text).children) {
    const start = child.position!.start.offset!;
    const end = child.position!.end.offset!;
    const raw = text.slice(start, end);
    let made: PMNode[];
    try {
      made = blockNodes(child, schema);
      made.forEach((n) => n.check());
    } catch {
      made = [schema.nodes.rawBlock.create(null, raw ? schema.text(raw) : null)];
    }
    if (!made.length) continue;

    const newlines = last ? child.position!.start.line - last.line : child.position!.start.line - 1;
    const blanks = last ? blanksBetween(last.node, made[0], newlines) : newlines;
    for (let i = 0; i < blanks; i++) nodes.push(schema.nodes.paragraph.create());
    if (last) Object.assign(chunks[chunks.length - 1], { gap: text.slice(last.end, start), blanks, next: nodeKey(made[0]) });

    const lines = raw.split("\n");
    if (child.type === "paragraph" && made.length === lines.length && !spansLines(child)) {
      made.forEach((n, i) => {
        // The spaces that end a line belong to the break after it; the last line's stay with it.
        const line = i + 1 < made.length ? lines[i].trimEnd() : lines[i];
        chunks.push({
          keys: [nodeKey(n)], raw: line, blanks: 0,
          gap: `${lines[i].slice(line.length)}\n`,
          next: i + 1 < made.length ? nodeKey(made[i + 1]) : null,
        });
      });
    } else {
      chunks.push({ keys: made.map(nodeKey), raw, gap: "", blanks: 0, next: null });
    }
    nodes.push(...made);
    last = { node: made[made.length - 1], line: child.position!.end.line, end };
  }

  const source: MarkdownSource = new Map();
  for (const c of chunks) source.set(c.keys[0], [...(source.get(c.keys[0]) ?? []), c]);
  return { doc: schema.nodes.doc.create(null, nodes.length ? nodes : [schema.nodes.paragraph.create()]), source };
}

// ── What a node says, for comparing ─────────────────────────────────────────

const isList = (n: PMNode) => n.type.name === "bulletList" || n.type.name === "orderedList";
const isBlank = (n: PMNode) =>
  (n.type.name === "paragraph" || n.type.name === "heading") && n.childCount === 0
  || ((n.type.name === "paragraph" || n.type.name === "heading") && !n.textContent.trim() && !hasAtom(n));
const hasAtom = (n: PMNode) => { let found = false; n.forEach((c) => { if (!c.isText) found = true; }); return found; };
/** Nothing to write: a picture still being stored, a list with only empty items. */
const isNothing = (n: PMNode): boolean =>
  (n.type.name === "image" && !n.attrs.src) || (isList(n) && listItems(n).length === 0);

/** The items worth writing. An empty one would print a lone bullet, or worse, turn the line above into a title. */
function listItems(list: PMNode): PMNode[] {
  const items: PMNode[] = [];
  list.forEach((item) => {
    let empty = true;
    item.forEach((b) => { if (!isBlank(b) && !isNothing(b)) empty = false; });
    if (!empty) items.push(item);
  });
  return items;
}

/** A web address or email typed as itself: the page links it with no markup, so neither do we. */
const isBareLink = (text: string, href: string) =>
  href === text || href === `http://${text}` || href === `mailto:${text}`;

const keys = new WeakMap<PMNode, string>();

/**
 * The meaning of a node as a string. Two nodes with the same key print the same
 * on the page: spaces at the edges of a line or of a bold word do not count
 * (markdown drops them), nor does whether a bare address carries a link mark.
 */
export function nodeKey(node: PMNode): string {
  let key = keys.get(node);
  if (key === undefined) keys.set(node, (key = JSON.stringify(meaning(node))));
  return key;
}

/** Add text to a list of [text, formatting], joining it to the one before when that is formatted the same. */
function addRun(runs: [string, string][], text: string, marks: string) {
  if (!text) return;
  const prev = runs[runs.length - 1];
  if (prev && prev[1] === marks) prev[0] += text;
  else runs.push([text, marks]);
}

function meaning(node: PMNode): unknown {
  const name = node.type.name;
  if (name === "doc" || name === "blockquote" || name === "listItem") {
    const inner: PMNode[] = [];
    node.forEach((n) => { if (!isNothing(n)) inner.push(n); });
    while (inner.length && isBlank(inner[inner.length - 1])) inner.pop();
    // An item cannot start with a blank line in markdown; what follows moves up to the bullet.
    if (name === "listItem") while (inner.length && isBlank(inner[0])) inner.shift();
    return [name, ...inner.map(nodeKey)];
  }
  if (isBlank(node)) return ["blank"];
  if (isList(node)) {
    const items = listItems(node);
    return [name, name === "orderedList" ? node.attrs.start : 0, items.length > 1 && node.attrs.spread, ...items.map(nodeKey)];
  }
  if (name === "image") return [name, node.attrs.src, node.attrs.alt || ""];
  if (name === "codeBlock") return [name, node.attrs.language || "", node.textContent];
  if (name === "rawBlock") return [name, node.textContent];
  if (name === "horizontalRule") return [name];

  // Same formatting first, spaces after: a bold line ending in an address is
  // two text nodes on one side and one on the other.
  const joined: [string, string][] = [];
  node.forEach((n) => {
    const marks = n.marks
      .filter((m) => !(m.type.name === "link" && n.isText && isBareLink(n.text!.trim(), m.attrs.href)))
      .map((m) => (m.type.name === "link" ? `link ${m.attrs.href} ${m.attrs.title ?? ""}` : m.type.name))
      .sort().join("|");
    if (n.isText) addRun(joined, n.text!, marks);
    else joined.push([`@${n.attrs.label}`, `mention ${n.attrs.id} ${marks}`]);
  });
  const runs: [string, string][] = [];
  for (const [text, marks] of joined) {
    if (marks.startsWith("mention ")) { runs.push([text, marks]); continue; }
    if (marks.includes("code")) { addRun(runs, text, marks); continue; }
    const [, lead, body, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text)!;
    addRun(runs, lead, ""); addRun(runs, body, marks); addRun(runs, trail, "");
  }
  if (runs.length && !runs[0][1]) runs[0][0] = runs[0][0].trimStart();
  const end = runs[runs.length - 1];
  if (end && !end[1]) end[0] = end[0].trimEnd();
  return [name, name === "heading" ? node.attrs.level : 0, runs.filter((r) => r[0])];
}

// ── Writing ─────────────────────────────────────────────────────────────────

/** How many line breaks markdown needs between two blocks for them to stay two blocks. */
function gapNeeded(a: PMNode, b: PMNode): number {
  const from = a.type.name;
  const to = b.type.name;
  // Text right under a list or a quote would join it.
  if (isList(a) || from === "blockquote" || from === "rawBlock" || to === "rawBlock") return 2;
  // A picture gets a paragraph of its own, or the page adds a stray line under it.
  if (from === "image" || to === "image") return 2;
  // "---" right under text makes that text a title.
  if (from === "paragraph" && to === "horizontalRule") return 2;
  // Only a list that starts at 1 may follow text directly.
  if (from === "paragraph" && to === "orderedList" && b.attrs.start !== 1) return 2;
  return 1;
}

interface Style {
  /** Escape everything that could be markup, instead of only writing what was typed. */
  escape: boolean;
  italic: "*" | "_";
  /** Write addresses as themselves rather than as [text](address). */
  bare: boolean;
  /** Drop bold, italic and strikethrough: the last resort, better than printing asterisks. */
  plain?: boolean;
}

/** Tried in order: the first one that reads back as the same line wins, so escapes appear only when needed. */
const STYLES: Style[] = [
  { escape: false, italic: "*", bare: true },
  { escape: false, italic: "_", bare: true },
  { escape: false, italic: "*", bare: false },
  { escape: true, italic: "*", bare: true },
  { escape: true, italic: "_", bare: true },
  { escape: true, italic: "*", bare: false },
  { escape: true, italic: "_", bare: false },
  { escape: true, italic: "*", bare: false, plain: true },
];

const ADDRESS = /((?:https?:\/\/|www\.)\S+|\S+@\S+\.\S+)/i;
/** Addresses are left alone: a backslash inside one would become part of it. */
const escapeText = (s: string) => s.split(ADDRESS).map((part, i) => (i % 2 ? part : part
  .replace(/[\\`*_[\]<>~#|]/g, "\\$&")
  .replace(/&(?=#?\w+;)/g, "\\&")
  // "Come![tickets](...)" is a photo to markdown, not an exclamation and a link.
  .replace(/!$/, "\\!"))).join("");
const escapeStart = (s: string) => s.replace(/^([+\-=])/, "\\$1").replace(/^(\d{1,9})([.)])/, "$1\\$2");

const address = (href: string) => (/[\s()<>]/.test(href) ? `<${href.replace(/[<>\n]/g, encodeURIComponent)}>` : href);

function codeSpan(text: string): string {
  const longest = Math.max(0, ...(text.match(/`+/g) ?? []).map((r) => r.length));
  const fence = "`".repeat(longest + 1);
  const pad = /^`|`$|^ .* $/.test(text) ? " " : "";
  return `${fence}${pad}${text}${pad}${fence}`;
}

const ORDER = ["link", "bold", "italic", "strike"] as const;

function writeRuns(nodes: PMNode[], style: Style, depth = 0): string {
  if (depth === ORDER.length) {
    return nodes.map((n) => {
      if (!n.isText) return `@[${n.attrs.label}](user:${n.attrs.id})`;
      const text = n.text!.replace(/\n/g, " ");
      if (n.marks.some((m) => m.type.name === "code")) return codeSpan(text);
      return style.escape ? escapeText(text) : text;
    }).join("");
  }
  const name = ORDER[depth];
  const markOf = (n: PMNode) => (style.plain && name !== "link" ? undefined : n.marks.find((m) => m.type.name === name));
  let out = "";
  for (let i = 0; i < nodes.length;) {
    const mark = markOf(nodes[i]);
    let j = i + 1;
    while (j < nodes.length && (mark ? markOf(nodes[j])?.eq(mark) : !markOf(nodes[j]))) j++;
    const group = nodes.slice(i, j);
    i = j;
    const inner = writeRuns(group, style, depth + 1);
    if (!mark) { out += inner; continue; }
    if (name === "link" && style.bare && !mark.attrs.title && group.every((n) => n.isText)) {
      const shown = group.map((n) => n.text).join("");
      if (isBareLink(shown, mark.attrs.href)) { out += inner; continue; }
    }
    // Markdown ignores ** beside a space, so the space goes outside.
    const [, lead, body, trail] = /^(\s*)([\s\S]*?)(\s*)$/.exec(inner)!;
    if (!body) { out += inner; continue; }
    const title = name === "link" && mark.attrs.title ? ` "${String(mark.attrs.title).replace(/"/g, '\\"')}"` : "";
    const [open, close] = name === "link" ? ["[", `](${address(mark.attrs.href)}${title})`]
      : name === "bold" ? ["**", "**"]
      : name === "italic" ? [style.italic, style.italic]
      : ["~~", "~~"];
    out += `${lead}${open}${body}${close}${trail}`;
  }
  return out;
}

const lines = new WeakMap<PMNode, string>();
const strictLines = new WeakMap<PMNode, string>();

/** One line of text or a heading. */
function writeLine(node: PMNode, strict: boolean): string {
  const memo = strict ? strictLines : lines;
  const known = memo.get(node);
  if (known !== undefined) return known;
  const runs: PMNode[] = [];
  node.forEach((n) => { runs.push(n); });
  const prefix = node.type.name === "heading" ? `${"#".repeat(node.attrs.level)} ` : "";
  const want = nodeKey(node);
  let out = "";
  for (const style of STYLES) {
    if (strict && !style.escape) continue;
    const body = writeRuns(runs, style).trimStart();
    out = prefix + (style.escape ? escapeStart(body) : body);
    const back = parseMarkdown(out.trimEnd(), node.type.schema).doc;
    if (back.childCount === 1 && nodeKey(back.child(0)) === want) break;
  }
  memo.set(node, out);
  return out;
}

function writeList(list: PMNode, strict: boolean, alternate: boolean): string {
  const ordered = list.type.name === "orderedList";
  let n = ordered ? Number(list.attrs.start ?? 1) : 0;
  return listItems(list).map((item) => {
    // A second list right after another needs a different marker, or the two become one.
    const marker = ordered ? `${n++}${alternate ? ")" : "."} ` : alternate ? "* " : "- ";
    const inner: PMNode[] = [];
    item.forEach((b) => { inner.push(b); });
    while (inner.length > 1 && isBlank(inner[0])) inner.shift();
    const indent = " ".repeat(marker.length);
    return marker + writeBlocks(inner, null, strict).split("\n").map((l, i) => (i && l ? indent + l : l)).join("\n");
  }).join(list.attrs.spread ? "\n\n" : "\n");
}

function writeBlock(node: PMNode, strict: boolean, alternate: boolean): string {
  switch (node.type.name) {
    case "image": return `![${(node.attrs.alt || "").replace(/[[\]\\\n]/g, " ")}](${address(node.attrs.src)})`;
    case "horizontalRule": return "---";
    case "rawBlock": return node.textContent;
    case "codeBlock": {
      const longest = Math.max(2, ...(node.textContent.match(/`+/g) ?? []).map((r) => r.length));
      const fence = "`".repeat(longest + 1);
      return `${fence}${node.attrs.language || ""}\n${node.textContent}\n${fence}`;
    }
    case "blockquote": {
      const inner: PMNode[] = [];
      node.forEach((b) => { inner.push(b); });
      return writeBlocks(inner, null, strict).split("\n").map((l) => (l ? `> ${l}` : ">")).join("\n");
    }
    case "bulletList":
    case "orderedList": return writeList(node, strict, alternate);
    default: return writeLine(node, strict);
  }
}

function writeBlocks(nodes: PMNode[], source: MarkdownSource | null, strict: boolean): string {
  let out = "";
  let prev: PMNode | null = null;
  let prevChunk: Chunk | null = null;
  let alternate = false;
  let blanks = 0;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i];
    if (isNothing(node)) continue;
    if (isBlank(node)) { blanks++; continue; }

    const chunk: Chunk | null = source ? originalAt(source, nodes, i) : null;
    alternate = !!prev && isList(node) && prev.type === node.type && !alternate;
    // Two lists in a row keep their original markers only if both are original.
    const text = chunk ? chunk.raw : writeBlock(node, strict, alternate);
    if (!prev) out += "\n".repeat(blanks);
    else if (prevChunk && prevChunk.blanks === blanks && prevChunk.next === nodeKey(node)) out += prevChunk.gap;
    else out += "\n".repeat(gapNeeded(prev, node) + blanks);
    out += text;
    blanks = 0;
    prevChunk = chunk;
    if (chunk) i += chunk.keys.length - 1;
    prev = nodes[i];
  }
  return out;
}

/** The original text of the node(s) at `i`, when they still say what they said. */
function originalAt(source: MarkdownSource, nodes: PMNode[], i: number): Chunk | null {
  const same = (source.get(nodeKey(nodes[i])) ?? [])
    .filter((c) => c.keys.every((k, n) => nodes[i + n] && nodeKey(nodes[i + n]) === k));
  if (same.length < 2) return same[0] ?? null;
  // The same line twice in the text: prefer the one with the same neighbour.
  let after = i + 1;
  while (after < nodes.length && isBlank(nodes[after])) after++;
  const next = nodes[after] ? nodeKey(nodes[after]) : null;
  return same.find((c) => c.next === next) ?? same[0];
}

/**
 * The document as markdown. `source` is what `parseMarkdown` returned for the
 * text this document came from; blank lines at the end are not written.
 */
export function serializeMarkdown(doc: PMNode, source: MarkdownSource | null = null): string {
  const nodes: PMNode[] = [];
  doc.forEach((n) => { nodes.push(n); });
  const want = nodeKey(doc);
  const reads = (text: string) => nodeKey(parseMarkdown(text, doc.type.schema).doc) === want;
  // Lines that are harmless alone can mean something together: text typed right
  // above an underlined title joins it, a row of dashes under one with bars is
  // a table. Then the text is written our way, and only then with every escape.
  const first = writeBlocks(nodes, source, false);
  if (reads(first)) return first;
  const ours = writeBlocks(nodes, null, false);
  if (reads(ours)) return ours;
  const strict = writeBlocks(nodes, null, true);
  return reads(strict) ? strict : first;
}

/**
 * How long the description is to the person writing it: the characters they
 * see, a line break counting as one, a mention as its @Name, a picture as one.
 */
export function visibleLength(doc: PMNode): number {
  let length = 0;
  let blocks = 0;
  doc.descendants((n) => {
    if (n.isTextblock || n.type.name === "image" || n.type.name === "horizontalRule") blocks++;
    if (n.isText) length += n.text!.length;
    else if (n.type.name === "mention") length += String(n.attrs.label).length + 1;
    else if (n.type.name === "image") length += 1;
  });
  return length + Math.max(0, blocks - 1);
}
