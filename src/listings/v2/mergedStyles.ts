/**
 * The merged listing page's styles (merged.tsx), scoped under `.cbtl`, added
 * after LISTING_PAGE_CSS only when `design="merged"`.
 *
 * `--cbtl-tint` is the ONE accent: the community's brand colour (the theme's
 * `tint`, else its `brand`). The playful parts follow the create wizard's
 * motion (src/create/v2/motion.tsx): parts rise in one after another, a
 * picked card's check pops. The chunky 3D edge sits ONLY on things you pick
 * (add-on cards, answer choices); information stays flat with a thin line.
 * Buttons keep the page's normal button. Reduced motion turns it all off.
 */
export const MERGED_CSS = `
.cbtl[data-design="merged"]{--cbtl-tint:var(--cbtl-tint-in,var(--cbtl-commit));--cbtl-gold:#e0a94e;--cbtl-gold-soft:#fbf1de}
.cbtl[data-design="merged"] .cbtl-inner{gap:22px;padding-bottom:0}
.cbtm-kicker{display:block;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--cbtl-muted)}
.cbtm-link{background:none;border:0;padding:0 2px;min-height:44px;font-weight:600;font-size:13px;color:var(--cbtl-ink);text-decoration:underline;text-underline-offset:3px;cursor:pointer}
.cbtm-link[data-danger]{color:var(--cbtl-red)}
@keyframes cbtm-rise{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes cbtm-pop{0%{transform:scale(.4)}70%{transform:scale(1.15)}100%{transform:scale(1)}}
.cbtm-rise>*{animation:cbtm-rise .45s cubic-bezier(.2,.8,.2,1) both}
.cbtm-rise>*:nth-child(2){animation-delay:60ms}.cbtm-rise>*:nth-child(3){animation-delay:120ms}.cbtm-rise>*:nth-child(4){animation-delay:180ms}.cbtm-rise>*:nth-child(5){animation-delay:240ms}.cbtm-rise>*:nth-child(n+6){animation-delay:300ms}

/* ── the banner, option A: the stamp (bannerInk.ts) ── */
.cbtm-ban{--cbtm-ink:#e0a94e;position:relative;overflow:hidden;isolation:isolate;display:flex;gap:32px;align-items:center;min-height:260px;padding:30px 36px;border-radius:var(--cbtl-radius);background-color:var(--cbtm-ground,var(--cbtl-tint));color:var(--cbtm-ink)}
.cbtm-ban-grain{position:absolute;inset:0;z-index:0;pointer-events:none;opacity:.32;mix-blend-mode:overlay;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E"),url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='360' height='360'%3E%3Cfilter id='f'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.012 .35' numOctaves='3' seed='7' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23f)'/%3E%3C/svg%3E");background-size:220px 220px,360px 360px}
.cbtm-ban-text{position:relative;z-index:1;flex:1 1 0;min-width:0;align-self:stretch;display:flex;flex-direction:column;justify-content:space-between;gap:18px}
.cbtm-ban-top{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.cbtm-ban-badge{display:inline-flex;align-items:center;gap:8px;min-height:32px;padding:0 14px;border:1px solid currentColor;border-radius:999px;font-size:11px;font-weight:500;letter-spacing:.16em;text-transform:uppercase;line-height:1.2}
.cbtm-ban-badge[data-tone="wait"]{border-style:dashed}
.cbtm-ban-badge[data-tone="paused"],.cbtm-ban-badge[data-tone="closed"]{opacity:.75}
.cbtm-ban-count{font-size:11px;font-weight:500;letter-spacing:.16em;text-transform:uppercase;opacity:.85}
.cbtm-ban-title{margin:0;font-family:var(--cbtm-font,var(--cbtl-display));font-weight:var(--cbtm-font-weight,400);font-size:52px;line-height:.98;letter-spacing:.005em;text-transform:uppercase;overflow-wrap:anywhere;text-wrap:balance;color:inherit}
.cbtm-ban-meta{display:flex;flex-direction:column;gap:8px}
.cbtm-ban-date{font-size:12px;font-weight:500;letter-spacing:.16em;text-transform:uppercase;line-height:1.5}
.cbtm-ban-foot{font-size:11px;letter-spacing:.16em;text-transform:uppercase;opacity:.8}
.cbtm-ban-stamp{position:relative;z-index:1;flex:none;width:200px;height:200px;display:flex;align-items:center;justify-content:center}
.cbtm-ban-stamp img{max-width:100%;max-height:100%;object-fit:contain;display:block}
.cbtm-ban-stamp:not([data-printed]) img{border-radius:12px}
.cbtm-ban[data-size="drawer"]{min-height:0;padding:16px 18px;gap:14px;border-radius:14px}
.cbtm-ban[data-size="drawer"] .cbtm-ban-text{gap:10px}
.cbtm-ban[data-size="drawer"] .cbtm-ban-title{font-size:26px}
.cbtm-ban[data-size="drawer"] .cbtm-ban-badge{min-height:26px;padding:0 10px;font-size:10px;letter-spacing:.06em}
.cbtm-ban[data-size="drawer"] .cbtm-ban-stamp{width:72px;height:72px;align-self:flex-start}
.cbtm-ban[data-size="drawer"] .cbtm-ban-date{font-size:10px;letter-spacing:.12em}
.cbtm-ban[data-size="drawer"] .cbtm-ban-foot{font-size:10px;letter-spacing:.12em}
.cbtm-logo{flex:none;display:inline-flex;align-items:center;justify-content:center;overflow:hidden;border-radius:7px;background:#fff;border:1px solid rgba(0,0,0,.08)}
.cbtm-logo img{width:100%;height:100%;object-fit:cover}
.cbtm-logo i{font-style:normal;font-size:11px;font-weight:700;color:var(--cbtl-ink)}

/* ── where it is now ── */
.cbtm-track{background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius);padding:16px 18px 18px}
.cbtm-track-row{list-style:none;margin:14px 0 0;padding:0;display:grid}
.cbtm-track-row li{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:4px;font-size:13px}
.cbtm-track-row li:not([data-last])::after{content:"";position:absolute;top:22px;left:calc(50% + 26px);right:calc(-50% + 26px);height:3px;border-radius:2px;background:var(--cbtl-line)}
.cbtm-track-row li[data-state="done"]:not([data-last])::after{background:var(--cbtl-ink);transform-origin:left center;animation:cbtm-grow .7s ease-out calc(var(--i,0) * .25s + .3s) both}
.cbtm-node{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;border:2px solid var(--cbtl-line);color:var(--cbtl-faint);background:var(--cbtl-card);margin-bottom:6px}
li[data-state="done"] .cbtm-node{background:var(--cbtl-ink);border-color:var(--cbtl-ink);color:#fff;animation:cbtm-pop .5s cubic-bezier(.3,1.9,.5,1) calc(var(--i,0) * .25s) both}
li[data-state="now"] .cbtm-node{position:relative;border-color:var(--cbtl-ink);color:var(--cbtl-ink);box-shadow:0 0 0 4px color-mix(in srgb,var(--cbtl-tint) 18%,transparent);animation:cbtm-pop .5s cubic-bezier(.3,1.9,.5,1) calc(var(--i,0) * .25s) both,cbtm-bob 2.4s ease-in-out 1.8s infinite}
li[data-state="now"] .cbtm-node::after{content:"";position:absolute;inset:-8px;border-radius:17px;border:2px solid var(--cbtl-ink);opacity:0;pointer-events:none;animation:cbtm-halo 2.4s ease-out 1.8s infinite}
@keyframes cbtm-grow{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes cbtm-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-5px)}}
@keyframes cbtm-halo{0%{transform:scale(.9);opacity:.5}100%{transform:scale(1.3);opacity:0}}
.cbtm-track-row b{font-weight:var(--cbtl-strong)}
li[data-state="next"] b{color:var(--cbtl-faint)}
.cbtm-track-row small{font-size:11.5px;color:var(--cbtl-muted)}
li[data-state="now"] small{color:var(--cbtl-ink);font-weight:600}

/* ── the strip ── */
.cbtm-strip{display:grid;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius)}
.cbtm-strip-it{display:flex;gap:12px;align-items:center;padding:14px 16px;min-width:0}
.cbtm-strip-it+.cbtm-strip-it{border-left:1px solid var(--cbtl-line)}
.cbtm-strip-it>span:last-child{display:flex;flex-direction:column;min-width:0}
.cbtm-strip-it small{font-size:11.5px;color:var(--cbtl-muted)}
.cbtm-strip-it b{font-size:14px;font-weight:var(--cbtl-strong);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cbtm-strip-ic{flex:none;width:34px;height:34px;border-radius:10px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-blue-soft);color:var(--cbtl-blue-ink)}
.cbtm-strip-ic[data-tone="green"]{background:var(--cbtl-green-soft);color:var(--cbtl-green-ink)}
.cbtm-strip-ic[data-tone="amber"]{background:var(--cbtl-amber-soft);color:var(--cbtl-amber-ink)}

/* ── a section's heading ── */
.cbtm-sec{display:flex;flex-direction:column;gap:14px;margin-top:14px;scroll-margin-top:24px}
.cbtm-sh{display:flex;gap:14px;align-items:flex-start}
.cbtm-sh h2{margin:4px 0 0;font-family:var(--cbtl-display);font-weight:var(--cbtl-strong);font-size:24px;letter-spacing:-.01em}
.cbtm-sh p{margin:4px 0 0;font-size:13px;color:var(--cbtl-muted)}
.cbtm-sh-badge{position:relative;flex:none;width:46px;height:46px;border-radius:13px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-ink);color:#fff;transform:rotate(-6deg);box-shadow:0 3px 0 color-mix(in srgb,var(--cbtl-ink) 70%,#000)}
.cbtm-sh-badge i{position:absolute;width:7px;height:7px;background:var(--cbtl-gold);clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
.cbtm-sh-badge i:first-of-type{top:-9px;left:-9px;width:10px;height:10px}
.cbtm-sh-badge i:last-of-type{bottom:-6px;right:-8px}

/* ── packages, side by side ── */
.cbtm-pt{background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius);overflow:hidden}
.cbtm-pt-row{display:grid;grid-template-columns:120px repeat(var(--cols),minmax(0,1fr))}
.cbtm-pt-row+.cbtm-pt-row{border-top:1px solid var(--cbtl-line-soft)}
.cbtm-pt-label{padding:14px 12px;font-size:11.5px;font-weight:600;color:var(--cbtl-muted)}
.cbtm-pt-cell{padding:14px 14px;display:flex;flex-direction:column;gap:6px;font-size:13px;min-width:0}
.cbtm-pt-cell[data-now]{background:color-mix(in srgb,var(--cbtl-tint) 7%,var(--cbtl-card))}
.cbtm-pt-cell[data-staged]{background:var(--cbtl-gold-soft)}
.cbtm-pt-head .cbtm-pt-cell{flex-direction:row;align-items:center;gap:10px;font-size:15px}
.cbtm-pt-ic{width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;color:var(--cbtl-muted)}
[data-now]>.cbtm-pt-ic,[data-staged]>.cbtm-pt-ic{background:var(--cbtl-ink);color:#fff;animation:cbtm-pop .35s ease-out}
.cbtm-pt-rate{font-family:var(--cbtl-display);font-size:28px;font-weight:var(--cbtl-strong);letter-spacing:-.02em}
.cbtm-pt-pt{display:flex;gap:6px;align-items:flex-start;line-height:1.35}
.cbtm-pt-pt svg{flex:none;margin-top:2px;color:var(--cbtl-green-ink)}
.cbtm-pt-pt[data-yours]{color:var(--cbtl-muted)}
.cbtm-pt-pt i{font-style:normal;color:var(--cbtl-faint)}
.cbtm-pt-none{color:var(--cbtl-faint)}
.cbtm-pt-keep b{font-size:17px;font-weight:var(--cbtl-strong);color:var(--cbtl-green-ink)}
.cbtm-pt-keep small{display:block;font-size:11.5px;color:var(--cbtl-muted)}
.cbtm-pt-yours{min-height:40px;display:flex;align-items:center;justify-content:center;font-weight:600;font-size:13px}
.cbtm-pt [data-row="ask"] .cbtl-hbtn{width:100%;min-height:44px}

/* ── empty sections: the place stays, ghosts and one line ── */
.cbtm-empty{position:relative;display:flex;flex-direction:column;align-items:center;text-align:center;gap:8px;padding:28px 24px 24px;border:2px dashed var(--cbtl-line);border-radius:var(--cbtl-radius);background:var(--cbtl-card)}
.cbtm-empty b{font-size:15px;font-weight:var(--cbtl-strong)}
.cbtm-empty p{margin:0;max-width:460px;font-size:13px;color:var(--cbtl-muted)}
.cbtm-empty-badge{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-sand);color:var(--cbtl-muted);transform:rotate(-6deg)}
.cbtm-empty-ghosts,.cbtm-empty-cards{display:flex;gap:10px;width:100%;max-width:520px;margin-bottom:8px}
.cbtm-empty-ghosts i,.cbtm-empty-cards i{flex:1;height:54px;border-radius:10px;border:1.5px dashed var(--cbtl-line);background:repeating-linear-gradient(135deg,transparent 0 8px,var(--cbtl-line-soft) 8px 9px)}
.cbtm-empty-cards i{height:84px}

/* ── add-ons ── */
.cbtm-incl{display:flex;gap:10px 16px;align-items:center;flex-wrap:wrap;padding:12px 16px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:12px;font-size:13px}
.cbtm-incl>b{font-weight:var(--cbtl-strong)}
.cbtm-incl span{display:inline-flex;gap:6px;align-items:center}
.cbtm-incl span svg{color:var(--cbtl-green-ink)}
.cbtm-incl em{margin-left:auto;font-style:normal;color:var(--cbtl-muted)}
.cbtm-ao-k{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;align-items:baseline}
.cbtm-ao-k small{font-size:12px;color:var(--cbtl-muted)}
.cbtm-aos{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.cbtm-ao{all:unset;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;background:var(--cbtl-card);border:1.5px solid var(--cbtl-line);border-radius:var(--cbtl-radius);animation:cbtm-rise .45s cubic-bezier(.2,.8,.2,1) both;font-size:13px;color:var(--cbtl-ink)}
.cbtm-ao[data-pick]{cursor:pointer;border-bottom-width:5px;transition:transform .12s,border-color .12s}
.cbtm-ao[data-pick]:hover{transform:translateY(-2px)}
.cbtm-ao[data-pick]:active{transform:translateY(2px);border-bottom-width:2px;margin-bottom:3px}
.cbtm-ao[data-pick]:focus-visible{outline:3px solid color-mix(in srgb,var(--cbtl-tint) 45%,transparent);outline-offset:2px}
.cbtm-ao[data-state="picked"]{border-color:var(--cbtl-ink)}
.cbtm-ao-stage{position:relative;display:block;height:150px;background:var(--cbtl-sand);overflow:hidden}
.cbtm-ao-img{width:100%;height:100%;object-fit:cover;display:block}
.cbtm-ao-frame{position:absolute;inset:16px 22% 0;border-radius:12px 12px 0 0;overflow:hidden;box-shadow:0 8px 20px rgba(0,0,0,.18);transform:rotate(-3deg) translateY(6px);background:#fff}
.cbtm-ao-frame[data-mark="whatsapp"]{border:6px solid #dcf8c6;border-bottom:0}
.cbtm-ao-frame[data-mark="instagram"]{border:6px solid #fff;border-bottom:0}
.cbtm-ao-frame img{width:100%;height:100%;object-fit:cover;display:block}
.cbtm-ao-glyph{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--cbtl-tint) 10%,var(--cbtl-sand))}
.cbtm-ao-mk{position:absolute;left:14px;bottom:12px;border-radius:9px;box-shadow:0 0 0 3px #fff}
.cbtm-ao-tick{position:absolute;right:12px;top:12px;width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-ink);color:#fff;animation:cbtm-pop .35s ease-out}
.cbtm-ao-body{flex:1;display:flex;flex-direction:column;gap:6px;padding:14px 14px 14px}
.cbtm-ao-name{font-size:16px;font-weight:var(--cbtl-strong);line-height:1.25}
.cbtm-ao-desc{color:var(--cbtl-muted);line-height:1.45}
.cbtm-ao-foot{margin-top:auto;padding-top:10px;display:flex;align-items:flex-end;justify-content:space-between;gap:10px}
.cbtm-ao-price b{font-size:22px;font-weight:var(--cbtl-strong);letter-spacing:-.01em}
.cbtm-ao-price small{margin-left:5px;font-size:12px;color:var(--cbtl-muted)}
.cbtm-ao-btn{min-height:44px;pointer-events:none}
.cbtm-ao-st{display:flex;flex-direction:column;align-items:flex-end;text-align:right;gap:2px;font-size:12px}
.cbtm-ao-st b{font-weight:var(--cbtl-strong)}
.cbtm-ao-st small{color:var(--cbtl-muted)}
.cbtm-ao-st[data-tone="good"] b{color:var(--cbtl-green-ink)}
.cbtm-ao-st[data-tone="bad"] b{color:var(--cbtl-red)}
.cbtl{--cbtm-due:#c2410c}
.cbtm-ao[data-failed]{border-color:var(--cbtm-due);box-shadow:0 0 0 3px color-mix(in srgb,var(--cbtm-due) 12%,transparent)}
.cbtm-ao-why{display:flex;gap:10px;align-items:flex-start;padding:10px 12px;border-radius:10px;background:color-mix(in srgb,var(--cbtm-due) 8%,var(--cbtl-card));color:var(--cbtm-due);font-size:13px;line-height:1.45}
.cbtm-ao-why svg{flex:none;margin-top:1px}
.cbtm-ao-why>span{color:var(--cbtl-ink)}
.cbtm-ao-why b{display:block;font-weight:var(--cbtl-strong);color:var(--cbtm-due)}
.cbtm-ao-foot[data-pay]{justify-content:flex-start}
.cbtm-ao-acts{display:flex;align-items:center;gap:16px;flex-wrap:wrap}
.cbtm-ao-acts .cbtl-hbtn{min-height:44px;text-decoration:none}
.cbtm-ao-acts .cbtm-link{min-height:44px}
.cbtm-pm,.cbtm-am{flex:none;display:inline-flex;align-items:center;justify-content:center;border-radius:8px}
.cbtm-am{background:color-mix(in srgb,var(--cbtl-tint) 12%,#fff);color:var(--cbtl-tint)}

/* ── terms ── */
.cbtm-deal{display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr);background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius)}
.cbtm-deal>div{padding:18px}
.cbtm-deal-how{border-left:1px solid var(--cbtl-line)}
.cbtm-deal-top{display:flex;gap:12px;align-items:center;margin:12px 0 16px}
.cbtm-deal-top>span:last-child{display:flex;flex-direction:column}
.cbtm-deal-top b{font-family:var(--cbtl-display);font-size:20px;font-weight:var(--cbtl-strong)}
.cbtm-deal-top small{font-size:12px;color:var(--cbtl-muted)}
.cbtm-facts{display:grid;grid-template-columns:1fr 1fr;gap:14px;border-top:1px solid var(--cbtl-line-soft);padding-top:14px}
.cbtm-fact{display:flex;gap:10px}
.cbtm-fact>span:last-child{display:flex;flex-direction:column;min-width:0}
.cbtm-fact small{font-size:11.5px;color:var(--cbtl-muted)}
.cbtm-fact b{font-weight:var(--cbtl-strong);font-size:13px}
.cbtm-fact-ic{flex:none;width:28px;height:28px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-sand);color:var(--cbtl-muted)}
.cbtm-tl{list-style:none;margin:12px 0 0;padding:0;display:flex;flex-direction:column;gap:14px}
.cbtm-tl li{display:flex;gap:12px;font-size:13px}
.cbtm-tl li>span:last-child{display:flex;flex-direction:column}
.cbtm-tl small{font-size:11.5px;color:var(--cbtl-muted)}
.cbtm-tl-ic{flex:none;width:30px;height:30px;border-radius:9px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-ink);color:#fff}
.cbtm-tl li[data-future] .cbtm-tl-ic{background:var(--cbtl-card);border:1.5px solid var(--cbtl-line);color:var(--cbtl-faint)}
.cbtm-tl li[data-future] .cbtm-tl-text{color:var(--cbtl-faint)}
.cbtm-away{display:flex;gap:12px 20px;align-items:center;justify-content:space-between;flex-wrap:wrap;margin:0;padding:0 4px;font-size:12.5px;color:var(--cbtl-muted)}
.cbtm-away b{color:var(--cbtl-ink)}
.cbtm-away-links{display:flex;gap:16px}

/* ── footer C ── */
/* A floating dock: whole (four borders, four corners) and 12px off the bottom, so it never reads as cut off,
   whether it is stuck over the page or resting at its end, and whatever padding the host puts under it. */
.cbtm-foot{position:sticky;bottom:max(12px,env(safe-area-inset-bottom));z-index:40;display:flex;align-items:center;gap:14px;margin:24px -20px 0;padding:12px 20px;background:color-mix(in srgb,var(--cbtl-card) 94%,transparent);backdrop-filter:blur(10px);border:1px solid var(--cbtl-line);border-radius:16px;box-shadow:0 10px 30px -12px rgba(0,0,0,.22)}
.cbtm-foot-k{flex:none;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase;color:var(--cbtl-muted)}
/* overflow:clip plus a clip margin: long rows still end at the edge, but a token's ring, focus outline and dot are not shaved. */
.cbtm-foot-toks{flex:1 1 auto;min-width:0;display:flex;align-items:center;gap:8px;overflow:clip;overflow-clip-margin:8px}
.cbtm-tok{flex:0 1 auto;min-width:0;display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 12px 0 8px;border:1px solid var(--cbtl-line);border-radius:12px;background:var(--cbtl-card);font-size:13px;cursor:pointer;white-space:nowrap}
.cbtm-tok:disabled{cursor:default}
.cbtm-tok b{font-weight:var(--cbtl-strong);overflow:hidden;text-overflow:ellipsis}
.cbtm-tok small{color:var(--cbtl-muted)}
.cbtm-tok s{color:var(--cbtl-faint)}
.cbtm-tok[data-chg]{border-color:var(--cbtl-gold);background:var(--cbtl-gold-soft)}
.cbtm-tok[aria-expanded="true"]{border-color:var(--cbtl-ink);box-shadow:0 0 0 1px var(--cbtl-ink)}
.cbtm-tok[data-no] b{text-decoration:line-through;color:var(--cbtl-muted)}
.cbtm-tok-ck{width:26px;height:26px;border-radius:8px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-ink);color:#fff}
.cbtm-tok[data-no] .cbtm-tok-ck{background:var(--cbtl-sand);color:var(--cbtl-muted)}
.cbtm-marks{display:flex}.cbtm-marks>*+*{margin-left:-8px;box-shadow:0 0 0 2px #fff}
.cbtm-plus{color:var(--cbtl-faint);font-size:16px}
.cbtm-foot-end{flex:none;display:flex;align-items:center;gap:12px}
.cbtm-chat{width:44px;height:44px;border-radius:12px;border:1px solid var(--cbtl-line);background:var(--cbtl-card);display:flex;align-items:center;justify-content:center;cursor:pointer}
.cbtm-chat:hover svg{animation:cbtm-fly .6s ease-in-out}
@keyframes cbtm-fly{50%{transform:translate(3px,-3px) rotate(-8deg)}}
.cbtm-total{display:flex;flex-direction:column;align-items:flex-end;line-height:1.15}
.cbtm-total b{font-size:20px;font-weight:var(--cbtl-strong)}
.cbtm-total small{font-size:11.5px;color:var(--cbtl-muted)}
.cbtm-submit{display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 20px;border:0;border-radius:10px;background:var(--cbtl-commit);color:#fff;font-weight:700;font-size:14px;cursor:pointer}
.cbtm-submit:disabled{opacity:.4;cursor:not-allowed}
a.cbtm-submit{text-decoration:none}
.cbtm-tok[data-due]{position:relative;border-color:var(--cbtm-due);color:var(--cbtm-due);overflow:visible}
.cbtm-dot{position:absolute;top:-4px;right:-4px;width:12px;height:12px;border-radius:50%;background:var(--cbtm-due);border:2px solid #fff}
.cbtm-total[data-due] b{color:var(--cbtl-ink)}
@media (max-width:640px){.cbtm-total[data-due]{display:none}}
.cbtm-wait{display:flex;flex-direction:column;gap:10px;padding:14px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:14px}
.cbtm-wait-row{display:flex;align-items:center;gap:12px;padding:12px;border-radius:12px;background:var(--cbtl-sand)}
.cbtm-wait-row>span{flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.cbtm-wait-row b{font-size:14px;font-weight:var(--cbtl-strong)}
.cbtm-wait-row small{display:flex;gap:6px;align-items:flex-start;font-size:12.5px;color:var(--cbtl-muted);line-height:1.4}
.cbtm-wait-row small svg{flex:none;margin-top:1px}
.cbtm-wait-amt{flex:none;font-size:14px}
.cbtm-wait p{margin:0;font-size:12.5px;line-height:1.45;color:var(--cbtl-muted)}
.cbtm-pop{position:absolute;bottom:calc(100% + 8px);left:120px;width:min(400px,calc(100% - 32px));background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.14);animation:cbtm-rise .25s ease-out}
.cbtm-pop-head{display:flex;justify-content:space-between;gap:10px;padding:14px 16px;border-bottom:1px solid var(--cbtl-line-soft)}
.cbtm-pop-head small{color:var(--cbtl-muted);font-size:12px}
.cbtm-pop ul{list-style:none;margin:0;padding:4px 0;max-height:360px;overflow:auto}
.cbtm-pop li{display:flex;align-items:center;gap:12px;padding:4px 8px 4px 16px;font-size:13.5px}
.cbtm-pop li>span:not(.cbtm-pm):not(.cbtm-am){flex:1;min-width:0}
.cbtm-x{width:44px;height:44px;border:0;background:none;color:var(--cbtl-faint);display:flex;align-items:center;justify-content:center;cursor:pointer;border-radius:10px}
.cbtm-x:hover{background:var(--cbtl-sand);color:var(--cbtl-ink)}
.cbtm-pop-foot{display:block;padding:12px 16px;border-top:1px solid var(--cbtl-line-soft);font-size:12px;color:var(--cbtl-muted)}

/* ── the community's seat beside the chat ── */
.cbtm-dh{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:10px 12px 10px 18px;border-bottom:1px solid var(--cbtl-line);background:var(--cbtl-card)}
.cbtm-dh>span{display:flex;align-items:center;gap:4px}
.cbtm-dh-a{display:inline-flex;align-items:center;gap:6px;min-height:44px;padding:0 8px;font-size:13px;color:var(--cbtl-ink);text-decoration:none}
.cbtl-drw .cbtm-asks .cbtm-sh h2{font-size:18px;margin-top:2px}.cbtl-drw .cbtm-asks .cbtm-sh-badge{width:38px;height:38px}
.cbtm-rq{display:flex;flex-direction:column;gap:8px;padding:14px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:14px;overflow:hidden}
.cbtm-rq p{margin:0;font-size:13px;color:var(--cbtl-muted);line-height:1.45}
.cbtm-rq-title{font-size:16px;font-weight:var(--cbtl-strong)}
.cbtm-rq-stage{display:block;margin:-14px -14px 4px;height:104px;background:var(--cbtl-sand);position:relative;overflow:hidden}
.cbtm-rq-stage>img{width:100%;height:100%;object-fit:cover}
.cbtm-rq-stage>.cbtm-pm,.cbtm-rq-stage>.cbtm-am{position:absolute;inset:0;margin:auto}
.cbtm-rq-cmp{display:grid;grid-template-columns:1fr auto 1fr;gap:10px;align-items:center}
.cbtm-rq-cmp>span{display:flex;flex-direction:column;padding:10px;border:1px solid var(--cbtl-line);border-radius:10px}
.cbtm-rq-cmp small{font-size:11.5px;color:var(--cbtl-muted)}
.cbtm-rq-cmp b{font-size:15px}
.cbtm-ch{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px}
.cbtm-ch-b{display:flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 10px;border:1.5px solid var(--cbtl-line);border-bottom-width:4px;border-radius:12px;background:var(--cbtl-card);font-weight:600;cursor:pointer}
.cbtm-ch-b:active{transform:translateY(2px);border-bottom-width:2px}
.cbtm-ch-b[aria-checked="true"]{border-color:var(--cbtl-ink)}
.cbtm-ch-b[aria-checked="true"] svg{animation:cbtm-pop .3s ease-out}
.cbtm-ern-row{display:grid;grid-template-columns:repeat(3,1fr);margin-top:10px;border:1px solid var(--cbtl-line);border-radius:12px;background:var(--cbtl-card)}
.cbtm-ern-row>span{display:flex;flex-direction:column;padding:10px 12px}
.cbtm-ern-row>span+span{border-left:1px solid var(--cbtl-line)}
.cbtm-ern-row small{font-size:11.5px;color:var(--cbtl-muted)}
.cbtm-ern-row b{font-size:16px;font-weight:var(--cbtl-strong)}
.cbtm-afoot{display:flex;flex-direction:column;gap:10px;padding:14px 16px;border-top:1px solid var(--cbtl-line);background:var(--cbtl-card)}
.cbtm-afoot .cbtm-foot-toks{flex-wrap:wrap;overflow:visible}
.cbtm-afoot[data-page]{position:sticky;bottom:max(12px,env(safe-area-inset-bottom));z-index:40;margin-top:24px;border:1px solid var(--cbtl-line);border-radius:16px;box-shadow:0 10px 30px -12px rgba(0,0,0,.22)}
.cbtm-afoot-end{display:flex;align-items:flex-end;justify-content:space-between;gap:12px}
.cbtm-afoot-end>span{display:flex;flex-direction:column;font-size:12px;color:var(--cbtl-muted)}
.cbtm-afoot-end b{font-size:16px;color:var(--cbtl-ink)}
.cbtm-asks{display:flex;flex-direction:column;gap:12px}
.cbtm-asks-h{display:flex;flex-direction:column}
.cbtm-asks-h b{font-family:var(--cbtl-display);font-size:18px;font-weight:var(--cbtl-strong)}
.cbtm-asks-h small{font-size:12.5px;color:var(--cbtl-muted)}

/* ── your booking (board 14d): rows that open in place ── */
.cbtm-bk{display:flex;flex-direction:column;gap:10px}
.cbtm-bk-lock{margin:0;padding:12px 16px;border-radius:12px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);font-size:13px;color:var(--cbtl-muted)}
.cbtm-bk-row{border:1px solid var(--cbtl-line);border-radius:14px;background:var(--cbtl-card);overflow:hidden}
.cbtm-bk-head{all:unset;box-sizing:border-box;display:flex;align-items:center;gap:12px;width:100%;min-height:58px;padding:0 18px;cursor:pointer;font-size:15px}
.cbtm-bk-head:focus-visible{outline:2px solid var(--cbtl-tint);outline-offset:-2px}
.cbtm-bk-head b{flex:1;font-weight:var(--cbtl-strong)}
.cbtm-bk-head b i{font-style:normal;font-weight:400;font-size:12px;color:var(--cbtl-faint);margin-left:8px}
.cbtm-bk-sum{font-size:13px;color:var(--cbtl-muted);text-align:right}
.cbtm-bk-sum[data-needed=true]{color:var(--cbtl-red)}
.cbtm-bk-state{width:24px;height:24px;flex:none;border-radius:50%;border:1.5px dashed var(--cbtl-line);display:inline-flex;align-items:center;justify-content:center}
.cbtm-bk-state[data-done=true]{border:0;background:var(--cbtl-green-ink);color:#fff}
.cbtm-bk-body{display:flex;flex-direction:column;gap:16px;padding:16px 18px 20px;border-top:1px solid var(--cbtl-line)}
.cbtm-bk-body .cbtl-choice{min-height:44px;padding:0 16px}
.cbtm-bk-guests{display:flex;align-items:center;gap:12px 16px;flex-wrap:wrap}
.cbtm-step{display:inline-flex;align-items:center;border:1px solid var(--cbtl-line);border-radius:12px;overflow:hidden;background:var(--cbtl-bg)}
.cbtm-step button{all:unset;width:44px;height:44px;display:inline-flex;align-items:center;justify-content:center;cursor:pointer}
.cbtm-step button:disabled{opacity:.35;cursor:default}
.cbtm-step button:focus-visible{outline:2px solid var(--cbtl-tint);outline-offset:-2px}
.cbtm-step input{width:64px;height:44px;border:0;border-left:1px solid var(--cbtl-line);border-right:1px solid var(--cbtl-line);text-align:center;font:inherit;font-size:16px;background:transparent;color:inherit;-moz-appearance:textfield}
.cbtm-step input::-webkit-inner-spin-button,.cbtm-step input::-webkit-outer-spin-button{-webkit-appearance:none;margin:0}
.cbtm-bk-saved{display:inline-flex;align-items:center;gap:6px;font-size:13px;color:var(--cbtl-green-ink)}
.cbtm-bk-foot{display:flex;align-items:center;gap:14px}
.cbtm-bk-card{display:flex;align-items:center;justify-content:space-between;gap:12px 16px;flex-wrap:wrap;padding:12px 18px;border:1px solid var(--cbtl-line);border-radius:14px;background:var(--cbtl-card)}
.cbtm-bk-card-l{display:inline-flex;align-items:center;gap:12px}
.cbtm-bk-card-l>span{display:flex;flex-direction:column}
.cbtm-bk-card-l b{font-weight:var(--cbtl-strong);font-size:15px}
.cbtm-bk-card-l small{font-size:12.5px;color:var(--cbtl-muted)}
.cbtm-bk-card-r{display:flex;gap:8px;flex-wrap:wrap}

/* ── narrow: the container, not the window ── */
@container (max-width:760px){
  /* the stamp moves to the top right, the title takes the full width (board 12c, A on a phone) */
  .cbtm-ban[data-size="page"]{display:block;min-height:0;padding:22px 20px}
  .cbtm-ban[data-size="page"] .cbtm-ban-text{gap:16px}
  .cbtm-ban[data-size="page"]:not([data-bare]) .cbtm-ban-top{min-height:96px;align-items:flex-start;padding-right:108px}
  .cbtm-ban[data-size="page"] .cbtm-ban-badge{font-size:10px;letter-spacing:.08em;padding:0 10px}
  .cbtm-ban[data-size="page"] .cbtm-ban-title{font-size:40px}
  .cbtm-ban[data-size="page"] .cbtm-ban-stamp{position:absolute;top:20px;right:20px;width:96px;height:96px}
  .cbtm-strip{grid-template-columns:1fr !important}
  .cbtm-strip-it+.cbtm-strip-it{border-left:0;border-top:1px solid var(--cbtl-line)}
  .cbtm-pt{overflow-x:auto}
  .cbtm-pt-row{grid-template-columns:96px repeat(var(--cols),minmax(160px,1fr));min-width:max-content}
  .cbtm-aos{grid-template-columns:1fr 1fr}
  .cbtm-deal{grid-template-columns:1fr}
  .cbtm-deal-how{border-left:0;border-top:1px solid var(--cbtl-line)}
  .cbtm-foot{flex-wrap:wrap;gap:8px 10px;margin:24px -12px 0;padding:10px 12px}
  .cbtm-pop{left:12px}
  .cbtm-foot-k{display:none}
  .cbtm-foot-toks{order:0;flex-basis:100%}
  .cbtm-foot-end{margin-left:auto}
  .cbtm-track-row small{font-size:10.5px}
}
@container (max-width:480px){
  .cbtm-aos{grid-template-columns:1fr}
  .cbtm-facts{grid-template-columns:1fr}
}
/* ── three seats (boards 17a to 17g) ── */
.cbtm-pp{display:grid;grid-template-columns:minmax(0,260px) 1fr;gap:18px;align-items:center;padding:14px 14px 14px 20px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius)}
.cbtm-pp-t{display:flex;flex-direction:column;gap:4px}
.cbtm-pp-t small{font-size:12.5px;line-height:1.45;color:var(--cbtl-muted)}
.cbtm-pp-w{position:relative;min-width:0}
.cbtm-pp-b{display:flex;align-items:center;gap:14px;width:100%;min-height:60px;padding:8px 10px;border:1.5px solid var(--cbtl-tint);border-bottom-width:3px;border-radius:14px;background:color-mix(in srgb,var(--cbtl-tint) 7%,var(--cbtl-card));font:inherit;color:var(--cbtl-ink);text-align:left;cursor:pointer}
.cbtm-pp-ic{width:42px;height:42px;flex:none;border-radius:12px;display:flex;align-items:center;justify-content:center;background:var(--cbtl-card);color:var(--cbtl-tint);box-shadow:0 0 0 1px var(--cbtl-line)}
.cbtm-pp-n{flex:1;min-width:0;display:flex;flex-direction:column}
.cbtm-pp-n b,.cbtm-pp-k b{font-size:15px;font-weight:var(--cbtl-strong);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cbtm-pp-n small,.cbtm-pp-k small{font-size:12.5px;color:var(--cbtl-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cbtm-pp-k{display:flex;flex-direction:column;align-items:flex-end;padding-right:12px;border-right:1px solid var(--cbtl-line)}
.cbtm-pp-k b{color:var(--cbtl-green-ink)}
.cbtm-pp-c{width:36px;display:flex;justify-content:center;color:var(--cbtl-tint)}
.cbtm-pp-m{position:absolute;left:0;right:0;top:calc(100% + 6px);z-index:30;display:flex;flex-direction:column;gap:2px;padding:6px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:14px;box-shadow:0 18px 40px -14px rgba(0,0,0,.3)}
.cbtm-pp-m button{display:flex;align-items:center;gap:12px;min-height:52px;padding:6px 12px;border:0;border-radius:10px;background:none;font:inherit;color:var(--cbtl-ink);text-align:left;cursor:pointer}
.cbtm-pp-m button:hover,.cbtm-pp-m button[aria-selected="true"]{background:color-mix(in srgb,var(--cbtl-tint) 7%,var(--cbtl-card))}
.cbtm-pp-m button>span:first-child{flex:1;display:flex;flex-direction:column}
.cbtm-pp-m b{font-size:14px;font-weight:var(--cbtl-strong)}
.cbtm-pp-m small{font-size:12px;color:var(--cbtl-muted)}
.cbtm-pp-mk{display:flex;flex-direction:column;align-items:flex-end}
.cbtm-pp-mk b{color:var(--cbtl-green-ink)}
.cbtm-cc,.cbtm-sd{display:flex;align-items:center;gap:16px;padding:16px 20px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius)}
.cbtm-sd{border-style:dashed}
.cbtm-cc>span:not(.cbtm-logo),.cbtm-sd>span:not(.cbtm-sd-ic),.cbtm-dz-h>span:last-child,.cbtm-dz-r>span:nth-child(2){flex:1;min-width:0;display:flex;flex-direction:column;gap:2px}
.cbtm-cc b,.cbtm-sd b,.cbtm-dz b{font-size:15px;font-weight:var(--cbtl-strong);color:var(--cbtl-ink)}
.cbtm-cc small,.cbtm-sd small,.cbtm-dz small{font-size:13px;line-height:1.45;color:var(--cbtl-muted)}
.cbtm-cc .cbtl-hbtn,.cbtm-sd .cbtl-hbtn,.cbtm-dz .cbtl-hbtn,.cbtm-empty-acts .cbtl-hbtn{min-height:44px;flex:none}
.cbtm-sd-ic,.cbtm-dz-ri{width:42px;height:42px;flex:none;border-radius:12px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--cbtl-tint) 7%,var(--cbtl-card));color:var(--cbtl-tint)}
.cbtm-dz{border:1px solid color-mix(in srgb,var(--cbtl-red) 28%,var(--cbtl-line));border-radius:var(--cbtl-radius);background:color-mix(in srgb,var(--cbtl-red) 3%,var(--cbtl-card));overflow:hidden}
.cbtm-dz-h{display:flex;align-items:center;gap:14px;padding:16px 20px 10px}
.cbtm-dz-ic{width:42px;height:42px;flex:none;border-radius:12px;display:flex;align-items:center;justify-content:center;background:color-mix(in srgb,var(--cbtl-red) 12%,var(--cbtl-card));color:var(--cbtl-red)}
.cbtm-dz-r{display:flex;align-items:center;gap:14px;padding:14px 20px;border-top:1px solid color-mix(in srgb,var(--cbtl-red) 16%,var(--cbtl-line))}
.cbtm-dz-ri{background:var(--cbtl-card);color:var(--cbtl-ink);box-shadow:0 0 0 1px var(--cbtl-line)}
.cbtm-dz-r[data-danger] .cbtm-dz-ri{background:color-mix(in srgb,var(--cbtl-red) 12%,var(--cbtl-card));color:var(--cbtl-red);box-shadow:none}
.cbtm-dz .cbtl-hbtn[data-danger]{color:var(--cbtl-red);border-color:color-mix(in srgb,var(--cbtl-red) 40%,var(--cbtl-line))}
.cbtm-ch[data-four]{grid-template-columns:1fr 1fr}
.cbtm-ch[data-col]{grid-template-columns:1fr}
.cbtm-ch-b small{font-weight:400;color:var(--cbtl-muted);margin-left:4px}
.cbtm-rq-more{display:flex;flex-direction:column;gap:10px;padding:12px;border:1.5px solid var(--cbtl-tint);border-radius:14px;background:color-mix(in srgb,var(--cbtl-tint) 6%,var(--cbtl-card))}
.cbtm-rq-more>small{font-size:12px;font-weight:600;color:var(--cbtl-muted)}
.cbtm-rq-pk{display:flex;flex-wrap:wrap;gap:8px}
.cbtm-rq-pk .cbtm-ch-b{flex:1 1 140px}
.cbtm-rq-rate{display:flex;align-items:center;gap:14px}
.cbtm-rq-rate>span{display:flex;flex-direction:column}
.cbtm-rq-rate>span b{font-size:15px;color:var(--cbtl-green-ink)}
.cbtm-rq-rate>span small{font-size:12px;color:var(--cbtl-muted)}
.cbtm-pin{display:inline-flex;align-items:center;gap:6px;min-height:48px;padding:0 12px;border:1.5px solid var(--cbtl-tint);border-radius:12px;background:var(--cbtl-card)}
.cbtm-pin input{width:64px;border:0;outline:0;background:none;font:inherit;font-size:20px;font-weight:var(--cbtl-strong);color:var(--cbtl-ink)}
.cbtm-pin:focus-within{box-shadow:0 0 0 4px color-mix(in srgb,var(--cbtl-tint) 18%,transparent)}
.cbtm-pin i{font-style:normal;color:var(--cbtl-muted)}
.cbtm-asks2{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:14px;align-items:start}
.cbtm-empty-acts{display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:6px}
.cbtm-ro{display:flex;flex-direction:column;gap:8px}
.cbtm-ro-r{display:flex;align-items:center;gap:14px;padding:12px 16px;background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:14px}
.cbtm-ro-r>span:nth-child(2){flex:1;display:flex;flex-direction:column}
.cbtm-ro-r b{font-size:14px;font-weight:var(--cbtl-strong)}
.cbtm-ro-r small{font-size:12.5px;color:var(--cbtl-muted)}
.cbtm-ro-r[data-state="requested"] small{color:var(--cbtl-amber-ink);font-weight:600}
.cbtm-ws{display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));background:var(--cbtl-card);border:1px solid var(--cbtl-line);border-radius:var(--cbtl-radius);overflow:hidden}
.cbtm-ws-r{display:flex;align-items:center;gap:14px;padding:14px 20px}
.cbtm-ws-r+.cbtm-ws-r{border-left:1px solid var(--cbtl-line)}
.cbtm-ws-r>span:nth-child(2){flex:1;display:flex;flex-direction:column}
.cbtm-ws-r b{font-size:15px;font-weight:var(--cbtl-strong)}
.cbtm-ws-r small{font-size:12px;color:var(--cbtl-muted)}
.cbtm-ws-n{display:flex;flex-direction:column;align-items:flex-end}
.cbtm-ws-n b{font-size:18px}
.cbtm-afoot-end>span small,.cbtm-total small,.cbtm-foot-k{white-space:nowrap}
@media (max-width:720px){
  .cbtm-pp{grid-template-columns:1fr;padding:14px}
  .cbtm-pp-k{display:none}
  .cbtm-cc,.cbtm-sd,.cbtm-dz-r{flex-wrap:wrap}
  .cbtm-ch[data-four]{grid-template-columns:1fr}
  .cbtm-ws-r+.cbtm-ws-r{border-left:0;border-top:1px solid var(--cbtl-line)}
}
@media (prefers-reduced-motion:reduce){
  .cbtl[data-design="merged"] *,.cbtl[data-design="merged"] *::before,.cbtl[data-design="merged"] *::after{animation:none !important;transition:none !important}
}
`;
