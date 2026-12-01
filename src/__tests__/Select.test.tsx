import * as React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import { Select, LAYERS, ModalShell } from "../index";
import { PackageStep } from "../create/v2/PackageStep";
import { memberFeeFor } from "../lib/memberFee";

const OPTIONS = [
  { value: "event", label: "The event's form" },
  { value: "own", label: "Its own form" },
  { value: "none", label: "No form", disabled: true },
  { value: "other", label: "Other form" },
];

function Harness({ initial = "event", onChange = vi.fn(), ...rest }: { initial?: string; onChange?: (v: string) => void } & Partial<React.ComponentProps<typeof Select>>) {
  const [v, setV] = React.useState(initial);
  return (
    <Select
      ariaLabel="This ticket asks"
      value={v}
      onChange={(next) => { setV(next); onChange(next); }}
      options={OPTIONS}
      {...rest}
    />
  );
}

/** happy-dom lays nothing out; give the trigger a box where the test wants it. */
function placeTrigger(trigger: HTMLElement, top: number, height = 44, left = 100, width = 160) {
  trigger.getBoundingClientRect = () =>
    ({ top, bottom: top + height, left, right: left + width, width, height, x: left, y: top, toJSON() {} }) as DOMRect;
}

beforeEach(() => {
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 768 });
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
});

describe("Select: the trigger", () => {
  it("is a 44px combobox showing the selected label", () => {
    render(<Harness />);
    const trigger = screen.getByRole("combobox", { name: "This ticket asks" });
    expect(trigger).toHaveTextContent("The event's form");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger.style.minHeight).toBe("44px");
  });

  it("shows the placeholder when nothing matches", () => {
    render(<Harness initial="" placeholder="Pick one" />);
    expect(screen.getByRole("combobox")).toHaveTextContent("Pick one");
  });

  it("does not open when disabled", () => {
    render(<Harness disabled />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("Select: the list is portalled", () => {
  it("renders into document.body, outside the component's own tree, with a tick on the selected row", () => {
    const { container } = render(<div data-testid="host"><Harness /></div>);
    fireEvent.click(screen.getByRole("combobox"));
    const list = screen.getByRole("listbox");
    expect(container.contains(list)).toBe(false);
    expect(document.body.contains(list)).toBe(true);
    expect(list.style.position).toBe("fixed");
    const selected = within(list).getByRole("option", { name: "The event's form" });
    expect(selected).toHaveAttribute("aria-selected", "true");
    expect(within(selected).getByTestId("select-tick")).toBeTruthy();
    expect(within(list).getByRole("option", { name: "Its own form" })).toHaveAttribute("aria-selected", "false");
  });

  it("stacks above a v2 modal (LAYERS.popoverChild), and that can be overridden", () => {
    const { unmount } = render(<ModalShell open onClose={() => {}} title="Edit ticket"><Harness /></ModalShell>);
    fireEvent.click(screen.getByRole("combobox"));
    expect(Number(screen.getByRole("listbox").style.zIndex)).toBe(LAYERS.popoverChild);
    expect(LAYERS.popoverChild).toBeGreaterThan(LAYERS.modal);
    unmount();
    render(<Harness zIndex={999} />);
    fireEvent.click(screen.getByRole("combobox"));
    expect(screen.getByRole("listbox").style.zIndex).toBe("999");
  });

  it("each option row is a 44px tap target", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("combobox"));
    for (const o of screen.getAllByRole("option")) expect(o.style.minHeight).toBe("44px");
  });
});

describe("Select: position", () => {
  it("opens below the trigger when there is room", () => {
    render(<Harness />);
    const trigger = screen.getByRole("combobox");
    placeTrigger(trigger, 100);
    fireEvent.click(trigger);
    const list = screen.getByRole("listbox");
    expect(list.style.top).toBe("150px"); // 100 + 44 + 6 gap
    expect(list.style.bottom).toBe("");
  });

  it("flips up when the trigger is low on the screen", () => {
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 700 });
    render(<Harness />);
    const trigger = screen.getByRole("combobox");
    placeTrigger(trigger, 640);
    fireEvent.click(trigger);
    const list = screen.getByRole("listbox");
    expect(list.style.top).toBe("");
    expect(list.style.bottom).toBe("66px"); // 700 - 640 + 6
  });

  it("the wizard look right-aligns the list under the trigger, plain left-aligns it", () => {
    const { unmount } = render(<Harness variant="wizard" />);
    let trigger = screen.getByRole("combobox");
    placeTrigger(trigger, 100, 44, 600, 160);
    fireEvent.click(trigger);
    expect(screen.getByRole("listbox").style.right).toBe(`${1024 - 760}px`);
    unmount();
    render(<Harness />);
    trigger = screen.getByRole("combobox");
    placeTrigger(trigger, 100, 44, 600, 160);
    fireEvent.click(trigger);
    expect(screen.getByRole("listbox").style.left).toBe("600px");
  });
});

describe("Select: closing", () => {
  it("closes on Escape without letting the popup behind see it", () => {
    const windowEscape = vi.fn();
    window.addEventListener("keydown", windowEscape);
    render(<Harness />);
    const trigger = screen.getByRole("combobox");
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Escape" });
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(windowEscape).not.toHaveBeenCalled();
    window.removeEventListener("keydown", windowEscape);
  });

  it("closes on an outside press, but not on a press inside the list", () => {
    render(<div><button type="button">elsewhere</button><Harness /></div>);
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.mouseDown(screen.getByRole("listbox"));
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.mouseDown(screen.getByRole("button", { name: "elsewhere" }));
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("closes on a page scroll and on resize, not on its own scroll", () => {
    render(<Harness />);
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.scroll(screen.getByRole("listbox"));
    expect(screen.getByRole("listbox")).toBeTruthy();
    fireEvent.scroll(window);
    expect(screen.queryByRole("listbox")).toBeNull();
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent(window, new Event("resize"));
    expect(screen.queryByRole("listbox")).toBeNull();
  });

  it("Tab closes it and lets focus move on", () => {
    render(<Harness />);
    const trigger = screen.getByRole("combobox");
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: "Tab" });
    expect(screen.queryByRole("listbox")).toBeNull();
  });
});

describe("Select: keyboard", () => {
  it("ArrowDown opens on the selected option; arrows skip disabled rows; Enter picks", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole("combobox");
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(screen.getByRole("listbox")).toBeTruthy();
    const activeLabel = () => document.getElementById(trigger.getAttribute("aria-activedescendant")!)!.textContent;
    expect(activeLabel()).toBe("The event's form");
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    expect(activeLabel()).toBe("Its own form");
    fireEvent.keyDown(trigger, { key: "ArrowDown" }); // skips "No form"
    expect(activeLabel()).toBe("Other form");
    fireEvent.keyDown(trigger, { key: "ArrowDown" }); // clamps at the end
    expect(activeLabel()).toBe("Other form");
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("other");
    expect(screen.queryByRole("listbox")).toBeNull();
    expect(trigger).toHaveTextContent("Other form");
  });

  it("Home and End jump to the first and last pickable rows; Space picks", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole("combobox");
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.keyDown(trigger, { key: "End" });
    fireEvent.keyDown(trigger, { key: "Home" });
    fireEvent.keyDown(trigger, { key: "ArrowUp" }); // clamps at the start
    fireEvent.keyDown(trigger, { key: "End" });
    fireEvent.keyDown(trigger, { key: " " });
    expect(onChange).toHaveBeenCalledWith("other");
  });

  it("picking the option already selected does not call onChange", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole("combobox");
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("type-ahead jumps to the matching option", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole("combobox");
    fireEvent.keyDown(trigger, { key: "ArrowDown" });
    fireEvent.keyDown(trigger, { key: "o" });
    fireEvent.keyDown(trigger, { key: "t" });
    fireEvent.keyDown(trigger, { key: "Enter" });
    expect(onChange).toHaveBeenCalledWith("other");
  });

  it("clicking a disabled option does nothing", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    fireEvent.click(screen.getByRole("combobox"));
    fireEvent.click(screen.getByRole("option", { name: "No form" }));
    expect(onChange).not.toHaveBeenCalled();
    expect(screen.getByRole("listbox")).toBeTruthy();
  });

  it("a hidden input carries the value when named", () => {
    const { container } = render(<Harness name="asks" />);
    expect((container.querySelector('input[name="asks"]') as HTMLInputElement).value).toBe("event");
  });
});

describe("PackageStep's ticket menu is the custom Select", () => {
  it("switching ticket re-prices the comparison", () => {
    const tiers = [
      { id: "wine", name: "Dinner, wine included", priceMinor: 6500, currency: "EUR" },
      { id: "nowine", name: "Dinner, without wine", priceMinor: 5000, currency: "EUR" },
    ];
    const packages = [{ id: "self", name: "Self-run", rate: 8, description: "x" }];
    const { container } = render(
      <PackageStep kind="event" itemName="x" communityName="C" packages={packages} tiers={tiers} value="self" onChange={vi.fn()} fee={memberFeeFor("EUR")} />,
    );
    expect(container.querySelector("select")).toBeNull();
    const trigger = screen.getByRole("combobox");
    expect(trigger).toHaveTextContent("Dinner, wine included · €65.00");
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole("option", { name: "Dinner, without wine · €50.00" }));
    expect(trigger).toHaveTextContent("Dinner, without wine · €50.00");
  });
});
