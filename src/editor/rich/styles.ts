/**
 * How the text looks while it is being written. The page it ends up on sets its
 * own type, so this only has to say what each thing IS: bigger is a heading, a
 * dot is a list.
 *
 * Every colour is a name with its light value (theme/namedColours.ts), so the
 * field follows a dark community like the page and the windows around it.
 */
export const INK = "var(--mg-ink,#18181B)";
export const SOFT_INK = "var(--mg-ink2,#52525B)";
export const MUTED_INK = "var(--mg-ink3,#71717A)";
export const FAINT_INK = "var(--mg-ink3,#A1A1AA)";
export const LINE = "var(--mg-line,#E4E4E7)";
export const PAPER = "var(--mg-paper,#fff)";
/** The community's colour as text and outlines: a darker shade of it when it is too pale to read, a lighter one on a dark community. */
export const BRAND_INK = "var(--editor-brand)";

/** One dash of `ch`: tests and pictures find the text through it. */
export const TEXT_CLASS = "cobuntu-rich-text";

/*
 * The text fills its field (flex), so a click anywhere in the empty part puts
 * the cursor in it. It is said here because a class name put together while the
 * app runs (`[&>.${TEXT_CLASS}]:flex-1`) is never seen by Tailwind, which reads
 * the source, and gets no style at all.
 */
export const RICH_TEXT_CSS = `
[data-editor-frame],[data-editor-pinned]{--editor-brand:var(--mg-brand-ink,color-mix(in srgb,var(--brand-color,#18181B) 78%,#000))}
@supports (color:oklch(from red l c h)){[data-editor-frame],[data-editor-pinned]{--editor-brand:var(--mg-brand-ink,oklch(from var(--brand-color,#18181B) min(l,0.52) c h))}}
.${TEXT_CLASS}{flex:1 0 auto;outline:none;font-size:15px;line-height:24px;color:var(--mg-ink,#27272A);overflow-wrap:anywhere;caret-color:${INK};white-space:pre-wrap}
.${TEXT_CLASS} ::selection{background:var(--mg-track,#CFE0F5)}
.${TEXT_CLASS} p{margin:0;min-height:24px}
.${TEXT_CLASS} :is(h1,h2,h3,h4,h5,h6){margin:4px 0 6px;font-family:var(--heading-font,inherit);font-weight:600;font-size:19px;line-height:26px;color:${INK}}
.${TEXT_CLASS} h1{font-size:22px;line-height:30px}
.${TEXT_CLASS} :is(h3,h4,h5,h6){font-size:16px;line-height:24px}
.${TEXT_CLASS} :is(strong,b){font-weight:600}
.${TEXT_CLASS} a{color:${BRAND_INK};text-decoration:underline;text-underline-offset:2px}
.${TEXT_CLASS} [data-mention]{color:${BRAND_INK};font-weight:500}
.${TEXT_CLASS} :is(ul,ol){margin:4px 0 14px;padding-left:20px}
.${TEXT_CLASS} li :is(ul,ol){margin-bottom:4px}
.${TEXT_CLASS} > :last-child{margin-bottom:0}
.${TEXT_CLASS} ul{list-style:disc}
.${TEXT_CLASS} ol{list-style:decimal}
.${TEXT_CLASS} li{margin:4px 0;padding-left:2px}
.${TEXT_CLASS} li::marker{color:${SOFT_INK}}
.${TEXT_CLASS} blockquote{margin:8px 0;padding-left:14px;border-left:3px solid ${LINE};color:${SOFT_INK}}
.${TEXT_CLASS} code{background:var(--mg-well-flat,#F4F4F5);border-radius:4px;padding:1px 4px;font-size:13.5px}
.${TEXT_CLASS} pre{margin:8px 0;padding:10px 12px;background:var(--mg-well-flat,#F4F4F5);border-radius:8px;font:13px/20px ui-monospace,SFMono-Regular,Menlo,monospace;color:${SOFT_INK};white-space:pre-wrap}
.${TEXT_CLASS} pre code{background:none;padding:0;font-size:inherit}
.${TEXT_CLASS} hr{margin:16px 0;border:0;border-top:1px solid ${LINE}}
.${TEXT_CLASS} hr.ProseMirror-selectednode{border-top-color:${INK}}
.${TEXT_CLASS} > :first-child{margin-top:0}
.${TEXT_CLASS} .is-empty.is-editor-empty::before{content:attr(data-placeholder);float:left;height:0;pointer-events:none;color:${FAINT_INK}}
[data-linking] .${TEXT_CLASS} .is-selected{background:var(--mg-track,#CFE0F5)}
@media (prefers-reduced-motion: no-preference){.cobuntu-photo-spin{animation:cobuntu-photo-spin .8s linear infinite}}
@keyframes cobuntu-photo-spin{to{transform:rotate(360deg)}}
.cobuntu-tools{scrollbar-width:none}
.cobuntu-tools::-webkit-scrollbar{display:none}
`;
