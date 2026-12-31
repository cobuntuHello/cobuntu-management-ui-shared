/**
 * Markdown to what the editor shows, and back.
 *
 * The one promise: whatever is not touched is saved exactly as it was. A visual
 * editor breaks that quietly, by opening a description and writing its own
 * version back, so this opens every kind of text there is.
 */
import { describe, it, expect } from "vitest";
import { getSchema } from "@tiptap/core";
import type { Mark, Node as PMNode } from "@tiptap/pm/model";
import { descriptionExtensions } from "../editor/rich/schema";
import { parseMarkdown, serializeMarkdown, nodeKey, visibleLength } from "../editor/rich/markdown";

const schema = getSchema(descriptionExtensions());
const open = (markdown: string) => parseMarkdown(markdown, schema);
const end = (s: string) => s.replace(/\r\n?/g, "\n").replace(/\s+$/, "");
const meaning = (markdown: string) => nodeKey(open(markdown).doc);

const WRITTEN = [
 "Hello", "A\nB", "A\n\nB", "A\n\n\n\nB", "A  \nB\\\nC", "## Title\ntext", "## Title\n\ntext", "- a\n- b", "* a\n* b", "+ a\n+ b", "1. a\n2. b", "1) a\n2) b", "3. a\n4. b", "text\n- a\n- b\n\nafter",
 "- a\n  - b\n  - c\n- d", "- a\n\n- b", "- a\n\n\n- b", "- a\n\n* b", "1. a\n   more\n2. b", "> quote\n> more", "> a\n>\n> b", "**b** and *i* and _i_ and ~~s~~ and `c`", "***both***", "**a *b* c**", "**A\nB**\nC",
 "![](https://x.t/a.png)", "A\n![](https://x.t/a.png)\nB", "A\n\n![alt](https://x.t/a.png)\n\nB", "Text ![](https://x.t/a.png) more", "Hi @[Ana Costa](user:u_ana-1), and @[Rui_X](user:x_y_z)!", "see https://x.com/a_b_c?x=1&y=2 now", "www.foo.com and ana@cobuntu.com", "[text](https://x.com)", "[t](https://x.com \"title\")", "<https://x.com>",
 "| a | b |\n|---|---|\n| 1 | 2 |", "text[^1]\n\n[^1]: note", "```js\nx = 1\n```", "    code", "Title\n---\nafter", "A\nB\n===", "---", "A\n\n---\n\nB", "<b>hi</b> there", "<div>\nx\n</div>", "- [ ] todo\n- [x] done", "5 * 3 = 15 * 1", "snake_case_word", "a & b &amp; c", "C# is # fun", "1986. A year", "- \n- a", "#nospace", "\\*not\\*", "🎉 **Festa** 🎉\n📍 Lisboa\n🕖 19:00", "**🎉**x", "a\u00a0b", "\n\nA", "* a\n\n  b\n* c", "10. a\n11. b",
];

describe("opening a description", () => {
  it.each(WRITTEN)("leaves it as it was: %j", (markdown) => {
    const { doc, source } = open(markdown);
    doc.check();
    expect(end(serializeMarkdown(doc, source))).toBe(end(markdown));
  });

  it.each(WRITTEN)("means the same when written from scratch: %j", (markdown) => {
    const { doc } = open(markdown);
    expect(meaning(serializeMarkdown(doc))).toBe(nodeKey(doc));
  });

  it("shows a line as a line and an empty one as a gap", () => {
    expect(open("A\nB\n\nC").doc.content.content.map((n) => `${n.type.name}:${n.textContent}`))
      .toEqual(["paragraph:A", "paragraph:B", "paragraph:", "paragraph:C"]);
  });

  it("keeps what it cannot show as its own source", () => {
    const table = "| a | b |\n|---|---|\n| 1 | 2 |";
    const { doc } = open(table);
    expect(doc.firstChild!.type.name).toBe("rawBlock");
    expect(doc.textContent).toBe(table);
  });
});

describe("editing one line", () => {
  // Text right above an indented block or an underlined title, or above an empty bullet, is part of
  // what follows: there the rest is written again, meaning the same.
  const joined = (md: string) => /^ {4}|^[^\n]+\n(-+|=+)$|\n(-+|=+)(\n|$)|^[-*+]\s*(\n|$)/.test(md);

  it.each(WRITTEN.filter((md) => open(md).doc.childCount && !joined(md)))("leaves every other line as it was: %j", (markdown) => {
    const { doc, source } = open(markdown);
    const edited = doc.copy(doc.content.addToStart(schema.nodes.paragraph.create(null, schema.text("NEW"))));
    const written = serializeMarkdown(edited, source);
    expect(written.endsWith(end(markdown).replace(/^\n+/, ""))).toBe(true);
    expect(meaning(written)).toBe(nodeKey(edited));
  });

  it("escapes only what would change the meaning", () => {
    const line = (text: string) => serializeMarkdown(schema.nodes.doc.create(null, [schema.nodes.paragraph.create(null, schema.text(text))]));
    expect(line("5 * 3 and snake_case, 10% off!")).toBe("5 * 3 and snake_case, 10% off!");
    expect(line("# not a title")).toBe("\\# not a title");
    expect(line("*literal stars*")).not.toBe("*literal stars*");
    expect(open(line("*literal stars*")).doc.textContent).toBe("*literal stars*");
  });

  it("never writes a photo that has no address yet", () => {
    const { image, paragraph } = schema.nodes;
    const doc = schema.nodes.doc.create(null, [paragraph.create(null, schema.text("A")), image.create({ uploadId: "u", preview: "blob:x" })]);
    expect(serializeMarkdown(doc)).toBe("A");
  });
});

describe("any document at all", () => {
  // The same documents every run. An address is kept apart from what follows it: glued to more text it IS another address.
  let seed = 7;
  const r = (k: number) => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % k;
  const pickOne = <T,>(a: T[]) => a[r(a.length)];
  const words = ["Olá", "a", "5 * 3", "snake_case", "#1", "- x", "1. y", "C#", "[x]", "(y)", "https://x.com/a_b", "🎉", "*", "_", "~~", "`", "|", "a & b", "&amp;", "<b>", "!", "---", "===", "\\", ">", "fim.", "“quote”", "@ana", "+1", "www.a.pt"];
  const marks = ["bold", "italic", "strike", "code"];
  const inline = () => { const out: PMNode[] = []; for (let i = r(5) + 1; i > 0; i--) { if (r(12) === 0) { out.push(schema.nodes.mention.create({ id: "u_1-a", label: pickOne(["Ana Costa", "Rui_X", "Zé*"]) })); continue; }
    let t = pickOne(words); if (r(2) || /http|www/.test(t)) t += " "; if (/http|www/.test(t)) t = " " + t; if (r(4) === 0) t = " " + t; const m = r(3) ? [] : [schema.marks[pickOne(marks)].create()]; if (r(6) === 0 && m[0]?.type.name !== "code") m.push(schema.marks[pickOne(["bold", "italic"])].create());
    let set: readonly Mark[] = []; for (const x of m) set = x.addToSet(set); if (r(9) === 0) set = schema.marks.link.create({ href: "https://x.com/(a)_b" }).addToSet(set); out.push(schema.text(t, set)); } return out; };
  const para = () => schema.nodes.paragraph.create(null, r(6) ? inline() : []);
  const block = (d = 0): PMNode => { const k = r(d > 1 ? 5 : 9); if (k < 4) return para(); if (k === 4) return schema.nodes.heading.create({ level: 1 + r(3) }, inline());
    if (k === 5 || k === 6) { const it = Array.from({ length: 1 + r(3) }, () => schema.nodes.listItem.create(null, [schema.nodes.paragraph.create(null, inline()), ...(r(4) ? [] : [block(d + 2)])])); return k === 5 ? schema.nodes.bulletList.create({ spread: !r(4) }, it) : schema.nodes.orderedList.create({ start: r(3) ? 1 : 4 }, it); }
    if (k === 7) return schema.nodes.image.create({ src: `https://x.t/${r(9)}.png` }); return schema.nodes.blockquote.create(null, [para(), ...(r(2) ? [para()] : [])]); };

  it("reads back as what was written, and stays the same from then on", () => {
    for (let i = 0; i < 1500; i++) {
      const doc: PMNode = schema.nodes.doc.create(null, i % 2 ? [para()] : Array.from({ length: 1 + r(5) }, () => block()));
      const markdown = serializeMarkdown(doc);
      const back = open(markdown);
      expect(nodeKey(back.doc), markdown).toBe(nodeKey(doc));
      expect(end(serializeMarkdown(back.doc, back.source))).toBe(end(markdown));
    }
    // 1500 documents take about as long as the usual limit allows.
  }, 60_000);
});

describe("an exclamation mark right before a link", () => {
  it("is still a sentence and a link, not a photo", () => {
    const { doc } = open("Come\\![tickets](https://x.t/a)");
    const back = open(serializeMarkdown(doc)).doc;
    expect(nodeKey(back)).toBe(nodeKey(doc));
    expect(back.childCount).toBe(1);
    expect(back.textContent).toBe("Come!tickets");
  });
});

describe("the length a writer sees", () => {
  it("counts a name as its words, a photo as one and an address not at all", () => {
    expect(visibleLength(open("Hi @[Ana Costa](user:u_ana-1)").doc)).toBe(13);
    expect(visibleLength(open("[here](https://x.com/a/very/long/address)").doc)).toBe(4);
    expect(visibleLength(open("A\n\n![](https://x.t/a.png)").doc)).toBe(3);
    expect(visibleLength(open("").doc)).toBe(0);
  });
});
