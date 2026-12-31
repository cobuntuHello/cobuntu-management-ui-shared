/**
 * Descriptions saved by the old rich-text editor are HTML. Every description
 * box (event, product, course, module, lesson) goes through MarkdownEditor, so
 * it must show them as the markdown they mean, never as tags and entities.
 */
import { beforeAll, describe, it, expect } from "vitest";
import * as React from "react";
import { render, screen } from "@testing-library/react";
import { MarkdownEditor } from "../editor/MarkdownEditor";
import { legacyHtmlToMarkdown, looksLikeLegacyHtml, richTextToPlain, toMarkdownSource } from "../editor/richText";
import { descriptionText, loadDescriptionEditor } from "../testing/descriptionEditor";

beforeAll(() => loadDescriptionEditor());

describe("legacyHtmlToMarkdown", () => {
  it("turns the reported module description into its words", () => {
    expect(legacyHtmlToMarkdown("<p>Why&nbsp;&amp;&nbsp;How</p>")).toBe("Why & How");
  });

  it("keeps paragraphs, bold, italics, links and line breaks", () => {
    const html = '<p>Hello <strong>there</strong>, <em>you</em>.</p><p>Read <a href="https://x.com/a">this</a><br>now</p>';
    expect(legacyHtmlToMarkdown(html)).toBe("Hello **there**, *you*.\n\nRead [this](https://x.com/a)\nnow");
  });

  it("writes bullet and numbered lists, including the old editor's data-list bullets", () => {
    expect(legacyHtmlToMarkdown("<ul><li>One</li><li>Two</li></ul>")).toBe("- One\n- Two");
    expect(legacyHtmlToMarkdown("<ol><li>One</li><li>Two</li></ol>")).toBe("1. One\n2. Two");
    expect(legacyHtmlToMarkdown('<ol><li data-list="bullet">A</li><li data-list="bullet">B</li></ol>')).toBe("- A\n- B");
  });

  it("turns a literal no-break space into a plain one", () => {
    expect(legacyHtmlToMarkdown("<p>Why\u00a0&amp;\u00a0How</p>")).toBe("Why & How");
  });

  it("drops empty paragraphs instead of leaving blank runs", () => {
    expect(legacyHtmlToMarkdown("<p>A</p><p><br></p><p><br></p><p>B</p>")).toBe("A\n\nB");
  });

  it("decodes &amp; last, so an escaped entity stays text", () => {
    expect(legacyHtmlToMarkdown("<p>&amp;lt;tag&amp;gt;</p>")).toBe("&lt;tag&gt;");
  });
});

describe("detection", () => {
  it("leaves markdown alone, including text with a lone < or a mention", () => {
    for (const md of ["**Bold** and 3 < 5", "Hi @[Ana](user:u1)", "![](https://storage.example/a.png)"]) {
      expect(looksLikeLegacyHtml(md)).toBe(false);
      expect(toMarkdownSource(md)).toBe(md);
    }
  });
  it("spots the old editor's HTML", () => {
    expect(looksLikeLegacyHtml("<p>Hi</p>")).toBe(true);
  });
  it("plain-text previews (rows, cards) read the words, not the tags", () => {
    expect(richTextToPlain("<p>Why&nbsp;&amp;&nbsp;How</p>")).toBe("Why & How");
  });
});

describe("MarkdownEditor", () => {
  it("shows an HTML description as text, with the count of what is shown", () => {
    // A JS string, as stored: a JSX string attribute would decode the entities first.
    render(<MarkdownEditor value={"<p>Why&nbsp;&amp;&nbsp;How</p>"} onChange={() => {}} mentions={false} images={false} />);
    expect(descriptionText()).toBe("Why & How");
    expect(screen.getByText("9 / 2000")).toBeTruthy();
  });
});
