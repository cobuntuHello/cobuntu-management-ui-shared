"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { LAYERS } from "./layers";
import { usePortalTarget } from "./portalContainer";

export interface SelectOption {
  value: string;
  label: string;
  /** Shown but cannot be picked; keyboard moves skip it. */
  disabled?: boolean;
}

export interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  /** Shown (dimmed) when `value` matches no option. */
  placeholder?: string;
  disabled?: boolean;
  /** Classes for the trigger (layout: width, flex, margins). */
  className?: string;
  /** Inline style for the trigger; wins over the variant's look. */
  style?: React.CSSProperties;
  ariaLabel?: string;
  /**
   * "wizard": the v2 create-wizard look (white, 2px warm edge, brown accent
   * when open), as drawn on the Edit ticket boards.
   * "plain" (default): inherits the host theme through its CSS variables
   * (--bg-color, --text-color, --brand-color, --button-radius).
   */
  variant?: "wizard" | "plain";
  /**
   * Which trigger edge the list lines up with. Defaults to "end" for the
   * wizard (the boards right-align the list under a right-hand trigger) and
   * "start" otherwise.
   */
  align?: "start" | "end";
  /** For <label htmlFor>. */
  id?: string;
  /** Renders a hidden input with this name, so a plain <form> submits the value. */
  name?: string;
  /** Override the popover's stacking layer (defaults to LAYERS.popoverChild). */
  zIndex?: number;
  testId?: string;
}

/** The tallest the list grows before it scrolls. */
const MAX_LIST_H = 300;
/** Every option row is a 44px tap target. */
const OPTION_H = 44;
/** Gap between the trigger and the list. */
const GAP = 6;
/** Keys typed within this window build one type-ahead search. */
const TYPEAHEAD_MS = 600;

/*
 * The wizard look's accent: the host's --brand-color (the community's colour in
 * the create wizards), Cobuntu copper when none is set. The check mark is
 * accent-coloured TEXT on white, so it takes --brand-text, the shade of the
 * accent that reads there (see event-management-ui's accentCssVars).
 */
const WIZARD_ACCENT = "var(--brand-color, #cc8450)";
const WIZARD_ACCENT_INK = "var(--brand-text, var(--brand-color, #cc8450))";
const WIZARD_ACCENT_TINT = (pct: number) => `color-mix(in srgb, var(--brand-color, #cc8450) ${pct}%, #fff)`;

/**
 * A custom select: the replacement for every native <select> in the management
 * packages, whose OS popup ignores the theme, cannot be styled to the v2 boards
 * and, on a phone, opens a system wheel over the popup it belongs to.
 *
 * Follows the WAI-ARIA "select-only combobox" pattern: focus stays on the
 * trigger the whole time and the highlighted option is announced through
 * aria-activedescendant. That is what lets Tab simply move on to the next field
 * (the list is portalled to the end of <body>, so if it took focus, Tab would
 * leave the popup entirely).
 *
 * The list is portalled and position:fixed so it is never clipped by a popup's
 * overflow, and it sits on LAYERS.popoverChild: above the modal it opens from
 * (LAYERS.modal) and above a popover inside that modal (LAYERS.popoverInModal),
 * which is the ladder event-management-ui's windows use. It closes on an outside
 * press, Escape, Tab, blur, any scroll outside itself, and resize, because a
 * fixed list would otherwise drift away from its trigger.
 */
export function Select({
  value,
  onChange,
  options,
  placeholder,
  disabled,
  className,
  style,
  ariaLabel,
  variant = "plain",
  align,
  id,
  name,
  zIndex = LAYERS.popoverChild,
  testId,
}: SelectProps) {
  const wizard = variant === "wizard";
  const side = align ?? (wizard ? "end" : "start");
  const [open, setOpen] = React.useState(false);
  const [active, setActive] = React.useState(-1);
  const [rect, setRect] = React.useState<DOMRect | null>(null);
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const listRef = React.useRef<HTMLDivElement>(null);
  const typed = React.useRef({ text: "", at: 0 });
  const portalTarget = usePortalTarget();
  const baseId = React.useId();
  const listId = `${baseId}-list`;
  const optionId = (i: number) => `${baseId}-opt-${i}`;

  const selectedIndex = options.findIndex((o) => o.value === value);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;

  const enabled = (i: number) => i >= 0 && i < options.length && !options[i]!.disabled;
  /** The next pickable index from `from` in `dir`, or `from` when there is none. */
  const step = (from: number, dir: 1 | -1) => {
    for (let i = from + dir; i >= 0 && i < options.length; i += dir) if (enabled(i)) return i;
    return from;
  };
  const first = () => step(-1, 1);
  const last = () => step(options.length, -1);

  const close = React.useCallback(() => setOpen(false), []);

  const openMenu = (at?: number) => {
    if (disabled) return;
    const r = triggerRef.current?.getBoundingClientRect();
    if (r) setRect(r);
    setActive(at ?? (enabled(selectedIndex) ? selectedIndex : first()));
    setOpen(true);
  };

  const choose = (i: number) => {
    if (!enabled(i)) return;
    const v = options[i]!.value;
    setOpen(false);
    triggerRef.current?.focus();
    if (v !== value) onChange(v);
  };

  /** Type-ahead: jump to the next option whose label starts with what was typed. */
  const seek = (ch: string): number => {
    const now = Date.now();
    const t = typed.current;
    t.text = now - t.at > TYPEAHEAD_MS ? ch : t.text + ch;
    t.at = now;
    const q = t.text.toLowerCase();
    const from = open ? active : selectedIndex;
    // A repeated single letter cycles through the matches, as a native select does.
    const cycling = q.length > 1 && q.split("").every((c) => c === q[0]);
    const needle = cycling ? q[0]! : q;
    const start = cycling || q.length === 1 ? from + 1 : Math.max(from, 0);
    for (let k = 0; k < options.length; k++) {
      const i = (start + k + options.length) % options.length;
      if (enabled(i) && options[i]!.label.toLowerCase().startsWith(needle)) return i;
    }
    return -1;
  };

  React.useEffect(() => {
    if (!open) return;
    const onScroll = (e: Event) => {
      // A long list scrolls itself; only scrolls elsewhere detach it.
      if (listRef.current && e.target instanceof Node && listRef.current.contains(e.target)) return;
      setOpen(false);
    };
    const onDown = (e: Event) => {
      const t = e.target as Node | null;
      if (t && (triggerRef.current?.contains(t) || listRef.current?.contains(t))) return;
      setOpen(false);
    };
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", close);
    document.addEventListener("mousedown", onDown, true);
    document.addEventListener("touchstart", onDown, true);
    return () => {
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", close);
      document.removeEventListener("mousedown", onDown, true);
      document.removeEventListener("touchstart", onDown, true);
    };
  }, [open, close]);

  // Keep the highlighted option in view while arrowing through a long list.
  React.useEffect(() => {
    if (!open || active < 0) return;
    const el = typeof document !== "undefined" ? document.getElementById(optionId(active)) : null;
    if (el && typeof el.scrollIntoView === "function") el.scrollIntoView({ block: "nearest" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, active]);

  const onKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    const key = e.key;
    const printable = key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && key !== " ";
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        e.preventDefault();
        openMenu();
      } else if (key === "Home" || key === "End") {
        e.preventDefault();
        openMenu(key === "Home" ? first() : last());
      } else if (printable) {
        const hit = seek(key);
        openMenu(hit >= 0 ? hit : undefined);
      }
      return;
    }
    switch (key) {
      case "ArrowDown":
        e.preventDefault();
        setActive((i) => (i < 0 ? first() : step(i, 1)));
        break;
      case "ArrowUp":
        e.preventDefault();
        setActive((i) => (i < 0 ? last() : step(i, -1)));
        break;
      case "Home":
        e.preventDefault();
        setActive(first());
        break;
      case "End":
        e.preventDefault();
        setActive(last());
        break;
      case "Enter":
      case " ":
        e.preventDefault();
        if (active >= 0) choose(active);
        else setOpen(false);
        break;
      case "Escape":
        // Close the list, not the popup it sits in: the shells listen for
        // Escape on window, so stop it here.
        e.preventDefault();
        e.stopPropagation();
        setOpen(false);
        break;
      case "Tab":
        // Let focus move on as usual; the list just goes away.
        setOpen(false);
        break;
      default:
        if (printable) {
          const hit = seek(key);
          if (hit >= 0) setActive(hit);
        }
    }
  };

  const triggerStyle: React.CSSProperties = {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    minHeight: OPTION_H,
    maxWidth: "100%",
    padding: "0 12px",
    textAlign: "left",
    font: "inherit",
    fontSize: 14,
    cursor: disabled ? "not-allowed" : "pointer",
    opacity: disabled ? 0.5 : 1,
    ...(wizard
      ? {
          height: OPTION_H,
          borderRadius: 10,
          background: "var(--mg-paper,#fff)",
          border: `1px solid ${open ? WIZARD_ACCENT : "color-mix(in srgb,var(--mg-ink,#151515) 12%,transparent)"}`,
          boxShadow: open ? `0 0 0 3px ${WIZARD_ACCENT_TINT(14)}` : "none",
          fontWeight: 500,
          color: "var(--mg-ink,#18181b)",
          whiteSpace: "nowrap",
        }
      : {
          borderRadius: "min(var(--button-radius, 10px), 14px)",
          background: "var(--bg-color, #fff)",
          color: "var(--text-color, #18181b)",
          border: "1px solid color-mix(in srgb, var(--text-color, #18181b) 15%, transparent)",
        }),
    ...style,
  };

  let listStyle: React.CSSProperties | null = null;
  if (open && rect && typeof window !== "undefined") {
    const vh = window.innerHeight;
    const vw = window.innerWidth;
    const est = Math.min(MAX_LIST_H, options.length * OPTION_H + 20);
    const below = vh - rect.bottom;
    const above = rect.top;
    const flipUp = below < est + GAP + 8 && above > below;
    listStyle = {
      position: "fixed",
      zIndex,
      top: flipUp ? undefined : rect.bottom + GAP,
      bottom: flipUp ? vh - rect.top + GAP : undefined,
      left: side === "start" ? rect.left : undefined,
      right: side === "end" ? vw - rect.right : undefined,
      minWidth: rect.width,
      maxWidth: Math.max(rect.width, (side === "end" ? rect.right : vw - rect.left) - 8),
      maxHeight: Math.max(OPTION_H + 20, Math.min(MAX_LIST_H, (flipUp ? above : below) - GAP - 8)),
      overflowY: "auto",
      outline: "none",
      boxSizing: "border-box",
      ...(wizard
        ? {
            margin: 0,
            padding: 6,
            background: "var(--mg-paper,#fff)",
            color: "var(--mg-ink,#18181b)",
            border: "1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)",
            borderRadius: 14,
            boxShadow: "0 1px 3px #00000005, 0 2px 7px #00000008, 0 7px 29px #0000000d, 0 20px 80px #0000000f",
          }
        : {
            padding: 4,
            background: "var(--bg-color, #fff)",
            color: "var(--text-color, #18181b)",
            border: "1px solid rgba(128,128,128,0.2)",
            // A menu is a surface, not a button: a pill theme must not round it into a capsule.
            borderRadius: "min(var(--button-radius, 10px), 14px)",
            boxShadow: "0 12px 32px rgba(20,24,33,0.18)",
          }),
    };
  }

  const chevronColor = wizard ? (open ? WIZARD_ACCENT : "#71717a") : "currentColor";

  return (
    <>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        role="combobox"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={open ? listId : undefined}
        aria-activedescendant={open && active >= 0 ? optionId(active) : undefined}
        aria-label={ariaLabel}
        data-testid={testId}
        data-variant={variant}
        className={className}
        style={triggerStyle}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={onKeyDown}
        onBlur={() => setOpen(false)}
      >
        <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", opacity: selected ? 1 : 0.55 }}>
          {selected ? selected.label : placeholder ?? ""}
        </span>
        <svg
          width="15"
          height="15"
          viewBox="0 0 24 24"
          fill="none"
          stroke={chevronColor}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
          style={{ flex: "none", opacity: wizard ? 1 : 0.55, transform: open ? "rotate(180deg)" : "none", transition: "transform .15s" }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {name !== undefined && <input type="hidden" name={name} value={value} />}

      {open &&
        listStyle &&
        portalTarget &&
        createPortal(
          <div
            ref={listRef}
            id={listId}
            role="listbox"
            aria-label={ariaLabel}
            tabIndex={-1}
            style={listStyle}
            data-variant={variant}
            // Keep focus on the trigger when an option is pressed, so the
            // trigger's blur does not close the list before the click lands.
            onMouseDown={(e) => e.preventDefault()}
          >
            {options.map((o, i) => {
              const isSel = i === selectedIndex;
              const isActive = i === active;
              const bg = wizard
                ? isSel
                  ? WIZARD_ACCENT_TINT(12)
                  : isActive
                    ? WIZARD_ACCENT_TINT(6)
                    : "transparent"
                : isActive
                  ? "rgba(128,128,128,0.12)"
                  : "transparent";
              return (
                <div
                  key={o.value}
                  id={optionId(i)}
                  role="option"
                  aria-selected={isSel}
                  aria-disabled={o.disabled || undefined}
                  onMouseEnter={() => enabled(i) && setActive(i)}
                  onClick={() => choose(i)}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    minHeight: OPTION_H,
                    padding: "0 12px",
                    borderRadius: wizard ? 10 : 8,
                    fontSize: 14,
                    fontWeight: isSel ? 600 : wizard ? 500 : 400,
                    background: bg,
                    cursor: o.disabled ? "not-allowed" : "pointer",
                    opacity: o.disabled ? 0.45 : 1,
                  }}
                >
                  <span style={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{o.label}</span>
                  {isSel && (
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke={wizard ? WIZARD_ACCENT_INK : "var(--brand-color, currentColor)"}
                      strokeWidth="2.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                      style={{ flex: "none" }}
                      data-testid="select-tick"
                    >
                      <path d="M20 6 9 17l-5-5" />
                    </svg>
                  )}
                </div>
              );
            })}
          </div>,
          portalTarget,
        )}
    </>
  );
}
