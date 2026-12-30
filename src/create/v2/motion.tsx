"use client";

/**
 * The shared visual layer of the v2 create wizard and the manage windows:
 * shapes, motion, one accent.
 *
 * The look is refined, not gamified: Cobuntu moves real money, so surfaces
 * read calm and precise. Hairline borders (no 3D bottom edges or offset
 * shadows), nothing tilted, grey circle icon wells, sentence-case labels and
 * flat white windows with a soft lift. Motion stays, but quiet: things rise
 * and fade in, picks confirm with a small pop, celebrations still celebrate.
 *
 *   - ONE accent, the community's brand colour (--brand-color; Cobuntu copper
 *     when none is set). It marks what is picked or on; it never fills
 *     decoration.
 *   - Its two foregrounds come from the host too, so any accent stays
 *     readable: --brand-on for glyphs and text ON an accent fill (white when
 *     unset) and --brand-text for accent-coloured text on the white panel
 *     (the darkened accent, --cw2-edge, when unset). Hosts derive both from the
 *     community's colour with event-management-ui's accentCssVars (TJ-090).
 *     Inside .cw2 they are --cw2-on and --cw2-ink.
 *   - Buttons keep their design. Nothing here styles a button except the
 *     window's own primary and ghost buttons (.cw2-pribtn, .cw2-gbtn).
 *   - Every animation is decoration: with reduced motion on, the screens are
 *     the same, still.
 *
 * Neutrals are ink at fixed alphas so they sit on any community background:
 * line rgba(21,21,21,.08), fill .04 / .06, secondary text .64, tertiary .44.
 *
 * Rendered once per wizard as a <style> React hoists and de-duplicates by href
 * (React 19 stylesheet precedence), so every component can ask for it.
 */
const CSS = `
.cw2{--cw2-accent:var(--brand-color,#cc8450);--cw2-edge:color-mix(in srgb,var(--cw2-accent) 78%,var(--mg-ink,#000));--cw2-wash:color-mix(in srgb,var(--cw2-accent) 7%,var(--mg-paper,#fff));--cw2-line:color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);--cw2-fill:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent);--cw2-fill2:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent);--cw2-ink2:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);--cw2-ink3:color-mix(in srgb,var(--mg-ink,#151515) 44%,transparent);--cw2-shadow:0 1px 2px rgba(0,0,0,.04),0 1px 4px rgba(0,0,0,.03);--cw2-on:var(--brand-on,#fff);--cw2-ink:var(--brand-text,var(--cw2-edge))}
.cw2 .cw2-card{background:var(--mg-paper,#fff);border:1px solid var(--cw2-line);border-radius:14px;box-shadow:var(--cw2-shadow);transition:border-color .2s,box-shadow .2s}
.cw2 .cw2-card[data-interactive]:hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 16%,transparent)}
.cw2 .cw2-rise{animation:cw2-rise .45s cubic-bezier(.2,.8,.2,1) both}
.cw2 .cw2-pop{animation:cw2-pop .35s cubic-bezier(.2,.8,.2,1) both}
.cw2 .cw2-badge{background:var(--cw2-fill2);color:var(--mg-ink,#151515);border-radius:999px;animation:cw2-fade .4s ease-out .1s both}
.cw2 .cw2-burst{position:absolute;left:50%;top:50%;display:block;transform:translate(var(--x),var(--y)) rotate(var(--r,0deg));animation:cw2-burst .9s cubic-bezier(.15,.9,.3,1.2) .4s both,cw2-blink 2.6s ease-in-out 1.6s infinite}
.cw2 .cw2-rain{position:absolute;inset:0 0 auto 0;height:340px;overflow:hidden;pointer-events:none;-webkit-mask-image:linear-gradient(#000 70%,transparent);mask-image:linear-gradient(#000 70%,transparent)}
.cw2 .cw2-drop{position:absolute;top:0;display:block;opacity:0;animation:cw2-fall var(--d,2.4s) cubic-bezier(.35,.1,.6,1) var(--w,0s) 1 both}
.cw2 .cw2-node-now{animation:cw2-pop .35s cubic-bezier(.2,.8,.2,1) both}
.cw2 .cw2-node-now::after{content:"";position:absolute;inset:-5px;border-radius:999px;border:1px solid var(--cw2-accent);opacity:0;animation:cw2-halo 2.4s ease-out 1.8s infinite}
.cw2 .cw2-grow{animation:cw2-grow 1.1s ease-out .55s both}
.cw2 .cw2-draw{animation:cw2-draw 1.1s cubic-bezier(.3,.9,.3,1) both}
.cw2 .cw2-plane{display:flex;animation:cw2-fly 4.2s cubic-bezier(.5,0,.5,1) 1.2s infinite}
.cw2 .cw2-tilt{transform:none}
@keyframes cw2-rise{from{opacity:0;transform:translateY(8px)}}
@keyframes cw2-pop{from{opacity:0;transform:scale(.85)}}
@keyframes cw2-fade{from{opacity:0}}
@keyframes cw2-burst{from{transform:translate(-50%,-50%) scale(0) rotate(0);opacity:0}50%{opacity:1}}
@keyframes cw2-blink{50%{opacity:.35}}
@keyframes cw2-fall{0%{transform:translate3d(0,-30px,0) rotate(0);opacity:0}8%{opacity:1}90%{opacity:1}100%{transform:translate3d(var(--dx,0px),330px,0) rotate(var(--rot,360deg));opacity:0}}
@keyframes cw2-halo{0%{transform:scale(.95);opacity:.45}100%{transform:scale(1.25);opacity:0}}
@keyframes cw2-grow{from{width:0}}
@keyframes cw2-draw{from{stroke-dasharray:0 1000}}
@keyframes cw2-fly{0%,48%{transform:translate(0,0)}56%{transform:translate(-6px,6px)}70%{transform:translate(74px,-74px) rotate(8deg);opacity:1}70.5%{opacity:0;transform:translate(-74px,74px)}71%{opacity:1}86%,100%{transform:translate(0,0)}}
.cw2-stage.cw2-go>*{animation:cw2-rise .45s cubic-bezier(.2,.8,.2,1) both}
.cw2-stage.cw2-go>*:nth-child(2){animation-delay:.04s}.cw2-stage.cw2-go>*:nth-child(3){animation-delay:.08s}.cw2-stage.cw2-go>*:nth-child(4){animation-delay:.12s}.cw2-stage.cw2-go>*:nth-child(5){animation-delay:.16s}.cw2-stage.cw2-go>*:nth-child(6){animation-delay:.2s}.cw2-stage.cw2-go>*:nth-child(7){animation-delay:.24s}.cw2-stage.cw2-go>*:nth-child(n+8){animation-delay:.28s}
.cw2-stage.cw2-go .cw2-rows>*{animation:cw2-rise .4s cubic-bezier(.2,.8,.2,1) both}
.cw2-stage.cw2-go .cw2-rows>*:nth-child(1){animation-delay:.08s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(2){animation-delay:.12s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(3){animation-delay:.16s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(4){animation-delay:.2s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(5){animation-delay:.24s}.cw2-stage.cw2-go .cw2-rows>*:nth-child(n+6){animation-delay:.28s}
.cw2 .cw2-pick{position:relative;background:var(--mg-paper,#fff);border:1px solid var(--cw2-line);border-radius:14px;padding:14px 16px;box-shadow:var(--cw2-shadow);transition:border-color .15s,background .15s,box-shadow .15s}
.cw2 .cw2-pick:hover:not(:disabled){border-color:color-mix(in srgb,var(--mg-ink,#151515) 16%,transparent)}
.cw2 .cw2-pick[aria-checked=true],.cw2 .cw2-pick[aria-pressed=true]{border-color:var(--cw2-accent);background:var(--cw2-wash);box-shadow:0 0 0 1px var(--cw2-accent)}
.cw2 .cw2-pick .cw2-pickmark{position:absolute;top:-9px;right:-9px;width:24px;height:24px;border-radius:999px;background:var(--cw2-accent);color:var(--cw2-on);display:flex;align-items:center;justify-content:center;animation:cw2-pop .3s cubic-bezier(.2,.8,.2,1) both}
.cw2 .cw2-bub{width:40px;height:40px;border-radius:999px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--cw2-fill2);color:var(--cw2-ink2)}
.cw2 .cw2-pick .cw2-bub{width:44px;height:44px;border-radius:999px;background:var(--cw2-fill2);color:var(--cw2-ink2)}
.cw2 .cw2-pick[aria-checked=true] .cw2-bub,.cw2 .cw2-pick[aria-pressed=true] .cw2-bub{background:color-mix(in srgb,var(--cw2-accent) 14%,var(--mg-paper,#fff));color:var(--cw2-ink)}
.cw2 .cw2-row{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;text-align:left;font:inherit;color:var(--mg-ink,#151515);background:var(--mg-paper,#fff);border:1px solid var(--cw2-line);border-radius:14px;padding:12px 16px;min-height:64px;cursor:pointer;text-decoration:none;box-shadow:var(--cw2-shadow);transition:border-color .15s,background .15s}
.cw2 .cw2-row:hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 16%,transparent)}
.cw2 .cw2-row:active{background:var(--cw2-fill)}

.cw2 .cw2-row .cw2-t{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.cw2 .cw2-row .cw2-t b{font-size:15px;font-weight:600}
.cw2 .cw2-row .cw2-t span{font-size:12.5px;color:var(--cw2-ink2);line-height:1.45}
.cw2 .cw2-sec{font-size:12.5px;font-weight:500;color:var(--cw2-ink3)}
.cw2 .cw2-new{display:inline-block;margin-left:8px;color:var(--mg-info,#2563eb);font-size:12px;font-weight:500;vertical-align:1px}
.cw2 .cw2-tog{display:block;width:40px;height:24px;border-radius:999px;background:var(--mg-track,#d4d4d8);position:relative;flex:none;transition:background .2s}
/* fixed-colour: a switch knob */.cw2 .cw2-tog::after{content:"";position:absolute;top:3px;left:3px;width:18px;height:18px;border-radius:999px;background:#fff;box-shadow:0 1px 2px rgba(0,0,0,.15);transition:left .25s cubic-bezier(.2,.8,.2,1)}
.cw2 .cw2-tog[data-on=true]{background:var(--cw2-accent)}
.cw2 .cw2-row[role=switch]>.cw2-tog{background-color:var(--mg-track,#d4d4d8)!important}.cw2 .cw2-row[role=switch]>.cw2-tog[data-on=true]{background-color:var(--cw2-accent)!important}.cw2 .cw2-tog[data-on=true]::after{left:19px;background:var(--brand-contrast,#fff)}
.cw2 .cw2-add{font:inherit;width:100%;height:44px;border:1px dashed color-mix(in srgb,var(--mg-ink,#151515) 16%,transparent);background:transparent;border-radius:12px;display:flex;align-items:center;justify-content:center;gap:6px;font-size:13px;color:var(--cw2-ink2);cursor:pointer;transition:border-color .15s,color .15s,background .15s}
.cw2 .cw2-add:hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 28%,transparent);color:var(--mg-ink,#151515);background:var(--cw2-fill)}
.cw2 .cw2-don .group{background:var(--mg-paper,#fff)!important;border:1px solid var(--cw2-line)!important;border-radius:14px!important;padding:12px 16px!important;min-height:64px;gap:14px!important;box-shadow:var(--cw2-shadow);transition:border-color .15s}
.cw2 .cw2-don .group:hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 16%,transparent)!important}
.cw2 .cw2-don .group>div:first-child{width:40px!important;height:40px!important;border-radius:999px!important;background:var(--cw2-fill2)!important;color:var(--cw2-ink2)!important}
.cw2 .cw2-don .group p:first-child{font-size:15px!important;font-weight:600!important;color:var(--mg-ink,#151515)!important}
.cw2 .cw2-don .group p:nth-child(2){font-size:12.5px!important;color:var(--cw2-ink2)!important}
.cw2-window{border-radius:16px!important;border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)!important;background:var(--mg-paper,#fff)!important;box-shadow:0 1px 3px #00000005,0 2px 7px #00000008,0 3px 14px #0000000a,0 7px 29px #0000000d,0 20px 80px #0000000f!important;padding:28px!important;color:var(--mg-ink,#151515)}
.cw2-window h2{font-size:20px!important;font-weight:600!important;letter-spacing:-.01em;line-height:1.25!important;font-family:inherit!important;color:var(--mg-ink,#151515)}
.cw2-window h2+p{margin-top:6px;font-size:14px!important;line-height:1.5;color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent)!important}
.cw2-window [data-slot=dialog-footer],.cw2-window footer{border-top:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);margin:20px -28px -28px;padding:16px 28px;background:var(--mg-paper,#fff);border-radius:0 0 16px 16px}
.cw2-shell label.uppercase,.cw2-window label.uppercase{font-size:12.5px!important;font-weight:500!important;letter-spacing:normal!important;text-transform:none!important;color:color-mix(in srgb,var(--mg-ink,#151515) 44%,transparent)!important}
/* Not bare fields: their container draws them (ticket name box, the stub's big price); this style's !important border and 14px text used to win over theirs. */
.cw2-shell input:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]):not(.cw2-bare),.cw2-shell textarea,.cw2-shell select,.cw2-window input:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]):not(.cw2-bare),.cw2-window textarea,.cw2-window select{border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 12%,transparent)!important;border-radius:10px!important;background:var(--mg-paper,#fff)!important;font-size:14px!important;transition:border-color .15s}
.cw2-shell input:focus,.cw2-shell textarea:focus,.cw2-shell select:focus,.cw2-window input:focus,.cw2-window textarea:focus,.cw2-window select:focus{border-color:var(--brand-color,#cc8450)!important;box-shadow:0 0 0 3px color-mix(in srgb,var(--brand-color,#cc8450) 14%,transparent)!important;outline:none!important}
.cw2-shell div.flex.items-center.border.rounded-lg,.cw2-window div.flex.items-center.border.rounded-lg{border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 12%,transparent)!important;border-radius:10px!important;background:var(--mg-paper,#fff)!important}
.cw2-shell div.flex.items-center.border.rounded-lg input,.cw2-window div.flex.items-center.border.rounded-lg input{border:0!important;border-radius:0!important;box-shadow:none!important}
.cw2-shell .rounded-xl.border,.cw2-shell .rounded-2xl.border,.cw2-window .rounded-xl.border,.cw2-window .rounded-2xl.border{border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)!important;border-radius:14px!important;background:var(--mg-paper,#fff)!important}
.cw2-shell .rounded-2xl.bg-zinc-50,.cw2-shell .rounded-xl.bg-zinc-50{background:var(--mg-paper,#fff)!important;border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)!important;border-radius:14px!important}
.cw2-window .flex.flex-wrap>button:not([data-slot]),.cw2-shell .flex.flex-wrap>button.border{border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 12%,transparent)!important;border-radius:10px!important;background:var(--mg-paper,#fff)!important;padding:8px 14px!important;font-weight:500;transition:border-color .15s,background .15s}
.cw2-window .flex.flex-wrap>button:not([data-slot]):hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 24%,transparent)!important}
.cw2-window .flex.flex-wrap>button[aria-pressed=true],.cw2-window .flex.flex-wrap>button[aria-checked=true],.cw2-window .flex.flex-wrap>button[data-state=on]{border-color:var(--brand-color,#cc8450)!important;background:color-mix(in srgb,var(--brand-color,#cc8450) 7%,var(--mg-paper,#fff))!important}
@media (prefers-reduced-motion:reduce){.cw2 *,.cw2 *::before,.cw2 *::after{animation:none!important;transition:none!important}.cw2 .cw2-rain{display:none}}

.cw2-shell{background:var(--mg-paper,#fff)!important;position:relative;overflow:hidden;--pw-c:var(--brand-color,#cc8450);--pw-cd:color-mix(in srgb,var(--brand-color,#cc8450) 70%,var(--mg-ink,#000));--pw-cl:color-mix(in srgb,var(--brand-color,#cc8450) 7%,var(--mg-paper,#fff))}
.cw2-shell>*{position:relative;z-index:1}
.cw2-wbadge{position:relative;width:52px;height:52px;border-radius:999px;background:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent);color:var(--mg-ink,#151515);display:flex;align-items:center;justify-content:center;flex:none;animation:cw2WinFade .4s ease-out .05s both}
.cw2-wbadge svg{width:24px;height:24px}
@keyframes cw2WinFade{from{opacity:0}}
@keyframes cw2WinRise{from{opacity:0;transform:translateY(8px)}}
.cw2-shell .cw2-wrise>*{animation:cw2WinRise .4s cubic-bezier(.2,.8,.2,1) both}
.cw2-shell .cw2-wrise>*:nth-child(2){animation-delay:.04s}.cw2-shell .cw2-wrise>*:nth-child(3){animation-delay:.08s}.cw2-shell .cw2-wrise>*:nth-child(4){animation-delay:.12s}.cw2-shell .cw2-wrise>*:nth-child(5){animation-delay:.16s}.cw2-shell .cw2-wrise>*:nth-child(6){animation-delay:.2s}.cw2-shell .cw2-wrise>*:nth-child(n+7){animation-delay:.24s}
.cw2-wsec{display:flex;align-items:center;gap:10px;margin:26px 0 10px;font-size:15px;font-weight:600;color:var(--mg-ink,#151515)}
.cw2-sq{width:26px;height:26px;border-radius:999px;background:color-mix(in srgb,var(--mg-ink,#151515) 6%,transparent);color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);display:flex;align-items:center;justify-content:center;flex:none}
.cw2-sq svg{width:14px;height:14px}
.cw2-tile{display:flex;align-items:center;gap:14px;width:100%;box-sizing:border-box;min-height:64px;padding:10px 12px 10px 16px;background:var(--mg-paper,#fff)!important;border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)!important;border-radius:14px!important;box-shadow:0 1px 2px rgba(0,0,0,.04),0 1px 4px rgba(0,0,0,.03)!important;font:inherit;text-align:left;color:var(--mg-ink,#151515);cursor:pointer;transition:border-color .15s,background .15s}
.cw2-tile:hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 16%,transparent)!important}
div.cw2-tile{cursor:default}div.cw2-tile:hover{border-color:color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)!important}
.cw2-tile[aria-checked=true]{border-color:var(--pw-c,#cc8450)!important;background:var(--pw-cl,#fbf1ea)!important}
.cw2-tile .cw2-ico{color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);display:flex;flex:none}
.cw2-tile .cw2-tt{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.cw2-tile .cw2-tt b{font-size:15px;font-weight:500}
.cw2-tile .cw2-tt span{font-size:13px;color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent)}
.cw2-tile .cw2-st{font-size:14px;color:color-mix(in srgb,var(--mg-ink,#151515) 64%,transparent);display:flex;align-items:center;gap:2px}
.cw2-ticketcard{position:relative;display:flex;background:var(--mg-paper,#fff);border-radius:14px;min-height:118px;border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent);box-shadow:0 1px 2px rgba(0,0,0,.04),0 1px 4px rgba(0,0,0,.03)}
.cw2-ticketcard .cw2-tear{position:relative;width:0;border-left:1px dashed color-mix(in srgb,var(--mg-ink,#151515) 14%,transparent);margin:14px 0}
.cw2-ticketcard .cw2-tear::before,.cw2-ticketcard .cw2-tear::after{content:"";position:absolute;left:-11px;width:20px;height:20px;border-radius:999px;background:var(--mg-paper,#fff);border:1px solid color-mix(in srgb,var(--mg-ink,#151515) 8%,transparent)}
.cw2-ticketcard .cw2-tear::before{top:-25px}.cw2-ticketcard .cw2-tear::after{bottom:-25px}
.cw2-shell .cw2-bare,.cw2-window .cw2-bare,.cw2-shell input.cw2-bare:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]),.cw2-window input.cw2-bare:not([type=checkbox]):not([type=radio]):not([role=switch]):not([type=range]){border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;height:auto!important;min-height:0!important;padding:0!important;outline:none!important}
.cw2-shell footer{background:var(--mg-paper,#fff)!important}
.cw2-bare{border:0!important;background:transparent!important;box-shadow:none!important;border-radius:0!important;height:auto!important;min-height:0!important;padding:0!important;outline:none!important}
.cw2-gbtn{font:inherit;font-size:14px;font-weight:500;background:color-mix(in srgb,var(--mg-ink,#151515) 4%,transparent);border:0;border-radius:10px;padding:0 14px;height:44px;display:inline-flex;align-items:center;gap:8px;cursor:pointer;color:var(--mg-ink,#151515)}
.cw2-gbtn:hover{background:color-mix(in srgb,var(--mg-ink,#151515) 7%,transparent)}.cw2-gbtn[data-danger]{color:var(--mg-danger,#c0392b)}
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
  "color-mix(in srgb, var(--cw2-accent) 40%, var(--mg-paper,#fff))",
  "#1f2a44",
  "color-mix(in srgb, var(--cw2-accent) 65%, var(--mg-paper,#fff))",
  "var(--cw2-edge)",
  "#d9cfc6",
];
