import * as React from "react";
import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import { Select, StepProgressV2, StepTitleV2 } from "../index";
import { CONFETTI } from "../create/v2/motion";
import { lightLook } from "../theme/namedColours";

/**
 * TJ-090: the create wizard wears the COMMUNITY's colour instead of Cobuntu
 * copper, and its text stays readable on any colour. The accent itself was
 * already --brand-color; what was fixed was its foregrounds: white glyphs on
 * the accent and a darkened accent for small text. Those now come from the
 * host (--brand-on, --brand-text), defaulting to exactly what they were.
 */
function wizardCss(): string {
  return lightLook(Array.from(document.querySelectorAll("style")).map((s) => s.textContent ?? "").join("\n"));
}

/** The declarations of the first rule whose selector list contains `selector`. */
function ruleBody(css: string, selector: string): string {
  const at = css.indexOf(selector + "{");
  expect(at, `rule ${selector}`).toBeGreaterThanOrEqual(0);
  return css.slice(at + selector.length + 1, css.indexOf("}", at));
}

describe("v2 wizard: the accent's foregrounds come from the host", () => {
  it("defines the on-accent and accent-text inks, defaulting to today's white and darkened accent", () => {
    render(<StepProgressV2 n={1} total={4} title="Your event" next="Next: Tickets" icon={<i />} />);
    const root = ruleBody(wizardCss(), ".cw2");
    expect(root).toContain("--cw2-on:var(--brand-on,#fff)");
    expect(root).toContain("--cw2-ink:var(--brand-text,var(--cw2-edge))");
  });

  it("no accent fill paints its glyph a fixed white", () => {
    render(<StepTitleV2 icon={<i />} title="Your event" sub="Name, picture, when and where." />);
    const css = wizardCss();
    // The pick mark is the one accent fill left: its glyph is the on-accent ink.
    expect(ruleBody(css, ".cw2 .cw2-pick .cw2-pickmark")).toContain("color:var(--cw2-on)");
    // Icon wells are neutral grey circles with an ink glyph (refined look), so
    // no host colour can leave a white glyph on a light well.
    for (const sel of [".cw2 .cw2-badge", ".cw2-wbadge", ".cw2-sq"]) {
      const body = ruleBody(css, sel);
      expect(body, sel).toMatch(/background:(var\(--cw2-fill2\)|rgba\(21,21,21,\.06\))/);
      expect(body, sel).not.toMatch(/color:(#fff|var\(--brand-on)/);
    }
    expect(ruleBody(css, ".cw2-tile .cw2-ico")).toContain("color:rgba(21,21,21,.64)");
  });

  it("the step counter is accent text and the progress knob's glyph is the on-accent ink", () => {
    const { container } = render(<StepProgressV2 n={2} total={4} title="Tickets" next={null} icon={<i data-testid="glyph" />} />);
    expect(screen.getByText("Step 2 of 4").style.color).toBe("var(--cw2-ink)");
    const knob = screen.getByTestId("glyph").parentElement!;
    expect(knob.style.color).toBe("var(--cw2-on)");
    expect(knob.className).not.toContain("text-white");
    expect(container.querySelector('[role="progressbar"] > div')!.getAttribute("style")).toContain("var(--cw2-accent)");
  });

  it("the step title is calm: a grey badge with its icon, no sparkle stars", () => {
    const html = renderToStaticMarkup(<StepTitleV2 icon={<i data-testid="ico" />} title="Your event" sub="sub" />);
    expect(html).not.toContain("cw2-twinkle");
    expect(html).not.toContain("<svg");
    expect(html).toContain('data-testid="ico"');
    expect(html).not.toContain("#e8b98f");
  });

  it("the celebration's confetti has no fixed orange", () => {
    expect(CONFETTI.join(" ")).not.toMatch(/#f2b880|#e8c9ae|#cc8450/i);
    expect(CONFETTI.filter((c) => c.includes("--cw2-accent")).length).toBeGreaterThanOrEqual(3);
  });

  it("the wizard-look Select follows the accent, and its check mark is accent TEXT", () => {
    function Harness() {
      const [v, setV] = React.useState("a");
      return <Select variant="wizard" ariaLabel="Pick" value={v} onChange={setV} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} />;
    }
    render(<Harness />);
    const trigger = screen.getByRole("combobox");
    trigger.getBoundingClientRect = () => ({ top: 100, bottom: 144, left: 100, right: 260, width: 160, height: 44, x: 100, y: 100, toJSON() {} }) as DOMRect;
    fireEvent.click(trigger);
    expect(trigger.getAttribute("style")).toContain("var(--brand-color, #cc8450)");
    const selected = screen.getByRole("option", { name: "A" });
    expect(selected.querySelector("svg")!.getAttribute("stroke")).toBe("var(--brand-text, var(--brand-color, #cc8450))");
  });
});
