import { describe, it, expect } from "vitest";
import { getSchema } from "@tiptap/core";
import { DOMParser as PMParser } from "@tiptap/pm/model";
import { descriptionExtensions } from "../editor/rich/schema";
import { serializeMarkdown } from "../editor/rich/markdown";
import { pastedHtml, pastedText } from "../editor/rich/paste";
import { fullAddress } from "../editor/rich/LinkForm";

const schema = getSchema(descriptionExtensions());
const fromHtml = (html: string) => {
  const box = document.createElement("div");
  box.innerHTML = pastedHtml(html);
  return serializeMarkdown(PMParser.fromSchema(schema).parse(box));
};

describe("pasting from a page or a document", () => {
  it("keeps bold, titles, links and lists, and the space between paragraphs", () => {
    expect(fromHtml('<h2>Title</h2><p>One <b>two</b></p><p>Three <a href="https://x.test">four</a></p><ul><li>a</li><li>b</li></ul>'))
      .toBe("## Title\nOne **two**\n\nThree [four](https://x.test)\n- a\n- b");
  });

  it("makes a line break a new line, inside an item too", () => {
    expect(fromHtml("<p>One <b>b<br>c</b> d</p>")).toBe("One **b**\n**c** d");
    expect(fromHtml("One<br>Two")).toBe("One\nTwo");
    expect(fromHtml("<ul><li>a<br>b</li><li>c</li></ul>")).toBe("- a\n  b\n- c");
  });

  it("reads Google Docs as it looks: not all bold, no lines added", () => {
    const line = (t: string, w = 400) => `<p dir="ltr" style="margin-top:0pt;margin-bottom:0pt;"><span style="font-weight:${w}">${t}</span></p>`;
    expect(fromHtml(`<b style="font-weight:normal;" id="docs-internal-guid-1">${line("Hi", 700)}${line("there")}</b>`)).toBe("**Hi**\nthere");
  });

  it("leaves out other people's pictures, colours and scripts", () => {
    expect(fromHtml('<p style="color:red">A<img src="https://evil.test/a.png"></p><script>alert(1)</script>')).toBe("A");
  });

  it("does not touch what was copied from an editor like this", () => {
    const own = '<p data-pm-slice="1 1 []">A</p><p>B</p>';
    expect(pastedHtml(own)).toBe(own);
  });
});

describe("pasting plain text", () => {
  it("reads it as markdown, as the old text box did", () => {
    const { content } = pastedText("**Bold** line\r\n\r\n- a\r\n- b", schema);
    expect(serializeMarkdown(schema.nodes.doc.create(null, content))).toBe("**Bold** line\n\n- a\n- b");
  });
});

describe("the address of a link", () => {
  it.each([
    ["https://x.test/a_b", "https://x.test/a_b"],
    ["cobuntu.com/a", "https://cobuntu.com/a"],
    [" www.café.pt ", "https://www.café.pt"],
    ["ana@cobuntu.com", "mailto:ana@cobuntu.com"],
    ["mailto:ana@cobuntu.com", "mailto:ana@cobuntu.com"],
    ["nonsense", null], ["https://", null], ["two words.com", null], ["", null],
    ["javascript:alert(1)", null], ["data:text/html,x", null],
  ])("%j is %j", (typed, full) => expect(fullAddress(typed)).toBe(full));
});
