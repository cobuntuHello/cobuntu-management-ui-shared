/**
 * Text pasted from somewhere else.
 *
 * Plain text is read as markdown, as the old text box did: what people copy
 * from a chat or another listing keeps its bold and its lists.
 *
 * HTML (a web page, Word, Google Docs) is tidied first, because here a line is
 * a paragraph with no space around it: line breaks become lines, and the space
 * the source showed between its paragraphs becomes an empty line. Colours,
 * fonts and other people's images are dropped by the schema itself.
 */
import { Slice, type Schema } from "@tiptap/pm/model";
import { parseMarkdown } from "./markdown";

export const pastedText = (text: string, schema: Schema) =>
  Slice.maxOpen(parseMarkdown(text.replace(/\r\n?/g, "\n"), schema).doc.content);

const BLOCKS = "p, div, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, section, article";

/** Split `block` in two at `br`, keeping the formatting around it on both sides. */
function splitAt(br: Element, block: Element) {
  let node: ChildNode = br;
  let after: Element | null = null;
  while (node !== block) {
    const parent = node.parentElement!;
    const copy = parent.cloneNode(false) as Element;
    if (after) copy.append(after);
    while (node.nextSibling) copy.append(node.nextSibling);
    after = copy;
    node = parent;
  }
  br.remove();
  block.after(after!);
  // The next one is the same paragraph's next line, not another paragraph.
  block.setAttribute("data-line", "");
}

/** Google Docs writes its paragraphs with no margin and its blank lines out, so it needs none added. */
const isTight = (p: Element) => {
  const { marginTop, marginBottom, margin } = (p as HTMLElement).style;
  return [marginTop || margin, marginBottom || margin].every((m) => !!m && parseFloat(m) === 0);
};

const isEmpty = (el: Element | null) => !el || (!el.textContent!.trim() && !el.querySelector("img, hr"));

export function pastedHtml(html: string): string {
  // Copied from an editor like this one: already in our shape.
  if (html.includes("data-pm-slice")) return html;
  const { body } = new DOMParser().parseFromString(html, "text/html");

  // Google Docs wraps everything in a <b> that is not bold.
  body.querySelectorAll('b[id^="docs-internal-guid"], b[style*="font-weight:normal"], b[style*="font-weight: normal"]')
    .forEach((b) => b.replaceWith(...b.childNodes));

  // Loose text around a <br> needs a paragraph to be split.
  if (Array.from(body.children).some((el) => el.tagName === "BR") || (body.querySelector("br") && !body.querySelector(BLOCKS))) {
    const p = body.ownerDocument.createElement("p");
    p.style.margin = "0";
    p.append(...body.childNodes);
    body.append(p);
  }
  // Inside an item a break is a line of the item, not another item.
  body.querySelectorAll("li").forEach((li) => {
    if (!li.querySelector("br") || li.querySelector(BLOCKS)) return;
    const p = body.ownerDocument.createElement("p");
    p.append(...Array.from(li.childNodes).filter((n) => !/^(UL|OL)$/.test(n.nodeName)));
    li.prepend(p);
  });
  body.querySelectorAll("br").forEach((br) => {
    const block = br.closest(BLOCKS);
    if (!block || block.querySelector(BLOCKS)) br.remove();
    else splitAt(br, block);
  });

  body.querySelectorAll("p").forEach((p) => {
    if (isEmpty(p)) { p.replaceChildren(); return; }
    const next = p.nextElementSibling;
    if (next?.tagName === "P" && !isEmpty(next) && !p.hasAttribute("data-line") && !isTight(p) && !isTight(next) && !p.closest("li")) {
      p.after(body.ownerDocument.createElement("p"));
    }
  });
  return body.innerHTML;
}
