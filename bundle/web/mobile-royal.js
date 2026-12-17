/* UltraStalker Mobile — Royal Cinema v2 (Themes + Poster Badges + Player Helpers) */
(function () {
  "use strict";
  const KEY = "us-mobile-theme";
  const THEMES = [
    { id: "emerald", color: "#102c24", en: "Royal Emerald", ar: "الزمردي الملكي" },
    { id: "obsidian", color: "#080a0d", en: "Obsidian Noir", ar: "الأسود الفاخر" },
    { id: "sapphire", color: "#091324", en: "Royal Sapphire", ar: "الأزرق الياقوتي" }
  ];

  const isAr = () => !!(window.USLang && window.USLang.ar) || document.documentElement.lang === "ar";

  function getSaved() {
    try {
      const v = localStorage.getItem(KEY);
      if (THEMES.some((t) => t.id === v)) return v;
    } catch (_) {}
    return "emerald";
  }

  let toastTimer = 0;
  function showToast(msg) {
    let el = document.querySelector(".us-mob-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "us-mob-toast";
      document.body.appendChild(el);
    }
    el.textContent = msg;
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("on"), 1600);
  }
  window.usMobToast = showToast;

  function applyTheme(id, notify) {
    const info = THEMES.find((t) => t.id === id) || THEMES[0];
    document.documentElement.setAttribute("data-us-theme", info.id);
    try { localStorage.setItem(KEY, info.id); } catch (_) {}
    let meta = document.querySelector('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "theme-color";
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", info.color);
    if (notify) showToast(isAr() ? ("الثيم: " + info.ar) : ("Theme: " + info.en));
  }

  function cycleTheme() {
    const cur = document.documentElement.getAttribute("data-us-theme") || "emerald";
    const idx = THEMES.findIndex((t) => t.id === cur);
    applyTheme(THEMES[(idx + 1) % THEMES.length].id, true);
  }

  function mountThemeBtn() {
    if (!document.body || !document.body.classList.contains("ph")) return;
    const top = document.querySelector(".dk-top");
    if (!top || top.querySelector(".us-mob-theme-btn")) return;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "us-mob-theme-btn";
    btn.setAttribute("aria-label", "Switch theme");
    btn.title = "Switch theme";
    btn.innerHTML = '<span class="us-mob-dot" aria-hidden="true"></span>';
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      cycleTheme();
    });
    const src = top.querySelector("#dkSource");
    if (src && src.parentNode === top) top.insertBefore(btn, src);
    else top.appendChild(btn);
  }

  /* === PC-Style Poster Badges (Year / ★ Rating / Quality / Seasons) === */
  const QUALITY_RE = /\b(8K|4K|UHD|2160P|FHD|1080P|HEVC|H\.?265|HDR10?\+?|DV)\b/i;
  const YEAR_RE = /(?:^|[\s(\[|._-])((?:19|20)\d{2})(?:[\s)\]|._-]|$)/;
  const PREFIX_RE = /^(?:[\[(|]?\s*(?:AR|EN|FR|DE|TR|ES|IT|MULTI|SUB|DUB|4K|UHD|FHD|HD|SD|HEVC|NF|OSN|SH|AMZ|DSNP|HBO|APL|TOP)\s*[\])|]?\s*[-|:•]+\s*)+/i;

  function normQuality(q) {
    const u = q.toUpperCase().replace(/\./g, "");
    if (u === "2160P" || u === "UHD") return "4K";
    if (u === "1080P") return "FHD";
    if (u === "H265") return "HEVC";
    return u;
  }

  function addPill(frame, cls, html) {
    const s = document.createElement("span");
    s.className = "usm-pill " + cls;
    s.innerHTML = html;
    frame.appendChild(s);
  }

  function decorateCard(card) {
    if (card.dataset.usmDone === "1") return;
    const frame = card.querySelector(".poster-frame");
    if (!frame) return;
    card.dataset.usmDone = "1";

    const raw = card.dataset.providerTitle || "";
    const titleEl = card.querySelector(".item-title");
    const origTitle = titleEl ? titleEl.textContent.trim() : "";

    // Extract Year from facts or title
    let year = "";
    const factEls = card.querySelectorAll(".poster-fact");
    let rating = "";
    let extraMeta = "";
    factEls.forEach((f) => {
      const txt = f.textContent.trim();
      if (!txt) return;
      if (f.classList.contains("rating") || /★/.test(txt)) {
        const m = txt.match(/(\d+(?:\.\d+)?)/);
        if (m && parseFloat(m[1]) > 0) rating = parseFloat(m[1]).toFixed(1);
      } else if (/^(19|20)\d{2}$/.test(txt)) {
        year = txt;
      } else if (/season|موسم|ep|حلقة|\d+\s*(m|min|د)/i.test(txt)) {
        if (!extraMeta) extraMeta = txt;
      }
    });

    if (!year) {
      const ym = (origTitle + " " + raw).match(YEAR_RE);
      if (ym) year = ym[1];
    }

    // Extract Quality (4K / FHD / HDR / HEVC)
    let qual = "";
    const qm = (raw + " " + origTitle).match(QUALITY_RE);
    if (qm) qual = normQuality(qm[1]);

    // Clean noisy prefixes & trailing (Year) from display title
    if (titleEl && origTitle) {
      let clean = origTitle.replace(PREFIX_RE, "").replace(/\s*[\[(]\s*(?:19|20)\d{2}\s*[\])]\s*$/, "").trim();
      if (clean.length >= 2) titleEl.textContent = clean;
    }

    if (year) addPill(frame, "usm-pill-year", year);
    if (rating) addPill(frame, "usm-pill-rating", '<span class="usm-star">★</span>' + rating);
    if (qual) addPill(frame, "usm-pill-qual", qual);
    else if (extraMeta) addPill(frame, "usm-pill-meta", extraMeta);
  }

  let badgeRaf = 0;
  function scanPosters() {
    if (!document.body || !document.body.classList.contains("ph")) return;
    const cards = document.querySelectorAll(".poster-card:not([data-usm-done='1'])");
    for (let i = 0; i < cards.length; i++) decorateCard(cards[i]);
  }
  function scheduleScan() {
    if (badgeRaf) return;
    badgeRaf = requestAnimationFrame(() => {
      badgeRaf = 0;
      scanPosters();
    });
  }

  // Apply theme immediately to prevent flash
  applyTheme(getSaved(), false);

  function init() {
    mountThemeBtn();
    scanPosters();
    const obs = new MutationObserver(() => {
      mountThemeBtn();
      scheduleScan();
    });
    if (document.body) {
      obs.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
