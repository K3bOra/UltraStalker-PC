/* Ultra Stalker for Windows — Premium Player Extras (v2.9).
   Embedded inside the shared player (bundle/web/player.js):
   - Next episode: button, N key, and floating Netflix-style 10-second countdown
   - Dedicated Episodes Side Drawer (E key / button) with episode search
   - Live TV Quick-Zap Channel Drawer (C key / button) in Fullscreen
   - Stream Stats HUD (Tab key / Settings toggle) showing engine, resolution, codec, buffer
   - Dedicated Categorized Shortcuts Modal (? key / Settings button)
   - Playback speed, sleep timer, snapshot (S), live recording (R), mini player (P)
   - Unified theme tokens matching Obsidian / Emerald / Sapphire */
const usX = (() => {
  const XN = window.usNative || {};
  const IC = {
    subOnline: '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2.5" y="4.5" width="19" height="15" rx="2.5"/><path d="M9.5 10.2a2.2 2.2 0 1 0 0 3.6M16.5 10.2a2.2 2.2 0 1 0 0 3.6"/></svg>',
    nextEp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 5.5v13a.8.8 0 0 0 1.2.7l9.2-6.5a.8.8 0 0 0 0-1.4L7.2 4.8A.8.8 0 0 0 6 5.5z" fill="currentColor" stroke="none"/><path d="M19 5v14"/></svg>',
    episodes: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="4" rx="1.2"/><rect x="3.5" y="11" width="17" height="4" rx="1.2"/><path d="M3.5 18.5h12"/></svg>',
    channels: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12.5" rx="2"/><path d="M8 20.5h8M12 17.5v3M7.5 9.5h4M7.5 13h7"/></svg>',
    snap: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2.2l1.4-2h5.8l1.4 2h2.2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z"/><circle cx="12" cy="12.8" r="3.4"/></svg>',
    rec: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="4.2" fill="currentColor" stroke="none"/></svg>',
    mini: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><rect x="11.5" y="11.5" width="7" height="5" rx="1" fill="currentColor" stroke="none"/></svg>',
    big: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    stats: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 18V9M9.5 18V5M15 18v-7M20 18v-10"/></svg>',
  };
  // VLC steps through its own speeds; the other engines play any speed
  const speeds = () => (isVlc() ? [0.5, 1, 1.5, 2] : [0.5, 0.75, 1, 1.25, 1.5, 2]);
  const SLEEP = [0, 15, 30, 60, 90];
  let wakeFn = null, lastSeen = { t: 0, d: 0 }, endedFor = -1, countdown = null;
  let sleepAt = 0, sleepTimer = 0, rec = null, recPoll = false, mini = false, toastT = 0;
  let hudOn = false, hudEl = null, drawerEl = null, drawerKind = "", keysDlg = null;

  const isLive = () => !!(current && current.live);
  const playing = () => !!(current && (current.stream || current.url) && !current._halted);
  // the cards remember how far a movie or an episode got
  window.usxState = () => (playing() ? { t: A.time() || 0, d: A.duration() || 0, live: isLive() } : null);
  const nextInfo = () => {
    if (isLive() || !window.usDesktopNext) return null;
    try {
      return window.usDesktopNext.info();
    } catch (_) {
      return null;
    }
  };
  const isAr = () => !!(window.USLang && window.USLang.ar);
  const L = (en, a) => (isAr() ? a : en);
  const ar = (en, a) => esc(L(en, a));

  /* ------------------------------------------------------------ style */
  function style() {
    if (document.getElementById("usxStyle")) return;
    const s = document.createElement("style");
    s.id = "usxStyle";
    s.textContent = `
.usp-ic.usx-rec.on{color:#ff5a5a}
.usp-ic.usx-rec.on svg circle:last-child{animation:uspBlink 1.2s ease-in-out infinite}
.usp-ic.usx-epbtn.on,.usp-ic.usx-chbtn.on,.usp-ic.usx-subbtn.on{color:var(--us-gold-1,#f0d28b);background:rgba(226,192,124,.16)}
.usx-pill{display:inline-flex;align-items:center;gap:6px;margin:0 4px;padding:4px 10px;border-radius:999px;font-size:11px;font-weight:800;letter-spacing:.06em;color:#ffd9d9;background:rgba(255,70,70,.16);border:1px solid rgba(255,90,90,.4);font-variant-numeric:tabular-nums;white-space:nowrap}
.usx-pill[hidden]{display:none}
.usx-pill.sleep{color:var(--us-gold-1,#f3e2b4);background:rgba(240,222,180,.1);border-color:var(--us-rim-gold,rgba(240,222,180,.32))}
.usx-strip{display:flex;flex-direction:column;align-items:flex-end;gap:8px;margin:0 6px 10px}
.usx-strip:empty{display:none}
.usx-card{display:flex;align-items:center;gap:12px;flex-wrap:wrap;max-width:min(520px,100%);padding:11px 14px 11px 16px;border-radius:16px;background:var(--us-glass-strong,rgba(14,34,28,.92));border:1px solid var(--us-rim-gold,rgba(240,222,180,.36));backdrop-filter:blur(16px);color:var(--us-ink,#f3e7c7);font-size:13px;line-height:1.45;box-shadow:0 18px 42px -18px #000}
.usx-card b{color:#fff6dc}
.usx-epnav{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:2px 0 8px}
.usx-epnav button{display:flex!important;flex-direction:column;align-items:flex-start;gap:3px;min-width:0;padding:10px 12px!important;border-radius:12px!important;text-align:start}
.usx-epnav button:last-child{align-items:flex-end;text-align:end}
.usx-epnav button small{font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--us-gold-1,#d9b866)}
.usx-epnav button b{max-width:100%;font-size:12.5px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.usx-epnav button[disabled]{opacity:.35;pointer-events:none}
.usx-card .usx-grow{flex:1;min-width:160px}
.usx-card button{appearance:none;border:1px solid var(--us-rim,rgba(240,222,180,.3));background:rgba(255,240,210,.06);color:var(--us-ink,#f6e7b8);border-radius:999px;padding:7px 14px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer;transition:filter .16s,transform .16s}
.usx-card button.gold{background:var(--us-gold-grad,var(--foil,linear-gradient(135deg,#f6e3b0,#dcb46a)));color:#1a1306;border-color:transparent}
.usx-card button:hover{filter:brightness(1.12)}
.usx-ring{flex:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#1a1306;background:conic-gradient(#e2c07c var(--p,100%),rgba(240,222,180,.15) 0)}
.usx-ring i{font-style:normal;width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--us-bg-base,#10372c);color:#f6e7b8;font-size:12px}
.usx-ar{display:block;direction:rtl;text-align:left;font-size:11.5px;color:var(--us-mute,#cdb98a);margin-top:2px}
.usp-menu button[data-xl]{display:block;text-align:left;line-height:1.45}
.usx-sleepnow{margin:6px 4px 0;font-size:12px;color:var(--us-gold-1,#e9d29d)}
.usx-toast{position:fixed;right:22px;bottom:22px;z-index:2147483000;max-width:420px}
.usx-minibar{display:none}
.usp-ic.usx-gone{display:none!important}
.usx-menu-row{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:8px 0 2px}
.usx-menu-row button{display:flex!important;align-items:center;justify-content:center;gap:6px;padding:8px 10px!important;border-radius:10px!important;font-size:12px!important;font-weight:700!important}
.usx-sub-menu-wrap{margin-top:8px;padding-top:8px;border-top:1px solid var(--us-rim,rgba(234,210,163,.16))}
.usx-online-sub-menu-btn{width:100%;display:flex!important;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px!important;border-radius:10px!important;border:1px solid rgba(226,192,124,.42)!important;background:rgba(226,192,124,.15)!important;color:var(--us-gold-1,#f0d28b)!important;font-size:12.5px!important;font-weight:700!important;cursor:pointer;text-align:start}
.usx-online-sub-menu-btn:hover{background:rgba(226,192,124,.26)!important}
/* Stream Stats HUD */
.usx-hud{position:absolute;top:16px;left:16px;z-index:40;display:none;flex-direction:column;gap:5px;min-width:230px;max-width:320px;padding:12px 14px;border-radius:14px;background:var(--us-glass-strong,rgba(10,24,20,.88));border:1px solid var(--us-rim-gold,rgba(226,193,132,.4));backdrop-filter:blur(14px);color:var(--us-ink,#f5ecd8);font-size:12px;line-height:1.4;box-shadow:0 16px 36px -16px #000;pointer-events:none;font-variant-numeric:tabular-nums}
.usx-hud.on{display:flex}
.usx-hud-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding-bottom:6px;margin-bottom:2px;border-bottom:1px solid var(--us-rim,rgba(234,210,163,.16))}
.usx-hud-head b{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--us-gold-1,#e6c884)}
.usx-hud-head span{font-size:10.5px;padding:2px 7px;border-radius:999px;background:rgba(226,192,124,.16);color:#f4dd9e;font-weight:700}
.usx-hud-grid{display:grid;grid-template-columns:auto 1fr;gap:3px 12px}
.usx-hud-grid dt{color:var(--us-mute,#b7c7be);font-weight:600}
.usx-hud-grid dd{margin:0;text-align:end;font-weight:700;color:var(--us-ink,#fff4dc)}
/* Side Drawer (Episodes / Live Channels Quick-Zap) */
.usx-drawer{position:absolute;top:14px;bottom:86px;right:14px;z-index:45;width:min(350px,calc(100% - 28px));display:none;flex-direction:column;border-radius:20px;background:var(--us-glass-strong,rgba(10,28,23,.94));border:1px solid var(--us-rim-gold,rgba(226,193,132,.38));backdrop-filter:blur(18px);box-shadow:0 28px 64px -22px #000;color:var(--us-ink,#f5ecd8);overflow:hidden}
.usx-drawer.on{display:flex;animation:usxSlide .2s cubic-bezier(.22,1,.36,1) both}
@keyframes usxSlide{from{opacity:0;transform:translateX(14px)}to{opacity:1;transform:none}}
.usx-drawer-head{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:13px 14px;border-bottom:1px solid var(--us-rim,rgba(234,210,163,.14))}
.usx-drawer-head b{font-size:14.5px;font-weight:800;color:var(--us-gold-1,#f0d89f)}
.usx-drawer-head button{appearance:none;border:1px solid var(--us-rim,rgba(234,210,163,.2));background:rgba(255,255,255,.06);color:var(--us-ink,#f5ecd8);width:30px;height:30px;border-radius:10px;display:grid;place-items:center;cursor:pointer}
.usx-drawer-head button svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:2}
.usx-drawer-find{padding:10px 12px 6px}
.usx-drawer-find input{width:100%;box-sizing:border-box;height:36px;padding:0 12px;border-radius:11px;border:1px solid var(--us-rim,rgba(234,210,163,.18));background:rgba(0,0,0,.3);color:var(--us-ink,#f5ecd8);font:inherit;font-size:13px;outline:none}
.usx-drawer-find input:focus{border-color:var(--us-gold-1,#e2c07c)}
.usx-drawer-list{flex:1;overflow:auto;padding:8px 10px 12px;display:flex;flex-direction:column;gap:5px}
.usx-drawer-item{appearance:none;display:flex;align-items:center;gap:10px;width:100%;padding:9px 11px;border-radius:12px;border:1px solid transparent;background:rgba(255,255,255,.03);color:var(--us-ink,#f5ecd8);font:inherit;font-size:13px;font-weight:600;text-align:start;cursor:pointer;transition:background .15s,border-color .15s}
.usx-drawer-item:hover{background:rgba(226,192,124,.12);border-color:var(--us-rim,rgba(226,192,124,.28))}
.usx-drawer-item.on{background:linear-gradient(100deg,rgba(226,192,124,.24),rgba(226,192,124,.06));border-color:var(--us-rim-gold,rgba(226,192,124,.55));color:#fff5d6}
.usx-drawer-item span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.usx-drawer-item img{width:40px;height:28px;object-fit:contain;border-radius:6px;flex:none;background:rgba(0,0,0,.25)}
.usx-drawer-item i{font-style:normal;font-size:11px;font-weight:800;color:var(--us-gold-1,#e2c07c);opacity:.85}
/* Shortcuts Modal */
dialog.usx-keys-dlg{position:fixed;inset:0;margin:auto;width:min(680px,92vw);padding:0;border:0;border-radius:24px;background:var(--us-dialog-bg,#0d2a22);color:var(--us-ink,#f5ecd8);box-shadow:0 48px 120px -30px #000,0 0 0 1px var(--us-rim-gold,rgba(226,193,132,.36));overflow:hidden;font-family:"US Cairo","US Poppins",system-ui,"Segoe UI",sans-serif}
dialog.usx-keys-dlg::backdrop{background:rgba(3,8,7,.72);backdrop-filter:blur(8px)}
.usx-keys-head{display:flex;align-items:center;justify-content:space-between;padding:18px 22px;border-bottom:1px solid var(--us-rim,rgba(234,210,163,.16))}
.usx-keys-head b{font-size:17px;color:var(--us-gold-1,#f2d89b)}
.usx-keys-head button{appearance:none;border:1px solid var(--us-rim,rgba(234,210,163,.22));background:rgba(255,255,255,.06);color:var(--us-ink,#f5ecd8);border-radius:999px;padding:5px 14px;font:inherit;font-size:12.5px;font-weight:700;cursor:pointer}
.usx-keys-body{display:grid;grid-template-columns:1fr 1fr;gap:18px 24px;padding:20px 22px 24px}
.usx-keys-grp h5{margin:0 0 10px;font-size:11.5px;letter-spacing:.12em;text-transform:uppercase;color:var(--us-gold-1,#d8b56f)}
.usx-keys{display:grid;grid-template-columns:auto 1fr;gap:7px 12px;font-size:12.5px;color:var(--us-ink,#e6dcc6)}
.usx-keys kbd{font:inherit;font-size:11px;font-weight:800;color:#1a1306;background:var(--us-gold-grad,linear-gradient(135deg,#f6e3b0,#dcb46a));border-radius:6px;padding:2px 8px;justify-self:start;white-space:nowrap}
@media(max-width:640px){.usx-keys-body{grid-template-columns:1fr}}
/* Mini Player */
html.us-mini,body.us-mini{overflow:hidden!important}
body.us-mini #dkBar{display:none!important}
body.us-mini .usp{position:fixed!important;inset:0!important;z-index:2147482000!important;padding:0!important;margin:0!important;background:#000!important;display:flex!important;align-items:stretch!important;justify-content:stretch!important;width:auto!important;height:auto!important}
body.us-mini .usp-card{width:100%!important;max-width:none!important;height:100%!important;max-height:none!important;border:0!important;border-radius:0!important;margin:0!important;display:flex!important;flex-direction:column!important;box-shadow:none!important}
body.us-mini .usp-head{display:none!important}
body.us-mini .usx-minibar{display:flex;align-items:center;gap:6px;height:32px;flex:none;padding:0 4px 0 12px;background:var(--us-bg-base,#0d1f1a);border-bottom:1px solid var(--us-rim,rgba(240,222,180,.18));color:var(--us-gold-1,#f3e2b4);font-size:12px;font-weight:700;-webkit-app-region:drag;app-region:drag}
body.us-mini .usx-minibar b{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
body.us-mini .usx-minibar button{-webkit-app-region:no-drag;app-region:no-drag;appearance:none;border:0;background:none;color:var(--us-ink,#f6e7b8);width:30px;height:28px;border-radius:8px;display:grid;place-items:center;cursor:pointer}
body.us-mini .usx-minibar button:hover{background:rgba(240,222,180,.14)}
body.us-mini .usx-minibar svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
body.us-mini .usp-stage{flex:1!important;min-height:0!important;height:auto!important;max-height:none!important;aspect-ratio:auto!important}
body.us-mini .usp-bar{padding:30px 8px 6px}
body.us-mini .usp-vol input,body.us-mini .usp-ic.prev,body.us-mini .usp-ic.next,body.us-mini .usp-ic.stop,body.us-mini .usp-ic.usx-snap,body.us-mini .usp-ic.usx-epbtn,body.us-mini .usp-ic.usx-chbtn,body.us-mini .usp-ic.usx-subbtn,body.us-mini .usp-ic.trk,body.us-mini .usp-ic.gear,body.us-mini .usp-ic.full,body.us-mini .usp-osd,body.us-mini .usp-live,body.us-mini .usp-tag,body.us-mini .usx-pill.sleep,body.us-mini .usx-card .usx-ar,body.us-mini .usx-hud,body.us-mini .usx-drawer{display:none!important}
body.us-mini .usp-row{gap:2px}
body.us-mini .usx-card{padding:6px 8px 6px 10px;gap:8px;font-size:12px}
body.us-mini .usx-card button{padding:5px 10px}
body.us-mini .usp-ic{width:34px;height:34px}
body.us-mini .usp-ic.pp{width:38px;height:38px}
body.us-mini .usp-menu{max-height:calc(100% - 80px)}
`;
    document.head.appendChild(s);
  }

  /* ------------------------------------------------------------ build */
  function button(cls, label, title, icon) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "usp-ic " + cls;
    b.setAttribute("aria-label", label);
    b.title = title;
    b.innerHTML = icon;
    return b;
  }
  function build(wake) {
    style();
    wakeFn = wake;
    const q = (s) => bar.querySelector(s);
    // Dock the stream tech-info pill (.usp-osd / .usp-facts) neatly in the center of the bottom control bar
    const spSlot = q(".usp-row .sp");
    if (spSlot && typeof osd !== "undefined" && osd && osd.parentNode !== spSlot) {
      spSlot.appendChild(osd);
    }
    // next episode, right after "forward 10"
    const nx = button("usx-nextep", "Next episode", L("Next episode (N)", "الحلقة التالية (N)"), IC.nextEp);
    nx.hidden = true;
    nx.onclick = () => playNext();
    q(".skip-forward").after(nx);
    // REC / sleep pills next to LIVE
    const recPill = document.createElement("span");
    recPill.className = "usx-pill rec";
    recPill.hidden = true;
    const sleepPill = document.createElement("span");
    sleepPill.className = "usx-pill sleep";
    sleepPill.hidden = true;
    q(".usp-live").after(recPill, sleepPill);
    // episodes drawer · live channels drawer · record · snapshot · mini, before audio & subtitles
    const epBtn = button("usx-epbtn", "Episodes", L("Episodes (E)", "قائمة الحلقات (E)"), IC.episodes);
    epBtn.hidden = true;
    epBtn.onclick = (e) => {
      e.stopPropagation();
      toggleDrawer("episodes");
    };
    const chBtn = button("usx-chbtn", "Channels", L("Channels (C)", "قائمة القنوات (C)"), IC.channels);
    chBtn.hidden = true;
    chBtn.onclick = (e) => {
      e.stopPropagation();
      toggleDrawer("channels");
    };
    const rc = button("usx-rec", "Record", L("Record this channel (R)", "تسجيل القناة (R)"), IC.rec);
    rc.onclick = () => toggleRec();
    const sn = button("usx-snap", "Snapshot", L("Save a picture (S)", "التقاط صورة (S)"), IC.snap);
    sn.onclick = () => snapshot();
    const mn = button("usx-mini", "Mini player", L("Mini player (P)", "شاشة مصغّرة (P)"), IC.mini);
    mn.onclick = () => setMini(!mini);
    const subBtn = button("usx-subbtn", "Online Subtitles", L("Online Subtitles (V)", "ترجمة أونلاين (V)"), IC.subOnline);
    subBtn.hidden = !!isLive();
    subBtn.onclick = (e) => {
      e.stopPropagation();
      toggleDrawer("subtitles");
    };
    const trkBtn = q(".trk");
    trkBtn.before(epBtn, chBtn, subBtn, rc, sn, mn);
    const injectTrkOnlineSub = () => {
      if (isLive() || typeof menu === "undefined" || !menu || !menu.classList.contains("on")) return;
      if (menu.querySelector("[data-xr],[data-xs],[data-xkeys],.usx-sub-menu-wrap")) return;
      const txt = (menu.textContent || "").toLowerCase();
      if (!txt.includes("subtitle") && !txt.includes("audio") && !txt.includes("ترجم")) return;
      const wrap = document.createElement("div");
      wrap.className = "usx-sub-menu-wrap";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "usx-online-sub-menu-btn";
      btn.innerHTML = `<span>${esc(L("Online Subtitles (SubDL / SubSource)", "ترجمة أونلاين (SubDL / SubSource)"))}</span><span>›</span>`;
      btn.onclick = (ev) => {
        ev.stopPropagation();
        menu.classList.remove("on");
        toggleDrawer("subtitles");
      };
      wrap.appendChild(btn);
      menu.appendChild(wrap);
    };
    trkBtn.addEventListener("click", () => {
      setTimeout(injectTrkOnlineSub, 0);
      setTimeout(injectTrkOnlineSub, 50);
    });
    if (typeof menu !== "undefined" && menu) {
      new MutationObserver(() => injectTrkOnlineSub()).observe(menu, { childList: true, attributes: true, attributeFilter: ["class"] });
    }
    q(".pip").classList.add("usx-gone"); // the mini player works with every engine, VLC included
    // strip above the seek bar: next-episode countdown, messages
    const strip = document.createElement("div");
    strip.className = "usx-strip";
    bar.prepend(strip);
    // Stream Stats HUD
    hudEl = document.createElement("div");
    hudEl.className = "usx-hud";
    stage.appendChild(hudEl);
    // Side Drawer (Episodes / Live Channels)
    drawerEl = document.createElement("aside");
    drawerEl.className = "usx-drawer";
    drawerEl.addEventListener("click", (e) => e.stopPropagation());
    stage.appendChild(drawerEl);
    // mini window's own title bar (drag to move)
    const mb = document.createElement("div");
    mb.className = "usx-minibar";
    mb.innerHTML = `<b></b><button type="button" class="usx-big" aria-label="Back to the big window" title="${esc(L("Back to the big window (P)", "رجوع للنافذة الكبيرة (P)"))}">${IC.big}</button><button type="button" class="usx-close" aria-label="Close" title="${esc(L("Close", "إغلاق"))}">${IC.x}</button>`;
    mb.querySelector(".usx-big").onclick = () => setMini(false);
    mb.querySelector(".usx-close").onclick = () => {
      setMini(false);
      halt();
    };
    stage.before(mb);
    // mouse wheel over the picture: volume
    stage.addEventListener("wheel", (e) => {
      if (e.target.closest(".usp-menu,.usx-drawer")) return;
      e.preventDefault();
      A.setVol(A.vol() + (e.deltaY < 0 ? 0.05 : -0.05));
      wake();
      refresh();
    }, { passive: false });
    // VLC's picture is a window of its own: the program tells us when the mouse moves over it
    if (NV && NV.onPointer) NV.onPointer(() => box && !box.classList.contains("hidden") && wakeFn && wakeFn());
    if (XN.win && XN.win.onState) XN.win.onState((s) => s && typeof s.mini === "boolean" && s.mini !== mini && miniClass(s.mini));
  }

  /* ------------------------------------------------------------ Stream Stats HUD */
  function toggleHud(force) {
    hudOn = typeof force === "boolean" ? force : !hudOn;
    if (hudEl) hudEl.classList.toggle("on", hudOn);
    if (hudOn) renderHud();
  }
  function renderHud() {
    if (!hudEl || !hudOn) return;
    const live = isLive();
    const engName = isVlc() ? "VLC Native" : isEngine() ? "Ultra FFmpeg" : "Browser HTML5";
    let res = "—", vcodec = "—", acodec = "—", fps = "";
    try {
      if (isVlc() && typeof vs !== "undefined" && vs && vs.info) {
        const i = vs.info;
        if (i.width && i.height) res = `${i.width}×${i.height}`;
        if (i.vcodec) vcodec = String(i.vcodec).toUpperCase();
        if (i.acodec) acodec = String(i.acodec).toUpperCase();
        if (i.fps) fps = ` · ${Math.round(Number(i.fps))}fps`;
      } else if (video && video.videoWidth) {
        res = `${video.videoWidth}×${video.videoHeight}`;
        vcodec = "HTML5";
      }
    } catch (_) {}
    const bf = (store && store.get && store.get("us-buffer", "normal")) || "normal";
    const dur = live ? "LIVE" : (A.duration() > 0 ? fmtClock(A.time()) + " / " + fmtClock(A.duration()) : "—");
    hudEl.innerHTML =
      `<div class="usx-hud-head"><b>${esc(L("Stream Telemetry", "معلومات البث"))}</b><span>${esc(engName)}</span></div>` +
      `<dl class="usx-hud-grid">` +
      `<dt>${esc(L("Resolution", "الدقة"))}</dt><dd>${esc(res + fps)}</dd>` +
      `<dt>${esc(L("Video", "الفيديو"))}</dt><dd>${esc(vcodec)}</dd>` +
      `<dt>${esc(L("Audio", "الصوت"))}</dt><dd>${esc(acodec)}</dd>` +
      `<dt>${esc(L("Playback", "التشغيل"))}</dt><dd>${esc(dur)}</dd>` +
      `<dt>${esc(L("Buffer", "التخزين المؤقت"))}</dt><dd>${esc(String(bf).toUpperCase())}</dd>` +
      `</dl>`;
  }

  /* ------------------------------------------------------------ Side Drawer (Episodes & Live Zap) */
  function closeDrawer() {
    drawerKind = "";
    if (drawerEl) {
      drawerEl.classList.remove("on");
      drawerEl.innerHTML = "";
    }
    const q = (s) => bar && bar.querySelector(s);
    q(".usx-epbtn")?.classList.remove("on");
    q(".usx-chbtn")?.classList.remove("on");
    q(".usx-subbtn")?.classList.remove("on");
  }
  function toggleDrawer(kind) {
    if (!drawerEl) return;
    if (drawerKind === kind) return closeDrawer();
    if (menu) menu.classList.remove("on");
    drawerKind = kind;
    drawerEl.classList.toggle("usx-drawer-channels", kind === "channels");
    drawerEl.classList.add("on");
    stage.classList.remove("idle");
    const q = (s) => bar && bar.querySelector(s);
    q(".usx-epbtn")?.classList.toggle("on", kind === "episodes");
    q(".usx-chbtn")?.classList.toggle("on", kind === "channels");
    q(".usx-subbtn")?.classList.toggle("on", kind === "subtitles");
    if (kind === "episodes") renderEpisodesDrawer();
    else if (kind === "subtitles") renderSubtitlesDrawer();
    else renderChannelsDrawer();
  }

  let subLangPref = "AR";
  let subDrawerTab = "search";
  let activeSubName = "";
  let subSync = { offsetSec: 0, fpsRatio: 1, fpsMode: "auto" };
  const SUB_STYLE_KEY = "us_sub_style_v1";
  const DEFAULT_SUB_STYLE = { size: 30, pos: 8, color: "#ffffff", bg: "glass" };
  function loadSubStyle() {
    try {
      const saved = JSON.parse(localStorage.getItem(SUB_STYLE_KEY) || "null");
      if (saved && typeof saved === "object") return Object.assign({}, DEFAULT_SUB_STYLE, saved);
    } catch (_) {}
    return Object.assign({}, DEFAULT_SUB_STYLE);
  }
  let subStyle = loadSubStyle();
  function saveSubStyle(patch) {
    subStyle = Object.assign({}, subStyle, patch || {});
    try { localStorage.setItem(SUB_STYLE_KEY, JSON.stringify(subStyle)); } catch (_) {}
    if (isVlc() && activeNative() && activeNative().setSubStyle) activeNative().setSubStyle(subStyle).catch(() => {});
  }
  function applySubSync(patch) {
    subSync = Object.assign({}, subSync, patch || {});
    subSync.offsetSec = Math.round((Number(subSync.offsetSec) || 0) * 100) / 100;
    if (isVlc() && activeNative() && activeNative().setSubSync) {
      activeNative().setSubSync({ offsetSec: subSync.offsetSec, fpsRatio: subSync.fpsRatio || 1 }).catch(() => {});
    }
  }
  function nudgeSubSync(delta) {
    if (!activeSubName) return false;
    applySubSync({ offsetSec: (subSync.offsetSec || 0) + delta });
    const sign = subSync.offsetSec > 0 ? "+" : "";
    toast(L(`Subtitle sync: ${sign}${subSync.offsetSec.toFixed(2)}s`, `تزامن الترجمة: ${sign}${subSync.offsetSec.toFixed(2)} ثانية`));
    if (drawerKind === "subtitles" && subDrawerTab === "style") {
      const readout = drawerEl && drawerEl.querySelector(".usx-sync-val");
      if (readout) readout.textContent = `${sign}${subSync.offsetSec.toFixed(2)}s`;
    }
    return true;
  }

  function parsePlayingTitle() {
    const raw = (current && (current.title || current.name)) || (bar && bar.closest(".usp-stage")?.querySelector(".usp-title")?.textContent) || "";
    const text = String(raw || "").trim();
    const se = text.match(/S(\d{1,2})\s*[-_. ]?E(\d{1,3})/i) || text.match(/\b(\d{1,2})x(\d{1,3})\b/i);
    const season = se ? Number(se[1]) : 0;
    const episode = se ? Number(se[2]) : 0;
    let clean = text
      .replace(/S\d{1,2}\s*[-_. ]?E(\d{1,3}).*/i, "")
      .replace(/\b\d{1,2}x\d{1,3}.*/i, "")
      .replace(/^(?:\[[^\]]+\]|\|[A-Za-z0-9\s-]{1,8}\||[A-Z]{2,4}\s*[-:|]\s*)+/g, "")
      .replace(/\b(?:4K|UHD|FHD|HD|SD|2160p|1080p|720p|WEB-?DL|WEBRip|BluRay|BDRip|HDR10\+?|HDR|HEVC|x265|x264|REMUX|DV|DE|EN|AR|FR|ES)\b/gi, " ")
      .replace(/\s*[-–—|·:]\s*$/, "")
      .replace(/\s+/g, " ")
      .trim();
    const yr = clean.match(/(?:\(|\[|\s)(19\d{2}|20\d{2})(?:\)|\]|$)/);
    let year = yr ? yr[1] : "";
    if (!year && current && current.year && /^(19|20)\d{2}$/.test(String(current.year))) year = String(current.year);
    if (!year) {
      const domYr = document.querySelector("#movieStage:not(.hidden) .dk-year, #seasonsStage:not(.hidden) .dk-year");
      const mYr = domYr && (domYr.textContent || "").match(/\b(19\d{2}|20\d{2})\b/);
      if (mYr) year = mYr[1];
    }
    clean = clean.replace(/(?:\(|\[)\s*(?:19\d{2}|20\d{2})\s*(?:\)|\])/g, "").trim();
    const isSeries = !!(season || episode || (current && (current.media_type === "series" || current.watchSeries)));
    const fps = (typeof vs !== "undefined" && vs && vs.info && vs.info.fps) ? String(vs.info.fps) : "";
    return { title: clean || text, rawTitle: text, year, season, episode, fps, media: isSeries ? "series" : "movie" };
  }

  function renderSubtitlesDrawer() {
    const info = parsePlayingTitle();
    const langs = [["AR", "العربية"], ["EN", "English"], ["FR", "Français"], ["ES", "Español"], ["TR", "Türkçe"], ["DE", "Deutsch"]];
    drawerEl.innerHTML =
      `<div class="usx-drawer-head"><b>${esc(L("Online Subtitles", "الترجمة الأونلاين"))}</b><button type="button" class="usx-dx" aria-label="${esc(L("Close", "إغلاق"))}">${IC.x}</button></div>` +
      `<div class="usx-sub-tabs">` +
        `<button type="button" class="usx-sub-tab${subDrawerTab === "search" ? " on" : ""}" data-stab="search">${esc(L("Search", "البحث"))}</button>` +
        `<button type="button" class="usx-sub-tab${subDrawerTab === "style" ? " on" : ""}" data-stab="style">${esc(L("Style & Sync", "التنسيق والتزامن"))}</button>` +
      `</div>` +
      `<div class="usx-sub-body"></div>`;
    drawerEl.querySelector(".usx-dx").onclick = closeDrawer;
    drawerEl.querySelector(".usx-sub-tabs").onclick = (ev) => {
      const b = ev.target.closest("button[data-stab]");
      if (!b || b.dataset.stab === subDrawerTab) return;
      subDrawerTab = b.dataset.stab;
      renderSubtitlesDrawer();
    };
    const body = drawerEl.querySelector(".usx-sub-body");

    if (subDrawerTab === "style") {
      const sign = subSync.offsetSec > 0 ? "+" : "";
      const colors = [
        ["#ffffff", L("White", "أبيض")],
        ["#f7df9c", L("Gold", "ذهبي")],
        ["#ffe44d", L("Yellow", "أصفر")],
        ["#7ce8ff", L("Cyan", "سماوي")],
        ["#9ff5c4", L("Mint", "أخضر")],
      ];
      const bgs = [
        ["outline", L("Outline", "ظل فقط")],
        ["glass", L("Glass", "شفافة")],
        ["solid", L("Dark Box", "صندوق داكن")],
        ["emerald", L("Emerald", "زمردي فاخر")],
      ];
      const sizes = [
        [22, L("Small", "صغير")],
        [30, L("Medium", "متوسط")],
        [38, L("Large", "كبير")],
        [48, L("XL", "عملاق")],
      ];
      const positions = [
        [5, L("Bottom", "تحت")],
        [13, L("Mid", "متوسط")],
        [23, L("High", "مرتفع")],
      ];
      const fpsModes = [
        ["auto", L("Auto", "تلقائي"), 1],
        ["1:1", "1:1", 1],
        ["23to25", "23.9→25", 25 / 23.976],
        ["25to23", "25→23.9", 23.976 / 25],
      ];
      body.innerHTML =
        `<div class="usx-sub-style-scroll">` +
          (activeSubName ? `<div class="usx-sub-active-pill"><span>✓ ${esc(activeSubName)}</span><button type="button" class="usx-sub-off">${esc(L("Turn Off", "إيقاف"))}</button></div>` : "") +
          `<div class="usx-sub-sec">` +
            `<div class="usx-sub-sec-h"><span>${esc(L("Sync Delay (G / H)", "تزامن الترجمة (G / H)"))}</span><b class="usx-sync-val">${sign}${subSync.offsetSec.toFixed(2)}s</b></div>` +
            `<div class="usx-sub-sync-row">` +
              `<button type="button" data-sync="-2">-2s</button>` +
              `<button type="button" data-sync="-0.5">-0.5</button>` +
              `<button type="button" data-sync="-0.1">-0.1</button>` +
              `<button type="button" data-sync="0" class="reset">0</button>` +
              `<button type="button" data-sync="0.1">+0.1</button>` +
              `<button type="button" data-sync="0.5">+0.5</button>` +
              `<button type="button" data-sync="2">+2s</button>` +
            `</div>` +
            `<div class="usx-sub-sec-h" style="margin-top:8px"><span>${esc(L("FPS Auto-Sync", "تزامن الفريمات (FPS)"))}</span></div>` +
            `<div class="usx-sub-pills">${fpsModes.map(([id, lbl]) => `<button type="button" class="${subSync.fpsMode === id ? "on" : ""}" data-fps="${id}">${esc(lbl)}</button>`).join("")}</div>` +
          `</div>` +
          `<div class="usx-sub-sec">` +
            `<div class="usx-sub-sec-h"><span>${esc(L("Font Size", "حجم الخط"))}</span><b class="usx-sz-val">${subStyle.size}px</b></div>` +
            `<div class="usx-sub-pills">${sizes.map(([v, lbl]) => `<button type="button" class="${Math.abs(subStyle.size - v) <= 2 ? "on" : ""}" data-sz="${v}">${esc(lbl)}</button>`).join("")}</div>` +
            `<input type="range" class="usx-sub-range" data-range="size" min="18" max="58" step="1" value="${subStyle.size}">` +
          `</div>` +
          `<div class="usx-sub-sec">` +
            `<div class="usx-sub-sec-h"><span>${esc(L("Vertical Position", "مكان الترجمة"))}</span><b class="usx-pos-val">${subStyle.pos}%</b></div>` +
            `<div class="usx-sub-pills">${positions.map(([v, lbl]) => `<button type="button" class="${Math.abs(subStyle.pos - v) <= 2 ? "on" : ""}" data-pos="${v}">${esc(lbl)}</button>`).join("")}</div>` +
            `<input type="range" class="usx-sub-range" data-range="pos" min="2" max="36" step="1" value="${subStyle.pos}">` +
          `</div>` +
          `<div class="usx-sub-sec">` +
            `<div class="usx-sub-sec-h"><span>${esc(L("Text Color", "لون الخط"))}</span></div>` +
            `<div class="usx-sub-swatches">${colors.map(([hex, lbl]) => `<button type="button" class="usx-swatch${subStyle.color === hex ? " on" : ""}" data-col="${hex}" title="${esc(lbl)}"><i style="background:${hex}"></i><span>${esc(lbl)}</span></button>`).join("")}</div>` +
          `</div>` +
          `<div class="usx-sub-sec">` +
            `<div class="usx-sub-sec-h"><span>${esc(L("Background Style", "الخلفية ورا الترجمة"))}</span></div>` +
            `<div class="usx-sub-pills">${bgs.map(([id, lbl]) => `<button type="button" class="${subStyle.bg === id ? "on" : ""}" data-bg="${id}">${esc(lbl)}</button>`).join("")}</div>` +
          `</div>` +
        `</div>`;

      body.onclick = (ev) => {
        const off = ev.target.closest(".usx-sub-off");
        if (off) {
          activeSubName = "";
          if (isVlc() && activeNative() && activeNative().clearSubtitle) activeNative().clearSubtitle().catch(() => {});
          renderSubtitlesDrawer();
          return;
        }
        const sy = ev.target.closest("button[data-sync]");
        if (sy) {
          const v = Number(sy.dataset.sync);
          applySubSync({ offsetSec: v === 0 ? 0 : (subSync.offsetSec || 0) + v });
          const s = subSync.offsetSec > 0 ? "+" : "";
          body.querySelector(".usx-sync-val").textContent = `${s}${subSync.offsetSec.toFixed(2)}s`;
          return;
        }
        const fp = ev.target.closest("button[data-fps]");
        if (fp) {
          const found = fpsModes.find((x) => x[0] === fp.dataset.fps);
          if (found) {
            applySubSync({ fpsMode: found[0], fpsRatio: found[2] });
            body.querySelectorAll("button[data-fps]").forEach((x) => x.classList.toggle("on", x.dataset.fps === found[0]));
          }
          return;
        }
        const sz = ev.target.closest("button[data-sz]");
        if (sz) {
          const v = Number(sz.dataset.sz);
          saveSubStyle({ size: v });
          body.querySelector(".usx-sz-val").textContent = `${v}px`;
          body.querySelector('input[data-range="size"]').value = String(v);
          body.querySelectorAll("button[data-sz]").forEach((x) => x.classList.toggle("on", Number(x.dataset.sz) === v));
          return;
        }
        const ps = ev.target.closest("button[data-pos]");
        if (ps) {
          const v = Number(ps.dataset.pos);
          saveSubStyle({ pos: v });
          body.querySelector(".usx-pos-val").textContent = `${v}%`;
          body.querySelector('input[data-range="pos"]').value = String(v);
          body.querySelectorAll("button[data-pos]").forEach((x) => x.classList.toggle("on", Number(x.dataset.pos) === v));
          return;
        }
        const co = ev.target.closest("button[data-col]");
        if (co) {
          saveSubStyle({ color: co.dataset.col });
          body.querySelectorAll("button[data-col]").forEach((x) => x.classList.toggle("on", x.dataset.col === co.dataset.col));
          return;
        }
        const bg = ev.target.closest("button[data-bg]");
        if (bg) {
          saveSubStyle({ bg: bg.dataset.bg });
          body.querySelectorAll("button[data-bg]").forEach((x) => x.classList.toggle("on", x.dataset.bg === bg.dataset.bg));
        }
      };
      body.oninput = (ev) => {
        const inp = ev.target.closest("input[data-range]");
        if (!inp) return;
        const v = Number(inp.value);
        if (inp.dataset.range === "size") {
          saveSubStyle({ size: v });
          body.querySelector(".usx-sz-val").textContent = `${v}px`;
          body.querySelectorAll("button[data-sz]").forEach((x) => x.classList.toggle("on", Math.abs(Number(x.dataset.sz) - v) <= 2));
        } else if (inp.dataset.range === "pos") {
          saveSubStyle({ pos: v });
          body.querySelector(".usx-pos-val").textContent = `${v}%`;
          body.querySelectorAll("button[data-pos]").forEach((x) => x.classList.toggle("on", Math.abs(Number(x.dataset.pos) - v) <= 2));
        }
      };
      return;
    }

    body.innerHTML =
      `<div class="usx-sub-controls">` +
        `<div class="usx-sub-langs">${langs.map(([code, label]) => `<button type="button" class="usx-sub-lang${code === subLangPref ? " on" : ""}" data-slang="${code}">${esc(label)}</button>`).join("")}</div>` +
        `<form class="usx-sub-form"><input type="search" value="${esc(info.title)}" placeholder="${esc(L("Movie or series title…", "اسم الفيلم أو المسلسل…"))}" autocomplete="off"><button type="submit">${esc(L("Search", "بحث"))}</button></form>` +
        `<div class="usx-sub-status"></div>` +
      `</div>` +
      `<div class="usx-drawer-list usx-sub-list"></div>`;
    const list = body.querySelector(".usx-sub-list");
    const status = body.querySelector(".usx-sub-status");
    const input = body.querySelector(".usx-sub-form input");

    const runSearch = async () => {
      const qTitle = input.value.trim();
      if (!qTitle) return;
      status.textContent = L("Searching SubDL & SubSource…", "جاري البحث في SubDL و SubSource…");
      list.innerHTML = "";
      try {
        const params = new URLSearchParams({
          title: qTitle,
          media: info.media,
          year: info.year || "",
          season: info.season ? String(info.season) : "",
          episode: info.episode ? String(info.episode) : "",
          lang: subLangPref,
          release: info.rawTitle || "",
          fps: info.fps || "",
        });
        const res = await fetch(`/__api/subtitles/search?${params}`, { cache: "no-store" });
        const data = await res.json();
        if (!data.configured) {
          status.textContent = L("No SubDL/SubSource key active. Add your key or restore backup in Portals › API Keys.", "مفيش مفتاح SubDL أو SubSource مفعّل. ضيف المفتاح يدوي أو استرجعه من Portals › API Keys.");
          return;
        }
        const rows = data.results || [];
        if (!rows.length) {
          status.textContent = L("No matching subtitles found. Try editing the title above.", "مفيش ترجمة مطابقة. جرّب تعدّل الاسم فوق.");
          return;
        }
        status.textContent = L(`Found ${rows.length} subtitles — sorted by best sync`, `لقينا ${rows.length} ترجمة — مرتّبين حسب أفضل تزامن`);
        list.innerHTML = rows
          .map((row, idx) =>
            `<button type="button" class="usx-drawer-item usx-sub-row${activeSubName === row.name ? " on" : ""}" data-sub-i="${idx}">` +
              `<span><b>${esc(row.name)}</b><small>${row.bestMatch ? `<em class="usx-best-sync">★ ${esc(L("Best Sync", "أفضل تزامن"))}</em> · ` : ""}${esc(row.provider)} · ${esc(row.lang)}</small></span>` +
            `</button>`
          )
          .join("");
        list.onclick = async (ev) => {
          const btn = ev.target.closest("button[data-sub-i]");
          if (!btn) return;
          const picked = rows[Number(btn.dataset.subI)];
          if (!picked) return;
          status.textContent = L("Downloading & syncing subtitle…", "جاري تحميل ومزامنة الترجمة…");
          try {
            const dl = await fetch("/__api/subtitles/download", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ ...picked, episode: info.episode, title: qTitle }),
            });
            const out = await dl.json();
            if (!dl.ok || !out?.ok) throw new Error(out?.error || "Download failed");
            if (isVlc() && activeNative() && activeNative().loadSubtitle) {
              const r = await activeNative().loadSubtitle(out.path, {
                releaseName: picked.name || "",
                style: subStyle,
                offsetSec: 0,
                fpsRatio: subSync.fpsMode === "auto" ? 0 : (subSync.fpsRatio || 1),
              });
              if (!r?.ok) throw new Error(r?.error || "Failed to load subtitle overlay");
              subSync = { offsetSec: 0, fpsRatio: r.autoFpsRatio || 1, fpsMode: "auto" };
            } else {
              const video = stage && stage.querySelector("video");
              if (video) {
                video.querySelectorAll('track[data-us-online="1"]').forEach((t) => t.remove());
                const track = document.createElement("track");
                track.kind = "subtitles";
                track.label = `${picked.lang} (${picked.provider})`;
                track.srclang = picked.lang.toLowerCase();
                track.src = out.vttUrl;
                track.default = true;
                track.dataset.usOnline = "1";
                video.appendChild(track);
                if (track.track) track.track.mode = "showing";
              }
            }
            activeSubName = picked.name || qTitle;
            list.querySelectorAll(".usx-sub-row").forEach((x) => x.classList.toggle("on", Number(x.dataset.subI) === Number(btn.dataset.subI)));
            status.textContent = L("Subtitle synced & active!", "الترجمة اشتغلت ومتزامنة مع الفيلم!");
            toast(L("Online subtitle active — press G/H to fine-tune sync", "تم تشغيل الترجمة بنجاح — اضغط G أو H لضبط التزامن"));
          } catch (err) {
            status.textContent = L("Could not load subtitle: ", "تعذّر تشغيل الترجمة: ") + (err.message || err);
          }
        };
      } catch (err) {
        status.textContent = L("Search failed: ", "فشل البحث: ") + (err.message || err);
      }
    };

    body.querySelector(".usx-sub-langs").onclick = (ev) => {
      const b = ev.target.closest("button[data-slang]");
      if (!b) return;
      subLangPref = b.dataset.slang;
      body.querySelectorAll(".usx-sub-lang").forEach((x) => x.classList.toggle("on", x.dataset.slang === subLangPref));
      runSearch();
    };
    body.querySelector(".usx-sub-form").onsubmit = (ev) => {
      ev.preventDefault();
      runSearch();
    };
    runSearch();
  }

  function renderEpisodesDrawer() {
    const all = (window.usDesktopNext && window.usDesktopNext.list && window.usDesktopNext.list()) || [];
    drawerEl.innerHTML =
      `<div class="usx-drawer-head"><b>${esc(L("Episodes", "الحلقات"))} (${all.length})</b><button type="button" class="usx-dx" aria-label="${esc(L("Close", "إغلاق"))}">${IC.x}</button></div>` +
      `<div class="usx-drawer-find"><input type="search" placeholder="${esc(L("Filter episodes…", "ابحث في الحلقات…"))}" autocomplete="off"></div>` +
      `<div class="usx-drawer-list"></div>`;
    drawerEl.querySelector(".usx-dx").onclick = closeDrawer;
    const list = drawerEl.querySelector(".usx-drawer-list");
    const input = drawerEl.querySelector("input");
    const draw = () => {
      const q = input.value.trim().toLowerCase();
      list.innerHTML = all
        .filter((e) => !q || e.label.toLowerCase().includes(q))
        .map((e) => `<button type="button" class="usx-drawer-item${e.on ? " on" : ""}" data-ep-i="${e.i}"><span>${esc(e.label)}</span>${e.on ? `<i>●</i>` : ""}</button>`)
        .join("") || `<div style="padding:18px;text-align:center;opacity:.65">${esc(L("No matching episodes", "لا توجد حلقات مطابقة"))}</div>`;
    };
    list.onclick = (e) => {
      const b = e.target.closest("button[data-ep-i]");
      if (!b) return;
      cancelCountdown();
      closeDrawer();
      if (window.usDesktopNext && window.usDesktopNext.playAt) window.usDesktopNext.playAt(+b.dataset.epI);
    };
    input.oninput = draw;
    draw();
    list.querySelector(".on")?.scrollIntoView({ block: "center" });
  }
  function renderChannelsDrawer() {
    const cards = [...document.querySelectorAll("#browseItems .live-card")];
    drawerEl.classList.add("usx-drawer-channels");
    drawerEl.innerHTML = `<div class="usx-drawer-list usx-ch-list"></div>`;
    const list = drawerEl.querySelector(".usx-drawer-list");
    const rows = cards.map((el, idx) => ({
      idx,
      el,
      title: (el.querySelector(".item-title")?.textContent || el.title || "").trim(),
      logo: el.querySelector(".live-picon")?.getAttribute("src") || "",
      on: el.classList.contains("dk-on"),
    }));
    list.innerHTML = rows
      .slice(0, 250)
      .map((r) => `<button type="button" class="usx-drawer-item${r.on ? " on" : ""}" data-ch-i="${r.idx}">${r.logo ? `<img src="${esc(r.logo)}" alt="" loading="lazy">` : ""}<span>${esc(r.title)}</span>${r.on ? `<i>LIVE</i>` : ""}</button>`)
      .join("") || `<div style="padding:18px;text-align:center;opacity:.65">${esc(L("No channels found", "لا توجد قنوات"))}</div>`;
    list.onclick = (e) => {
      const b = e.target.closest("button[data-ch-i]");
      if (!b) return;
      const target = rows[+b.dataset.chI];
      closeDrawer();
      if (target && target.el) target.el.click();
    };
    list.querySelector(".on")?.scrollIntoView({ block: "center" });
  }

  /* ------------------------------------------------------------ Shortcuts Modal (?) */
  function openShortcuts() {
    if (keysDlg) {
      keysDlg.close();
      return;
    }
    const groups = [
      [L("Playback", "التشغيل"), [
        ["Space", L("Play / pause", "تشغيل وإيقاف")],
        ["← →", L("Seek ±10 seconds", "تقديم/ترجيع 10 ثوانٍ")],
        ["0 – 9", L("Jump to 0–90%", "القفز لنسبة من الفيديو")],
        ["[ ] · =", L("Playback speed", "سرعة التشغيل")],
        ["N · B", L("Next / previous episode", "الحلقة التالية / السابقة")],
        ["E", L("Episodes drawer", "قائمة الحلقات")],
      ]],
      [L("Live TV & Window", "البث والنافذة"), [
        ["↑ ↓ · Wheel", L("Volume / Live channel", "الصوت / تقليب القنوات")],
        ["C", L("Live channels drawer", "قائمة القنوات السريعة")],
        ["R", L("Record live channel", "تسجيل البث المباشر")],
        ["S", L("Save snapshot", "التقاط صورة")],
        ["P", L("Mini player", "الشاشة المصغّرة")],
        ["Tab · ?", L("Stream stats / Shortcuts", "معلومات البث / الاختصارات")],
        ["Ctrl+K", L("Global search palette", "البحث الشامل السريع")],
        ["F · F11", L("Full screen", "ملء الشاشة")],
      ]],
    ];
    keysDlg = document.createElement("dialog");
    keysDlg.className = "usx-keys-dlg";
    keysDlg.dir = isAr() ? "rtl" : "ltr";
    keysDlg.innerHTML =
      `<div class="usx-keys-head"><b>${esc(L("Keyboard Shortcuts", "اختصارات لوحة المفاتيح"))}</b><button type="button" class="usx-kx">${esc(L("Close", "إغلاق"))}</button></div>` +
      `<div class="usx-keys-body">` +
      groups.map(([title, items]) => `<div class="usx-keys-grp"><h5>${esc(title)}</h5><div class="usx-keys">${items.map(([k, l]) => `<kbd>${esc(k)}</kbd><span>${esc(l)}</span>`).join("")}</div></div>`).join("") +
      `</div>`;
    keysDlg.addEventListener("close", () => {
      keysDlg?.remove();
      keysDlg = null;
    });
    keysDlg.addEventListener("click", (e) => {
      if (e.target === keysDlg || e.target.closest(".usx-kx")) keysDlg.close();
    });
    document.body.appendChild(keysDlg);
    keysDlg.showModal();
  }
  window.usOpenShortcuts = openShortcuts;

  /* ------------------------------------------------------------ refresh (every second + on changes) */
  function refreshX() {
    if (!bar) return;
    const q = (s) => bar.querySelector(s);
    const live = isLive();
    const on = playing();
    if (on && started && !live) {
      const d = A.duration(), t = A.time();
      if (d > 0) lastSeen = { t, d };
    }
    const eps = !live && window.usDesktopNext && window.usDesktopNext.list ? window.usDesktopNext.list() : [];
    q(".usx-nextep").hidden = live || !on || !nextInfo();
    const epBtn = q(".usx-epbtn");
    if (epBtn) epBtn.hidden = live || !on || eps.length < 2;
    const subBtn = q(".usx-subbtn");
    if (subBtn) subBtn.hidden = !!live;
    const chBtn = q(".usx-chbtn");
    if (chBtn) chBtn.hidden = !live || !on || !document.querySelector("#browseItems .live-card");
    const rc = q(".usx-rec");
    rc.hidden = !live || !on || !XN.rec;
    rc.classList.toggle("on", !!rec);
    rc.title = rec ? L("Stop recording (R)", "إيقاف التسجيل (R)") : L("Record this channel (R)", "تسجيل القناة (R)");
    q(".usx-snap").hidden = !on || !XN.snap;
    q(".usx-mini").hidden = !XN.win;
    const mb = box.querySelector(".usx-minibar b");
    if (mb) mb.textContent = (current && current.title) || "Ultra Stalker";
    const sp = q(".usx-pill.sleep");
    sp.hidden = !sleepAt;
    if (sleepAt) sp.textContent = "☾ " + Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) + " min";
    if (rec) recStatus();
    if (hudOn) renderHud();
    // something to read in the strip or open drawer: keep the controls showing
    if (q(".usx-strip").children.length || drawerKind) stage.classList.remove("idle");
  }
  async function recStatus() {
    if (recPoll || !XN.rec) return;
    recPoll = true;
    try {
      const s = await XN.rec.status();
      const pill = bar.querySelector(".usx-pill.rec");
      if (!s || !s.on) {
        pill.hidden = true;
        if (rec) recDone(s);
        return;
      }
      pill.hidden = false;
      pill.textContent = "● REC " + fmtClock(s.seconds || 0) + " · " + size(s.bytes);
    } catch (_) {
    } finally {
      recPoll = false;
    }
  }
  const size = (n) => (n > 1 << 30 ? (n / (1 << 30)).toFixed(2) + " GB" : Math.round((n || 0) / (1 << 20)) + " MB");

  /* ------------------------------------------------------------ messages */
  function strip() {
    return bar && bar.querySelector(".usx-strip");
  }
  function toast(html, ms = 6000, actions = []) {
    const card = document.createElement("div");
    card.className = "usx-card";
    card.innerHTML = `<div class="usx-grow">${html}</div>`;
    for (const [label, fn, gold] of actions) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = label;
      if (gold) b.className = "gold";
      b.onclick = (e) => {
        e.stopPropagation();
        card.remove();
        fn();
      };
      card.appendChild(b);
    }
    // inside the control bar while the player is open (VLC's picture never covers it)
    const s = box && !box.classList.contains("hidden") ? strip() : null;
    if (s) {
      s.querySelectorAll(".usx-card.toast").forEach((c) => c.remove());
      card.classList.add("toast");
      s.appendChild(card);
      stage.classList.remove("idle");
    } else {
      let holder = document.querySelector(".usx-toast");
      if (!holder) {
        holder = document.createElement("div");
        holder.className = "usx-toast";
        document.body.appendChild(holder);
      }
      holder.replaceChildren(card);
    }
    clearTimeout(toastT);
    if (ms) toastT = setTimeout(() => card.remove(), ms);
    return card;
  }
  function saved(kind, r) {
    if (!r || !r.ok) return toast(ar("Couldn't save the " + kind + ". " + ((r && r.error) || ""), "تعذّر الحفظ."), 7000);
    const name = String(r.file || "").split(/[\\/]/).pop();
    toast(`<b>${kind === "picture" ? L("Picture saved", "تم حفظ الصورة") : L("Recording saved", "تم حفظ التسجيل")}</b> · ${esc(name)}`, 9000, [[L("Show in folder", "فتح المجلد"), () => XN.showFile && XN.showFile(r.file)]]);
  }

  /* ------------------------------------------------------------ next episode */
  async function playNext() {
    cancelCountdown();
    const n = nextInfo();
    if (!n || !window.usDesktopNext) return;
    try {
      await window.usDesktopNext.play();
    } catch (_) {}
  }
  function cancelCountdown() {
    if (!countdown) return;
    clearInterval(countdown.timer);
    countdown.card.remove();
    countdown = null;
  }
  function ended() {
    if (!current || isLive() || endedFor === alive) return;
    // only a real end (not a dropped line in the middle of the film)
    const { t, d } = lastSeen;
    if (!(d > 0) || t < d - Math.max(45, d * 0.03)) return;
    endedFor = alive;
    if (sleepAt && Date.now() >= sleepAt - 1000) return;
    const n = nextInfo();
    if (!n) return;
    const s = strip();
    if (!s) return;
    cancelCountdown();
    const card = document.createElement("div");
    card.className = "usx-card";
    let left = 10;
    card.innerHTML = `<span class="usx-ring" style="--p:100%"><i>${left}</i></span><div class="usx-grow"><b>${L("Next episode", "الحلقة التالية")}</b> · ${esc(n.label || "")}</div>`;
    const go = document.createElement("button");
    go.type = "button";
    go.className = "gold";
    go.textContent = L("Play now", "تشغيل الآن");
    go.onclick = (e) => (e.stopPropagation(), playNext());
    const no = document.createElement("button");
    no.type = "button";
    no.textContent = L("Cancel", "إلغاء");
    no.onclick = (e) => (e.stopPropagation(), cancelCountdown());
    card.append(go, no);
    s.appendChild(card);
    stage.classList.remove("idle");
    const my = alive;
    countdown = {
      card,
      timer: setInterval(() => {
        if (my !== alive) return cancelCountdown();
        left--;
        card.querySelector(".usx-ring").style.setProperty("--p", (left / 10) * 100 + "%");
        card.querySelector(".usx-ring i").textContent = String(Math.max(0, left));
        if (left <= 0) playNext();
      }, 1000),
    };
  }

  /* ------------------------------------------------------------ speed */
  function rate() {
    return (current && current._rate) || 1;
  }
  function setRate(r) {
    if (!current || isLive()) return;
    const list = speeds();
    r = list.reduce((a, b) => (Math.abs(b - r) < Math.abs(a - r) ? b : a), 1);
    current._rate = r;
    applyRate();
    toast(`${L("Speed", "السرعة")} <b>${r}×</b>`, 1800);
  }
  function applyRate() {
    const r = rate();
    try {
      if (isVlc() && activeNative()) activeNative().cmd("rate", r.toFixed(2));
      else if (isEngine() && eng && eng.setPlaybackRate) eng.setPlaybackRate(r);
      else if (video) video.playbackRate = r;
    } catch (_) {}
  }
  function startedX() {
    if (isLive() || rate() === 1) return;
    // another engine may not have the same speeds: the nearest one it has
    current._rate = speeds().reduce((a, b) => (Math.abs(b - rate()) < Math.abs(a - rate()) ? b : a), 1);
    setTimeout(applyRate, isVlc() ? 600 : 0);
  }

  /* ------------------------------------------------------------ sleep timer */
  function setSleep(min) {
    clearTimeout(sleepTimer);
    sleepAt = min ? Date.now() + min * 60000 : 0;
    if (min) {
      sleepTimer = setTimeout(() => {
        sleepAt = 0;
        if (current) {
          setMini(false);
          if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
          halt();
        }
        toast(ar("Sleep timer: playback stopped.", "مؤقت النوم أوقف التشغيل."), 0);
      }, min * 60000);
      toast(isAr() ? `سيتوقف التشغيل بعد <b>${min} دقيقة</b>` : `Sleep timer · <b>${min} min</b>`, 2500);
    }
    refresh();
  }

  /* ------------------------------------------------------------ snapshot */
  async function snapshot() {
    if (!XN.snap || !playing()) return;
    const title = (current && current.title) || "Ultra Stalker";
    let r;
    try {
      if (isVlc()) r = await XN.snap({ vlc: true, title });
      else if (!isEngine() && video && video.videoWidth) {
        const c = document.createElement("canvas");
        c.width = video.videoWidth;
        c.height = video.videoHeight;
        c.getContext("2d").drawImage(video, 0, 0);
        r = await XN.snap({ dataUrl: c.toDataURL("image/png"), title });
      } else {
        // the Ultra engine draws on its own canvas: take the picture from the window
        stage.classList.add("idle");
        await new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
        const b = stage.getBoundingClientRect();
        r = await XN.snap({ rect: { x: Math.round(b.left), y: Math.round(b.top), width: Math.round(b.width), height: Math.round(b.height) }, title });
        stage.classList.remove("idle");
      }
    } catch (e) {
      r = { ok: false, error: String((e && e.message) || e) };
    }
    saved("picture", r);
  }

  /* ------------------------------------------------------------ recording */
  async function toggleRec() {
    if (!XN.rec) return;
    if (rec) return stopRec();
    if (!isLive() || !playing()) return;
    const r = await XN.rec.start({ title: (current && current.title) || "Channel" });
    if (!r || !r.ok) return toast(ar("Recording didn't start. " + ((r && r.error) || ""), "تعذّر بدء التسجيل."), 7000);
    rec = { file: r.file, folder: r.folder, alive };
    toast(`<b>${L("Recording", "جاري التسجيل")}</b> · ${esc((current && current.title) || "")}`, 4000);
    refresh();
  }
  async function stopRec() {
    if (!rec || !XN.rec) return;
    const r = await XN.rec.stop();
    recDone(r);
  }
  function recDone(r) {
    if (!rec) return;
    const was = rec;
    rec = null;
    const pill = bar && bar.querySelector(".usx-pill.rec");
    if (pill) pill.hidden = true;
    if (r && r.bytes > 0) saved("recording", { ok: true, file: r.file || was.file, folder: r.folder || was.folder });
    else toast(ar("Nothing was recorded.", "لم يتم تسجيل أي بيانات."), 5000);
    refresh();
  }

  /* ------------------------------------------------------------ mini player */
  function miniClass(on) {
    mini = on;
    document.documentElement.classList.toggle("us-mini", on);
    document.body.classList.toggle("us-mini", on);
    if (!box) return;
    if (on) {
      closeDrawer();
      if (box.parentNode !== document.body) document.body.appendChild(box);
    } else if (box.classList.contains("docked") && opts.host && box.parentNode !== opts.host) opts.host.appendChild(box);
    const b = bar && bar.querySelector(".usx-mini");
    if (b) {
      b.innerHTML = on ? IC.big : IC.mini;
      b.title = on ? L("Back to the big window (P)", "رجوع للنافذة الكبيرة (P)") : L("Mini player (P)", "شاشة مصغّرة (P)");
    }
  }
  async function setMini(on) {
    if (!XN.win || on === mini) return;
    if (on && (!box || box.classList.contains("hidden"))) return;
    if (on) {
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      box.classList.remove("expanded");
      if (menu) menu.classList.remove("on");
    }
    miniClass(on);
    XN.win.cmd(on ? "mini" : "unmini");
  }

  /* ------------------------------------------------------------ keys */
  function key(e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return false;
    const k = e.key, live = isLive();
    if (k === "Escape" && drawerKind) return closeDrawer(), true;
    if (k === "Tab") return toggleHud(), true;
    if (k === "?") return openShortcuts(), true;
    if ((k === "e" || k === "E") && !live) {
      const eps = (window.usDesktopNext && window.usDesktopNext.list && window.usDesktopNext.list()) || [];
      if (eps.length > 1) return toggleDrawer("episodes"), true;
    }
    if ((k === "v" || k === "V") && !live) return toggleDrawer("subtitles"), true;
    if ((k === "g" || k === "G") && !live) return nudgeSubSync(-0.25);
    if ((k === "h" || k === "H") && !live) return nudgeSubSync(0.25);
    if ((k === "c" || k === "C") && live) {
      if (document.querySelector("#browseItems .live-card")) return toggleDrawer("channels"), true;
    }
    if (k === "n" || k === "N") return !live && nextInfo() ? (playNext(), true) : false;
    if (k === "b" || k === "B") return !live && prevInfo() ? (playPrev(), true) : false;
    if (k === "s" || k === "S") return snapshot(), true;
    if (k === "r" || k === "R") return live ? (toggleRec(), true) : false;
    if (k === "p" || k === "P") return setMini(!mini), true;
    if (k === "Escape" && mini) return setMini(false), true;
    if (live) return false;
    if (k === "]" || k === ">") return setRate(speeds().find((s) => s > rate() + 0.01) || 2), true;
    if (k === "[" || k === "<") return setRate([...speeds()].reverse().find((s) => s < rate() - 0.01) || 0.5), true;
    if (k === "=") return setRate(1), true;
    if (/^[0-9]$/.test(k) && A.duration() > 0) return A.seek((A.duration() * +k) / 10), true;
    if (k === "Home" && A.duration() > 0) return A.seek(0), true;
    return false;
  }

  /* ------------------------------------------------------------ Settings menu (Clean & De-cluttered) */
  const prevInfo = () => {
    if (isLive() || !window.usDesktopNext || !window.usDesktopNext.prevInfo) return null;
    try {
      return window.usDesktopNext.prevInfo();
    } catch (_) {
      return null;
    }
  };
  async function playPrev() {
    cancelCountdown();
    if (!prevInfo()) return;
    try {
      await window.usDesktopNext.playPrev();
    } catch (_) {}
  }
  function menuTop() {
    let h = "";
    const nx = nextInfo(), pv = prevInfo();
    if (current && !isLive() && (nx || pv)) {
      h += '<div class="usx-epnav">' +
        `<button type="button" data-xe="prev" ${pv ? "" : "disabled"}><small>‹ ${L("Previous", "السابقة")}</small><b>${esc(pv ? pv.label : "—")}</b></button>` +
        `<button type="button" data-xe="next" ${nx ? "" : "disabled"}><small>${L("Next", "التالية")} ›</small><b>${esc(nx ? nx.label : "—")}</b></button></div>`;
    }
    if (current && !isLive() && A.duration() > 0) h += `<button type="button" data-xz="1">↺ ${L("Start from the beginning", "البدء من الأول")}</button>`;
    return h;
  }
  function menuHtml() {
    let h = "";
    if (current && !isLive()) {
      h += "<h4>" + L("Speed", "السرعة") + '</h4><div class="usp-seg">' + speeds().map((s) => `<button type="button" data-xr="${s}" class="${Math.abs(rate() - s) < 0.01 ? "on" : ""}">${s === 1 ? "1×" : s}</button>`).join("") + "</div>";
    }
    const left = sleepAt ? Math.max(1, Math.ceil((sleepAt - Date.now()) / 60000)) : 0;
    h += "<h4>" + L("Sleep timer", "مؤقت النوم") + '</h4><div class="usp-seg">' + SLEEP.map((m) => `<button type="button" data-xs="${m}" class="${(!m && !sleepAt) ? "on" : ""}">${m ? m + L("m", " د") : L("Off", "إيقاف")}</button>`).join("") + "</div>";
    if (left) h += `<div class="usx-sleepnow">${isAr() ? `سيتوقف بعد ${left} دقيقة` : `Stops in ${left} min`}</div>`;
    return h;
  }
  function menuEnd() {
    const subRow = current && !isLive()
      ? `<div class="usx-sub-menu-wrap"><button type="button" class="usx-online-sub-menu-btn" data-xsub="1"><span>${esc(L("Online Subtitles (SubDL / SubSource)", "ترجمة أونلاين (SubDL / SubSource)"))}</span><span>V</span></button></div>`
      : "";
    return subRow + `<div class="usx-menu-row">` +
      `<button type="button" data-xhud="1" class="${hudOn ? "on" : ""}">${L("Stream Stats", "معلومات البث")} (Tab)</button>` +
      `<button type="button" data-xkeys="1">${L("Shortcuts", "الاختصارات")} (?)</button>` +
      `</div>`;
  }
  function menuClick(b) {
    if (b.dataset.xe !== undefined) {
      if (b.dataset.xe === "next") playNext();
      else playPrev();
      return true;
    }
    if (b.dataset.xi !== undefined) {
      cancelCountdown();
      if (window.usDesktopNext && window.usDesktopNext.playAt) window.usDesktopNext.playAt(+b.dataset.xi);
      return true;
    }
    if (b.dataset.xz !== undefined) {
      A.seek(0);
      openMenu();
      return true;
    }
    if (b.dataset.xr !== undefined) {
      setRate(+b.dataset.xr);
      openMenu();
      return true;
    }
    if (b.dataset.xs !== undefined) {
      setSleep(+b.dataset.xs);
      openMenu();
      return true;
    }
    if (b.dataset.xhud !== undefined) {
      toggleHud();
      openMenu();
      return true;
    }
    if (b.dataset.xkeys !== undefined) {
      if (menu) menu.classList.remove("on");
      openShortcuts();
      return true;
    }
    if (b.dataset.xsub !== undefined) {
      if (menu) menu.classList.remove("on");
      toggleDrawer("subtitles");
      return true;
    }
    return false;
  }

  /* ------------------------------------------------------------ the player stops (new stream, close) */
  function stopX() {
    cancelCountdown();
    closeDrawer();
    activeSubName = "";
    subSync = { offsetSec: 0, fpsRatio: 1, fpsMode: "auto" };
    if (isVlc() && NV && NV.clearSubtitle) NV.clearSubtitle().catch(() => {});
    lastSeen = { t: 0, d: 0 };
    if (rec) stopRec();
  }
  function closed() {
    closeDrawer();
    if (mini) setMini(false);
  }

  return {
    build,
    refresh: refreshX,
    ended,
    started: startedX,
    key,
    menuTop,
    menuHtml,
    menuEnd,
    menuClick,
    stop: stopX,
    closed,
    wake: () => wakeFn && wakeFn(),
    get mini() {
      return mini;
    },
    toast,
  };
})();
