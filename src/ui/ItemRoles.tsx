import React, { useId } from "react";

/**
 * Item roles (backend docs/features/item-roles.md): every event, product and
 * course has its own team. The creator is the Owner; everyone else holds one
 * of four platform roles. The words differ by item (Co-host / Co-seller /
 * Co-instructor, Door and guests / Buyers and gifts / Learners and gifts), so
 * the packages pass them in and these components only draw them.
 *
 * Shared by event-management-ui (Hosts) and product-management-ui
 * (Collaborators), so the two panels and the two Add dialogs look and behave
 * the same.
 */

/** One of the four roles, as a package words it for its item. */
export interface ItemRoleOption {
    /** The value the API takes: CO_HOST, EDITOR, PEOPLE or VIEWER. */
    value: string;
    name: string;
    /** One line: what it lets them do. */
    body: string;
}

const ACCENT = "var(--brand-color, #18181b)";
const ACCENT_TINT = "color-mix(in srgb, var(--brand-color, #18181b) 7%, transparent)";
const HAIRLINE = "rgba(128,128,128,0.22)";
const MUTED = "rgba(10,10,10,0.6)";

/**
 * The role list in a person's panel: one row per role, the chosen one marked.
 *
 * Native radio inputs, visually hidden, so arrow keys, Tab and screen readers
 * work as they do for any radio group. Each row is at least 44px tall.
 * `disabled` draws the same list read-only (a Viewer opening someone, or the
 * event is over), so everyone can see which role a person has.
 */
export function ItemRoleRadioList({
    label,
    options,
    value,
    onChange,
    disabled,
}: {
    /** The group's accessible name and the small heading above it ("Role"). */
    label: string;
    options: ItemRoleOption[];
    value: string | null;
    onChange: (value: string) => void;
    disabled?: boolean;
}) {
    const name = useId();
    const headingId = useId();
    return (
        <div className="flex flex-col gap-2">
            <span id={headingId} className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: MUTED }}>{label}</span>
            <div role="radiogroup" aria-labelledby={headingId} className="overflow-hidden rounded-2xl border" style={{ borderColor: HAIRLINE }}>
                {options.map((o, i) => {
                    const on = o.value === value;
                    return (
                        <label
                            key={o.value}
                            className={`flex min-h-[44px] items-start gap-3 px-4 py-3 ${disabled ? "cursor-default" : "cursor-pointer"}`}
                            style={{ borderTop: i > 0 ? `1px solid ${HAIRLINE}` : undefined, background: on ? ACCENT_TINT : undefined }}
                        >
                            <input
                                type="radio"
                                name={name}
                                value={o.value}
                                checked={on}
                                disabled={disabled}
                                onChange={() => onChange(o.value)}
                                className="peer sr-only"
                            />
                            <span
                                aria-hidden="true"
                                className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-offset-2"
                                style={{ borderColor: on ? ACCENT : "rgba(128,128,128,0.45)" }}
                            >
                                {on && <span className="h-2 w-2 rounded-full" style={{ background: ACCENT }} />}
                            </span>
                            <span className="flex min-w-0 flex-col gap-0.5">
                                <b className="text-[14px]">{o.name}</b>
                                <span className="text-[12.5px] leading-snug" style={{ color: MUTED }}>{o.body}</span>
                            </span>
                        </label>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * The four roles as cards, two by two: the role step of "Add a host" / "Add a
 * co-seller". Same radio semantics as the panel list.
 */
export function ItemRoleCards({
    label,
    options,
    value,
    onChange,
}: {
    /** "What can Marta do?" */
    label: string;
    options: ItemRoleOption[];
    value: string;
    onChange: (value: string) => void;
}) {
    const name = useId();
    const headingId = useId();
    return (
        <div className="flex flex-col gap-2">
            <span id={headingId} className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: MUTED }}>{label}</span>
            <div role="radiogroup" aria-labelledby={headingId} className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {options.map((o) => {
                    const on = o.value === value;
                    return (
                        <label
                            key={o.value}
                            className="relative flex min-h-[64px] cursor-pointer flex-col gap-[3px] rounded-[14px] px-3.5 py-3"
                            style={{
                                border: on ? `2px solid ${ACCENT}` : `1px solid ${HAIRLINE}`,
                                background: on ? ACCENT_TINT : undefined,
                                // The border grows by 1px when chosen; keep the text still.
                                padding: on ? "11px 13px" : undefined,
                            }}
                        >
                            <input
                                type="radio"
                                name={name}
                                value={o.value}
                                checked={on}
                                onChange={() => onChange(o.value)}
                                className="sr-only"
                            />
                            <b className="text-[14px]">{o.name}</b>
                            <span className="text-[12px] leading-snug" style={{ color: MUTED }}>{o.body}</span>
                        </label>
                    );
                })}
            </div>
        </div>
    );
}

/**
 * What a role can change, and what it can't: ticks, then dashes. The `note`
 * under it says the part no role changes: everyone on the team sees every tab.
 */
export function ItemRoleCapabilityList({
    title,
    can,
    cannot,
    note,
    cannotLabel,
}: {
    title: string;
    can: string[];
    cannot: string[];
    note?: React.ReactNode;
    /** Read before each dashed item by screen readers ("Not included:"), which cannot see the dash. */
    cannotLabel: string;
}) {
    return (
        <section aria-label={title} className="flex flex-col gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-[0.06em]" style={{ color: MUTED }}>{title}</span>
            <ul className="m-0 grid list-none grid-cols-2 gap-x-3 gap-y-2 p-0 text-[13px]">
                {can.map((c) => (
                    <li key={`can-${c}`} className="flex items-center gap-2">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#1F7A4D" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0"><path d="M20 6 9 17l-5-5" /></svg>
                        {c}
                    </li>
                ))}
                {cannot.map((c) => (
                    <li key={`cannot-${c}`} className="flex items-center gap-2" style={{ color: "rgba(10,10,10,0.45)" }}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="rgba(10,10,10,0.3)" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true" className="shrink-0"><path d="M6 12h12" /></svg>
                        <span><span className="sr-only">{cannotLabel} </span>{c}</span>
                    </li>
                ))}
            </ul>
            {note && <span className="text-[12.5px]" style={{ color: MUTED }}>{note}</span>}
        </section>
    );
}
