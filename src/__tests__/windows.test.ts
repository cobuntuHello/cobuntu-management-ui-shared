import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { findUnmarkedWindows } from "../theme/windows";

/*
 * [ENG-007] A popup on a black community was a black box over a black layer.
 * Windows now carry a marker the community app styles. This is the check every
 * repo runs on its own files, and this package's own scan.
 */
const found = (source: string) => findUnmarkedWindows(source).map((h) => h.found);
const DIM = "dims the page without data-window-dim";

describe("[ENG-007] findUnmarkedWindows", () => {
  it.each([
    ["a class", `<div className="fixed inset-0 bg-black/40"><div data-window="" /></div>`],
    ["a bracket class", `<div className="fixed inset-0 bg-black/[.45]"><div data-window="" /></div>`],
    ["a grey that turns white on a dark community", `<div className="fixed inset-0 bg-zinc-900/40"><div data-window="" /></div>`],
    ["an inline style", `<div className="fixed inset-0" style={{ background: "rgba(0,0,0,0.45)" }}><div data-window="" /></div>`],
    ["black and an opacity", '<div className={`absolute inset-0 bg-black ${on ? "opacity-40" : "opacity-0"}`} /><div data-window="" />'],
    ["a rule in the component's own style", "<style>{`.scrim { position: fixed; inset: 0; background: rgba(0,0,0,0.45); }`}</style><div data-window=\"\" />"],
  ])("sees a layer written as %s", (_how, source) => expect(found(source)).toEqual([DIM]));

  it("is content once the layer and the window are both marked", () => {
    expect(found(`<div data-window-dim="" className="fixed inset-0 bg-black/40" /><div data-window="sm" className="bg-white" />`)).toEqual([]);
  });

  it("asks for the window too, not only the layer", () => {
    expect(found(`<div data-window-dim="" className="fixed inset-0 bg-black/40"><div className="bg-white" /></div>`)).toEqual(["dims the page and marks no window"]);
  });

  it("sees a dialog that dims nothing", () => {
    expect(found(`<div role="dialog" aria-modal="true" className="bg-white" />`)).toEqual(["is a dialog and marks no window"]);
    expect(found(`<div role="dialog" aria-modal="false" />`)).toEqual([]);
    expect(found(`document.querySelectorAll('[aria-modal="true"]')`)).toEqual([]);
  });

  it("lets a photo strip through only when it says why", () => {
    const strip = (why: string) => `<div ${why}className="absolute inset-0 bg-black/40" />`;
    expect(found(strip(""))).toEqual([DIM]);
    expect(found(strip("/* not-a-window: the count over a photo */ "))).toEqual([]);
  });

  it("leaves shadows, hovers and faint tints alone", () => {
    expect(found("const css = `.card { inset: 0; } .window { box-shadow: 0 20px 60px rgba(0,0,0,0.5); color: red; }`;")).toEqual([]);
    expect(found(`<div className="absolute inset-0 bg-black/10" /><div style={{ boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }} />`)).toEqual([]);
  });
});

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) return name === "__tests__" ? [] : files(p);
    return name.endsWith(".tsx") ? [p] : [];
  });
}

it("[ENG-007] every window in this package is marked", () => {
  const src = resolve(process.cwd(), "src");
  const hits = files(src).flatMap((f) => findUnmarkedWindows(readFileSync(f, "utf8")).map((h) => `${relative(src, f)}:${h.line}  ${h.found}`));
  expect(hits, "Mark the window (src/theme/windows.ts), or say why it is not one with a `not-a-window:` comment").toEqual([]);
});
