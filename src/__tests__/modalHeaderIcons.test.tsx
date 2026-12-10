import * as React from "react";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { ModalShell, ModalIconWell } from "../ui/ModalShell";

/*
 * Every window leads with an icon (refined look): a grey well beside the title
 * says at a glance what the window is about, without badges or tints. This scans
 * every ModalShell / ActionModalShell opening tag in the package and names any
 * that ships without one.
 */
const SRC = resolve(process.cwd(), "src");
function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "__tests__" ? [] : files(p);
    return /\.tsx$/.test(name) ? [p] : [];
  });
}

/** Each `<ModalShell ...>` / `<ActionModalShell ...>` opening tag, read up to the
 *  `>` at brace depth 0 (so an arrow's `=>` inside a prop does not end it). */
function openingTags(src: string): Array<{ text: string; line: number }> {
  const out: Array<{ text: string; line: number }> = [];
  const re = /<(ModalShell|ActionModalShell)\b/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    let depth = 0;
    let i = m.index + m[0].length;
    for (; i < src.length; i++) {
      const c = src[i];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      else if (c === ">" && depth === 0) break;
    }
    out.push({ text: src.slice(m.index, i), line: src.slice(0, m.index).split("\n").length });
  }
  return out;
}

describe("modal headers carry an icon", () => {
  it("every titled ModalShell / ActionModalShell call passes icon", () => {
    const missing: string[] = [];
    for (const f of files(SRC)) {
      const src = readFileSync(f, "utf8");
      for (const tag of openingTags(src)) {
        if (/\btitle=/.test(tag.text) && !/\bicon=/.test(tag.text)) missing.push(`${relative(SRC, f)}:${tag.line}`);
      }
    }
    expect(missing).toEqual([]);
  });

  it("the well is a 40px round grey circle, mixed from the text colour", () => {
    const { container } = render(<ModalIconWell><svg data-testid="g" /></ModalIconWell>);
    const well = container.firstElementChild as HTMLElement;
    expect(well.className).toContain("h-10 w-10");
    expect(well.className).toContain("rounded-full");
    expect(well.getAttribute("aria-hidden")).toBe("true");
  });

  it("a non-wizard ModalShell renders the icon beside the title", () => {
    const { getByTestId, getByText } = render(
      <ModalShell open onClose={() => {}} title="Edit tier" icon={<svg data-testid="ico" />}>body</ModalShell>,
    );
    const well = getByTestId("ico").parentElement!;
    expect(well.className).toContain("rounded-full");
    expect(well.parentElement).toBe(getByText("Edit tier").closest("header"));
  });
});
