/**
 * The /manage pages' depth (T-533, 17 Dec 2026): events, products and courses.
 *
 * The Manage pages were flat: hairline boxes on a page, which read as a
 * wireframe next to the wizards. This is the approved "Raised" look from the
 * design canvas (Manage, Product manage and Course manage sheets), as ONE
 * scoped skin, so the three Manage pages stay identical to each other and no
 * page's markup or copy changes.
 *
 * Rules it follows (the same as the wizard's clean look, T-527):
 *  - Depth, not colour. Surfaces lift with a soft layered shadow and an inner
 *    top highlight; inputs are sunk; icon wells are neutral grey. Every shade
 *    is a grey or ink, never the community's brand: Manage is white label.
 *    Brand colour stays only where the pages already put it (primary buttons,
 *    chart fills); Stripe keeps its purple; destructive actions stay red.
 *  - Scoped to `.mg-depth`, which each Manage page puts on its own root. Windows
 *    and drawers mount on `<body>`, outside it, and are not touched.
 *  - It targets the pages' existing hooks (emui-/pmui-/cbtm-/cw2-/cb2- classes) and,
 *    for the cards written with Tailwind, the card's own utility classes.
 *    `!important` is deliberate: those rules, and some inline styles, are as
 *    specific as these.
 */
export const MANAGE_DEPTH_CLASS = "mg-depth";

export const MANAGE_DEPTH_CSS = `
.mg-depth{--mg-surf:var(--mg-paper,linear-gradient(180deg,#fff 0%,#fafafa 100%));--mg-hair:1px solid var(--mg-line,rgba(24,24,27,.10));--mg-raised:0 1px 0 var(--mg-shine,rgba(255,255,255,.9)) inset,0 1px 2px rgba(24,24,27,.07),0 6px 14px -6px rgba(24,24,27,.14);--mg-raised-h:0 1px 0 var(--mg-shine,rgba(255,255,255,.9)) inset,0 2px 4px rgba(24,24,27,.09),0 10px 20px -8px rgba(24,24,27,.20);--mg-well:var(--mg-well-flat,linear-gradient(180deg,#fafafa,#ececee));--mg-sunk:inset 0 1px 3px rgba(24,24,27,.10)}
/* Header: kind badge, facts, quick actions */
.mg-depth [class*="-hd-badge"]{background:var(--mg-well)!important;border:var(--mg-hair)!important;box-shadow:0 1px 0 var(--mg-shine,rgba(255,255,255,.9)) inset,0 1px 2px rgba(24,24,27,.08),0 8px 18px -8px rgba(24,24,27,.22)!important;color:var(--mg-ink2,#3f3f46)!important}
.mg-depth [class*="-hd-card"]{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important}
.mg-depth [class*="-hd-btn"],.mg-depth [class*="-qa-tile"]{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;transition:box-shadow .15s,transform .15s}
/* An action that is off stays put: lifting under the mouse says it can be pressed. */
.mg-depth [class*="-hd-btn"]:hover,.mg-depth [class*="-qa-tile"]:not(:disabled):not([aria-disabled="true"]):hover{box-shadow:var(--mg-raised-h)!important;transform:translateY(-1px)}
/* The quick actions slide sideways, and a sliding row cuts off whatever leaves its box, shadows included.
   So the row gets room for the hover shadow (22px below, 12px at the sides) and gives the same room back
   as negative margin: nothing around it moves. flow-root keeps that margin inside the wrapper, whose own
   box (the arrows are placed on it) stays the size it was. The fade grows by the same side room. */
.mg-depth [class*="-qa-wrap"]{display:flow-root;--qa-fade:64px}
.mg-depth [class*="-qa-wrap"]>nav{padding:6px 14px 24px;margin:-4px -14px -16px;scroll-padding:0 14px}
/* Only a real well is painted, one with a size and a radius of its own. The quick actions' glyph (-qa-ico)
   is a bare 18px slot: painted, it became a grey square stuck to the icon. It only takes a solid ink (a
   see-through one darkens where the strokes cross), and Delete keeps its red. */
.mg-depth [class*="-qa-tile"]:not([class*="-qa-del"]) [class*="-qa-ico"]{color:var(--mg-ink2,#52525b)}
.mg-depth [class*="-hd-wash"]{background:var(--mg-well)!important;color:var(--mg-ink2,#52525b)!important;box-shadow:0 1px 0 var(--mg-shine,rgba(255,255,255,.9)) inset,0 1px 2px rgba(24,24,27,.08)!important}
/* Access strip */
.mg-depth .cbtm-ag{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;border-radius:14px}
/* Pricing tiles, variant rows */
.mg-depth [class~="pmui-pr-tile"],.mg-depth [class~="emui-pr-tile"],.mg-depth [class~="pmui-pr-row"],.mg-depth [class~="emui-pr-row"]{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;border-radius:14px}
.mg-depth [class~="pmui-pr-tile"]:hover,.mg-depth [class~="pmui-pr-row"]:hover{box-shadow:var(--mg-raised-h)!important}
/* Generic cards written with Tailwind: white, bordered, rounded */
.mg-depth [class~="bg-white"][class*="rounded-"][class*="border"]:not(input):not(button):not(textarea):not(select),
.mg-depth [class*="rounded-"][class*="border-black/"]:not(input):not(button):not(textarea):not(select):not([class*="border-dashed"]):not([class*="bg-zinc-"]):not([class*="bg-black"]),
.mg-depth [class~="bg-white"][class*="rounded-"][class*="ring-"]:not(button){background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;--tw-ring-shadow:0 0 #0000!important}
/* Sunk inputs. Not a field marked bg-transparent: that one sits inside its own drawn box (the attendee
   search pill) and must keep no ground, or it paints a white box inside the pill. */
.mg-depth input:not([type=checkbox]):not([type=radio]):not([type=range]):not(.bg-transparent),.mg-depth textarea:not(.bg-transparent),.mg-depth select:not(.bg-transparent){background:var(--mg-paper,#fff)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-sunk)!important}
/* Tinted chip buttons (bg-black/[.04]) become raised */
.mg-depth button[class*="bg-black/[.04]"],.mg-depth button[class*="bg-black/[.05]"],.mg-depth button[class*="bg-zinc-100"]{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important}
.mg-depth button[class*="bg-black/[.04]"]:hover,.mg-depth button[class*="bg-zinc-100"]:hover{box-shadow:var(--mg-raised-h)!important}
/* Dashed empty boxes: sunk */
.mg-depth [class*="border-dashed"]{background:var(--mg-wash,linear-gradient(180deg,#fcfcfc,#f8f8f9))!important;box-shadow:inset 0 1px 3px rgba(24,24,27,.05)!important}
@media (prefers-reduced-motion:reduce){.mg-depth [class*="-hd-btn"],.mg-depth [class*="-qa-tile"]{transition:none}.mg-depth [class*="-hd-btn"]:hover,.mg-depth [class*="-qa-tile"]:not(:disabled):not([aria-disabled="true"]):hover{transform:none}}

/* Icon wells carry an inline brand-tinted colour: neutral, embossed */
.mg-depth span[aria-hidden="true"][style*="color-mix"]:not([style*="--mg-"]){background:var(--mg-well)!important;color:var(--mg-ink2,#52525b)!important;box-shadow:0 1px 0 var(--mg-shine,rgba(255,255,255,.9)) inset,0 1px 2px rgba(24,24,27,.08)!important}
/* Overview figures: one raised panel with dividers */
.mg-depth .cw2-kpis{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;border-radius:14px!important;padding:22px 0!important;overflow:hidden}
.mg-depth .cw2-kpi{padding:0 22px!important}
.mg-depth .cw2-kpi+.cw2-kpi{border-left:1px solid color-mix(in srgb,var(--mg-ink,#18181b) 8%,transparent)!important}
/* Checkout link card (inline hairline) */
.mg-depth [class*="rounded-xl"][style*="rgba(128, 128, 128, 0.15)"]{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;border-radius:14px!important}
.mg-depth button[style*="rgba(128, 128, 128, 0.12)"]{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important}
.mg-depth section.cw2-sales,.mg-depth section.cw2-pay,.mg-depth .cw2-sales-zero-box{background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;border-radius:14px!important}
/* Course syllabus (the course builder's own pieces) */
.mg-depth .cb2-card,.mg-depth .cb2-panel,.mg-depth .cb2-module,.mg-depth .cb2-row,.mg-depth .cb2-setting,.mg-depth .cb2-gbtn,.mg-depth .cb2-addcard:not([class*="cb2-addcard--dashed"]){background:var(--mg-surf)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-raised)!important;border-radius:14px}
.mg-depth .cb2-module{border-radius:16px}
.mg-depth .cb2-row,.mg-depth .cb2-setting{border-radius:12px}
.mg-depth .cb2-gbtn:hover,.mg-depth .cb2-addcard:hover{box-shadow:var(--mg-raised-h)!important}
.mg-depth .cb2-bub,.mg-depth .cb2-num{background:var(--mg-well)!important;color:var(--mg-ink2,#52525b)!important;box-shadow:0 1px 0 var(--mg-shine,rgba(255,255,255,.9)) inset,0 1px 2px rgba(24,24,27,.08)!important}
.mg-depth .cb2-field{background:var(--mg-paper,#fff)!important;border:var(--mg-hair)!important;box-shadow:var(--mg-sunk)!important}
.mg-depth .cb2-addcard[class*="border-dashed"],.mg-depth .cb2-addcard[style*="dashed"]{background:transparent!important;box-shadow:none!important}
`;
