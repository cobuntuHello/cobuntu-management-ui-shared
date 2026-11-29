"use client";

/**
 * The playful layer of the v2 create wizard: motion, shapes, one accent.
 *
 * Approved 28 Nov 2026 ("a crossover of Luma and Duolingo", then "too much
 * colour, I love the animations, the shapes, the icons"). So:
 *
 *   - ONE accent, the community's brand colour (--brand-color; Cobuntu copper
 *     when none is set). No colour per step.
 *   - Buttons keep their design. Nothing here styles a button; the motion
 *     lives on cards, badges, the tracker and the celebrations.
 *   - Every animation is decoration: with reduced motion on, the screens are
 *     the same, still.
 *
 * Rendered once per wizard as a <style> React hoists and de-duplicates by href
 * (React 19 stylesheet precedence), so every component can ask for it.
 */
const CSS = `
.cw2{--cw2-accent:var(--brand-color,#cc8450);--cw2-edge:color-mix(in srgb,var(--cw2-accent) 78%,#000);--cw2-wash:color-mix(in srgb,var(--cw2-accent) 9%,#fff);--cw2-line:#efe6dd}
.cw2 .cw2-card{background:#fff;border:2px solid var(--cw2-line);border-bottom-width:4px;border-radius:18px;transition:transform .2s cubic-bezier(.3,1.6,.5,1),border-color .2s}
.cw2 .cw2-card[data-interactive]:hover{transform:translateY(-3px);border-color:var(--cw2-accent)}
.cw2 .cw2-rise{animation:cw2-rise .6s cubic-bezier(.2,.9,.3,1.15) both}
.cw2 .cw2-pop{animation:cw2-pop .5s cubic-bezier(.3,1.9,.5,1) both}
.cw2 .cw2-badge{background:var(--cw2-accent);color:#fff;box-shadow:0 5px 0 var(--cw2-edge);transform:rotate(-6deg);animation:cw2-badge-in .8s cubic-bezier(.3,1.7,.5,1) .15s both,cw2-wiggle 5s ease-in-out 2.2s infinite}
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
@media (prefers-reduced-motion:reduce){.cw2 *,.cw2 *::before,.cw2 *::after{animation:none!important;transition:none!important}.cw2 .cw2-rain{display:none}}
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

/** Brand-neutral confetti for the celebrations: the accent plus quiet companions. */
export const CONFETTI = [
  "var(--cw2-accent)",
  "#e8c9ae",
  "#1f2a44",
  "#f2b880",
  "var(--cw2-edge)",
  "#d9cfc6",
];
