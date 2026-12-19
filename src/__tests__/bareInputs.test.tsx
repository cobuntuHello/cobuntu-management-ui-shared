import * as React from "react";
import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import { StepProgressV2 } from "../index";

/**
 * A "bare" field (.cw2-bare) is drawn by its container: the ticket's name sits
 * in its own box with a pencil, the price is the stub's big amount. The
 * generic window-input style (a 10px rounded border, 14px text, all
 * !important) used to reach those fields too, and won: the name showed a box
 * inside its box and the price shrank to a small circled "0" (tejahouse.com
 * and the Cobuntu app, 19 Dec). The generic style now skips bare fields.
 */
function wizardCss(): string {
  return Array.from(document.querySelectorAll("style")).map((s) => s.textContent ?? "").join("\n");
}

const GENERIC = /\.cw2-(shell|window) input:not\(\[type=checkbox\]\):not\(\[type=radio\]\):not\(\[role=switch\]\):not\(\[type=range\]\)/g;

describe("bare fields keep their own look", () => {
  it("the generic window-input style skips .cw2-bare fields", () => {
    render(<StepProgressV2 n={1} total={4} title="Your event" next="Next: Tickets" icon={<i />} />);
    const css = wizardCss();
    const hits = [...css.matchAll(GENERIC)];
    expect(hits.length).toBeGreaterThan(0);
    for (const h of hits) {
      expect(css.slice(h.index! + h[0].length, h.index! + h[0].length + 15)).toBe(":not(.cw2-bare)");
    }
  });

  it("bare fields still lose border, background and padding", () => {
    render(<StepProgressV2 n={1} total={4} title="Your event" next="Next: Tickets" icon={<i />} />);
    expect(wizardCss()).toContain(".cw2-bare{border:0!important;background:transparent!important;");
  });
});
