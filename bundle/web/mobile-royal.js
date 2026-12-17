/* UltraStalker Mobile — Royal Cinema ULTRA-PREMIUM v5 */
(function () {
  "use strict";
  const KEY = "us-desk-theme";
  const THEMES = [
    { id: "emerald", color: "#102c24", en: "Royal Emerald", ar: "الزمردي الملكي" },
    { id: "obsidian", color: "#080a0d", en: "Obsidian Noir", ar: "الأسود الفاخر" },
    { id: "sapphire", color: "#091324", en: "Royal Sapphire", ar: "الأزرق الياقوتي" }
  ];

  // Hydrate restored API keys (OpenSubtitles, SubDL, TMDB, etc.) into window.usWebKeys on boot
  try {
    const savedKeys = JSON.parse(localStorage.getItem("us_api_keys") || "{}");
    if (savedKeys && typeof savedKeys === "object") window.usWebKeys = savedKeys;
  } catch (_) {}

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
    document.documentElement.setAttribute("data-us-theme", info.id); document.documentElement.dataset.usTheme = info.id;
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

  function upgradeTopBar() {
    if (!document.body || !document.body.classList.contains("ph")) return;
    const top = document.querySelector(".dk-top");
    if (!top) return;

    // Swap top-left icon to our new Royal Emerald + Gold Eagle icon
    const brandImg = top.querySelector("img");
    if (brandImg && !brandImg.dataset.usmEmerald) {
      brandImg.dataset.usmEmerald = "1";
      brandImg.src = "icons/emerald-192.png";
    }

    if (!top.querySelector(".us-mob-theme-btn")) {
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
  }

  /* === Auto-Hide Top Bar on Scroll Down (Full-Screen Cinema Browsing) === */
  let lastY = 0;
  let scrollTick = false;
  function onScroll() {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(() => {
      scrollTick = false;
      if (!document.body || !document.body.classList.contains("ph")) return;
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      if (y <= 32) {
        document.body.classList.remove("usm-scrolled-down");
      } else if (y > lastY + 8 && y > 64) {
        document.body.classList.add("usm-scrolled-down");
      } else if (y < lastY - 8) {
        document.body.classList.remove("usm-scrolled-down");
      }
      lastY = y;
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });

  /* === Exact PC Title Cleaner + 4-Corner Frosted Capsules === */
  const QUALITY_RE = /\b(8K|4K|UHD|2160P|FHD|1080P|HEVC|H\.?265|HDR10?\+?|DV)\b/i;
  const YEAR_RE = /(?:^|[\s(\[|._-])((?:19|20)\d{2})(?:[\s)\]|._-]|$)/;
  const TRAIL_LANG_RE = /\s+(?:DE|AR|EN|TR|FR|ES|IT|NL|PL|RU|PT|BR|UK|US|GER|DEU|ARA|ENG|TUR|MULTI|SUBS?|DUBS?)$/i;
  const LAYERS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9 4.8-9 4.8-9-4.8z"/><path d="M3.5 12.6L12 17.2l8.5-4.6"/><path d="M3.5 16.6L12 21.2l8.5-4.6"/></svg>';

  function normQuality(q) {
    const u = q.toUpperCase().replace(/\./g, "");
    if (u === "2160P" || u === "UHD") return "4K";
    if (u === "1080P") return "FHD";
    if (u === "H265") return "HEVC";
    return u;
  }

  function stripJunkTitle(s) {
    return String(s || "")
      .replace(/[\u2705\u2714\u2B50\u{1F300}-\u{1FAFF}\uFE0F]/gu, " ")
      .replace(/\b\d{1,2}[.\/-]\d{1,2}[.\/-](?:19|20)\d{2}\b/g, " ")
      .replace(/\b(?:19|20)\d{2}[.\/-]\d{1,2}[.\/-]\d{1,2}\b/g, " ")
      .replace(/\s+/g, " ")
      .replace(/[\s\-|:•]+$/, "")
      .trim();
  }

  function cleanTitle(raw) {
    let s = String(raw || "").trim();
    if (!s) return s;
    const tc = window.usTitleClean;
    if (tc && typeof tc.displayTitle === "function") s = tc.displayTitle(s) || s;
    const stripped = stripJunkTitle(s.replace(TRAIL_LANG_RE, "").trim());
    if (stripped.length >= 2) s = stripped;
    return s;
  }

  function syncCardBadges(card) {
    if (!card) return;
    // Let pc/cards.js own the 4-corner .usc-cap capsules (Year/Quality, Rating, lazy Seasons/Runtime, Age)
    card.querySelectorAll(".usm-pill").forEach((n) => n.remove());
    const titleEl = card.querySelector(".item-title");
    if (titleEl && !card.dataset.usmTitleCleaned) {
      card.dataset.usmTitleCleaned = "1";
      const orig = titleEl.textContent.trim();
      card.dataset.usmOrigTitle = orig;
      const cleaned = cleanTitle(orig);
      if (cleaned && cleaned !== orig) titleEl.textContent = cleaned;
    }
    // Move Favorite star button out of poster corner into title row with a crisp golden SVG star
    const copy = card.querySelector(".poster-copy");
    const fav = card.querySelector(".poster-frame .favorite-action, .item-actions .favorite-action, .poster-copy .favorite-action");
    if (copy && fav) {
      fav.classList.add("usm-fav-circle");
      if (fav.parentNode !== copy) copy.appendChild(fav);
      if (!fav.querySelector("svg.usm-star-svg")) {
        const starSvg = '<svg class="usm-star-svg" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.75 5.7 6.25.85-4.55 4.35 1.12 6.2L12 16.9l-5.57 3 1.12-6.2L3 9.35l6.25-.85z"/></svg>';
        fav.innerHTML = starSvg;
      }
    }
  }

  function cleanDetailHeadings() {
    document.querySelectorAll("#movieStage .series-cinematic h1, #seasonsStage .series-cinematic h1").forEach((h) => {
      const cur = h.textContent.trim();
      if (!cur || h.dataset.usmLast === cur) return;
      const cleaned = cleanTitle(cur);
      h.dataset.usmLast = cleaned;
      if (cleaned && cleaned !== cur) h.textContent = cleaned;
    });
  }

  let badgeRaf = 0;
  function scanUI() {
    if (!document.body || !document.body.classList.contains("ph")) return;
    const cards = document.querySelectorAll(".poster-card");
    for (let i = 0; i < cards.length; i++) syncCardBadges(cards[i]);
    cleanDetailHeadings();
  }
  function scheduleScan() {
    if (badgeRaf) return;
    badgeRaf = requestAnimationFrame(() => {
      badgeRaf = 0;
      scanUI();
    });
  }

  applyTheme(getSaved(), false);

  function init() {
    upgradeTopBar();
    scanUI();
    const obs = new MutationObserver(() => {
      upgradeTopBar();
      scheduleScan();
    });
    if (document.body) {
      obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class"] });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();

/* === v11 GUARANTEED-LAST @layer cinema STYLE INJECTOR === */
(function () {
  const CSS_V11 = `
/* ============================================================================
   ULTRASTALKER MOBILE v11 — @layer cinema MASTER OVERRIDE
   Placed inside @layer cinema (highest !important layer in CSS Cascade Level 5)
   so it GUARANTEES 100% cascade victory over pc-suite.css, windowsGlass, and desktop.css
   while leaving Windows PC (body.desk) 100% untouched.
   ============================================================================ */
@layer cinema {
  /* 1. TOP-LEFT APP ICON (.ph-brand): ZERO outer box/padding, BIG proud Eagle icon */
  html body.ph .dk-top .ph-brand,
  html.us-app body.ph .dk-top .ph-brand {
    width: 48px !important;
    height: 48px !important;
    min-width: 48px !important;
    min-height: 48px !important;
    padding: 0 !important;
    margin: 0 !important;
    border: 0 !important;
    outline: 0 !important;
    background: transparent !important;
    background-image: none !important;
    box-shadow: none !important;
    border-radius: 0 !important;
    overflow: visible !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
  }
  html body.ph .dk-top .ph-brand img,
  html.us-app body.ph .dk-top .ph-brand img {
    width: 48px !important;
    height: 48px !important;
    min-width: 48px !important;
    min-height: 48px !important;
    max-width: none !important;
    max-height: none !important;
    padding: 0 !important;
    border: 0 !important;
    border-radius: 13px !important;
    object-fit: cover !important;
    display: block !important;
    filter: drop-shadow(0 4px 10px rgba(0, 0, 0, 0.45)) !important;
  }

  /* 2. WELCOME "ADD CONNECTION" (+) GOLD MEDALLION MATCHING MANAGE SERVERS & BACKUP */
  html body.ph .dk-hero-tools a span,
  html body.ph .dk-hero-tools a:first-child span,
  html body.ph .dk-hero-tools button span,
  html.us-app body.ph .dk-hero-tools a span,
  html.us-app body.ph .dk-hero-tools a:first-child span,
  html.us-app body.ph .dk-hero-tools button span {
    background: #e6c67c linear-gradient(135deg, #f6e1ae 0%, #d8ae5e 100%) !important;
    background-image: linear-gradient(135deg, #f6e1ae 0%, #d8ae5e 100%) !important;
    color: #161108 !important;
    -webkit-text-fill-color: #161108 !important;
    border: 1px solid rgba(255, 248, 224, 0.55) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 6px 14px -4px rgba(212, 168, 87, 0.45) !important;
  }
  html body.ph .dk-hero-tools a span svg,
  html body.ph .dk-hero-tools a:first-child span svg,
  html.us-app body.ph .dk-hero-tools a:first-child span svg {
    color: #161108 !important;
    stroke: #161108 !important;
  }

  /* 3. SEASON CARD SKYSCRAPER FIX: COMPACT 2:3 CINEMA POSTER CARDS IN HORIZONTAL ROW */
  html.us-app body.ph #seasonsStage #seriesSeasonStack,
  html body.ph #seasonsStage #seriesSeasonStack {
    display: flex !important;
    flex-direction: row !important;
    flex-wrap: nowrap !important;
    align-items: flex-start !important;
    justify-content: flex-start !important;
    gap: 12px !important;
    width: 100% !important;
    overflow-x: auto !important;
    overflow-y: hidden !important;
    padding: 6px 2px 12px !important;
    -webkit-overflow-scrolling: touch !important;
    grid-template-columns: none !important;
  }
  html.us-app body.ph #seasonsStage #seriesSeasonStack .series-season-btn.dk-season,
  html body.ph #seasonsStage #seriesSeasonStack .series-season-btn.dk-season {
    flex: 0 0 138px !important;
    width: 138px !important;
    min-width: 138px !important;
    max-width: 138px !important;
    height: auto !important;
    min-height: 0 !important;
    max-height: 276px !important;
    align-self: flex-start !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: stretch !important;
    padding: 0 0 10px !important;
    border-radius: 16px !important;
    overflow: hidden !important;
    background: rgba(255, 255, 255, 0.10) !important;
    background-image: none !important;
    border: 1px solid rgba(255, 255, 255, 0.20) !important;
    backdrop-filter: blur(18px) saturate(145%) !important;
    -webkit-backdrop-filter: blur(18px) saturate(145%) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18), 0 10px 24px -10px rgba(0, 0, 0, 0.55) !important;
  }
  html.us-app body.ph #seasonsStage #seriesSeasonStack .series-season-btn.dk-season.season-selected,
  html body.ph #seasonsStage #seriesSeasonStack .series-season-btn.dk-season.season-selected {
    border-color: rgba(245, 220, 165, 0.80) !important;
    box-shadow: 0 0 0 1px rgba(245, 220, 165, 0.45), 0 12px 26px -10px rgba(212, 168, 87, 0.40) !important;
  }
  html.us-app body.ph #seasonsStage #seriesSeasonStack .dk-season-art,
  html body.ph #seasonsStage #seriesSeasonStack .dk-season-art {
    position: relative !important;
    display: block !important;
    width: 138px !important;
    height: 204px !important;
    min-height: 204px !important;
    max-height: 204px !important;
    flex: 0 0 204px !important;
    aspect-ratio: 2 / 3 !important;
    overflow: hidden !important;
    margin: 0 0 8px 0 !important;
    border-radius: 15px 15px 10px 10px !important;
    background: #10201a !important;
  }
  html.us-app body.ph #seasonsStage #seriesSeasonStack .dk-season-image,
  html body.ph #seasonsStage #seriesSeasonStack .dk-season-image {
    position: absolute !important;
    inset: 0 !important;
    width: 100% !important;
    height: 100% !important;
    object-fit: cover !important;
    object-position: center top !important;
    display: block !important;
  }
  html.us-app body.ph #seasonsStage #seriesSeasonStack .dk-season strong,
  html body.ph #seasonsStage #seriesSeasonStack .dk-season strong {
    padding: 0 10px !important;
    font-size: 14px !important;
    font-weight: 800 !important;
    color: #fffaf0 !important;
    -webkit-text-fill-color: #fffaf0 !important;
    text-align: start !important;
  }
  html.us-app body.ph #seasonsStage #seriesSeasonStack .dk-season.season-selected strong,
  html body.ph #seasonsStage #seriesSeasonStack .dk-season.season-selected strong {
    color: #f3dcab !important;
    -webkit-text-fill-color: #f3dcab !important;
  }
  html.us-app body.ph #seasonsStage #seriesSeasonStack .dk-season small,
  html body.ph #seasonsStage #seriesSeasonStack .dk-season small {
    padding: 2px 10px 0 !important;
    font-size: 11px !important;
    color: rgba(244, 240, 232, 0.78) !important;
    -webkit-text-fill-color: rgba(244, 240, 232, 0.78) !important;
    text-align: start !important;
  }

  /* 4. EPISODES GRID: UNIFORM 100% FULL-WIDTH 16:9 CINEMA CARDS (Fixes shrunk Ep 04/05/06!) */
  html.us-app body.ph #seasonsStage #seriesOverview.episodes-mode .inline-episodes-grid,
  html body.ph #seasonsStage #seriesOverview.episodes-mode .inline-episodes-grid {
    display: grid !important;
    grid-template-columns: minmax(0, 1fr) !important;
    gap: 14px !important;
    width: 100% !important;
    justify-items: stretch !important;
    align-items: stretch !important;
  }
  html.us-app body.ph #seasonsStage #seriesOverview.episodes-mode .inline-episode,
  html body.ph #seasonsStage #seriesOverview.episodes-mode .inline-episode {
    width: 100% !important;
    min-width: 100% !important;
    max-width: 100% !important;
    justify-self: stretch !important;
    align-self: stretch !important;
    box-sizing: border-box !important;
    aspect-ratio: 16 / 9 !important;
    height: auto !important;
    min-height: 176px !important;
    display: flex !important;
    flex-direction: column !important;
    justify-content: flex-end !important;
    align-items: flex-start !important;
    border-radius: 18px !important;
    overflow: hidden !important;
  }

  /* 5. ALL CAPSULES & ACTION PILLS UNIFIED TO EXACT TMDB 8.7 FROSTED GLASS LUXURY */
  html.us-app body.ph .series-cinematic :is(
    .series-kicker,
    .series-chip:not(.dk-year):not(.dk-gold),
    .favorite-action,
    .us-trailer,
    .usi-btn,
    .usi-info,
    .detail-back
  ),
  html body.ph .series-cinematic :is(
    .series-kicker,
    .series-chip:not(.dk-year):not(.dk-gold),
    .favorite-action,
    .us-trailer,
    .usi-btn,
    .usi-info,
    .detail-back
  ) {
    background: rgba(255, 255, 255, 0.11) !important;
    background-color: rgba(255, 255, 255, 0.11) !important;
    background-image: none !important;
    border: 1px solid rgba(255, 255, 255, 0.22) !important;
    color: #ffffff !important;
    -webkit-text-fill-color: #ffffff !important;
    backdrop-filter: blur(18px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(18px) saturate(150%) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.20), 0 6px 16px -8px rgba(0, 0, 0, 0.45) !important;
  }

  /* Year Pill (2026) + View Episodes CTA: Gleaming Champagne Gold with Crisp Dark Ink */
  html.us-app body.ph .series-cinematic .series-chip.dk-year,
  html body.ph .series-cinematic .series-chip.dk-year,
  html.us-app body.ph .series-cinematic .series-view-episodes,
  html body.ph .series-cinematic .series-view-episodes {
    background: #e6c67c linear-gradient(135deg, #f6e1ae 0%, #d8ae5e 100%) !important;
    background-color: #e6c67c !important;
    background-image: linear-gradient(135deg, #f6e1ae 0%, #d8ae5e 100%) !important;
    border: 1px solid rgba(255, 248, 224, 0.58) !important;
    color: #161108 !important;
    -webkit-text-fill-color: #161108 !important;
    font-weight: 800 !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.58), 0 6px 16px -6px rgba(212, 168, 87, 0.45) !important;
  }

  /* Gold Rating Chip (when TMDB/IMDb badge isn't shown) */
  html.us-app body.ph .series-cinematic .series-chip.dk-gold,
  html body.ph .series-cinematic .series-chip.dk-gold {
    background: rgba(255, 255, 255, 0.11) !important;
    background-image: none !important;
    border: 1px solid rgba(240, 215, 154, 0.45) !important;
    color: #f6dc9b !important;
    -webkit-text-fill-color: #f6dc9b !important;
    backdrop-filter: blur(18px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(18px) saturate(150%) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18) !important;
  }

  /* Story Card & العربية / English Segmented Toggle: Exact TMDB 8.7 Frosted Glass + Gold Active */
  html.us-app body.ph .series-cinematic :is(#movieOverview, #seriesOverview:not(.episodes-mode), .us-story),
  html body.ph .series-cinematic :is(#movieOverview, #seriesOverview:not(.episodes-mode), .us-story) {
    background: rgba(255, 255, 255, 0.08) !important;
    background-image: none !important;
    border: 1px solid rgba(255, 255, 255, 0.18) !important;
    border-radius: 20px !important;
    backdrop-filter: blur(20px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(20px) saturate(150%) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.16), 0 12px 28px -12px rgba(0, 0, 0, 0.50) !important;
  }
  html.us-app body.ph .series-cinematic .us-story-head [role="group"],
  html body.ph .series-cinematic .us-story-head [role="group"] {
    display: inline-flex !important;
    align-items: center !important;
    gap: 3px !important;
    padding: 3px !important;
    border-radius: 999px !important;
    background: rgba(255, 255, 255, 0.11) !important;
    background-image: none !important;
    border: 1px solid rgba(255, 255, 255, 0.22) !important;
    backdrop-filter: blur(16px) saturate(150%) !important;
    -webkit-backdrop-filter: blur(16px) saturate(150%) !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.18) !important;
  }
  html.us-app body.ph .series-cinematic .us-story-head button,
  html body.ph .series-cinematic .us-story-head button {
    border: 0 !important;
    border-radius: 999px !important;
    padding: 5px 13px !important;
    min-height: 28px !important;
    font-size: 12.5px !important;
    font-weight: 700 !important;
    background: transparent !important;
    background-color: transparent !important;
    background-image: none !important;
    color: rgba(255, 255, 255, 0.88) !important;
    -webkit-text-fill-color: rgba(255, 255, 255, 0.88) !important;
    box-shadow: none !important;
  }
  html.us-app body.ph .series-cinematic .us-story-head button[aria-pressed="true"],
  html body.ph .series-cinematic .us-story-head button[aria-pressed="true"] {
    background: #e6c67c linear-gradient(135deg, #f6e1ae 0%, #d8ae5e 100%) !important;
    background-color: #e6c67c !important;
    background-image: linear-gradient(135deg, #f6e1ae 0%, #d8ae5e 100%) !important;
    color: #161108 !important;
    -webkit-text-fill-color: #161108 !important;
    font-weight: 800 !important;
    box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.55), 0 4px 12px -4px rgba(212, 168, 87, 0.55) !important;
  }

  /* 6. CAST GRID: PERFECT 3-COLUMN FULL-WIDTH SYMMETRY (Zero Empty Right Space!) */
  html.us-app body.ph .series-cinematic .dk-cast,
  html body.ph .series-cinematic .dk-cast {
    width: 100% !important;
    max-width: 100% !important;
    box-sizing: border-box !important;
  }
  html.us-app body.ph .series-cinematic .dk-cast-row,
  html body.ph .series-cinematic .dk-cast-row {
    display: grid !important;
    grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
    gap: 18px 8px !important;
    width: 100% !important;
    max-width: 100% !important;
    justify-items: center !important;
    align-items: start !important;
    overflow: visible !important;
    padding: 4px 0 !important;
  }
  html.us-app body.ph .series-cinematic .dk-cast-row .dk-person,
  html body.ph .series-cinematic .dk-cast-row .dk-person {
    width: 100% !important;
    min-width: 0 !important;
    max-width: none !important;
    flex: none !important;
    display: flex !important;
    flex-direction: column !important;
    align-items: center !important;
    text-align: center !important;
    padding: 2px !important;
    margin: 0 !important;
  }
  html.us-app body.ph .series-cinematic .dk-cast-row .dk-person .dk-face,
  html body.ph .series-cinematic .dk-cast-row .dk-person .dk-face {
    width: 78px !important;
    height: 78px !important;
    min-width: 78px !important;
    min-height: 78px !important;
    max-width: 78px !important;
    max-height: 78px !important;
    border-radius: 50% !important;
    overflow: hidden !important;
    margin: 0 auto 8px !important;
    border: 1.5px solid rgba(234, 207, 154, 0.42) !important;
    box-shadow: 0 8px 20px -8px rgba(0, 0, 0, 0.60) !important;
  }
  html.us-app body.ph .series-cinematic .dk-cast-row .dk-person .dk-face img,
  html body.ph .series-cinematic .dk-cast-row .dk-person .dk-face img {
    width: 100% !important;
    height: 100% !important;
    object-fit: cover !important;
    object-position: center top !important;
    display: block !important;
  }
  html.us-app body.ph .series-cinematic .dk-cast-row .dk-person b,
  html body.ph .series-cinematic .dk-cast-row .dk-person b {
    width: 100% !important;
    font-size: 12.5px !important;
    font-weight: 700 !important;
    line-height: 1.25 !important;
    text-align: center !important;
    white-space: normal !important;
    overflow-wrap: anywhere !important;
    color: #fffaf0 !important;
  }
  html.us-app body.ph .series-cinematic .dk-cast-row .dk-person small,
  html body.ph .series-cinematic .dk-cast-row .dk-person small {
    width: 100% !important;
    font-size: 11px !important;
    line-height: 1.2 !important;
    text-align: center !important;
    color: rgba(244, 240, 232, 0.72) !important;
  }
}
`;
  function ensureLastV11() {
    const head = document.head || document.documentElement;
    if (!head) return;
    let el = document.getElementById("usMobFinalV11");
    if (!el) {
      el = document.createElement("style");
      el.id = "usMobFinalV11";
      el.textContent = CSS_V11;
    }
    if (head.lastElementChild !== el) head.appendChild(el);
  }
  ensureLastV11();
  document.addEventListener("DOMContentLoaded", ensureLastV11);
  window.addEventListener("load", ensureLastV11);
  setTimeout(ensureLastV11, 400);
})();
