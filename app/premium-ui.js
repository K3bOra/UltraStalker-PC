/* Ultra Stalker for Windows — Premium UI Suite (v1.0.0).
   - 3-Theme Switcher (Emerald Gold · Obsidian Cinema · Midnight Sapphire) synced with Electron
   - Continue Watching dashboard and shared navigation
   - Properly docked Instant Cinema Filter & Sort Bar inside #dkTvList (Movies & Series only)
   - Global Command Palette (Ctrl+K) across items, categories, portals & quick actions
   - Portal Pinning on #dkWelcome cards */
(function () {
  "use strict";
  if (typeof document === "undefined" || !document.documentElement.classList.contains("us-app")) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const isAr = () => !!(window.USLang && window.USLang.ar);
  const L = (en, ar) => (isAr() ? ar : en);

  const THEME_KEY = "us-desk-theme";
  const PIN_KEY = "us-desk-pinned-portals";
  const WATCH_KEY = "us-desk-watching";
  const LIVE_KEY = "us-desk-recent-live";
  const HERO_PIN_KEY = "us-desk-home-hero-pin";
  const HERO_META_KEY = "us-desk-home-hero-meta";
  const EXPIRY_KEY = "us-desktop-portal-expiry-v1";

  const THEMES = [
    { id: "emerald", en: "Emerald Gold", ar: "زمردي ذهبي", swatch: "linear-gradient(135deg,#1d5c4a,#0d2e24)" },
    { id: "obsidian", en: "Obsidian Cinema", ar: "أسود سينمائي ملكي", swatch: "linear-gradient(135deg,#23262d,#080a0d)" },
    { id: "sapphire", en: "Midnight Sapphire", ar: "ياقوتي ليلي", swatch: "linear-gradient(135deg,#1b3563,#091324)" },
  ];

  const ICONS = {
    palette: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.2a2.3 2.3 0 0 0 1.6-3.9 2.2 2.2 0 0 1 1.6-3.7H18a3 3 0 0 0 3-3A7.4 7.4 0 0 0 12 3z"/><circle cx="7.5" cy="11.5" r="1.1" fill="currentColor" stroke="none"/><circle cx="10.5" cy="7.8" r="1.1" fill="currentColor" stroke="none"/><circle cx="15" cy="8.2" r="1.1" fill="currentColor" stroke="none"/></svg>',
    search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    pin: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 17v5M8 4h8l-1 6 3 3H6l3-3z"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13a.9.9 0 0 0 1.4.75l9.4-6.5a.9.9 0 0 0 0-1.5L9.4 4.75A.9.9 0 0 0 8 5.5z" fill="currentColor" stroke="none"/></svg>',
    tv: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5.5" width="18" height="12.5" rx="2.4"/><path d="M8 21h8M9 2.5l3 3 3-3"/></svg>',
    movie: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="8.5" width="18" height="12" rx="2.2"/><path d="m3.6 8.5-.8-3.3 16.6-3.6.8 3.3zM8 4.4l2.2 3.6M13.2 3.3l2.2 3.6"/></svg>',
    series: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="7" width="18" height="13" rx="2.6"/><path d="M6.5 4h11"/><path d="m10.2 11 4.4 2.5-4.4 2.5z" fill="currentColor" stroke="none"/></svg>',
    portals: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.8"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.8"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.8"/></svg>',
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l2.6 5.4 6 .8-4.3 4.2 1 6L12 16.5 6.7 19.4l1-6L3.4 9.2l6-.8z" fill="currentColor" stroke="none"/></svg>',
    settings: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    sort: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>',
  };

  const store = {
    get(k, d) {
      try {
        const v = JSON.parse(localStorage.getItem(k));
        return v == null ? d : v;
      } catch (_) {
        return d;
      }
    },
    set(k, v) {
      try {
        localStorage.setItem(k, JSON.stringify(v));
      } catch (_) {}
    },
  };

  /* ------------------------------------------------------------ 1) Theme Engine */
  function currentTheme() {
    try {
      const t = localStorage.getItem(THEME_KEY);
      if (THEMES.some((x) => x.id === t)) return t;
    } catch (_) {}
    return "emerald";
  }
  function applyTheme(id, persist = true) {
    const valid = THEMES.some((x) => x.id === id) ? id : "emerald";
    if (valid === "emerald") delete document.documentElement.dataset.usTheme;
    else document.documentElement.dataset.usTheme = valid;
    if (persist) {
      try { localStorage.setItem(THEME_KEY, valid); } catch (_) {}
    }
    try {
      window.usNative?.win?.setTheme?.(valid);
    } catch (_) {}
    document.querySelectorAll(".us-theme-pop button[data-theme]").forEach((b) => {
      b.classList.toggle("on", b.dataset.theme === valid);
    });
  }
  applyTheme(currentTheme(), false);

  /* ------------------------------------------------------------ 2) Top Bar: Clean Theme & Quick Menu */
  let themePop = null;
  function closeThemePop() {
    if (themePop) themePop.classList.remove("on");
  }
  function mountTopControls() {
    const right = document.querySelector("#dkBar .dk-bar-right");
    if (!right) return setTimeout(mountTopControls, 200);
    if (right.querySelector(".us-prem-tools")) return;

    const wrap = document.createElement("div");
    wrap.className = "us-prem-tools";

    const thBtn = document.createElement("button");
    thBtn.type = "button";
    thBtn.className = "dk-bar-icon us-theme-btn";
    thBtn.title = L("Appearance Theme", "تغيير المظهر");
    thBtn.setAttribute("aria-label", thBtn.title);
    thBtn.innerHTML = ICONS.palette;

    themePop = document.createElement("div");
    themePop.className = "us-theme-pop";
    themePop.dir = isAr() ? "rtl" : "ltr";
    themePop.innerHTML =
      `<div class="us-theme-pop-h">${esc(L("Theme", "المظهر"))}</div>` +
      THEMES.map((t) =>
        `<button type="button" data-theme="${t.id}" class="${currentTheme() === t.id ? "on" : ""}">` +
        `<i style="background:${t.swatch}"></i><span>${esc(L(t.en, t.ar))}</span></button>`
      ).join("") +
      `<div class="us-theme-sep"></div>` +
      `<button type="button" data-cmd="palette" class="us-theme-cmd">${ICONS.search}<span>${esc(L("Quick Search", "بحث سريع شامل"))}</span><kbd>Ctrl+K</kbd></button>`;
    themePop.addEventListener("click", (e) => {
      e.stopPropagation();
      const cmd = e.target.closest("button[data-cmd='palette']");
      if (cmd) {
        closeThemePop();
        openPalette();
        return;
      }
      const b = e.target.closest("button[data-theme]");
      if (!b) return;
      applyTheme(b.dataset.theme, true);
      closeThemePop();
    });

    thBtn.onclick = (e) => {
      e.stopPropagation();
      themePop.classList.toggle("on");
    };

    wrap.append(thBtn, themePop);
    const usw = right.querySelector(".usw");
    if (usw) right.insertBefore(wrap, usw);
    else right.appendChild(wrap);
  }
  document.addEventListener("click", closeThemePop);

  /* ------------------------------------------------------------ 3) Global Command Palette (Ctrl+K) */
  let palDlg = null;
  function collectPaletteEntries() {
    const out = [];
    document.querySelectorAll("#browseItems .poster-card, #browseItems .live-card").forEach((el, i) => {
      if (i > 250) return;
      const title = (el.querySelector(".item-title")?.textContent || el.title || "").trim();
      if (!title) return;
      const isLive = el.classList.contains("live-card");
      const factParts = [];
      el.querySelectorAll(".poster-facts > *, .poster-cap, .poster-badge").forEach((node) => {
        const txt = (node.textContent || "").replace(/\s+/g, " ").trim();
        if (!txt) return;
        const formatted = node.classList.contains("rating") && !txt.includes("★") ? `★ ${txt}` : txt;
        if (!factParts.includes(formatted)) factParts.push(formatted);
      });
      const img = el.querySelector("img.poster-image, img.live-picon");
      const thumb = img && img.complete && img.naturalWidth > 0 ? (img.currentSrc || img.src || "") : (img?.getAttribute("src") || "");
      out.push({
        kind: isLive ? L("Channel", "قناة") : L("Title", "عمل"),
        title,
        sub: factParts.join(" · "),
        thumb: thumb && !thumb.includes("placeholder") ? thumb : "",
        isLive,
        run: () => el.click(),
      });
    });
    document.querySelectorAll("#dkTvCats .dk-tvc-list button:not(.sp)").forEach((el, i) => {
      if (i > 180) return;
      const title = (el.textContent || "").trim();
      if (!title) return;
      out.push({
        kind: L("Category", "قسم"),
        title,
        sub: L("Jump to category", "الانتقال للقسم"),
        run: () => el.click(),
      });
    });
    const sel = $("browseAccount");
    if (sel) {
      [...sel.options].forEach((opt) => {
        if (!opt.value) return;
        const title = (opt.textContent || "").trim();
        if (!title) return;
        out.push({
          kind: L("Server", "سيرفر"),
          title,
          sub: L("Switch server", "تبديل السيرفر"),
          run: () => {
            sel.value = opt.value;
            sel.dispatchEvent(new Event("change"));
          },
        });
      });
    }
    THEMES.forEach((t) => {
      out.push({
        kind: L("Theme", "مظهر"),
        title: L(t.en, t.ar),
        sub: L("Switch appearance", "تغيير مظهر التطبيق"),
        run: () => applyTheme(t.id, true),
      });
    });
    const navLinks = [
      { sel: '#usPrimaryNav [data-go="home"]', en: "Open Home", ar: "فتح الرئيسية" },
      { sel: '#usPrimaryNav [data-go="itv"], .dk-secseg [data-go="itv"], #usSourceSections [data-media="itv"]', en: "Open Live TV", ar: "فتح البث المباشر" },
      { sel: '#usPrimaryNav [data-go="vod"], .dk-secseg [data-go="vod"], #usSourceSections [data-media="vod"]', en: "Open Movies", ar: "فتح الأفلام" },
      { sel: '#usPrimaryNav [data-go="series"], .dk-secseg [data-go="series"], #usSourceSections [data-media="series"]', en: "Open Series", ar: "فتح المسلسلات" },
    ];
    navLinks.forEach((n) => {
      const btn = document.querySelector(n.sel);
      if (btn) {
        out.push({
          kind: L("Action", "إجراء"),
          title: L(n.en, n.ar),
          sub: L("Navigate", "انتقال سريع"),
          run: () => btn.click(),
        });
      }
    });
    if (typeof window.usOpenShortcuts === "function") {
      out.push({
        kind: L("Help", "مساعدة"),
        title: L("Keyboard Shortcuts", "اختصارات لوحة المفاتيح"),
        sub: "?",
        run: () => window.usOpenShortcuts(),
      });
    }
    return out;
  }

  function openPalette() {
    if (!palDlg) {
      palDlg = document.createElement("dialog");
      palDlg.className = "us-pal";
      palDlg.setAttribute("aria-label", L("Quick Search", "بحث سريع"));
      palDlg.innerHTML =
        `<div class="us-pal-head">${ICONS.search}<input type="search" class="us-pal-in" placeholder="${esc(L("Search channels, movies, categories, servers or themes…", "ابحث في القنوات، الأفلام، الأقسام، السيرفرات أو المظهر…"))}" autocomplete="off"><kbd>Esc</kbd></div>` +
        `<div class="us-pal-list" role="listbox"></div>` +
        `<div class="us-pal-foot"><span><kbd>↑↓</kbd> ${esc(L("Navigate", "تنقل"))}</span><span><kbd>↵</kbd> ${esc(L("Open", "فتح"))}</span><span><kbd>Ctrl+K</kbd> ${esc(L("Toggle", "فتح/إغلاق"))}</span></div>`;
      palDlg.addEventListener("click", (e) => {
        if (e.target === palDlg) palDlg.close();
      });
      document.body.appendChild(palDlg);
    }
    palDlg.dir = isAr() ? "rtl" : "ltr";
    palDlg.setAttribute("aria-label", L("Quick Search", "بحث سريع"));
    const input = palDlg.querySelector(".us-pal-in");
    const listEl = palDlg.querySelector(".us-pal-list");
    const entries = collectPaletteEntries();
    input.setAttribute("aria-label", L("Search", "ابحث"));
    input.placeholder = L("Search channels, movies, categories, servers or themes…", "ابحث في القنوات، الأفلام، الأقسام، السيرفرات أو المظهر…");
    const palFoot = palDlg.querySelector(".us-pal-foot");
    if (palFoot) palFoot.innerHTML = `<span><kbd>↑↓</kbd> ${esc(L("Navigate", "تنقل"))}</span><span><kbd>↵</kbd> ${esc(L("Open", "فتح"))}</span><span><kbd>Ctrl+K</kbd> ${esc(L("Toggle", "فتح/إغلاق"))}</span>`;
    let shown = [];
    let active = 0;

    function render(q) {
      const needle = (q || "").trim().toLowerCase();
      shown = (needle
        ? entries.filter((x) => x.title.toLowerCase().includes(needle) || x.kind.toLowerCase().includes(needle) || x.sub.toLowerCase().includes(needle))
        : entries
      ).slice(0, 28);
      if (needle && activeAccount() && $("browseSearch")) {
        const query = q.trim();
        shown.unshift({ kind: L("Library", "المكتبة"), title: L("Search this source", "ابحث في المصدر"), sub: query, run: () => {
          $("browseSearch").value = query;
          runSearch();
        } });
      }
      active = 0;
      if (!shown.length) {
        listEl.innerHTML = `<div class="us-pal-empty">${esc(L("No matching results", "لا توجد نتائج مطابقة"))}</div>`;
        return;
      }
      listEl.innerHTML = shown.map((x, idx) =>
        `<button type="button" class="us-pal-row${idx === 0 ? " on" : ""}" data-i="${idx}" role="option" aria-selected="${idx === 0}">` +
        (x.thumb ? `<img class="us-pal-thumb${x.isLive ? " is-live" : ""}" src="${esc(x.thumb)}" alt="" loading="lazy">` : `<span class="us-pal-dot" aria-hidden="true"></span>`) +
        `<span class="us-pal-t"><b>${esc(x.title)}</b>${x.sub ? `<small>${esc(x.sub)}</small>` : ""}</span>` +
        `<span class="us-pal-k">${esc(x.kind)}</span>` +
        `</button>`
      ).join("");
    }

    function setActive(next) {
      if (!shown.length) return;
      active = (next + shown.length) % shown.length;
      listEl.querySelectorAll(".us-pal-row").forEach((r, idx) => {
        const on = idx === active;
        r.classList.toggle("on", on);
        r.setAttribute("aria-selected", String(on));
        if (on) r.scrollIntoView({ block: "nearest" });
      });
    }

    input.oninput = () => render(input.value);
    input.onkeydown = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActive(active + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActive(active - 1);
      } else if (e.key === "Enter") {
        e.preventDefault();
        const item = shown[active];
        palDlg.close();
        if (item) item.run();
      }
    };
    listEl.onclick = (e) => {
      const row = e.target.closest(".us-pal-row");
      if (!row) return;
      const item = shown[+row.dataset.i];
      palDlg.close();
      if (item) item.run();
    };

    input.value = "";
    render("");
    if (!palDlg.open) palDlg.showModal();
    setTimeout(() => input.focus(), 10);
  }

  window.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === "k" || e.key === "K")) {
      e.preventDefault();
      if (palDlg && palDlg.open) palDlg.close();
      else openPalette();
      return;
    }
    if (e.ctrlKey || e.metaKey || e.altKey || !/^[1-7]$/.test(e.key) || !homeVisible()) return;
    if (e.target.closest("input, textarea, select, [contenteditable], dialog")) return;
    const shortcuts = ['#usPrimaryNav [data-go="itv"]', '#usPrimaryNav [data-go="vod"]', '#usPrimaryNav [data-go="series"]',
      '.dk-bar-quick [data-go="portals"]', '.dk-bar-quick [data-go="fav"]', '#dkSearchBtn', '#dkMenuBtn'];
    e.preventDefault();
    if (e.key === "6") openPalette();
    else document.querySelector(shortcuts[Number(e.key) - 1])?.click();
  });

  /* The home dashboard and its shared navigation. */
  const mediaTabs = [
    ["itv", "Live TV", "البث المباشر", ICONS.tv],
    ["vod", "Movies", "الأفلام", ICONS.movie],
    ["series", "Series", "المسلسلات", ICONS.series],
  ];
  const activeAccount = () => $("browseAccount")?.value || "";

  function homeVisible() {
    const host = $("usSourceSections");
    return !!activeAccount() && host && !host.classList.contains("hidden");
  }

  function goHome() {
    if (!activeAccount()) {
      document.querySelector('#dkNav button[data-go="portals"]')?.click();
    } else if (!homeVisible()) {
      pushView("source-sections");
      showSourceSections();
    }
  }

  function mountNavigation() {
    const bar = $("dkBar");
    if (!bar || !$("browseAccount") || $("usPrimaryNav")) return;
    const nav = document.createElement("nav");
    nav.id = "usPrimaryNav";
    nav.setAttribute("aria-label", L("Browse", "التصفح"));
    nav.innerHTML = `<button type="button" data-go="home">${esc(L("Home", "الرئيسية"))}</button>` +
      mediaTabs.map(([id, en, ar, icon]) => `<button type="button" data-go="${id}">${icon}<span>${esc(L(en, ar))}</span></button>`).join("");
    bar.querySelector(".dk-bar-brand").after(nav);
    nav.addEventListener("click", (event) => {
      const button = event.target.closest("button[data-go]");
      if (!button) return;
      if (button.dataset.go === "home") goHome();
      else document.querySelector(`#dkNav button[data-go="${button.dataset.go}"]`)?.click();
    });
    bar.querySelector(".dk-bar-brand").addEventListener("click", (event) => {
      if (!activeAccount() || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      goHome();
    });
    $("dkSearchBtn").onclick = () => openPalette();
    $("dkSearchBtn").title = L("Search · Ctrl+K", "بحث · Ctrl+K");
    const welcome = $("dkWelcome");
    if (welcome) {
      const observer = new MutationObserver(renderWelcome);
      observer.observe(welcome, { childList: true });
      $("browseAccount").addEventListener("change", renderWelcome);
      renderWelcome();
    }

    const status = document.createElement("div");
    status.id = "usHeaderStatus";
    status.hidden = true;
    status.innerHTML = `<span class="us-home-online">${esc(L("Source selected", "المصدر محدد"))}</span><time></time>`;
    $("dkBarSrc").before(status);
    bar.querySelectorAll(".dk-bar-quick button").forEach((button) => button.setAttribute("aria-label", button.textContent.trim()));

    const update = () => {
      document.body.classList.toggle("us-cinema-home", !!homeVisible());
      const isVisible = (id) => $(id) && !$(id).classList.contains("hidden");
      const mediaPage = !isVisible("favoritesStage") && !isVisible("searchStage") && !isVisible("localStage");
      const current = homeVisible() ? "home" : activeAccount() && mediaPage ? document.body.dataset.media : "";
      nav.querySelectorAll("button").forEach((button) => {
        if (button.dataset.go === current) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      });
      const account = activeAccount();
      status.hidden = !account;
      if (!account) return;
      const locale = isAr() ? "ar-EG" : "en-GB";
      const now = new Date();
      const time = status.querySelector("time");
      time.textContent = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", hour12: false }).format(now);
      time.dateTime = now.toISOString();
      const expiry = store.get(EXPIRY_KEY, {})[account]?.expiry;
      status.title = expiry ? `${L("Expires", "الانتهاء")} · ${expiry}` : L("Selected server", "السيرفر المختار");
    };
    let frame = 0;
    const observer = new MutationObserver(() => {
      if (!frame) frame = requestAnimationFrame(() => { frame = 0; update(); });
    });
    observer.observe(document.body, { attributes: true, attributeFilter: ["data-media"] });
    ["usSourceSections", "favoritesStage", "searchStage", "localStage"].forEach((id) => {
      const stage = $(id);
      if (stage) observer.observe(stage, { attributes: true, attributeFilter: ["class"] });
    });
    $("browseAccount").addEventListener("change", update);
    setInterval(update, 15000);
    update();
  }

  const playPercent = (entry) => Math.round(Math.min(1, Math.max(0, Number(entry.p) || 0)) * 100);
  const entryMedia = (entry) => entry.media === "series" || entry.ep ? "series" : "vod";

  function progressMarkup(entry) {
    const percent = playPercent(entry);
    return `<progress class="us-home-progress" value="${percent}" max="100" aria-label="${esc(L("Watched", "تمت مشاهدته"))}"></progress>`;
  }

  function watchImage(entry) {
    return entry.poster || (entry.item && window.USEngine.art(entry.item, entryMedia(entry))) || "";
  }

  const featuredMedia = new Map();
  const homeEpgCache = new Map();

  function loadHomeLiveEpg(channels, account) {
    const nowMs = Date.now();
    for (const ch of channels) {
      if (!ch?.id || !window.USEngine?.hasWatchItem?.(ch.id, account, "itv")) continue;
      const cached = homeEpgCache.get(ch.id);
      if (cached && (cached.pending || nowMs - cached.t < 120000)) continue;
      homeEpgCache.set(ch.id, { t: nowMs, pending: true, now: cached?.now || null });
      fetch("api/browse/epg?item=" + encodeURIComponent(ch.id), { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const sec = Date.now() / 1000;
          const cur = ((j && j.rows) || []).find((r) => r.start <= sec && r.end > sec) || null;
          homeEpgCache.set(ch.id, { t: Date.now(), pending: false, now: cur });
          if (cur && activeAccount() === account && homeVisible()) {
            const host = $("usSourceSections");
            const c = host?.querySelector(".us-home-content");
            if (c) delete c.dataset.render;
            renderHub();
          }
        })
        .catch(() => homeEpgCache.set(ch.id, { t: Date.now(), pending: false, now: null }));
    }
  }

  function saveHeroMetaCache(key, metadata) {
    if (!metadata || (!metadata.backdrop && !metadata.logo && !metadata.year)) return;
    const all = store.get(HERO_META_KEY, {});
    const next = all && typeof all === "object" ? { ...all } : {};
    next[key] = { ...metadata, at: Date.now() };
    const keys = Object.keys(next);
    if (keys.length > 24) {
      keys.sort((a, b) => (next[a]?.at || 0) - (next[b]?.at || 0));
      for (const drop of keys.slice(0, keys.length - 24)) delete next[drop];
    }
    store.set(HERO_META_KEY, next);
  }

  const resolvedTokens = new Map();
  const tokenInFlight = new Map();
  let homeNavBusy = false;

  function cleanHeroQuery(raw) {
    let s = String(raw || "").trim();
    // Strip leading provider tags like "EN - ", "|US|", "AR:", "[4K]"
    s = s.replace(/^(?:\[[^\]]+\]|\|[A-Za-z0-9\s-]{1,8}\||[A-Z]{2,4}\s*[-:|]\s*)+/g, "");
    // Strip quality / codec / edition tags
    s = s.replace(/\b(?:4K|UHD|FHD|HD|SD|2160p|1080p|720p|HDR10?\+?|WEB-?DL|BluRay|HEVC|H\.?26[45]|x26[45]|MULTI|DUBBED|SUBBED|مترجم|مدبلج)\b/gi, " ");
    // Strip trailing year in parens/brackets
    const yearMatch = s.match(/(?:\(|\[|\s)(19\d{2}|20\d{2})(?:\)|\]|$)/);
    const year = yearMatch ? yearMatch[1] : "";
    s = s.replace(/(?:\(|\[)\s*(?:19\d{2}|20\d{2})\s*(?:\)|\])/g, " ");
    s = s.replace(/\s+/g, " ").trim();
    return { query: s || String(raw || "").trim(), year };
  }

  async function fetchDirectTmdbHero(entry, media) {
    const base = window.USEngine?.relayBase?.();
    if (!base || !entry?.title) return null;
    const type = media === "series" ? "tv" : "movie";
    const { query, year } = cleanHeroQuery(entry.title);
    if (!query) return null;
    const tmdbFetch = async (path, params) => {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 7000);
      try {
        const res = await fetch(`${base}/tmdb/${path}?${new URLSearchParams(params)}`, { signal: ctrl.signal });
        return res.ok ? await res.json() : null;
      } catch (_) {
        return null;
      } finally {
        clearTimeout(timer);
      }
    };
    const searchParams = { query, language: "en-US", include_adult: "false" };
    if (year) searchParams[type === "tv" ? "first_air_date_year" : "year"] = year;
    let search = await tmdbFetch(`search/${type}`, searchParams);
    if (!search?.results?.length && year) {
      delete searchParams[type === "tv" ? "first_air_date_year" : "year"];
      search = await tmdbFetch(`search/${type}`, searchParams);
    }
    const rows = (search?.results || []).filter((r) => r && r.id && r.adult !== true);
    if (!rows.length) return null;
    const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9؀-ۿ]+/g, "");
    const target = norm(query);
    const best =
      rows.find((r) => norm(r.name || r.title || r.original_name || r.original_title) === target && r.backdrop_path) ||
      rows.find((r) => norm(r.name || r.title) === target) ||
      rows.find((r) => r.backdrop_path) ||
      rows[0];
    if (!best?.id) return null;
    const details = await tmdbFetch(`${type}/${best.id}`, {
      language: isAr() ? "ar" : "en-US",
      append_to_response: "images",
      include_image_language: "en,null,ar",
    });
    const d = details || best;
    const imgs = d.images || {};
    const backdrops = (imgs.backdrops || []).filter((b) => b?.file_path && (!b.height || b.width / b.height >= 1.45));
    backdrops.sort((a, b) => {
      const aClean = !a.iso_639_1 ? 2 : a.iso_639_1 === "en" ? 1 : 0;
      const bClean = !b.iso_639_1 ? 2 : b.iso_639_1 === "en" ? 1 : 0;
      if (bClean !== aClean) return bClean - aClean;
      return ((b.width || 0) * (b.height || 0)) - ((a.width || 0) * (a.height || 0));
    });
    const backdropPath = backdrops[0]?.file_path || d.backdrop_path || best.backdrop_path || "";
    const logos = (imgs.logos || []).filter((l) => l?.file_path && !/\.svg$/i.test(l.file_path));
    logos.sort((a, b) => {
      const aLang = a.iso_639_1 === "en" ? 2 : a.iso_639_1 === "ar" ? 1 : 0;
      const bLang = b.iso_639_1 === "en" ? 2 : b.iso_639_1 === "ar" ? 1 : 0;
      if (bLang !== aLang) return bLang - aLang;
      return (b.vote_average || 0) - (a.vote_average || 0);
    });
    const logoPath = logos[0]?.file_path || "";
    const posterPath = d.poster_path || best.poster_path || "";
    const imgBase = "https://image.tmdb.org/t/p/";
    let backdropUrl = backdropPath ? `${imgBase}w1280${backdropPath}` : "";
    let logoUrl = logoPath ? `${imgBase}w500${logoPath}` : "";
    let posterUrl = posterPath ? `${imgBase}w500${posterPath}` : "";
    // Enrich missing logo or backdrop from Fanart.tv when user's receiver key is active
    if ((!logoUrl || !backdropUrl) && best.id) {
      try {
        const fr = await fetch(`/__api/fanart?media=${type}&tmdb=${encodeURIComponent(best.id)}&lang=${isAr() ? "ar" : "en"}`, { cache: "no-store" });
        if (fr.ok) {
          const fa = await fr.json();
          if (fa?.ok) {
            if (!logoUrl && fa.logo) logoUrl = fa.logo;
            if (!backdropUrl && fa.backdrop) backdropUrl = fa.backdrop;
            if (!posterUrl && fa.poster) posterUrl = fa.poster;
          }
        }
      } catch (_) {}
    }
    return {
      tmdbId: best.id,
      title: String(d.name || d.title || best.name || best.title || ""),
      backdrop: backdropUrl,
      logo: logoUrl,
      poster: posterUrl,
      year: String(d.first_air_date || d.release_date || best.first_air_date || best.release_date || "").slice(0, 4),
      genres: (d.genres || []).map((g) => g.name).filter(Boolean).slice(0, 3),
      rating: d.vote_average ? Math.round(d.vote_average * 10) / 10 : 0,
      runtime: Number(d.runtime || (Array.isArray(d.episode_run_time) ? d.episode_run_time[0] : 0)) || 0,
    };
  }

  async function resolveFeaturedToken(entry, account, media) {
    if (entry.item && window.USEngine.hasWatchItem?.(entry.item, account, media)) return entry.item;
    const key = `${account}:${media}:${entry.item || entry.title || ""}`;
    const cachedToken = resolvedTokens.get(key);
    if (cachedToken && window.USEngine.hasWatchItem?.(cachedToken, account, media)) return cachedToken;
    if (tokenInFlight.has(key)) return tokenInFlight.get(key);
    if (!entry.title) return "";
    const promise = (async () => {
      try {
        const params = new URLSearchParams({ account, q: entry.title, limit: "40" });
        const res = await fetch(`api/browse/search?${params}`, { cache: "no-store" });
        if (!res.ok) return "";
        const data = await res.json();
        const groups = (data.groups || []).filter((g) => g.media_type === media);
        const copies = groups.flatMap((g) => g.copies || []);
        if (!copies.length) return "";
        const norm = (s) => String(s || "").trim().toLowerCase();
        const wanted = norm(entry.title);
        const match =
          (entry.item && copies.find((r) => r.id === entry.item)) ||
          copies.find((r) => norm(r.title) === wanted) ||
          copies[0];
        const token = match?.id || "";
        if (token) resolvedTokens.set(key, token);
        return token;
      } catch (_) {
        return "";
      } finally {
        tokenInFlight.delete(key);
      }
    })();
    tokenInFlight.set(key, promise);
    return promise;
  }

  function mergeHeroMeta(primary, fallback) {
    const a = primary || {};
    const b = fallback || {};
    return {
      title: a.title || b.title || "",
      logo: a.logo || b.logo || "",
      poster: a.poster || b.poster || "",
      backdrop: a.backdrop || b.backdrop || "",
      year: a.year || b.year || "",
      genres: (a.genres && a.genres.length ? a.genres : b.genres) || [],
      rating: a.rating || b.rating || 0,
      runtime: a.runtime || b.runtime || 0,
    };
  }

  function prepareFeatured(entry, account) {
    if (!entry || (!entry.item && !entry.title)) return {};
    const media = entryMedia(entry);
    const key = `${account}:${media}:${entry.item || entry.title}`;
    if (featuredMedia.has(key)) return featuredMedia.get(key) || {};
    const savedAll = store.get(HERO_META_KEY, {});
    const persisted = savedAll && typeof savedAll === "object" ? savedAll[key] : null;
    if (persisted?.backdrop && persisted?.logo) {
      featuredMedia.set(key, persisted);
      resolveFeaturedToken(entry, account, media);
      return persisted;
    }
    if (featuredMedia.size >= 24) featuredMedia.delete(featuredMedia.keys().next().value);
    featuredMedia.set(key, persisted || null);

    const refreshHub = (meta) => {
      if (!meta || (!meta.backdrop && !meta.logo && !meta.year)) return;
      const cur = featuredMedia.get(key) || persisted || {};
      const merged = mergeHeroMeta(meta, cur);
      featuredMedia.set(key, merged);
      saveHeroMetaCache(key, merged);
      if (activeAccount() === account && homeVisible() && !homeNavBusy) {
        const c = $("usSourceSections")?.querySelector(".us-home-content");
        if (c) delete c.dataset.render;
        renderHub();
      }
    };

    // 1) Fast direct TMDB lookup (~250ms) so Series & Movies get crisp widescreen backdrop + logo immediately
    fetchDirectTmdbHero(entry, media).then((tmdbMeta) => {
      if (tmdbMeta) refreshHub(tmdbMeta);
    }).catch(() => {});

    // 2) Parallel live token warm-up + USEngine metadata (so Details & Play open on first click)
    resolveFeaturedToken(entry, account, media)
      .then((token) => (token && window.USEngine?.featuredMedia ? window.USEngine.featuredMedia(token, account, media) : null))
      .then((engineMeta) => {
        if (!engineMeta) return;
        // Prefer TMDB backdrop/logo if already loaded, fill in any missing fields from engineMeta
        const cur = featuredMedia.get(key) || persisted || {};
        const merged = mergeHeroMeta(cur, engineMeta);
        featuredMedia.set(key, merged);
        saveHeroMetaCache(key, merged);
        if (activeAccount() === account && homeVisible() && !homeNavBusy) {
          const c = $("usSourceSections")?.querySelector(".us-home-content");
          if (c) delete c.dataset.render;
          renderHub();
        }
      })
      .catch(() => {});

    return persisted || {};
  }


  function enhancePortalsHub(host) {
    if (!host || host.classList.contains("us-first-run")) return;
    host.classList.add("us-hub-royal");
    const hero = host.querySelector(".dk-hero");
    const ptabs = host.querySelector(".dk-ptabs");
    const rowH = host.querySelector(".dk-row-h");
    const sources = host.querySelector(".dk-sources");
    if (!hero || !sources) return;

    // 0) Full-bleed atmospheric cinema backdrop on #dkWelcome itself
    if (!host.querySelector(".us-hub-atmo")) {
      const atmo = document.createElement("div");
      atmo.className = "us-hub-atmo";
      atmo.setAttribute("aria-hidden", "true");
      atmo.innerHTML = '<img src="cinema-foyer.webp" alt="" decoding="async"><i></i>';
      host.prepend(atmo);
    }

    // 1) Unified Control Dock: [Tabs] | [Quick Settings Shortcuts] | [Check All + Active First]
    const oldResume = host.querySelector(".us-hub-resume");
    if (oldResume) oldResume.remove();
    const sortBtn = host.querySelector(".dk-active-sort");
    const checkBtn = host.querySelector(".dk-expiry-check");

    if (ptabs) {
      let quick = ptabs.querySelector(".us-dock-quick");
      if (!quick) {
        quick = document.createElement("div");
        quick.className = "us-dock-quick";
        quick.innerHTML =
          `<a class="us-dq-pill dq-manage" href="sources.html#managerPanel"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/><circle cx="7.5" cy="7" r="1"/><circle cx="7.5" cy="17" r="1"/></svg></i><span>${esc(L("Manage Servers", "إدارة السيرفرات"))}</span></a>` +
          `<a class="us-dq-pill dq-import" href="sources.html#importPanel"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><path d="M12 18v-6"/><path d="m9 15 3-3 3 3"/></svg></i><span>${esc(L("Import File", "استيراد ملف"))}</span></a>` +
          `<a class="us-dq-pill dq-backup" href="sources.html#backupPanel"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25"/><polyline points="12 12 12 21"/><polyline points="8 17 12 21 16 17"/></svg></i><span>${esc(L("Backup & Restore", "النسخ الاحتياطي"))}</span></a>` +
          `<a class="us-dq-pill dq-keys" href="sources.html#keysPanel"><i><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg></i><span>${esc(L("API Keys", "مفاتيح API"))}</span></a>`;
        ptabs.appendChild(quick);
      }
      const findBox = ptabs.querySelector(".dk-src-find");
      if (findBox && findBox.parentElement !== quick) {
        quick.appendChild(findBox);
      }
      let rightGrp = ptabs.querySelector(".us-dock-right");
      if (!rightGrp) {
        rightGrp = document.createElement("div");
        rightGrp.className = "us-dock-right";
        ptabs.appendChild(rightGrp);
      }
      const cleanBtn = host.querySelector(".dk-clean-dead");
      if (cleanBtn && cleanBtn.parentElement !== rightGrp) {
        rightGrp.appendChild(cleanBtn);
      }
      if (checkBtn && checkBtn.parentElement !== rightGrp) {
        rightGrp.appendChild(checkBtn);
      }
      if (sortBtn && sortBtn.parentElement !== rightGrp) {
        rightGrp.appendChild(sortBtn);
      }
    }

    // 2) Balanced 3-Zone Sculpted Royal Glass Command Header (Left Brand+Title | Center KPI Strip | Right Primary CTA)
    let stage = hero.querySelector(".us-lounge-stage");
    if (!stage) {
      stage = document.createElement("div");
      stage.className = "us-lounge-stage";
      stage.innerHTML =
        `<div class="us-lounge-left">` +
          `<img class="us-lounge-logo" src="brand-logo-gold.webp" alt="UltraStalker" decoding="async">` +
          `<div class="us-lounge-headtxt">` +
            `<span class="us-lounge-kicker"><i></i>${esc(L("PORTALS LOUNGE", "صالة البورتلات"))}</span>` +
            `<h1 class="us-lounge-title">${esc(L("Your Cinema", "بورتلاتك"))} <span>${esc(L("Portals.", "السينمائية."))}</span></h1>` +
          `</div>` +
        `</div>` +
        `<div class="us-lounge-metrics"></div>` +
        `<div class="us-lounge-actions">` +
          `<a class="us-la-primary" href="sources.html#connectionPanel"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>${esc(L("Add Connection", "إضافة سيرفر"))}</span></a>` +
        `</div>`;
      hero.prepend(stage);
    }

    // 3) Deduplicate repeated hostname == name inside cards & inject clean protocol chip
    const cards = [...sources.querySelectorAll(".dk-src[data-v]")];
    cards.forEach((card) => {
      const nameEl = card.querySelector(".dk-src-name");
      const meta = card.querySelector(".dk-src-meta");
      if (!nameEl || !meta) return;
      const hostSpan = meta.querySelector("span");
      const macCode = meta.querySelector("code");
      const nm = (nameEl.textContent || "").trim().toLowerCase();
      const hs = hostSpan ? (hostSpan.textContent || "").trim().toLowerCase() : "";
      if (hostSpan && hs) {
        if (nm !== hs && nm !== hs.replace(/:\d+$/, "")) {
          card.title = `${(nameEl.textContent || "").trim()} — ${(hostSpan.textContent || "").trim()}`;
        } else {
          card.removeAttribute("title");
        }
        if (macCode || nm === hs || nm === hs.replace(/:\d+$/, "")) {
          hostSpan.classList.add("us-dup-host");
        }
      }
      if (!meta.querySelector(".us-proto-chip")) {
        const chip = document.createElement("i");
        chip.className = "us-proto-chip";
        const isXt = card.dataset.g === "xtream" || card.classList.contains("xtream") || card.classList.contains("m3u");
        chip.textContent = isXt ? (card.classList.contains("m3u") ? "M3U" : "XTREAM") : "STALKER";
        meta.prepend(chip);
      }
    });

    // 4) Sync live Editorial Metrics + Right-side Floating Spotlight Card (Last Opened or Top Active)
    const syncHubStats = () => {
      const allCards = [...sources.querySelectorAll(".dk-src[data-v]")];
      let online = 0;
      let expiring = 0;
      allCards.forEach((c) => {
        const st = c.querySelector(".dk-src-expiry-state");
        if (st && st.dataset.status === "online") online += 1;
        const row = c.querySelector(".dk-src-expiry");
        const ds = row ? row.dataset.state || "" : "";
        const lbl = (c.querySelector(".dk-src-expiry-label")?.textContent || "").toLowerCase();
        if (ds === "expired" || ds === "today" || ds === "urgent" || ds === "soon" || ds === "warn" || /\b([1-9]|1[0-4])\s*day/.test(lbl) || /ينتهي اليوم|متبقي (يوم|يومان|[3-9]\s*أيام|1[0-4]\s*يوم)/.test(lbl)) {
          expiring += 1;
        }
      });

      const metrics = stage.querySelector(".us-lounge-metrics");
      if (metrics) {
        const stalkerN = allCards.filter((c) => c.dataset.g === "portal").length;
        const xtreamN = allCards.length - stalkerN;
        metrics.innerHTML =
          `<div class="us-lm"><b>${allCards.length}</b><span>${esc(L("Sources", "سيرفر"))}</span></div>` +
          `<div class="us-lm ok"><b><i></i>${online}</b><span>${esc(L("Active", "نشط"))}</span></div>` +
          `<div class="us-lm"><b>${stalkerN}</b><span>Stalker</span></div>` +
          `<div class="us-lm"><b>${xtreamN}</b><span>Xtream</span></div>` +
          (expiring > 0 ? `<div class="us-lm warn"><b><i></i>${expiring}</b><span>${esc(L("Expiring", "قارب الانتهاء"))}</span></div>` : "");
      }

      const spot = stage.querySelector(".us-lounge-spot");
      const featCard = sources.querySelector(".dk-src.dk-last") || allCards[0];
      if (spot && featCard) {
        const isLast = featCard.classList.contains("dk-last");
        const nm = featCard.querySelector(".dk-src-name")?.textContent?.trim() || "";
        const proto = featCard.querySelector(".us-proto-chip")?.textContent?.trim() || "STALKER";
        const expLbl = featCard.querySelector(".dk-src-expiry-label")?.textContent?.trim() || "";
        const expSt = featCard.querySelector(".dk-src-expiry-state")?.textContent?.trim() || L("Ready to stream", "جاهز للتشغيل");
        const mono = featCard.querySelector(".dk-src-av")?.textContent?.trim() || "US";
        const mac = featCard.querySelector(".dk-src-meta code")?.textContent?.trim() || "";
        spot.innerHTML =
          `<div class="us-sp-top">` +
            `<span class="us-sp-live"><i></i>${esc(expSt)}</span>` +
            `<span class="us-sp-tag">${esc(isLast ? L("LAST OPENED", "آخر سيرفر") : proto)}</span>` +
          `</div>` +
          `<div class="us-sp-main">` +
            `<span class="us-sp-crest">${esc(mono)}</span>` +
            `<div class="us-sp-info">` +
              `<strong>${esc(nm)}</strong>` +
              `<div class="us-sp-sub"><span>${esc(proto)}</span>${expLbl ? `<em>·</em><span>${esc(expLbl)}</span>` : ""}${mac ? `<em>·</em><code>${esc(mac)}</code>` : ""}</div>` +
            `</div>` +
          `</div>` +
          `<button type="button" class="us-sp-cta"><svg viewBox="0 0 24 24" fill="currentColor"><polygon points="7 5 20 12 7 19 7 5"/></svg><span>${esc(isLast ? L("Resume Portal", "متابعة السيرفر") : L("Open Portal", "فتح السيرفر"))}</span></button>`;
        const cta = spot.querySelector(".us-sp-cta");
        if (cta) {
          cta.onclick = () => {
            const target = featCard.querySelector(".dk-src-arrow") || featCard;
            target.click();
          };
        }
      }
    };

    syncHubStats();
    if (!sources.dataset.usHubObs) {
      sources.dataset.usHubObs = "1";
      let tmr = 0;
      new MutationObserver(() => {
        clearTimeout(tmr);
        tmr = setTimeout(syncHubStats, 120);
      }).observe(sources, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["data-state", "data-status", "hidden"] });
    }
    if (rowH && !rowH.dataset.usHubRowObs) {
      rowH.dataset.usHubRowObs = "1";
      new MutationObserver(() => enhancePortalsHub(host)).observe(rowH, { childList: true, subtree: true });
    }
  }

  function renderWelcome() {
    const host = $("dkWelcome");
    const source = $("browseAccount");
    if (!host || !source || !host.querySelector(".dk-hero")) return;
    const firstRun = ![...source.options].some((option) => option.value);
    host.classList.toggle("us-first-run", firstRun);
    document.body.classList.toggle("us-cinema-onboarding", firstRun && !source.value);
    const langTag = isAr() ? "ar" : "en";
    const existing = host.querySelector(".us-onboard");
    if (!firstRun) {
      if (existing) existing.remove();
      enhancePortalsHub(host);
      return;
    }
    if (existing && existing.dataset.lang === langTag) return;
    const section = existing || document.createElement("div");
    section.className = "us-onboard";
    section.dataset.lang = langTag;
    section.dir = isAr() ? "rtl" : "ltr";
    const icPlus = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>';
    const icBackup = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.97"/><path d="M12 12v8M9 15l3-3 3 3"/></svg>';
    const icImport = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M12 18v-6M9 15l3 3 3-3"/></svg>';
    const icSubs = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 13h4M13 13h4M7 16h6"/></svg>';
    const icArrow = isAr() ? "‹" : "›";
    section.innerHTML =
      `<section class="us-onboard-stage" aria-labelledby="usOnboardTitle">` +
        `<img class="us-onboard-bg" src="cinema-foyer.webp" alt="" decoding="async">` +
        `<div class="us-onboard-scrim"></div>` +
        `<div class="us-onboard-inner">` +
          `<div class="us-onboard-hero-grid">` +
            `<div class="us-onboard-copy">` +
              `<span class="us-onboard-kicker"><i></i>${esc(L("ULTRA STALKER DESKTOP", "ألترا ستوكر للديسكتوب"))}</span>` +
              `<h2 id="usOnboardTitle">${esc(L("Your Cinema.", "سينمتك الخاصة."))}<br><span>${esc(L("Every Source.", "كل مصادرك في مكان واحد."))}</span></h2>` +
              `<p class="us-onboard-intro">${esc(L("Stream Live TV with real-time EPG, 4K movies, and complete series libraries — all crafted in one cinema-grade desktop player.", "شاهد البث المباشر بدليل البرامج، وأفلام 4K، والمسلسلات الكاملة في مشغّل سينمائي واحد فائق السرعة."))}</p>` +
              `<div class="us-onboard-tags"><span>Stalker MAC</span><span>Xtream Codes</span><span>M3U Playlists</span></div>` +
              `<div class="us-onboard-cta">` +
                `<a class="us-onboard-btn-primary" href="sources.html#connectionPanel">${icPlus}<span>${esc(L("Add your first source", "أضف أول سيرفر"))}</span></a>` +
                `<a class="us-onboard-btn-ghost" href="sources.html#backupPanel">${icBackup}<span>${esc(L("Restore full backup", "استرجاع نسخة احتياطية"))}</span></a>` +
              `</div>` +
            `</div>` +
            `<div class="us-onboard-showcase">` +
              `<div class="us-onboard-brand"><img src="brand-logo-gold.webp" alt="Ultra Stalker"></div>` +
              `<div class="us-onboard-feats">` +
                `<div class="us-onboard-feat"><span class="us-of-ic"><img src="ui/gold/live.png" alt=""></span><div><strong>${esc(L("Live TV & Instant EPG", "بث مباشر ودليل برامج فوري"))}</strong><small>${esc(L("Fast channel zapping, live guide & fullscreen cinema bar.", "تنقّل سريع بين القنوات مع دليل البرامج ومشغّل سينمائي."))}</small></div></div>` +
                `<div class="us-onboard-feat"><span class="us-of-ic"><img src="ui/gold/movies.png" alt=""></span><div><strong>${esc(L("4K Movies & Complete Series", "أفلام 4K ومواسم مسلسلات كاملة"))}</strong><small>${esc(L("Rich TMDB & Fanart.tv artwork, cast, trailers & collections.", "بوسترات فخمة، طاقم العمل، إعلانات، وسلاسل الأفلام."))}</small></div></div>` +
                `<div class="us-onboard-feat"><span class="us-of-ic us-of-svg">${icSubs}</span><div><strong>${esc(L("Online Subtitles & Enigma2 Sync", "ترجمة أونلاين ومزامنة الإنيجما"))}</strong><small>${esc(L("Built-in SubDL & SubSource + 1-click full backup restore.", "ترجمة فورية من SubDL و SubSource وباك أب شامل بضغطة واحدة."))}</small></div></div>` +
              `</div>` +
            `</div>` +
          `</div>` +
          `<div class="us-onboard-dock">` +
            `<a class="us-onboard-card" href="sources.html#connectionPanel">` +
              `<span class="us-oc-ic">${icPlus}</span>` +
              `<div class="us-oc-tx"><strong>${esc(L("Add a connection", "إضافة سيرفر جديد"))}</strong><span>${esc(L("Enter Stalker MAC, Xtream login, or M3U URL.", "أضف رابط Stalker MAC أو بيانات Xtream أو ملف M3U."))}</span></div>` +
              `<em class="us-oc-arr" aria-hidden="true">${icArrow}</em>` +
            `</a>` +
            `<a class="us-onboard-card" href="sources.html#importPanel">` +
              `<span class="us-oc-ic">${icImport}</span>` +
              `<div class="us-oc-tx"><strong>${esc(L("Import servers file", "استيراد ملف سيرفرات"))}</strong><span>${esc(L("Load multiple portals at once from a text file.", "استورد عدة بورتالات وسيرفرات دفعة واحدة من ملف نصي."))}</span></div>` +
              `<em class="us-oc-arr" aria-hidden="true">${icArrow}</em>` +
            `</a>` +
            `<a class="us-onboard-card" href="sources.html#backupPanel">` +
              `<span class="us-oc-ic">${icBackup}</span>` +
              `<div class="us-oc-tx"><strong>${esc(L("Restore full backup", "استعادة نسخة احتياطية"))}</strong><span>${esc(L("Bring servers, favorites, API keys & settings from Desktop or Enigma2.", "استرجع السيرفرات والمفضلات ومفاتيح API والإعدادات بضغطة واحدة."))}</span></div>` +
              `<em class="us-oc-arr" aria-hidden="true">${icArrow}</em>` +
            `</a>` +
          `</div>` +
        `</div>` +
      `</section>`;
    if (!existing) host.appendChild(section);
  }

  async function watchRequest(url, signal) {
    const response = await fetch(url, { cache: "no-store", signal });
    if (!response.ok) throw new Error("Watch history item is unavailable");
    return response.json();
  }

  async function watchItem(entry, account, signal) {
    const media = entryMedia(entry);
    if (entry.item && window.USEngine.hasWatchItem(entry.item, account, media)) {
      return { id: entry.item, title: entry.title, media_type: media };
    }
    const token = await resolveFeaturedToken(entry, account, media);
    if (signal?.aborted) return null;
    if (token && window.USEngine.hasWatchItem(token, account, media)) {
      return { id: token, title: entry.title, media_type: media };
    }
    const params = new URLSearchParams({ account, q: entry.title, limit: "80" });
    const result = await watchRequest(`api/browse/search?${params}`, signal);
    const groups = (result.groups || []).filter((group) => group.media_type === media);
    const copies = groups.flatMap((group) => group.copies || []);
    const norm = (s) => String(s || "").trim().toLowerCase();
    const wanted = norm(entry.title);
    const match =
      (entry.item && copies.find((row) => row.id === entry.item)) ||
      copies.find((row) => norm(row.title) === wanted) ||
      copies[0] ||
      null;
    if (match?.id) resolvedTokens.set(`${account}:${media}:${entry.item || entry.title || ""}`, match.id);
    return match;
  }

  async function watchEpisode(series, code, signal) {
    const numbers = /^S(\d+)E(\d+)$/i.exec(code || "");
    if (!numbers) return null;
    const seriesId = encodeURIComponent(series.id);
    const seasonData = await watchRequest(`api/browse/seasons?item=${seriesId}`, signal);
    const season = (seasonData.seasons || []).find((row) => Number(row.number) === Number(numbers[1]));
    if (!season) return null;
    const episodeData = await watchRequest(`api/browse/episodes?series=${seriesId}&season=${encodeURIComponent(season.id)}`, signal);
    return (episodeData.episodes || []).find((row) => Number(row.episode) === Number(numbers[2]));
  }

  let resumeRequest;
  async function resumeWatch(entry, button) {
    const account = activeAccount();
    const host = $("usSourceSections");
    const status = host.querySelector(".us-home-feedback");
    resumeRequest?.abort();
    const request = new AbortController();
    resumeRequest = request;
    const { signal } = request;
    const current = () => !signal.aborted && account === activeAccount() && homeVisible();
    status.textContent = "";
    button.setAttribute("aria-busy", "true");
    button.disabled = true;
    try {
      const item = await watchItem(entry, account, signal);
      if (!current()) return;
      if (!item) throw new Error("Watch history item is unavailable");
      const ended = playPercent(entry) >= 95;
      const resumeProgress = ended ? 0 : Math.min(1, Math.max(0, Number(entry.p) || 0));
      const resumeAt = resumeProgress ? Number(entry.seconds) || 0 : 0;
      if (entryMedia(entry) === "series") {
        const episode = await watchEpisode(item, entry.ep, signal);
        if (!current()) return;
        if (!episode) return openSeries(item, "source-sections", true);
        return openPlayerSheet({ ...episode, watchSeries: item, resumeAt, resumeProgress });
      }
      return openPlayerSheet({ ...item, resumeAt, resumeProgress });
    } catch (_) {
      if (current()) status.textContent = L("This title couldn't be reopened. Try again or find it in the library.", "العنوان مافتحش. جرّب تاني أو دوّر عليه في المكتبة.");
    } finally {
      button.removeAttribute("aria-busy");
      button.disabled = false;
    }
  }

  function renderHub() {
    if (!homeVisible() || homeNavBusy) return;
    const host = $("usSourceSections");
    const account = activeAccount();
    const own = (row) => row?.title && (!row.account || row.account === account);
    const entries = Object.values(store.get(WATCH_KEY, {})).filter(own).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 8);
    const watchedChannels = window.USEngine.recentLive?.(account, 8) || [];
    const legacyChannels = store.get(LIVE_KEY, []).filter(own);
    const recent = [...watchedChannels, ...legacyChannels]
      .filter((channel, index, rows) => rows.findIndex((row) => channel.id && row.id === channel.id || row.title === channel.title) === index)
      .sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 4);
    loadHomeLiveEpg(recent, account);
    // Quietly pre-warm watch history tokens so switching hero or clicking Details is instant
    entries.slice(0, 6).forEach((row) => resolveFeaturedToken(row, account, entryMedia(row)));
    const heroEntryKey = (entry) => (entry ? `${entryMedia(entry)}:${entry.item || entry.id || entry.title || ""}` : "");
    const heroPins = store.get(HERO_PIN_KEY, {});
    const pinnedKey = heroPins && typeof heroPins === "object" ? heroPins[account] || "" : "";
    const matchedIdx = pinnedKey ? entries.findIndex((entry) => heroEntryKey(entry) === pinnedKey) : -1;
    const featuredIdx = matchedIdx >= 0 ? matchedIdx : 0;
    const featured = entries[featuredIdx];
    const metadata = prepareFeatured(featured, account);
    const title = metadata.title || featured?.title || L("What are we watching?", "نتفرّج على إيه؟");
    const art = featured ? metadata.poster || watchImage(featured) : "";
    const backdrop = featured ? metadata.backdrop || featured.backdrop || (featured.item && window.USEngine.backdrop(featured.item)) : "";
    let content = host.querySelector(".us-home-content");
    if (!content) {
      content = document.createElement("div");
      content.className = "us-home-content";
      content.dir = isAr() ? "rtl" : "ltr";
      host.appendChild(content);
    }
    content.dir = isAr() ? "rtl" : "ltr";
    const signature = JSON.stringify([account, isAr(), featuredIdx, entries, recent, backdrop, art, metadata]);
    if (content.dataset.render === signature) return;
    content.dataset.render = signature;

    const next = entries.map((entry, index) => {
      const poster = watchImage(entry);
      const isSelected = index === featuredIdx;
      return `<button type="button" class="us-home-watch${isSelected ? " is-featured" : ""}" data-hero-pick="${index}" aria-pressed="${isSelected ? "true" : "false"}" title="${esc(L("Click to preview in hero · Double-click to play", "اضغط للعرض في الواجهة · ضغطتين للتشغيل"))}">` +
        `<span class="us-home-poster"><img src="${esc(poster || posterFallback(entryMedia(entry)))}" alt="" loading="lazy" decoding="async"></span>` +
        `${progressMarkup(entry)}<strong dir="auto">${esc(entry.title)}</strong>` +
        `<small dir="auto">${esc(entry.ep ? `${entry.ep} · ${playPercent(entry)}%` : `${playPercent(entry)}% ${L("watched", "تمت مشاهدته")}`)}</small></button>`;
    }).join("");
    const live = recent.map((entry, index) => {
      const epg = homeEpgCache.get(entry.id)?.now || null;
      const epgPct = epg && epg.end > epg.start ? Math.max(0, Math.min(100, Math.round(((Date.now() / 1000 - epg.start) / (epg.end - epg.start)) * 100))) : 0;
      const fmtClock = (sec) => {
        try { return new Intl.DateTimeFormat(isAr() ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(sec * 1000)); }
        catch (_) { return ""; }
      };
      return `<button type="button" class="us-home-live-item" data-recent="${index}" data-live-id="${esc(entry.id || "")}">` +
        `<span class="us-home-live-badge" aria-hidden="true"><i></i>LIVE</span>` +
        `<span class="us-home-live-logo">${entry.logo ? `<img src="${esc(entry.logo)}" alt="" loading="lazy" decoding="async">` : ICONS.tv}</span>` +
        `<strong class="us-home-live-name" dir="auto">${esc(entry.title)}</strong>` +
        `<span class="us-home-live-epg"${epg ? "" : " hidden"}>` +
          `<em dir="auto">${esc(epg?.title || "")}</em>` +
          `${epg ? `<small>${esc(fmtClock(epg.start))} – ${esc(fmtClock(epg.end))}</small><span class="us-home-live-bar"><i style="width:${epgPct}%"></i></span>` : ""}` +
        `</span></button>`;
    }).join("");
    const label = featured && playPercent(featured) >= 95 ? L("Watch again", "إعادة المشاهدة") : L("Continue watching", "كمّل المشاهدة");
    const focusButton = document.activeElement?.closest("[data-watch], [data-hero-pick], [data-go-sec]");
    const focusAttr = focusButton?.hasAttribute("data-hero-pick") ? "data-hero-pick" : focusButton?.hasAttribute("data-watch") ? "data-watch" : "data-go-sec";
    const focusKey = focusButton && content.contains(focusButton) ? [focusAttr, focusButton.getAttribute(focusAttr)] : null;

    const facts = [metadata.year, metadata.genres?.[0], metadata.rating ? `★ ${metadata.rating}` : "", metadata.runtime ? `${metadata.runtime} ${L("min", "دقيقة")}` : ""].filter(Boolean);
    content.innerHTML = `<section class="us-home-hero${art || backdrop ? " has-art" : ""}" aria-labelledby="usHomeHeadline">` +
      `${backdrop || art ? `<img class="us-home-backdrop${backdrop ? " wide" : ""}" src="${esc(backdrop || art)}" alt="" decoding="async">` : ""}` +
      `<div class="us-home-scrim"></div><div class="us-home-copy">` +
      `${featured ? `<p class="us-home-kicker">${esc(featuredIdx === 0 ? L("LAST WATCHED", "آخر مشاهدة") : L("FEATURED", "معروض في الواجهة"))}</p>` : ""}` +
      `<h2 id="usHomeHeadline" dir="auto">${metadata.logo ? `<img src="${esc(metadata.logo)}" alt="${esc(title)}">` : esc(title)}</h2>` +
      `${facts.length ? `<div class="us-home-hero-meta">${facts.map((fact) => `<span>${esc(fact)}</span>`).join("")}</div>` : ""}` +
      `${!featured ? `<p class="us-home-intro">${esc(L("Pick something to watch and continue from here next time.", "اختار اللي تحب تتفرّج عليه وكمّل من هنا المرة الجاية."))}</p>` : ""}` +
      `${featured ? `<p class="us-home-progress-text" dir="auto">${esc(featured.ep ? `${featured.ep} · ${playPercent(featured)}%` : `${playPercent(featured)}% ${L("watched", "تمت مشاهدته")}`)}</p>${progressMarkup(featured)}` : ""}` +
      `<div class="us-home-actions"><button type="button" class="us-home-primary" ${featured ? `data-watch="${featuredIdx}"` : 'data-go-sec="vod"'}>${featured ? ICONS.play : ICONS.movie}<span>${esc(featured ? label : L("Browse movies", "تصفّح الأفلام"))}</span></button>` +
      `${featured ? `<button type="button" class="us-home-link" data-watch-details>${esc(L("Details", "التفاصيل"))}</button>` : `<button type="button" class="us-home-link" data-go-sec="itv">${esc(L("Live TV", "البث المباشر"))}</button>`}</div>` +
      `<p class="us-home-feedback" role="status"></p></div>` +
      `${art ? `<img class="us-home-feature-poster" src="${esc(art)}" alt="" decoding="async">` : ""}</section>` +
      `${featured ? `<section class="us-home-rail" aria-labelledby="usHomeRailTitle"><h2 id="usHomeRailTitle">${esc(L("Your watch history", "سجل المشاهدة"))}</h2><div class="us-home-track">${next}</div></section>` : ""}` +
      `<section class="us-home-live" aria-labelledby="usHomeLiveTitle"><div class="us-home-rail-head"><h2 id="usHomeLiveTitle">${esc(recent.length ? L("Recent live channels", "آخر القنوات المباشرة") : L("Live TV", "البث المباشر"))}</h2>` +
      `<button type="button" class="us-home-link" data-go-sec="itv">${esc(L("Browse channels", "تصفّح القنوات"))} <span aria-hidden="true">${isAr() ? "‹" : "›"}</span></button></div>${recent.length ? `<div class="us-home-live-row">${live}</div>` : ""}</section>`;

    const background = content.querySelector(".us-home-backdrop");
    if (background) {
      background.onload = () => {
        if (background.classList.contains("wide") && background.naturalHeight && background.naturalWidth / background.naturalHeight < 1.35) background.classList.remove("wide");
      };
      background.onerror = () => {
      if (backdrop && art && background.classList.contains("wide")) {
        background.classList.remove("wide");
        background.src = art;
      } else {
        background.closest(".us-home-hero")?.classList.remove("has-art");
        background.remove();
      }
      };
    }
    const logo = content.querySelector("#usHomeHeadline img");
    if (logo) logo.onerror = () => { logo.parentElement.textContent = title; };
    content.querySelectorAll(".us-home-poster img, .us-home-feature-poster").forEach((img) => {
      img.onerror = () => img.remove();
    });
    content.querySelectorAll(".us-home-live-logo img").forEach((img) => {
      img.onerror = () => { const box = img.parentElement; if (box) box.innerHTML = ICONS.tv; };
    });
    content.onclick = async (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      if (button.hasAttribute("data-watch-details") && featured) {
        if (homeNavBusy) return;
        homeNavBusy = true;
        resumeRequest?.abort();
        const request = new AbortController();
        resumeRequest = request;
        const origText = button.textContent;
        button.textContent = L("Opening…", "جاري الفتح…");
        button.setAttribute("aria-busy", "true");
        button.disabled = true;
        try {
          const item = await watchItem(featured, account, request.signal);
          if (request.signal.aborted || activeAccount() !== account || !homeVisible()) return;
          if (!item) throw new Error("Title is unavailable");
          if (entryMedia(featured) === "series") await openSeries(item, "source-sections", true);
          else await openMovie(item, "source-sections", true);
          return;
        } catch (_) {
          if (!request.signal.aborted && activeAccount() === account && homeVisible()) {
            const status = content.querySelector(".us-home-feedback");
            if (status) status.textContent = L("This title couldn't be opened.", "العنوان مافتحش.");
          }
        } finally {
          homeNavBusy = false;
          if (button.isConnected) {
            button.textContent = origText;
            button.removeAttribute("aria-busy");
            button.disabled = false;
          }
        }
        return;
      }
      if (button.dataset.heroPick !== undefined) {
        const idx = Number(button.dataset.heroPick);
        const picked = entries[idx];
        if (!picked) return;
        const pins = store.get(HERO_PIN_KEY, {});
        const nextPins = pins && typeof pins === "object" ? { ...pins } : {};
        nextPins[account] = heroEntryKey(picked);
        store.set(HERO_PIN_KEY, nextPins);
        renderHub();
        const scroller = host.closest(".us-home-scroll") || document.scrollingElement || document.documentElement;
        if (scroller && scroller.scrollTop > 120) scroller.scrollTo({ top: 0, behavior: "smooth" });
        else if (window.scrollY > 120) window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      if (button.dataset.watch !== undefined) return resumeWatch(entries[Number(button.dataset.watch)], button);
      if (button.dataset.recent !== undefined) {
        const channel = recent[Number(button.dataset.recent)];
        if (channel?.id && window.USEngine.hasWatchItem(channel.id, account, "itv")) {
          return openPlayerSheet({ id: channel.id, title: channel.title, media_type: "itv", live: true });
        }
      }
      const media = button.dataset.goSec || "itv";
      $("usPrimaryNav")?.querySelector(`button[data-go="${media}"]`)?.click();
    };
    content.ondblclick = (event) => {
      const button = event.target.closest("button[data-hero-pick]");
      if (!button) return;
      const picked = entries[Number(button.dataset.heroPick)];
      if (picked) resumeWatch(picked, button);
    };
    if (focusKey) content.querySelector(`[${focusKey[0]}="${CSS.escape(focusKey[1])}"]`)?.focus({ preventScroll: true });
  }

  /* ------------------------------------------------------------ 5) Instant Cinema Sort Capsules Bar (Movies/Series) */
  let filterBar = null;
  let activeSort = "default";
  let providerOrder = 0;
  let gridOrderChanged = false;
  let isSortingGrid = false;

  function cardMeta(card) {
    const title = (card.querySelector(".item-title")?.textContent || card.title || "").trim();
    const rawTitle = [card.dataset.providerTitle, card.dataset.t, card.title].filter(Boolean).join(" ") || title;
    const ratingEl = card.querySelector(".poster-fact.rating, .poster-badge.rating");
    const yearEl = card.querySelector(".poster-fact.year");
    const ratingMatch = (ratingEl?.textContent || "").match(/(\d+(?:\.\d+)?)/);
    const rawRating = ratingMatch ? parseFloat(ratingMatch[1]) : 0;
    const rating = rawRating > 0 && rawRating <= 10 ? rawRating : 0;
    const yearSource = (yearEl?.textContent || "") + " " + title + " " + rawTitle;
    const yearMatch = yearSource.match(/\b(19\d{2}|20\d{2})\b/);
    const year = yearMatch ? parseInt(yearMatch[1], 10) : 0;
    return { title: title.toLowerCase(), rating, year };
  }

  function showGridCount(loaded) {
    const count = filterBar?.querySelector(".us-flt-count");
    if (!count) return;
    const total = Number(lastPagePayload?.total) || 0;
    const label = total >= loaded
      ? L(`${loaded} of ${total} loaded`, `${loaded} من ${total} محمّلة`)
      : L(`${loaded} loaded`, `${loaded} محمّلة`);
    if (count.textContent !== label) count.textContent = label;
  }

  function applyGridFilter(incremental = false) {
    const box = $("browseItems");
    if (!box || !document.body.classList.contains("dk-vg-mode")) {
      if (filterBar) filterBar.hidden = true;
      return;
    }
    const cards = [...box.children].filter((card) => card.classList.contains("poster-card"));
    const loaded = cards.length;
    if (!loaded) {
      if (filterBar) filterBar.hidden = true;
      return;
    }
    if (filterBar) filterBar.hidden = false;

    for (const card of cards) {
      if (!card.dataset.providerOrder) card.dataset.providerOrder = String(++providerOrder);
      if (card.classList.contains("us-flt-hide")) card.classList.remove("us-flt-hide");
    }

    if (incremental && activeSort === "default" && !gridOrderChanged) {
      showGridCount(loaded);
      return;
    }

    if (activeSort !== "default" || gridOrderChanged) {
      const metadata = activeSort !== "default" ? new Map(cards.map((card) => [card, cardMeta(card)])) : null;
      const sorted = [...cards].sort((a, b) => {
        const order = Number(a.dataset.providerOrder) - Number(b.dataset.providerOrder);
        if (activeSort === "default") return order;
        const ma = metadata.get(a), mb = metadata.get(b);
        if (activeSort === "rating") return mb.rating - ma.rating || mb.year - ma.year || order;
        if (activeSort === "year") return mb.year - ma.year || mb.rating - ma.rating || order;
        if (activeSort === "az") {
          if (!ma.title && mb.title) return 1;
          if (ma.title && !mb.title) return -1;
          return ma.title.localeCompare(mb.title, undefined, { numeric: true, sensitivity: "base" }) || order;
        }
        return order;
      });
      if (sorted.some((card, index) => card !== cards[index])) {
        isSortingGrid = true;
        try {
          const frag = document.createDocumentFragment();
          for (const card of sorted) frag.appendChild(card);
          const firstNonCard = [...box.children].find((el) => !el.classList.contains("poster-card")) || null;
          box.insertBefore(frag, firstNonCard);
        } finally {
          isSortingGrid = false;
        }
      }
      gridOrderChanged = activeSort !== "default";
    }
    showGridCount(loaded);
  }

  function resetFilterUI() {
    activeSort = "default";
    if (!filterBar) return;
    filterBar.querySelectorAll(".us-flt-chip").forEach((b) => {
      const selected = b.dataset.sort === "default";
      b.classList.toggle("on", selected);
      b.setAttribute("aria-pressed", String(selected));
    });
  }

  /* Mount STRICTLY inside #dkTvList right before #browseItems (never as a child of #itemsStage!) */
  function mountFilterBar() {
    const list = $("dkTvList");
    const itemsBox = $("browseItems");
    if (!list || !itemsBox || itemsBox.parentNode !== list) return;

    if (!filterBar) {
      filterBar = document.createElement("div");
      filterBar.className = "us-filter-bar";
      filterBar.hidden = true;
      filterBar.dir = isAr() ? "rtl" : "ltr";
      filterBar.innerHTML =
        `<div class="us-flt-chips" role="group" aria-label="${esc(L("Sort library", "ترتيب المكتبة"))}">` +
          `<button type="button" class="us-flt-chip on" data-sort="default" aria-pressed="true">${ICONS.sort}<span>${esc(L("Default Order", "الترتيب الافتراضي"))}</span></button>` +
          `<button type="button" class="us-flt-chip" data-sort="rating" aria-pressed="false">${ICONS.star}<span>${esc(L("Highest Rated", "الأعلى تقييماً"))}</span></button>` +
          `<button type="button" class="us-flt-chip" data-sort="year" aria-pressed="false"><span>${esc(L("Newest Year", "الأحدث سنة"))}</span></button>` +
          `<button type="button" class="us-flt-chip" data-sort="az" aria-pressed="false"><span>${esc(L("Title A → Z", "أبجدي A → Z"))}</span></button>` +
        `</div>` +
        `<div class="us-flt-right">` +
          `<span class="us-flt-count"></span>` +
        `</div>`;

      filterBar.addEventListener("click", (e) => {
        const chip = e.target.closest(".us-flt-chip");
        if (!chip) return;
        const nextSort = chip.dataset.sort || "default";
        activeSort = nextSort;
        filterBar.querySelectorAll(".us-flt-chip").forEach((b) => {
          const on = b === chip;
          b.classList.toggle("on", on);
          b.setAttribute("aria-pressed", String(on));
        });
        applyGridFilter(false);
      });
      resetFilterUI();
    }

    if (filterBar.parentNode !== list) {
      list.insertBefore(filterBar, itemsBox);
    }
  }

  /* ------------------------------------------------------------ 6) Portal Pinning on #dkWelcome */
  function enhancePortals() {
    const welcome = $("dkWelcome");
    if (!welcome) return;
    const heroTools = welcome.querySelector(".dk-hero-tools");
    if (heroTools && !heroTools.querySelector('a[href*="keysPanel"]')) {
      const a = document.createElement("a");
      a.href = "sources.html#keysPanel";
      a.className = "us-hero-keys-btn";
      a.innerHTML =
        '<span><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
        '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg></span>' +
        esc(L("API Keys", "مفاتيح الـ API"));
      heroTools.appendChild(a);
    }
    const pinned = new Set(store.get(PIN_KEY, []));
    const cards = [...welcome.querySelectorAll(".dk-src[data-v]")];
    if (!cards.length) return;

    cards.forEach((card) => {
      const id = card.dataset.v || "";
      const isPinned = pinned.has(id);
      card.classList.toggle("us-pinned", isPinned);
      let btn = card.querySelector(".us-pin-btn");
      if (!btn) {
        btn = document.createElement("button");
        btn.type = "button";
        btn.className = "us-pin-btn";
        btn.innerHTML = ICONS.pin;
        btn.addEventListener("click", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const set = new Set(store.get(PIN_KEY, []));
          if (set.has(id)) set.delete(id);
          else set.add(id);
          store.set(PIN_KEY, [...set]);
          enhancePortals();
        });
        card.appendChild(btn);
      }
      btn.title = isPinned ? L("Unpin server", "إلغاء تثبيت السيرفر") : L("Pin server to top", "تثبيت السيرفر في الأعلى");
      btn.setAttribute("aria-pressed", String(isPinned));
    });

    const parent = cards[0].parentNode;
    if (parent) {
      const pinnedCards = cards.filter((c) => pinned.has(c.dataset.v || ""));
      for (let i = pinnedCards.length - 1; i >= 0; i--) {
        if (parent.firstChild !== pinnedCards[i]) parent.insertBefore(pinnedCards[i], parent.firstChild);
      }
    }
  }

  /* ------------------------------------------------------------ Boot & Observers */
  let lastCatName = "";
  function init() {
    mountTopControls();
    if ($("browseAccount") && !$("dkBar")) {
      const barObserver = new MutationObserver(() => {
        if (!$("dkBar")) return;
        barObserver.disconnect();
        mountNavigation();
      });
      barObserver.observe(document.body, { childList: true });
    } else mountNavigation();
    mountFilterBar();
    renderHub();
    enhancePortals();
    renderWelcome();

    const itemsStage = $("itemsStage");
    if (itemsStage) {
      const syncVgNow = () => {
        if (itemsStage.classList.contains("hidden")) return;
        const m = document.body.dataset.media;
        if (m === "vod" || m === "series") {
          document.body.classList.add("dk-vg-mode", "dk-frame");
        } else if (m === "itv") {
          document.body.classList.add("dk-tv-mode", "dk-frame");
        }
      };
      new MutationObserver(syncVgNow).observe(itemsStage, { attributes: true, attributeFilter: ["class"] });
    }
    const sections = $("usSourceSections");
    if (sections) {
      new MutationObserver(() => {
        if (!sections.classList.contains("hidden")) renderHub();
        else resumeRequest?.abort();
      }).observe(sections, { attributes: true, attributeFilter: ["class"] });
    }
    const srcName = $("usSourceName");
    if (srcName) {
      new MutationObserver(() => {
        const host = $("usSourceSections");
        if (host && !host.classList.contains("hidden")) renderHub();
      }).observe(srcName, { childList: true, characterData: true, subtree: true });
    }
    const welcome = $("dkWelcome");
    if (welcome) {
      let t = 0;
      new MutationObserver(() => {
        clearTimeout(t);
        t = setTimeout(() => { enhancePortals(); renderWelcome(); }, 80);
      }).observe(welcome, { childList: true, subtree: true });
    }
    const itemsBox = $("browseItems");
    if (itemsBox) {
      let ft = 0;
      new MutationObserver((records) => {
        if (isSortingGrid) return;
        let changed = false;
        for (const record of records) {
          for (const card of record.addedNodes) {
            if (card.nodeType !== 1 || !card.matches(".poster-card") || card.dataset.providerOrder) continue;
            card.dataset.providerOrder = String(++providerOrder);
            changed = true;
          }
          for (const node of record.removedNodes) if (node.parentNode !== itemsBox) changed = true;
        }
        if (!changed && itemsBox.firstElementChild?.classList.contains("poster-card")) return;
        clearTimeout(ft);
        ft = setTimeout(() => {
          mountFilterBar();
          const category = typeof activeCategory === "undefined" ? "" : activeCategory?.id || "";
          const curCat = [activeAccount(), document.body.dataset.media, category].join("|");
          if (curCat && curCat !== lastCatName) {
            lastCatName = curCat;
            gridOrderChanged = false;
            resetFilterUI();
          }
          applyGridFilter(true);
        }, 120);
      }).observe(itemsBox, { childList: true });
    }
    let lastLang = isAr();
    new MutationObserver(() => {
      const nowAr = isAr();
      if (nowAr === lastLang) return;
      lastLang = nowAr;
      const nav = $("usPrimaryNav");
      if (nav) {
        nav.setAttribute("aria-label", L("Browse", "التصفح"));
        const homeBtn = nav.querySelector('button[data-go="home"]');
        if (homeBtn) homeBtn.textContent = L("Home", "الرئيسية");
        mediaTabs.forEach(([id, en, ar]) => {
          const sp = nav.querySelector(`button[data-go="${id}"] span`);
          if (sp) sp.textContent = L(en, ar);
        });
      }
      const online = document.querySelector("#usHeaderStatus .us-home-online");
      if (online) online.textContent = L("Source selected", "المصدر محدد");
      if (themePop) {
        themePop.dir = nowAr ? "rtl" : "ltr";
        const h = themePop.querySelector(".us-theme-pop-h");
        if (h) h.textContent = L("Theme", "المظهر");
        THEMES.forEach((t) => {
          const sp = themePop.querySelector(`button[data-theme="${t.id}"] span`);
          if (sp) sp.textContent = L(t.en, t.ar);
        });
        const cmdSp = themePop.querySelector("button[data-cmd='palette'] span");
        if (cmdSp) cmdSp.textContent = L("Quick Search", "بحث سريع شامل");
      }
      if (filterBar) {
        filterBar.dir = nowAr ? "rtl" : "ltr";
        const map = {
          default: L("Default Order", "الترتيب الافتراضي"),
          rating: L("Highest Rated", "الأعلى تقييماً"),
          year: L("Newest Year", "الأحدث سنة"),
          az: L("Title A → Z", "أبجدي A → Z"),
        };
        Object.entries(map).forEach(([k, txt]) => {
          const b = filterBar.querySelector(`.us-flt-chip[data-sort="${k}"]`);
          if (!b) return;
          const sp = b.querySelector("span");
          if (sp) sp.textContent = txt;
          else b.textContent = txt;
        });
        applyGridFilter(false);
      }
      renderHub();
    }).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "lang", "dir"] });
    document.addEventListener("us-history-changed", renderHub);
    function enforceGlassBoxes() {
      ["movieOverview", "seriesOverview"].forEach((id) => {
        const el = $(id);
        if (!el) return;
        if (id === "seriesOverview" && el.classList.contains("episodes-mode")) {
          ["background", "background-color", "background-image", "border", "backdrop-filter", "-webkit-backdrop-filter", "box-shadow"].forEach((p) => el.style.removeProperty(p));
          return;
        }
        el.style.setProperty("background", "rgba(255, 255, 255, .11)", "important");
        el.style.setProperty("background-color", "rgba(255, 255, 255, .11)", "important");
        el.style.setProperty("background-image", "none", "important");
        el.style.setProperty("border", "1px solid rgba(255, 255, 255, .20)", "important");
        el.style.setProperty("backdrop-filter", "none", "important");
        el.style.setProperty("-webkit-backdrop-filter", "none", "important");
        el.style.setProperty("box-shadow", "inset 0 1px 0 rgba(255, 255, 255, .14), 0 10px 24px -14px rgba(0, 0, 0, .55)", "important");
      });
    }

  /* ------------------------------------------------------------ 8) Adaptive Backdrop Color Engine (Movies, Series & Home) */
  const adaptiveColorCache = new Map();
  let lastAdaptiveSrc = "";

  function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    let h = 0, s = 0;
    const l = (max + min) / 2;
    if (max !== min) {
      const d = max - min;
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      else if (max === g) h = ((b - r) / d + 2) / 6;
      else h = ((r - g) / d + 4) / 6;
    }
    return [Math.round(h * 360), Math.round(s * 100), Math.round(l * 100)];
  }

  function hslToRgb(h, s, l) {
    h /= 360; s /= 100; l /= 100;
    if (s === 0) {
      const v = Math.round(l * 255);
      return [v, v, v];
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    return [
      Math.round(hue2rgb(h + 1 / 3) * 255),
      Math.round(hue2rgb(h) * 255),
      Math.round(hue2rgb(h - 1 / 3) * 255),
    ];
  }

  function sampleImagePalette(img) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return null;
    try {
      // Fresh 36x20 canvas per call so a cross-origin image can NEVER permanently taint future reads
      const cv = document.createElement("canvas");
      cv.width = 36;
      cv.height = 20;
      const ctx = cv.getContext("2d", { willReadFrequently: true });
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, 36, 20);
      const data = ctx.getImageData(0, 0, 36, 20).data;
      const buckets = Array.from({ length: 12 }, () => ({ w: 0, hSin: 0, hCos: 0, sSum: 0 }));
      let fbR = 0, fbG = 0, fbB = 0, fbW = 0;
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 160) continue;
        const r = data[i], g = data[i + 1], b = data[i + 2];
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        if (max < 22 || min > 238) continue;
        const [h, s, l] = rgbToHsl(r, g, b);
        fbR += r; fbG += g; fbB += b; fbW += 1;
        if (s < 16) continue;
        const midBoost = Math.max(0.25, 1 - Math.abs(l - 48) / 55);
        const w = (s / 100) * (s / 100) * midBoost;
        const bi = Math.floor(h / 30) % 12;
        const rad = (h * Math.PI) / 180;
        buckets[bi].w += w;
        buckets[bi].hSin += Math.sin(rad) * w;
        buckets[bi].hCos += Math.cos(rad) * w;
        buckets[bi].sSum += s * w;
      }
      const ranked = buckets
        .map((b, i) => ({
          w: b.w,
          h: b.w ? (Math.round((Math.atan2(b.hSin, b.hCos) * 180) / Math.PI) + 360) % 360 : i * 30,
          s: b.w ? Math.round(b.sSum / b.w) : 0,
        }))
        .filter((b) => b.w > 0)
        .sort((a, b) => b.w - a.w);
      let h1 = 210, s1 = 16, h2 = 210, s2 = 18;
      if (ranked.length) {
        h1 = ranked[0].h;
        s1 = ranked[0].s;
        const sec = ranked.find((b) => {
          const d = Math.abs(b.h - h1);
          return Math.min(d, 360 - d) >= 50 && b.w >= ranked[0].w * 0.22;
        }) || ranked[0];
        h2 = sec.h;
        s2 = sec.s;
      } else if (fbW > 0) {
        const [fh, fs] = rgbToHsl(fbR / fbW, fbG / fbW, fbB / fbW);
        h1 = h2 = fh;
        s1 = s2 = fs;
      } else {
        return null;
      }
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const baseSat = s1 < 12 ? 14 : clamp(Math.round(s1 * 0.80), 40, 64);
      const deepSat = s1 < 12 ? 10 : clamp(baseSat - 6, 30, 54);
      const glowSat = s2 < 12 ? 18 : clamp(Math.round(s2 * 0.94), 48, 78);
      const scrimRgb = hslToRgb(h1, clamp(baseSat - 4, 30, 58), 11);
      return {
        bg: `hsl(${h1}, ${baseSat}%, 14%)`,
        bgDeep: `hsl(${h1}, ${deepSat}%, 7.5%)`,
        surface2: `hsla(${h2}, ${glowSat}%, 34%, 0.52)`,
        glow: `hsla(${h2}, ${glowSat}%, 36%, 0.56)`,
        scrimRgb: `${scrimRgb[0]}, ${scrimRgb[1]}, ${scrimRgb[2]}`,
      };
    } catch (_) {
      return null;
    }
  }

  function applyAdaptivePalette(pal) {
    const root = document.documentElement;
    const detailScrims = document.querySelectorAll("#movieStage .series-backdrop-shade, #seasonsStage .series-backdrop-shade");
    const homeScrims = document.querySelectorAll("#usSourceSections .us-home-scrim");
    if (!pal) {
      root.classList.remove("us-adaptive-detail");
      document.body.classList.remove("us-adaptive-detail");
      [
        "--us-adapt-bg", "--us-adapt-bg-deep", "--us-adapt-glow", "--us-adapt-scrim-rgb",
        "--us-bg-base", "--us-surface-2", "--cinema-canvas",
        "background", "background-color",
      ].forEach((k) => root.style.removeProperty(k));
      detailScrims.forEach((el) => el.style.removeProperty("background"));
      homeScrims.forEach((el) => el.style.removeProperty("background"));
      lastAdaptiveSrc = "";
      return;
    }
    const dirDeg = isAr() ? "270deg" : "90deg";
    root.style.setProperty("--us-adapt-bg", pal.bg, "important");
    root.style.setProperty("--us-adapt-bg-deep", pal.bgDeep, "important");
    root.style.setProperty("--us-adapt-glow", pal.glow, "important");
    root.style.setProperty("--us-adapt-scrim-rgb", pal.scrimRgb, "important");
    root.style.setProperty("--us-bg-base", pal.bg, "important");
    root.style.setProperty("--us-surface-2", pal.surface2, "important");
    root.style.setProperty("--cinema-canvas", pal.bg, "important");
    root.style.setProperty(
      "background",
      `radial-gradient(ellipse 88% 58% at 62% 16%, ${pal.glow}, transparent 72%), linear-gradient(180deg, ${pal.bg} 0%, ${pal.bgDeep} 100%)`,
      "important"
    );
    root.style.setProperty("background-color", pal.bg, "important");
    const detailBg =
      `linear-gradient(0deg, ${pal.bg} 0%, rgba(${pal.scrimRgb}, .74) 28%, rgba(${pal.scrimRgb}, .18) 64%, transparent 100%), ` +
      `linear-gradient(${dirDeg}, rgba(${pal.scrimRgb}, .80) 0%, rgba(${pal.scrimRgb}, .36) 42%, transparent 82%)`;
    const homeBg =
      `linear-gradient(0deg, ${pal.bg} 0%, rgba(${pal.scrimRgb}, .76) 28%, rgba(${pal.scrimRgb}, .20) 64%, transparent 100%), ` +
      `linear-gradient(${dirDeg}, rgba(${pal.scrimRgb}, .84) 0%, rgba(${pal.scrimRgb}, .40) 44%, transparent 82%)`;
    detailScrims.forEach((el) => el.style.setProperty("background", detailBg, "important"));
    homeScrims.forEach((el) => el.style.setProperty("background", homeBg, "important"));
    root.classList.add("us-adaptive-detail");
    document.body.classList.add("us-adaptive-detail");
  }

  function resolveAdaptiveImage() {
    const movieStage = $("movieStage");
    if (movieStage && !movieStage.classList.contains("hidden")) {
      const bg = $("movieBackdrop");
      const ps = $("moviePoster");
      const bgOk = bg && bg.getAttribute("src") && !bg.classList.contains("poster-fallback") && !/^data:image\/svg/i.test(bg.getAttribute("src") || "");
      return bgOk ? bg : ps;
    }
    const seriesStage = $("seasonsStage");
    if (seriesStage && !seriesStage.classList.contains("hidden")) {
      const bg = $("seriesBackdrop");
      const ps = $("seriesPoster");
      const bgOk = bg && bg.getAttribute("src") && !bg.classList.contains("poster-fallback") && !/^data:image\/svg/i.test(bg.getAttribute("src") || "");
      return bgOk ? bg : ps;
    }
    const home = $("usSourceSections");
    if (home && !home.classList.contains("hidden")) {
      return home.querySelector(".us-home-backdrop");
    }
    return null;
  }

  function isCrossOriginUrl(urlStr) {
    try {
      return new URL(urlStr, location.href).origin !== location.origin;
    } catch (_) {
      return /^https?:\/\//i.test(urlStr);
    }
  }

  function syncAdaptiveColor() {
    const img = resolveAdaptiveImage();
    const src = img ? (img.currentSrc || img.getAttribute("src") || "") : "";
    if (!img || !src || /^data:image\/svg/i.test(src)) {
      applyAdaptivePalette(null);
      return;
    }
    if (adaptiveColorCache.has(src)) {
      lastAdaptiveSrc = src;
      applyAdaptivePalette(adaptiveColorCache.get(src));
      return;
    }
    const run = () => {
      if (resolveAdaptiveImage() !== img) return;
      const curSrc = img.currentSrc || img.getAttribute("src") || "";
      if (!curSrc || /^data:image\/svg/i.test(curSrc)) return;
      if (adaptiveColorCache.has(curSrc)) {
        lastAdaptiveSrc = curSrc;
        applyAdaptivePalette(adaptiveColorCache.get(curSrc));
        return;
      }
      if (!isCrossOriginUrl(curSrc)) {
        const pal = sampleImagePalette(img);
        if (pal) {
          if (adaptiveColorCache.size > 150) adaptiveColorCache.delete(adaptiveColorCache.keys().next().value);
          adaptiveColorCache.set(curSrc, pal);
          lastAdaptiveSrc = curSrc;
          applyAdaptivePalette(pal);
          return;
        }
      }
      if (/^https?:\/\//i.test(curSrc) && img.dataset.usCorsSrc !== curSrc) {
        img.dataset.usCorsSrc = curSrc;
        const smallUrl = curSrc.replace(/\/t\/p\/(?:original|w1280|w780)\//i, "/t/p/w300/");
        const probe = new Image();
        probe.onload = () => {
          const p2 = sampleImagePalette(probe);
          if (p2) {
            if (adaptiveColorCache.size > 150) adaptiveColorCache.delete(adaptiveColorCache.keys().next().value);
            adaptiveColorCache.set(curSrc, p2);
            if (resolveAdaptiveImage() === img) {
              lastAdaptiveSrc = curSrc;
              applyAdaptivePalette(p2);
            }
          }
        };
        probe.onerror = () => {
          // Fallback to original URL if w300 variant wasn't available
          if (smallUrl !== curSrc && !probe.dataset.fb) {
            probe.dataset.fb = "1";
            probe.src = "/__img-proxy?url=" + encodeURIComponent(curSrc);
          }
        };
        probe.src = "/__img-proxy?url=" + encodeURIComponent(smallUrl);
      }
    };
    if (img.complete && img.naturalWidth > 0) run();
    else img.addEventListener("load", run, { once: true });
  }

  function initAdaptiveBackdropColors() {
    let timer = 0;
    const kick = () => {
      clearTimeout(timer);
      timer = setTimeout(syncAdaptiveColor, 40);
    };
    ["movieStage", "seasonsStage", "usSourceSections"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      new MutationObserver(kick).observe(el, { attributes: true, attributeFilter: ["class"] });
    });
    const home = $("usSourceSections");
    if (home) {
      new MutationObserver(kick).observe(home, { childList: true, subtree: true });
    }
    ["movieBackdrop", "seriesBackdrop", "moviePoster", "seriesPoster"].forEach((id) => {
      const el = $(id);
      if (!el) return;
      el.addEventListener("load", kick);
      new MutationObserver(kick).observe(el, { attributes: true, attributeFilter: ["src", "class"] });
    });
    kick();
  }

    initAdaptiveBackdropColors();
        enforceGlassBoxes();
    ["movieOverview", "seriesOverview"].forEach((id) => {
      const el = $(id);
      if (el) new MutationObserver(enforceGlassBoxes).observe(el, { attributes: true, attributeFilter: ["class"] });
    });
    function fmtFavClock(sec) {
      try {
        return new Intl.DateTimeFormat(isAr() ? "ar-EG" : "en-GB", { hour: "2-digit", minute: "2-digit", hour12: false }).format(new Date(sec * 1000));
      } catch (_) {
        return "";
      }
    }
    function applyFavCardEpg(card, cur) {
      const slot = card.querySelector(".us-home-live-epg");
      if (!slot) return;
      if (!cur || !cur.title) {
        slot.hidden = true;
        slot.innerHTML = "";
        return;
      }
      const pct = cur.end > cur.start ? Math.max(0, Math.min(100, Math.round(((Date.now() / 1000 - cur.start) / (cur.end - cur.start)) * 100))) : 0;
      const clock = cur.start && cur.end ? `<small>${esc(fmtFavClock(cur.start))} – ${esc(fmtFavClock(cur.end))}</small><span class="us-home-live-bar"><i style="width:${pct}%"></i></span>` : "";
      slot.innerHTML = `<em dir="auto">${esc(cur.title)}</em>${clock}`;
      slot.hidden = false;
    }
    function enhanceFavoritesLiveCards() {
      const box = $("favoritesResults");
      if (!box) return;
      const cards = box.querySelectorAll(".favorite-live-grid .live-card[data-item]");
      if (!cards.length) return;
      const nowMs = Date.now();
      cards.forEach((card) => {
        if (!card.querySelector(".us-home-live-badge")) {
          const badge = document.createElement("span");
          badge.className = "us-home-live-badge";
          badge.setAttribute("aria-hidden", "true");
          badge.innerHTML = "<i></i>LIVE";
          card.prepend(badge);
        }
        if (!card.querySelector(".us-home-live-epg")) {
          const slot = document.createElement("span");
          slot.className = "us-home-live-epg";
          slot.hidden = true;
          card.appendChild(slot);
        }
        const id = card.dataset.item || "";
        if (!id) return;
        const cached = homeEpgCache.get(id);
        if (cached && !cached.pending && nowMs - cached.t < 120000) {
          applyFavCardEpg(card, cached.now);
          return;
        }
        if (cached?.now) applyFavCardEpg(card, cached.now);
        if (cached?.pending) return;
        homeEpgCache.set(id, { t: nowMs, pending: true, now: cached?.now || null });
        fetch("api/browse/epg?item=" + encodeURIComponent(id), { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((j) => {
            const sec = Date.now() / 1000;
            const cur = ((j && j.rows) || []).find((r) => r.start <= sec && r.end > sec) || null;
            homeEpgCache.set(id, { t: Date.now(), pending: false, now: cur });
            if (card.isConnected) applyFavCardEpg(card, cur);
          })
          .catch(() => homeEpgCache.set(id, { t: Date.now(), pending: false, now: null }));
      });
    }
    const favResultsEl = $("favoritesResults");
    if (favResultsEl) {
      new MutationObserver(() => enhanceFavoritesLiveCards()).observe(favResultsEl, { childList: true, subtree: true });
      enhanceFavoritesLiveCards();
    }
    function mountTopQuickIcons() {
      const searchWrap = $("dkBarSearch");
      const anchor = searchWrap || document.querySelector("#dkBar .dk-bar-right .usw");
      if (!anchor) return;
      if (!$("usBarPortalsBtn")) {
        const homeBtn = document.createElement("button");
        homeBtn.type = "button";
        homeBtn.className = "dk-bar-icon";
        homeBtn.id = "usBarPortalsBtn";
        homeBtn.title = L("Portals", "البورتلات");
        homeBtn.setAttribute("aria-label", L("Portals", "البورتلات"));
        homeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20a1 1 0 0 0 1 1h4v-6h3v6h4a1 1 0 0 0 1-1V9.5"/></svg>';
        homeBtn.addEventListener("click", () => {
          const p = document.querySelector('.dk-bar-quick [data-go="portals"]') || document.querySelector('#dkNav [data-go="portals"]');
          if (p) p.click();
          else location.href = "index.html";
        });
        anchor.before(homeBtn);
      }
      if (!searchWrap) return;
      if (!$("usBarFavBtn")) {
        const favBtn = document.createElement("button");
        favBtn.type = "button";
        favBtn.className = "dk-bar-icon";
        favBtn.id = "usBarFavBtn";
        favBtn.title = L("Favorites", "المفضلة");
        favBtn.setAttribute("aria-label", L("Favorites", "المفضلة"));
        favBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"><polygon points="12 3 15 9.2 21.8 10 16.8 14.6 18.2 21.3 12 18 5.8 21.3 7.2 14.6 2.2 10 9 9.2 12 3"/></svg>';
        favBtn.addEventListener("click", () => {
          const f = document.querySelector('.dk-bar-quick [data-go="fav"]') || document.querySelector('#dkNav [data-go="fav"]') || $("favoritesBtn");
          if (f) f.click();
          else location.href = "index.html#fav";
        });
        searchWrap.before(favBtn);
      }
      const syncTopIcons = () => {
        const fb = $("usBarFavBtn");
        if (fb) fb.classList.toggle("on", document.body.classList.contains("dk-fav"));
      };
      syncTopIcons();
      if (!searchWrap.dataset.usTopObs) {
        searchWrap.dataset.usTopObs = "1";
        new MutationObserver(syncTopIcons).observe(document.body, { attributes: true, attributeFilter: ["class"] });
      }
    }
    function mountDrawerControls() {
      mountTopQuickIcons();
      const side = document.querySelector(".dk-side");
      if (!side) return false;
      if (side.querySelector(".us-drawer-themesec")) return true;

      const toolsEl = side.querySelector(".dk-tools");
      const toolsCard = document.createElement("div");
      toolsCard.className = "us-drawer-card us-drawer-toolscard";
      const toolsLbl = document.createElement("div");
      toolsLbl.className = "us-drawer-label";

      const themeCard = document.createElement("div");
      themeCard.className = "us-drawer-card us-drawer-themesec";

      const SUBS = {
        connectionPanel: ["Stalker MAC · Xtream · M3U", "إضافة ستوكر أو إكستريم أو M3U"],
        managerPanel: ["Edit, test & organize portals", "تعديل وفحص وترتيب السيرفرات"],
        importPanel: ["Bulk import from text file", "استيراد مجموعة سيرفرات من ملف"],
        backupPanel: ["Servers, favorites, keys & settings", "السيرفرات والمفضلة والمفاتيح والإعدادات"],
      };

      const enhanceTools = () => {
        if (!toolsEl) return;
        toolsLbl.textContent = L("Servers & Backup", "السيرفرات والنسخ الاحتياطي");
        toolsEl.querySelectorAll("a[data-sec]").forEach((a) => {
          const sec = a.dataset.sec;
          const pair = SUBS[sec];
          const tx = a.querySelector(".dk-tx");
          if (tx && pair) {
            let sub = tx.querySelector("small.us-tool-sub");
            if (!sub) {
              sub = document.createElement("small");
              sub.className = "us-tool-sub";
              tx.appendChild(sub);
            }
            sub.textContent = isAr() ? pair[1] : pair[0];
          }
          if (!a.querySelector(".us-db-chev")) {
            const chev = document.createElement("span");
            chev.className = "us-db-chev";
            chev.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 6 15 12 9 18"/></svg>';
            a.appendChild(chev);
          }
        });
      };

      const renderThemes = () => {
        const activeTh = currentTheme();
        themeCard.innerHTML =
          `<div class="us-drawer-label">${esc(L("Appearance & Theme", "المظهر والثيم"))}</div>` +
          `<div class="us-drawer-themes">${THEMES.map((t) =>
            `<button type="button" class="us-dt-btn${t.id === activeTh ? " on" : ""}" data-drw-theme="${t.id}"><i style="background:${t.swatch}"></i><span>${esc(isAr() ? t.ar : t.en)}</span></button>`
          ).join("")}</div>`;
      };

      themeCard.addEventListener("click", (e) => {
        const thBtn = e.target.closest("button[data-drw-theme]");
        if (thBtn) {
          applyTheme(thBtn.dataset.drwTheme);
          renderThemes();
        }
      });

      enhanceTools();
      renderThemes();

      if (toolsEl) {
        toolsEl.before(toolsCard);
        toolsCard.appendChild(toolsLbl);
        toolsCard.appendChild(toolsEl);
        toolsCard.after(themeCard);
      } else {
        side.appendChild(themeCard);
      }

      const refreshAll = () => {
        enhanceTools();
        renderThemes();
      };
      new MutationObserver(refreshAll).observe(document.documentElement, { attributes: true, attributeFilter: ["class", "lang", "data-us-theme"] });
      return true;
    }
    function enhanceServersStudio() {
      const srv = $("usSrv");
      if (!srv || !document.body.classList.contains("us-srv-page")) return false;
      if (!srv.querySelector(".us-srv-atmo")) {
        const atmo = document.createElement("div");
        atmo.className = "us-srv-atmo";
        atmo.setAttribute("aria-hidden", "true");
        atmo.innerHTML = '<img src="cinema-foyer.webp" alt="" decoding="async"><i></i>';
        srv.prepend(atmo);
      }
      const headWrap = srv.querySelector(".us-srv-head");
      const titleBox = headWrap ? (headWrap.querySelector(".us-srv-title") || headWrap.firstElementChild) : null;
      if (titleBox && !titleBox.querySelector(".us-srv-brandrow")) {
        const h1 = titleBox.querySelector("h1");
        const p = titleBox.querySelector("p");
        const row = document.createElement("div");
        row.className = "us-srv-brandrow";
        row.innerHTML =
          `<img class="us-srv-logo" src="brand-logo-gold.webp" alt="UltraStalker" decoding="async">` +
          `<div class="us-srv-headtxt"><span class="us-srv-kicker"><i></i>${esc(L("SERVERS STUDIO", "استوديو السيرفرات"))}</span></div>`;
        const txt = row.querySelector(".us-srv-headtxt");
        if (h1) txt.appendChild(h1);
        if (p) txt.appendChild(p);
        titleBox.prepend(row);
      }
      if (headWrap && !headWrap.querySelector(".us-srv-back")) {
        const back = document.createElement("a");
        back.className = "us-srv-back";
        back.href = "index.html";
        back.innerHTML =
          `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5"/><polyline points="12 19 5 12 12 5"/></svg>` +
          `<span>${esc(L("Back to Portals", "العودة للبورتلات"))}</span>`;
        headWrap.appendChild(back);
      }
      return true;
    }
    if (!enhanceServersStudio()) {
      const srvObs = new MutationObserver(() => {
        if (enhanceServersStudio()) srvObs.disconnect();
      });
      srvObs.observe(document.body, { childList: true, attributes: true, attributeFilter: ["class"] });
    }
    if (!mountDrawerControls()) {
      const sideObserver = new MutationObserver(() => {
        if (mountDrawerControls()) sideObserver.disconnect();
      });
      sideObserver.observe(document.body, { childList: true });
    }
    window.usPremium = { applyTheme, currentTheme, openPalette, renderHub, applyGridFilter };
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();

  /* ============================================================
     HIDE CATEGORIES & PARENTAL LOCK (4-DIGIT PIN + ADULT AUTO-LOCK)
     ============================================================ */
  const HIDDEN_CATS_KEY = "us-hidden-cats-v1";
  const PARENTAL_KEY = "us-parental-v1";
  const ADULT_RE = /(?:^|[\s|/\-_\[\(])(?:adult|adults|xxx|18\+|\+18|porn|erotic|sex|onlyfans|playboy|for\s*adults|الكبار|للكبار)(?:$|[\s|/\-_\]\)])/i;

  let manageHiddenMode = false;
  let parentalUnlocked = false;
  let pinModal = null;

  function hashPin(pin) {
    const s = "us-pin-v1:" + String(pin || "").trim();
    if (window.USHash && typeof window.USHash.sha256 === "function") return window.USHash.sha256(s);
    let h = 2166136261;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16);
  }

  function getParental() {
    const def = { hash: "", autoAdult: true, hideLocked: false, lockedCats: [] };
    try {
      const raw = JSON.parse(localStorage.getItem(PARENTAL_KEY) || "null");
      if (raw && typeof raw === "object") {
        return {
          hash: String(raw.hash || ""),
          autoAdult: raw.autoAdult !== false,
          hideLocked: !!raw.hideLocked,
          lockedCats: Array.isArray(raw.lockedCats) ? raw.lockedCats.map(String) : [],
        };
      }
    } catch (_) {}
    return def;
  }

  function saveParental(cfg) {
    try { localStorage.setItem(PARENTAL_KEY, JSON.stringify(cfg)); } catch (_) {}
  }

  function currentCatScope() {
    const acc = $("browseAccount")?.value || "default";
    const col = $("dkTvCats")?.querySelector(".dk-tvc-body");
    const sig = col?.dataset?.sig || "";
    const media = sig.split("|")[0] || "itv";
    return `${acc}::${media}`;
  }

  function getHiddenCatsMap() {
    try {
      const raw = JSON.parse(localStorage.getItem(HIDDEN_CATS_KEY) || "{}");
      return raw && typeof raw === "object" ? raw : {};
    } catch (_) { return {}; }
  }

  function getHiddenSet(scope) {
    const m = getHiddenCatsMap();
    return new Set(Array.isArray(m[scope]) ? m[scope].map(String) : []);
  }

  function saveHiddenSet(scope, set) {
    const m = getHiddenCatsMap();
    if (set.size) m[scope] = [...set];
    else delete m[scope];
    try { localStorage.setItem(HIDDEN_CATS_KEY, JSON.stringify(m)); } catch (_) {}
  }

  function isCatLocked(btn, cfg) {
    if (!cfg.hash) return false;
    const catId = btn.dataset.cat || "";
    if (!catId || catId === "*" || btn.hasAttribute("data-shortcut")) return false;
    const scope = currentCatScope();
    const key = `${scope}::${catId}`;
    if (cfg.lockedCats.includes(key)) return true;
    const title = btn.querySelector("span")?.textContent || btn.textContent || "";
    return cfg.autoAdult && ADULT_RE.test(title);
  }

  function ensurePinModal() {
    if (pinModal && document.body.contains(pinModal)) return pinModal;
    pinModal = document.createElement("dialog");
    pinModal.className = "us-pin-modal";
    pinModal.addEventListener("click", (e) => {
      if (e.target === pinModal) pinModal.close();
    });
    document.body.appendChild(pinModal);
    return pinModal;
  }

  function openPinPrompt(onSuccess) {
    const dlg = ensurePinModal();
    const cfg = getParental();
    dlg.dir = isAr() ? "rtl" : "ltr";
    dlg.innerHTML =
      `<div class="us-pm-card">` +
        `<div class="us-pm-head"><h3>${esc(L("Parental Lock", "الرقابة الأبوية"))}</h3><button type="button" class="us-pm-x" aria-label="Close">×</button></div>` +
        `<p class="us-pm-sub">${esc(L("Enter your 4-digit PIN to unlock protected categories for this session.", "أدخل الرقم السري (4 أرقام) لفتح الأقسام المقفولة في هذه الجلسة."))}</p>` +
        `<input class="us-pm-input" type="password" inputmode="numeric" maxlength="6" placeholder="••••" autocomplete="off">` +
        `<div class="us-pm-err" hidden></div>` +
        `<div class="us-pm-foot">` +
          `<button type="button" class="us-pm-btn ghost" data-act="cancel">${esc(L("Cancel", "إلغاء"))}</button>` +
          `<button type="button" class="us-pm-btn gold" data-act="unlock">${esc(L("Unlock", "فتح القفل"))}</button>` +
        `</div>` +
      `</div>`;
    const inp = dlg.querySelector(".us-pm-input");
    const err = dlg.querySelector(".us-pm-err");
    const submit = () => {
      if (hashPin(inp.value) === cfg.hash) {
        parentalUnlocked = true;
        dlg.close();
        enhanceCategories();
        if (typeof onSuccess === "function") onSuccess();
      } else {
        err.textContent = L("Incorrect PIN. Try again.", "الرقم السري غير صحيح، حاول مرة تانية.");
        err.hidden = false;
        inp.value = "";
        inp.focus();
      }
    };
    dlg.querySelector(".us-pm-x").onclick = () => dlg.close();
    dlg.querySelector('[data-act="cancel"]').onclick = () => dlg.close();
    dlg.querySelector('[data-act="unlock"]').onclick = submit;
    inp.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); submit(); } };
    dlg.showModal();
    setTimeout(() => inp.focus(), 40);
  }

  function openParentalSettings() {
    const cfg = getParental();
    if (cfg.hash && !parentalUnlocked) {
      openPinPrompt(() => openParentalSettings());
      return;
    }
    const dlg = ensurePinModal();
    dlg.dir = isAr() ? "rtl" : "ltr";
    const hasPin = !!cfg.hash;
    dlg.innerHTML =
      `<div class="us-pm-card">` +
        `<div class="us-pm-head"><h3>${esc(L("Parental Lock", "الرقابة الأبوية"))}</h3><button type="button" class="us-pm-x" aria-label="Close">×</button></div>` +
        `<p class="us-pm-sub">${esc(hasPin
          ? L("Parental Lock is active (unlocked for this session). You can also lock any category using the lock icon on hover.", "الرقابة الأبوية مفعّلة (مفتوحة مؤقتاً في الجلسة دي). تقدر تقفل أي قسم من أيقونة القفل لما تقف عليه.")
          : L("Set a 4-digit PIN to protect Adult (+18) and custom categories.", "اعمل رقم سري من 4 أرقام لقفل باقات الكبار (+18) أو أي قسم تختاره."))}</p>` +
        `<label class="us-pm-lbl">${esc(hasPin ? L("New PIN (leave blank to keep current)", "رقم سري جديد (سيبه فاضي لو مش عايز تغيره)") : L("Create 4-digit PIN", "أدخل رقم سري من 4 أرقام"))}</label>` +
        `<input class="us-pm-input" type="password" inputmode="numeric" maxlength="6" placeholder="1234" autocomplete="off">` +
        `<label class="us-pm-chk"><input type="checkbox" id="usPmAdult"${cfg.autoAdult ? " checked" : ""}><span>${esc(L("Auto-lock Adult / +18 categories", "قفل باقات الكبار (+18) تلقائياً"))}</span></label>` +
        `<label class="us-pm-chk"><input type="checkbox" id="usPmHide"${cfg.hideLocked ? " checked" : ""}><span>${esc(L("Hide locked categories completely while locked", "إخفاء الأقسام المقفولة تماماً أثناء القفل"))}</span></label>` +
        `<div class="us-pm-err" hidden></div>` +
        `<div class="us-pm-foot">` +
          (hasPin ? `<button type="button" class="us-pm-btn danger" data-act="disable">${esc(L("Remove PIN", "إلغاء القفل"))}</button>` : "") +
          (hasPin ? `<button type="button" class="us-pm-btn ghost" data-act="locknow">${esc(L("Lock Now", "قفل الآن"))}</button>` : "") +
          `<button type="button" class="us-pm-btn gold" data-act="save">${esc(L("Save", "حفظ"))}</button>` +
        `</div>` +
      `</div>`;
    const inp = dlg.querySelector(".us-pm-input");
    const err = dlg.querySelector(".us-pm-err");
    dlg.querySelector(".us-pm-x").onclick = () => dlg.close();
    const dis = dlg.querySelector('[data-act="disable"]');
    if (dis) dis.onclick = () => {
      saveParental({ hash: "", autoAdult: true, hideLocked: false, lockedCats: [] });
      parentalUnlocked = false;
      dlg.close();
      enhanceCategories();
    };
    const ln = dlg.querySelector('[data-act="locknow"]');
    if (ln) ln.onclick = () => {
      parentalUnlocked = false;
      dlg.close();
      enhanceCategories();
    };
    dlg.querySelector('[data-act="save"]').onclick = () => {
      const val = inp.value.trim();
      if (!hasPin && val.length < 4) {
        err.textContent = L("Please enter at least 4 digits.", "اكتب 4 أرقام على الأقل.");
        err.hidden = false;
        inp.focus();
        return;
      }
      if (val && val.length < 4) {
        err.textContent = L("PIN must be at least 4 digits.", "الرقم السري لازم يكون 4 أرقام على الأقل.");
        err.hidden = false;
        inp.focus();
        return;
      }
      const next = Object.assign({}, cfg, {
        hash: val ? hashPin(val) : cfg.hash,
        autoAdult: !!dlg.querySelector("#usPmAdult")?.checked,
        hideLocked: !!dlg.querySelector("#usPmHide")?.checked,
      });
      saveParental(next);
      if (!hasPin) parentalUnlocked = false;
      dlg.close();
      enhanceCategories();
    };
    dlg.showModal();
    setTimeout(() => inp.focus(), 40);
  }

  function enhanceCategories() {
    const col = $("dkTvCats")?.querySelector(".dk-tvc-body");
    if (!col) return;
    const head = col.querySelector(".dk-tvc-h");
    const list = col.querySelector(".dk-tvc-list");
    if (!head || !list) return;

    const scope = currentCatScope();
    const hiddenSet = getHiddenSet(scope);
    const cfg = getParental();

    let tools = head.querySelector(".us-tvc-tools");
    if (!tools) {
      tools = document.createElement("span");
      tools.className = "us-tvc-tools";
      head.appendChild(tools);
    }
    let hidPill = tools.querySelector(".us-cat-hidden-pill");
    if (!hidPill) {
      hidPill = document.createElement("button");
      hidPill.type = "button";
      hidPill.className = "us-cat-hidden-pill";
      hidPill.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        manageHiddenMode = !manageHiddenMode;
        enhanceCategories();
      });
      tools.appendChild(hidPill);
    }
    hidPill.hidden = hiddenSet.size === 0;
    hidPill.classList.toggle("on", manageHiddenMode && hiddenSet.size > 0);
    hidPill.textContent = manageHiddenMode
      ? L(`Done (${hiddenSet.size})`, `تم (${hiddenSet.size})`)
      : L(`Hidden (${hiddenSet.size})`, `المخفية (${hiddenSet.size})`);
    hidPill.title = L("Show or restore hidden categories", "إظهار أو استرجاع الأقسام المخفية");
    if (hiddenSet.size === 0) manageHiddenMode = false;

    let lockBtn = tools.querySelector(".us-parental-btn");
    if (!lockBtn) {
      lockBtn = document.createElement("button");
      lockBtn.type = "button";
      lockBtn.className = "us-parental-btn";
      lockBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>';
      lockBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        openParentalSettings();
      });
      tools.appendChild(lockBtn);
    }
    lockBtn.classList.toggle("active", !!cfg.hash && !parentalUnlocked);
    lockBtn.classList.toggle("unlocked", !!cfg.hash && parentalUnlocked);
    lockBtn.title = !cfg.hash
      ? L("Set up Parental Lock (PIN)", "إعداد الرقابة الأبوية (PIN)")
      : parentalUnlocked
        ? L("Parental Lock (Unlocked — click for settings)", "الرقابة الأبوية (مفتوحة — اضغط للإعدادات)")
        : L("Parental Lock Active (Click to unlock)", "الرقابة الأبوية مفعّلة (اضغط لفتح القفل)");

    let restoreBar = col.querySelector(".us-cat-restore-bar");
    if (manageHiddenMode && hiddenSet.size > 0) {
      if (!restoreBar) {
        restoreBar = document.createElement("div");
        restoreBar.className = "us-cat-restore-bar";
        restoreBar.innerHTML = `<span>${esc(L("Hidden categories shown dimmed", "الأقسام المخفية ظاهرة بشفافية"))}</span><button type="button">${esc(L("Restore all", "استرجاع الكل"))}</button>`;
        restoreBar.querySelector("button").onclick = (e) => {
          e.preventDefault();
          e.stopPropagation();
          saveHiddenSet(scope, new Set());
          manageHiddenMode = false;
          enhanceCategories();
        };
        list.before(restoreBar);
      }
    } else if (restoreBar) {
      restoreBar.remove();
    }

    const searchVal = (col.querySelector("input")?.value || "").trim().toLowerCase();
    list.querySelectorAll("button[data-cat]").forEach((btn) => {
      const catId = btn.dataset.cat || "";
      const isSpecial = !catId || catId === "*" || btn.hasAttribute("data-shortcut");
      const isHidden = !isSpecial && hiddenSet.has(catId);
      const locked = !isSpecial && isCatLocked(btn, cfg);
      const effectivelyLocked = locked && !parentalUnlocked;

      btn.classList.toggle("us-cat-is-hidden", isHidden);
      btn.classList.toggle("us-cat-is-locked", effectivelyLocked);

      const searchHidden = !!searchVal && !btn.textContent.toLowerCase().includes(searchVal);
      const shouldHide = searchHidden || (isHidden && !manageHiddenMode) || (effectivelyLocked && cfg.hideLocked);
      btn.hidden = shouldHide;

      if (isSpecial) return;

      let acts = btn.querySelector(".us-cat-acts");
      if (!acts) {
        acts = document.createElement("span");
        acts.className = "us-cat-acts";
        acts.innerHTML =
          '<span class="us-cat-act us-cat-act-lock" role="button" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></span>' +
          '<span class="us-cat-act us-cat-act-hide" role="button" tabindex="-1"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg></span>';
        btn.appendChild(acts);
      }

      const hideEl = acts.querySelector(".us-cat-act-hide");
      hideEl.title = isHidden ? L("Unhide category", "إظهار القسم") : L("Hide category", "إخفاء القسم");
      hideEl.classList.toggle("on", isHidden);
      hideEl.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const set = getHiddenSet(scope);
        if (set.has(catId)) set.delete(catId);
        else set.add(catId);
        saveHiddenSet(scope, set);
        enhanceCategories();
      };

      const lockEl = acts.querySelector(".us-cat-act-lock");
      const key = `${scope}::${catId}`;
      const manualLocked = cfg.lockedCats.includes(key);
      lockEl.hidden = !cfg.hash && !effectivelyLocked;
      lockEl.classList.toggle("on", locked);
      lockEl.title = locked
        ? L("Locked category (click to toggle)", "قسم مقفول (اضغط للتبديل)")
        : L("Lock category with PIN", "قفل القسم برقم سري");
      lockEl.onclick = (e) => {
        e.preventDefault();
        e.stopPropagation();
        const curCfg = getParental();
        if (!curCfg.hash) { openParentalSettings(); return; }
        if (!parentalUnlocked) { openPinPrompt(() => enhanceCategories()); return; }
        const set = new Set(curCfg.lockedCats);
        if (manualLocked) set.delete(key);
        else set.add(key);
        curCfg.lockedCats = [...set];
        saveParental(curCfg);
        enhanceCategories();
      };
    });
  }

  document.addEventListener("click", (e) => {
    const btn = e.target.closest("#dkTvCats .dk-tvc-list button[data-cat]");
    if (!btn || e.target.closest(".us-cat-acts")) return;
    const cfg = getParental();
    if (!parentalUnlocked && isCatLocked(btn, cfg)) {
      e.preventDefault();
      e.stopPropagation();
      openPinPrompt(() => {
        btn.click();
      });
    }
  }, true);

  let catsObs = null;
  function watchCats() {
    const root = $("dkTvCats");
    if (!root || catsObs) return;
    let t = 0;
    catsObs = new MutationObserver(() => {
      clearTimeout(t);
      t = setTimeout(enhanceCategories, 40);
    });
    catsObs.observe(root, { childList: true, subtree: true });
    enhanceCategories();
  }
  setInterval(watchCats, 800);

})();
