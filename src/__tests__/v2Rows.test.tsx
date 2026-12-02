import { describe, it, expect, vi } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { NewChip, SectionLabel, StepProgressV2, StepStage, V2AddButton, V2Row, V2TicketRow, V2ToggleRow } from "../index";

/**
 * The rows and motion of the approved playful v2 steps. The page is built from
 * these, so what matters is that they behave: a row opens what it names, a
 * toggle says what state it is in, and the step's rise restarts on every step
 * WITHOUT remounting what is inside it (the form holds the seller's work).
 */
describe("rows", () => {
  it("a row opens what it names, and shows its title, tag, sub and value", () => {
    const open = vi.fn();
    render(<V2Row icon={<i />} tint="indigo" title="Event capacity" tag={<NewChip>New</NewChip>} sub="Your tickets add up to 30." value="26 places" onClick={open} />);
    const row = screen.getByRole("button", { name: /Event capacity/ });
    expect(row.textContent).toContain("New");
    expect(row.textContent).toContain("Your tickets add up to 30.");
    expect(row.textContent).toContain("26 places");
    fireEvent.click(row);
    expect(open).toHaveBeenCalledTimes(1);
  });

  it("a ticket row carries its price, and a blank price is flagged rather than shown as free", () => {
    const { rerender } = render(<V2TicketRow icon={<i />} name="Dinner" sub="Up to 20 of the event's 26" price="€65" onClick={() => {}} />);
    expect(screen.getByRole("button").textContent).toContain("€65");
    rerender(<V2TicketRow icon={<i />} name="Dinner" price="Price needed" priceNeeded onClick={() => {}} />);
    expect(screen.getByRole("button").textContent).toContain("Price needed");
  });

  it("a toggle row reports its state and flips on click, without opening a window", () => {
    const toggle = vi.fn();
    const { rerender } = render(<V2ToggleRow icon={<i />} tint="rose" title="Donations" sub="Off" checked={false} onToggle={toggle} />);
    const sw = screen.getByRole("switch", { name: "Donations" });
    expect(sw.getAttribute("aria-checked")).toBe("false");
    fireEvent.click(sw);
    expect(toggle).toHaveBeenCalledTimes(1);
    rerender(<V2ToggleRow icon={<i />} tint="rose" title="Donations" sub="On" checked onToggle={toggle} />);
    expect(screen.getByRole("switch", { name: "Donations" }).getAttribute("aria-checked")).toBe("true");
  });

  it("the add button and section label render and act", () => {
    const add = vi.fn();
    render(<><SectionLabel>Tickets</SectionLabel><V2AddButton onClick={add}>Add ticket</V2AddButton></>);
    expect(screen.getByText("Tickets")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Add ticket" }));
    expect(add).toHaveBeenCalled();
  });
});

describe("the step's motion", () => {
  /* Inner state survives a step change: the form lives in here. */
  function Harness() {
    const [step, setStep] = useState("details");
    return (
      <div>
        <button onClick={() => setStep("tickets")}>go</button>
        <StepStage step={step}><input aria-label="draft" /></StepStage>
      </div>
    );
  }

  it("restarts the rise on a step change and keeps what the seller typed", () => {
    const { container } = render(<Harness />);
    const stage = container.querySelector(".cw2-stage") as HTMLElement;
    expect(stage.classList.contains("cw2-go")).toBe(true);
    fireEvent.change(screen.getByLabelText("draft"), { target: { value: "My workbook" } });
    const before = screen.getByLabelText("draft");

    stage.classList.remove("cw2-go"); // pretend the first animation finished
    fireEvent.click(screen.getByText("go"));

    expect(stage.classList.contains("cw2-go")).toBe(true);
    expect(screen.getByLabelText("draft")).toBe(before); // same node, not remounted
    expect((screen.getByLabelText("draft") as HTMLInputElement).value).toBe("My workbook");
  });
});

describe("the progress knob", () => {
  it("is a solid accent knob with the on-accent glyph (white by default), positioned at the progress", () => {
    const { container } = render(<StepProgressV2 n={2} total={4} title="Tickets" next="Next: Access" icon={<b data-testid="glyph" />} />);
    const knob = container.querySelector('[aria-hidden="true"].rounded-full.border-white') as HTMLElement;
    expect(knob).toBeTruthy();
    // --cw2-on: the host's --brand-on, else white (TJ-090: a light community colour gets a dark glyph).
    expect(knob.style.color).toBe("var(--cw2-on)");
    expect(knob.style.background).toContain("var(--cw2-accent)");
    expect(knob.style.left).toBe("50%");
    expect(screen.getByTestId("glyph")).toBeTruthy();
  });
});
