/**
 * What a description can hold. Everything here has a markdown form, and nothing
 * else is allowed in: no colours, fonts, alignment or underline, which would
 * break a community's look and cannot be stored.
 *
 * Kept apart from the React editor so the markdown translation can be tested,
 * and used, without a page.
 */
import { Node, mergeAttributes, type Extensions } from "@tiptap/core";
import { StarterKit } from "@tiptap/starter-kit";
import { BulletList, OrderedList } from "@tiptap/extension-list";

/** Addresses the published page keeps as links (react-markdown strips the rest). */
export const isSafeHref = (href: string) => /^(https?:\/\/|mailto:)/i.test(href);

/**
 * A person, `@[Label](user:<id>)`. One unit: the caret steps over it and
 * Backspace takes it whole, so a half-deleted name can never keep the link.
 */
export const Mention = Node.create({
  name: "mention",
  group: "inline",
  inline: true,
  atom: true,
  selectable: false,
  addAttributes() {
    return {
      id: { default: "", parseHTML: (el) => el.getAttribute("data-mention") ?? "", renderHTML: (a) => ({ "data-mention": a.id }) },
      label: { default: "", parseHTML: (el) => (el.textContent ?? "").replace(/^@/, ""), rendered: false },
    };
  },
  parseHTML: () => [{ tag: "span[data-mention]" }],
  renderHTML: ({ node, HTMLAttributes }) => ["span", HTMLAttributes, `@${node.attrs.label}`],
  renderText: ({ node }) => `@${node.attrs.label}`,
});

/**
 * A picture, on a line of its own. `uploadId` is set while its file is being
 * stored and `preview` shows it meanwhile; neither is ever written out, and a
 * picture with no `src` yet is left out of the markdown.
 *
 * Only our own pictures are read from pasted HTML: copying a web page must not
 * fill a description with images served by someone else's site.
 */
export const DescriptionImage = Node.create({
  name: "image",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: { default: null },
      alt: { default: null },
      uploadId: { default: null, rendered: false },
      preview: { default: null, rendered: false },
    };
  },
  parseHTML: () => [{ tag: "img[data-description-image]" }],
  renderHTML: ({ HTMLAttributes }) => ["img", mergeAttributes(HTMLAttributes, { "data-description-image": "" })],
});

/** Markdown the editor has no picture of (a table, a footnote): its own source, editable as text. */
export const RawBlock = Node.create({
  name: "rawBlock",
  group: "block",
  content: "text*",
  marks: "",
  code: true,
  defining: true,
  parseHTML: () => [{ tag: "pre[data-raw-markdown]", preserveWhitespace: "full" as const, priority: 60 }],
  renderHTML: ({ HTMLAttributes }) => ["pre", mergeAttributes(HTMLAttributes, { "data-raw-markdown": "" }), 0],
});

/** Items written with a blank line between them: kept, so editing one item does not close the others up. */
const spread = { spread: { default: false, rendered: false } };
const Bullets = BulletList.extend({ addAttributes() { return { ...this.parent?.(), ...spread }; } });
const Numbers = OrderedList.extend({ addAttributes() { return { ...this.parent?.(), ...spread }; } });

export function descriptionExtensions(): Extensions {
  return [
    StarterKit.configure({
      underline: false,
      // A new line is a new paragraph (see markdown.ts), so there is only one kind.
      hardBreak: false,
      bulletList: false,
      orderedList: false,
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: "https",
        isAllowedUri: (url) => isSafeHref(url) || /^user:/.test(url),
        // As the page does: "www." and full addresses, never a word that happens
        // to end like a domain ("amanhã.no").
        shouldAutoLink: (url) => /^(https?:\/\/|www\.)/i.test(url),
        HTMLAttributes: { target: null, rel: null },
      },
      // Room to write under a picture that ends the text.
      trailingNode: { notAfter: ["paragraph", "heading", "bulletList", "orderedList", "blockquote"] },
    }),
    Bullets,
    Numbers,
    Mention,
    DescriptionImage,
    RawBlock,
  ];
}
