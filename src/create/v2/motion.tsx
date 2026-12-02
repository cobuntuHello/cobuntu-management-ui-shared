"use client";

/**
 * The playful layer of the v2 create wizard: motion, shapes, one accent.
 *
 * Approved 28 Nov 2026 ("a crossover of Luma and Duolingo", then "too much
 * colour, I love the animations, the shapes, the icons"). So:
 *
 *   - ONE accent, the community's brand colour (--brand-color; Cobuntu copper
 *     when none is set). No colour per step.
 *   - Its two foregrounds come from the host too, so any accent stays
 *     readable: --brand-on for glyphs and text ON an accent fill (white when
 *     unset) and --brand-text for accent-coloured text on the white panel
 *     (the darkened accent, --cw2-edge, when unset). Hosts derive both from the
 *     community's colour with event-management-ui's accentCssVars (TJ-090).
 *     Inside .cw2 they are --cw2-on and --cw2-ink; --cw2-edge stays the
 *     shadow under the shapes.
 *   - Buttons keep their design. Nothing here styles a button; the motion
 *     lives on cards, badges, the tracker and the celebrations.
 *   - Every animation is decoration: with reduced motion on, the screens are
 *     the same, still.
 *
 * Rendered once per wizard as a <style> React hoists and de-duplicates by href
 * (React 19 stylesheet precedence), so every component can ask for it.
 */
const CSS = `
.cw2{--cw2-accent:var(--brand-color,#cc8450);--cw2-edge:color-mix(in srgb,var(--cw2-accent) 78%,#000);--cw2-wash:color-mix(in srgb,var(--cw2-accent) 9%,#fff);--cw2-line:#efe6dd;--cw2-on:var(--brand-on,#fff);--cw2-ink:var(--brand-text,var(--cw2-edge))}
.cw2 .cw2-card{background:#fff;border:2px solid var(--cw2-line);border-bottom-width:4px;border-radius:18px;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .2s}
.cw2 .cw2-card[data-interactive]:hover{transform:translateY(-3px);border-color:var(--cw2-accent)}
.cw2 .cw2-rise{animation:cw2-rise .6s cubic-bezier(.2,.9,.3,1.15) both}
.cw2 .cw2-pop{animation:cw2-pop .5s cubic-bezier(.3,1.9,.5,1) both}
.cw2 .cw2-badge{background:var(--cw2-accent);color:var(--cw2-on);box-shadow:0 5px 0 var(--cw2-edge);transform:rotate(-6deg);animation:cw2-badge-in .8s cubic-bezier(.3,1.7,.5,1) .15s both,cw2-wiggle 5s ease-in-out 2.2s infinite}
.cw2 .cw2-twinkle{animation:cw2-twinkle 2.4s ease-in-out infinite}
.cw2 .cw2-burst{position:absolute;left:50%;top:50%;display:block;transform:translate(var(--x),var(--y)) rotate(var(--r,0deg));animation:cw2-burst .9s cubic-bezier(.15,.9,.3,1.2) .4s both,cw2-blink 2.6s ease-in-out 1.6s infinite}
.cw2 .cw2-rain{position:absolute;inset:0 0 auto 0;height:340px;overflow:hidden;pointer-events:none;-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}
.cw2 .cw2-drop{position:absolute;top:0;display:block;opacity:0;animation:cw2-fall var(--d,2.4s) cubic-bezier(.35,.1,.6,1) var(--w,0s) 1 both}
.cw2 .cw2-node-now{animation:cw2-pop .5s cubic-bezier(.3,1.9,.5,1) both,cw2-bob 2.4s ease-in-out 1.8s infinite}
.cw2 .cw2-node-now::after{content:"";position:absolute;inset:-6px;border-radius:20px;border:2px solid var(--cw2-accent);opacity:0;animation:cw2-halo 2.4s ease-out 1.8s infinite}
.cw2 .cw2-grow{animation:cw2-grow 1.1s ease-out .55s both}
.cw2 .cw2-draw{animation:cw2-draw 1.1s cubic-bezier(.3,.9,.3,1) both}
.cw2 .cw2-plane{display:flex;animation:cw2-fly 4.2s cubic-bezier(.5,0,.5,1) 1.2s infinite}
.cw2 .cw2-tilt{transform:rotate(-.6deg);transition:transform .3s cubic-bezier(.3,1.6,.5,1)}
.cw2 .cw2-tilt:hover{transform:rotate(0) scale(1.01)}
@keyframes cw2-rise{from{opacity:0;transform:translateY(14px)}}
@keyframes cw2-pop{from{transform:scale(0)}}
@keyframes cw2-badge-in{from{transform:scale(0) rotate(-45deg)}}
@keyframes cw2-wiggle{0%,84%,100%{transform:rotate(-6deg)}88%{transform:rotate(7deg)}92%{transform:rotate(-11deg)}96%{transform:rotate(1deg)}}
@keyframes cw2-twinkle{0%,100%{transform:scale(.55);opacity:.35}50%{transform:scale(1.1);opacity:1}}
@keyframes cw2-burst{from{transform:translate(-50%,-50%) scale(0) rotate(0);opacity:0}50%{opacity:1}}
@keyframes cw2-blink{50%{opacity:.35}}
@keyframes cw2-fall{0%{transform:translate3d(0,-30px,0) rotate(0);opacity:0}8%{opacity:1}90%{opacity:1}100%{transform:translate3d(var(--dx,0px),330px,0) rotate(var(--rot,360deg));opacity:0}}
@keyframes cw2-bob{0%,100%{transform:rotate(-4deg) translateY(0)}50%{transform:rotate(-4deg) translateY(-5px)}}
@keyframes cw2-halo{0%{transform:scale(.9);opacity:.55}100%{transform:scale(1.35);opacity:0}}
@keyframes cw2-grow{from{width:0}}
@keyframes cw2-draw{from{stroke-dasharray:0 1000}}
@keyframes cw2-fly{0%,48%{transform:translate(0,0)}56%{transform:translate(-6px,6px)}70%{transform:translate(74px,-74px) rotate(8deg);opacity:1}70.5%{opacity:0;transform:translate(-74px,74px)}71%{opacity:1}86%,100%{transform:translate(0,0)}}
.cw2 .cw2-shine::after{content:"";position:absolute;top:0;bottom:0;width:46px;left:-70px;background:linear-gradient(100deg,transparent,rgba(255,255,255,.6),transparent);animation:cw2-shine 2.8s ease-in-out 1.3s infinite}
@keyframes cw2-shine{0%{left:-70px}55%,100%{left:110%}}
.cw2-stage.cw2-go>*{animation:cw2-rise .6s cubic-bezier(.2,.9,.3,1.15) both}
.cw2-stage.cw2-go>*:nth-child(2){animation-delay:.05s}.cw2-stage.cw2-go>*:nth-child(3){animation-delay:.1s}.cw2-stage.cw2-go>*:nth-child(4){animation-delay:.15s}.cw2-stage.cw2-go>*:nth-child(5){animation-delay:.2s}.cw2-stage.cw2-go>*:nth-child(6){animation-delay:.25s}.cw2-stage.cw2-go>*:nth-child(7){animation-delay:.3s}.cw2-stage.cw2-go>*:nth-child(n+8){animation-delay:.35s}
.cw2-stage.cw2-go .cw2-rows>*{animation:cw2-rise .55s cubic-bezier(.2,.9,.3,1.15) both}
.cw2-stage.cw2-go .cw2-rows>*:nth-child(1){animation-delay:.12s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(2){animation-delay:.19s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(3){animation-delay:.26s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(4){animation-delay:.33s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(5){animation-delay:.4s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(n+6){animation-delay:.47s}
.cw2 .cw2-pick{position:relative;background:#fff;border:2px solid var(--cw2-line,#efe6dd);border-bottom-width:4px;border-radius:18px;padding:14px 16px;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .15s,background .15s}
.cw2 .cw2-pick:hover:not(:disabled){transform:translateY(-3px)}
.cw2 .cw2-pick[aria-checked=true],.cw2 .cw2-pick[aria-pressed=true]{border-color:var(--cw2-accent);background:var(--cw2-wash)}
.cw2 .cw2-pick .cw2-pickmark{position:absolute;top:-11px;right:-11px;width:30px;height:30px;border-radius:999px;background:var(--cw2-accent);color:var(--cw2-on);display:flex;align-items:center;justify-content:center;box-shadow:0 3px 0 var(--cw2-edge);animation:cw2-pop .55s cubic-bezier(.3,1.9,.5,1) both}
.cw2 .cw2-bub{width:40px;height:40px;border-radius:13px;display:flex;align-items:center;justify-content:center;flex:none;transition:transform .3s cubic-bezier(.3,1.8,.5,1)}
.cw2 .cw2-pick .cw2-bub{width:46px;height:46px;border-radius:15px;background:#f4f4f5;color:#3f3f46}
.cw2 .cw2-pick[aria-checked=true] .cw2-bub,.cw2 .cw2-pick[aria-pressed=true] .cw2-bub{background:color-mix(in srgb,var(--cw2-accent) 16%,#fff);color:var(--cw2-ink)}
.cw2 .cw2-pick:hover .cw2-bub,.cw2 .cw2-row:hover .cw2-bub{transform:rotate(-9deg) scale(1.12)}
.cw2 .cw2-row{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;text-align:left;font:inherit;color:#18181b;background:#fff;border:2px solid var(--cw2-line,#efe6dd);border-bottom-width:4px;border-radius:18px;padding:12px 16px;min-height:64px;cursor:pointer;text-decoration:none;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .15s}
.cw2 .cw2-row:hover{transform:translateY(-3px);border-color:var(--cw2-accent)}
.cw2 .cw2-row:active{transform:translateY(2px);border-bottom-width:2px}

.cw2 .cw2-row .cw2-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.cw2 .cw2-row .cw2-t b{font-size:15px;font-weight:600}
.cw2 .cw2-row .cw2-t span{font-size:12.5px;color:#71717a;line-height:1.45}
.cw2 .cw2-sec{font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#8a6a52}
.cw2 .cw2-new{display:inline-block;margin-left:8px;background:#2563eb;color:#fff;font-size:10px;font-weight:600;letter-spacing:.02em;padding:2px 6px;border-radius:5px;vertical-align:1px}
.cw2 .cw2-tog{display:block;width:40px;height:24px;border-radius:999px;background:#d4d4d8;position:relative;flex:none;transition:background .2s}
.cw2 .cw2-tog::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:999px;background:#fff;transition:left .35s cubic-bezier(.3,1.7,.5,1)}
.cw2 .cw2-tog[data-on=true]{background:var(--cw2-accent)}
.cw2 .cw2-row[role=switch]>.cw2-tog{background-color:#d4d4d8!important}.cw2 .cw2-row[role=switch]>.cw2-tog[data-on=true]{background-color:var(--cw2-accent)!important}.cw2 .cw2-tog[data-on=true]::after{left:19px}
.cw2 .cw2-add{font:inherit;width:100%;height:44px;border:1px dashed #d4d4d8;background:transparent;border-radius:14px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;color:#3f3f46;cursor:pointer;transition:border-color .15s,color .15s,background .15s}
.cw2 .cw2-add:hover{border-color:var(--cw2-accent);color:var(--cw2-ink);background:var(--cw2-wash)}
.cw2 .cw2-don .group{background:#fff!important;border:2px solid var(--cw2-line,#efe6dd)!important;border-bottom-width:4px!important;border-radius:18px!important;padding:12px 16px!important;min-height:64px;gap:14px!important;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .15s}
.cw2 .cw2-don .group:hover{transform:translateY(-3px);border-color:var(--cw2-accent)!important}
.cw2 .cw2-don .group>div:first-child{width:40px!important;height:40px!important;border-radius:13px!important;background:#ffe4e6!important;color:#be123c!important}
.cw2 .cw2-don .group p:first-child{font-size:15px!important;font-weight:600!important;color:#18181b!important}
.cw2 .cw2-don .group p:nth-child(2){font-size:12.5px!important;color:#71717a!important}
.cw2-window{border-radius:22px!important;border:0!important;background:#fff!important;box-shadow:0 24px 70px rgba(0,0,0,.25)!important;padding:28px!important;color:#18181b}
.cw2-window h2{font-size:22px!important;font-weight:700!important;letter-spacing:-.01em;line-height:1.2!important;font-family:inherit!important;color:#18181b}
.cw2-window h2+p{margin-top:6px;font-size:14px!important;line-height:1.5;color:#52525b!important}
.cw2-window [data-slot=dialog-footer],.cw2-window footer{border-top:1px solid #ececee;margin:20px -28px -28px;padding:16px 28px;background:#fff;border-radius:0 0 22px 22px}
.cw2-shell label.uppercase,.cw2-window label.uppercase{font-size:11px!important;font-weight:700!important;letter-spacing:.1em!important;color:#8a6a52!important}
.cw2-shell input:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]),.cw2-shell textarea,.cw2-shell select,.cw2-window input:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]),.cw2-window textarea,.cw2-window select{border:2px solid #efe6dd!important;border-radius:12px!important;background:#fff!important;font-size:14px!important;transition:border-color .15s}
.cw2-shell input:focus,.cw2-shell textarea:focus,.cw2-shell select:focus,.cw2-window input:focus,.cw2-window textarea:focus,.cw2-window select:focus{border-color:var(--brand-color,#cc8450)!important;box-shadow:none!important;outline:none!important}
.cw2-shell div.flex.items-center.border.rounded-lg,.cw2-window div.flex.items-center.border.rounded-lg{border:2px solid #efe6dd!important;border-radius:12px!important;background:#fff!important}
.cw2-shell div.flex.items-center.border.rounded-lg input,.cw2-window div.flex.items-center.border.rounded-lg input{border:0!important;border-radius:0!important}
.cw2-shell .rounded-xl.border,.cw2-shell .rounded-2xl.border,.cw2-window .rounded-xl.border,.cw2-window .rounded-2xl.border{border:2px solid #efe6dd!important;border-bottom-width:4px!important;border-radius:18px!important;background:#fff!important}
.cw2-shell .rounded-2xl.bg-zinc-50,.cw2-shell .rounded-xl.bg-zinc-50{background:#fff!important;border:2px solid #efe6dd!important;border-bottom-width:4px!important;border-radius:18px!important}
.cw2-window .flex.flex-wrap>button:not([data-slot]),.cw2-shell .flex.flex-wrap>button.border{border:2px solid #efe6dd!important;border-bottom-width:4px!important;border-radius:14px!important;background:#fff!important;padding:8px 14px!important;font-weight:500;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .15s,background .15s}
.cw2-window .flex.flex-wrap>button:not([data-slot]):hover{transform:translateY(-2px);border-color:var(--brand-color,#cc8450)!important}
.cw2-window .flex.flex-wrap>button[aria-pressed=true],.cw2-window .flex.flex-wrap>button[aria-checked=true],.cw2-window .flex.flex-wrap>button[data-state=on]{border-color:var(--brand-color,#cc8450)!important;background:color-mix(in srgb,var(--brand-color,#cc8450) 9%,#fff)!important}
@media (prefers-reduced-motion:reduce){.cw2 *,.cw2 *::before,.cw2 *::after{animation:none!important;transition:none!important}.cw2 .cw2-rain{display:none}}

.cw2-shell{background:#fffaf5!important;position:relative;overflow:hidden;--pw-c:var(--brand-color,#cc8450);--pw-cd:color-mix(in srgb,var(--brand-color,#cc8450) 70%,#000);--pw-cl:color-mix(in srgb,var(--brand-color,#cc8450) 12%,#fff)}
.cw2-shell::before{content:"";position:absolute;left:-90px;top:-130px;width:460px;height:320px;pointer-events:none;filter:blur(36px);background:radial-gradient(50% 50% at 50% 50%,var(--pw-cl),transparent 72%);animation:cw2Aura 12s ease-in-out infinite alternate}
@keyframes cw2Aura{to{transform:translate(40px,26px) scale(1.06)}}
.cw2-shell>*{position:relative;z-index:1}
.cw2-wbadge{position:relative;width:56px;height:56px;border-radius:18px;background:var(--pw-c);color:var(--brand-on,#fff);display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 5px 0 var(--pw-cd);transform:rotate(-6deg);animation:cw2BadgeIn .7s cubic-bezier(.3,1.7,.5,1) .1s both,cw2Wiggle 5s ease-in-out 2s infinite}
.cw2-wbadge svg{width:26px;height:26px}
@keyframes cw2BadgeIn{from{transform:scale(0) rotate(-45deg)}}
@keyframes cw2Wiggle{0%,84%,100%{transform:rotate(-6deg)}88%{transform:rotate(7deg)}92%{transform:rotate(-11deg)}96%{transform:rotate(1deg)}}
@keyframes cw2WinRise{from{opacity:0;transform:translateY(14px)}}
.cw2-shell .cw2-wrise>*{animation:cw2WinRise .55s cubic-bezier(.2,.9,.3,1.15) both}
.cw2-shell .cw2-wrise>*:nth-child(2){animation-delay:.05s}.cw2-shell .cw2-wrise>*:nth-child(3){animation-delay:.1s}.cw2-shell .cw2-wrise>*:nth-child(4){animation-delay:.15s}.cw2-shell .cw2-wrise>*:nth-child(5){animation-delay:.2s}.cw2-shell .cw2-wrise>*:nth-child(6){animation-delay:.25s}.cw2-shell .cw2-wrise>*:nth-child(n+7){animation-delay:.3s}
.cw2-wsec{display:flex;align-items:center;gap:10px;margin:26px 0 10px;font-size:15px;font-weight:600;color:#18181b}
.cw2-sq{width:26px;height:26px;border-radius:8px;background:var(--pw-c,#cc8450);color:var(--brand-on,#fff);display:flex;align-items:center;justify-content:center;flex:none;box-shadow:0 2px 0 var(--pw-cd,#a65a2a);transform:rotate(-6deg)}
.cw2-sq svg{width:15px;height:15px}
.cw2-tile{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;min-height:64px;padding:10px 12px 10px 16px;background:#fff!important;border:2px solid #efe6dd!important;border-bottom-width:4px!important;border-radius:16px!important;box-shadow:none!important;font:inherit;text-align:left;color:#18181b;cursor:pointer;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .2s}
.cw2-tile:hover{transform:translateY(-2px);border-color:var(--pw-c,#cc8450)!important}
div.cw2-tile{cursor:default}div.cw2-tile:hover{transform:none;border-color:#efe6dd!important}
.cw2-tile[aria-checked=true]{border-color:var(--pw-c,#cc8450)!important;background:var(--pw-cl,#fbf1ea)!important}
.cw2-tile .cw2-ico{color:var(--brand-text,var(--pw-cd,#a65a2a));display:flex;flex:none}
.cw2-tile .cw2-tt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.cw2-tile .cw2-tt b{font-size:15px;font-weight:500}
.cw2-tile .cw2-tt span{font-size:13px;color:#71717a}
.cw2-tile .cw2-st{font-size:14px;color:#52525b;display:flex;align-items:center;gap:2px}
.cw2-ticketcard{position:relative;display:flex;background:#fff;border-radius:18px;min-height:118px;border:2px solid #efe6dd;box-shadow:0 4px 0 #efe6dd}
.cw2-ticketcard .cw2-tear{position:relative;width:0;border-left:2px dashed #e7e2dc;margin:14px 0}
.cw2-ticketcard .cw2-tear::before,.cw2-ticketcard .cw2-tear::after{content:"";position:absolute;left:-12px;width:22px;height:22px;border-radius:999px;background:#fffaf5;border:2px solid #efe6dd}
.cw2-ticketcard .cw2-tear::before{top:-26px}.cw2-ticketcard .cw2-tear::after{bottom:-26px}
.cw2-shell .cw2-bare,.cw2-window .cw2-bare,.cw2-shell input.cw2-bare:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]),.cw2-window input.cw2-bare:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]){border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;height:auto!important;min-height:0!important;padding:0!important;outline:none!important}
.cw2-shell footer{background:#fff!important}
.cw2-bare{border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;height:auto!important;min-height:0!important;padding:0!important;outline:none!important}
.cw2-gbtn{font:inherit;font-size:14px;font-weight:500;background:transparent;border:0;border-radius:10px;padding:0 14px;height:44px;display:inline-flex;align-items:center;gap:8px;cursor:pointer;color:#3f3f46}
.cw2-gbtn:hover{background:#f4f4f5}.cw2-gbtn[data-danger]{color:#b91c1c}
.cw2-pribtn{font:inherit;font-size:15px;font-weight:600;background:var(--primary-btn-bg,var(--brand-color,#cc8450));color:var(--brand-contrast,#fff);border:0;border-radius:10px;padding:0 28px;height:44px;cursor:pointer;flex:none}
.cw2-pribtn:disabled{opacity:.4}
@media (prefers-reduced-motion:reduce){.cw2-shell *,.cw2-shell::before{animation:none!important}}
`;

/*
 * href + precedence make React 19 hoist the <style> into <head> once, however
 * many components render it. Passed through a plain object so this compiles
 * whichever @types/react the consuming app pins.
 */
const HOIST = { href: "cobuntu-create-wizard-v2", precedence: "default" } as {};

export function WizardMotionStyles() {
  return <style {...HOIST}>{CSS}</style>;
}

/**
 * Brand-neutral confetti for the celebrations: the accent, two pale tints of
 * it (copper's own tints when no community colour is set) and quiet neutrals.
 */
export const CONFETTI = [
  "var(--cw2-accent)",
  "color-mix(in srgb, var(--cw2-accent) 40%, #fff)",
  "#1f2a44",
  "color-mix(in srgb, var(--cw2-accent) 65%, #fff)",
  "var(--cw2-edge)",
  "#d9cfc6",
];
