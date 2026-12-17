/* UltraStalker Mobile — Royal Cinema Flagship v3 */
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

  /* === Live-Synced PC-Style Poster Badges (Zero Duplicates Below Title) === */
  const QUALITY_RE = /\b(8K|4K|UHD|2160P|FHD|1080P|HEVC|H\.?265|HDR10?\+?|DV)\b/i;
  const YEAR_RE = /(?:^|[\s(\[|._-])((?:19|20)\d{2})(?:[\s)\]|._-]|$)/;
  const PREFIX_RE = /^(?:[\[(|]?\s*(?:AR|EN|FR|DE|TR|ES|IT|MULTI|SUB|DUB|4K|UHD|FHD|HD|SD|HEVC|NF|OSN|SH|AMZ|DSNP|HBO|APL|TOP)\s*[\])|]?\s*[-|:•]+\s*)+/i;
  const LAYERS_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9 4.8-9 4.8-9-4.8z"/><path d="M3.5 12.6L12 17.2l8.5-4.6"/><path d="M3.5 16.6L12 21.2l8.5-4.6"/></svg>';

  function normQuality(q) {
    const u = q.toUpperCase().replace(/\./g, "");
    if (u === "2160P" || u === "UHD") return "4K";
    if (u === "1080P") return "FHD";
    if (u === "H265") return "HEVC";
    return u;
  }

  function cleanDisplayTitle(t) {
    let s = String(t || "").trim();
    if (!s) return s;
    s = s.replace(PREFIX_RE, "");
    s = s.replace(/\s*[\[(]\s*(?:19|20)\d{2}\s*[\])]\s*/g, " ");
    s = s.replace(/\s{2,}/g, " ").replace(/^[\s\-|:•]+|[\s\-|:•]+$/g, "").trim();
    return s.length >= 2 ? s : t;
  }

  function syncCardBadges(card) {
    const frame = card.querySelector(".poster-frame");
    if (!frame) return;

    const raw = card.dataset.providerTitle || "";
    const titleEl = card.querySelector(".item-title");
    if (titleEl && !card.dataset.usmTitleCleaned) {
      card.dataset.usmTitleCleaned = "1";
      const orig = titleEl.textContent.trim();
      card.dataset.usmOrigTitle = orig;
      titleEl.textContent = cleanDisplayTitle(orig);
    }
    const origTitle = card.dataset.usmOrigTitle || (titleEl ? titleEl.textContent.trim() : "");

    let year = "";
    let rating = "";
    let seasons = "";
    let age = "";
    const factEls = card.querySelectorAll(".poster-fact");
    let sigParts = [];

    factEls.forEach((f) => {
      const txt = f.textContent.trim();
      if (!txt) return;
      sigParts.push(txt);
      if (f.classList.contains("rating") || /★/.test(txt)) {
        const m = txt.match(/(\d+(?:\.\d+)?)/);
        if (m && parseFloat(m[1]) > 0) rating = parseFloat(m[1]).toFixed(1);
      } else if (/^(19|20)\d{2}$/.test(txt)) {
        year = txt;
      } else if (/^\d+\+$|^(PG-?13|TV-MA|TV-14|TV-PG|R|G|NC-17)$/i.test(txt)) {
        age = txt;
      } else if (/\d+\s*(?:season|موسم|مواسم|ep|حلقة|h|m|min|د)/i.test(txt)) {
        seasons = txt;
      }
    });

    if (!year) {
      const ym = (origTitle + " " + raw).match(YEAR_RE);
      if (ym) year = ym[1];
    }

    let qual = "";
    const qm = (raw + " " + origTitle).match(QUALITY_RE);
    if (qm) qual = normQuality(qm[1]);

    const sig = [year, rating, seasons, age, qual].join("|");
    if (card.dataset.usmSig === sig) return;
    card.dataset.usmSig = sig;

    // Remove previous overlay pills before re-rendering cleanly
    frame.querySelectorAll(".usm-pill, .usm-pill-br").forEach((n) => n.remove());

    if (year) {
      const yEl = document.createElement("span");
      yEl.className = "usm-pill usm-pill-year";
      yEl.textContent = year;
      frame.appendChild(yEl);
    }

    if (seasons) {
      const bl = document.createElement("span");
      bl.className = "usm-pill usm-pill-bl";
      bl.innerHTML = LAYERS_SVG + "<span>" + seasons + "</span>";
      frame.appendChild(bl);
    } else if (qual) {
      const bl = document.createElement("span");
      bl.className = "usm-pill usm-pill-bl is-qual";
      bl.textContent = qual;
      frame.appendChild(bl);
    }

    if (rating || age) {
      const br = document.createElement("span");
      br.className = "usm-pill-br";
      if (rating) {
        const rEl = document.createElement("span");
        rEl.className = "usm-pill usm-pill-rating";
        rEl.innerHTML = '<span class="usm-star">★</span>' + rating;
        br.appendChild(rEl);
      }
      if (age) {
        const aEl = document.createElement("span");
        aEl.className = "usm-pill usm-pill-age";
        aEl.textContent = age;
        br.appendChild(aEl);
      }
      frame.appendChild(br);
    }
  }

  let badgeRaf = 0;
  function scanPosters() {
    if (!document.body || !document.body.classList.contains("ph")) return;
    const cards = document.querySelectorAll(".poster-card");
    for (let i = 0; i < cards.length; i++) syncCardBadges(cards[i]);
  }
  function scheduleScan() {
    if (badgeRaf) return;
    badgeRaf = requestAnimationFrame(() => {
      badgeRaf = 0;
      scanPosters();
    });
  }

  // Apply theme immediately to prevent dark flash
  applyTheme(getSaved(), false);

  function init() {
    mountThemeBtn();
    scanPosters();
    const obs = new MutationObserver(() => {
      mountThemeBtn();
      scheduleScan();
    });
    if (document.body) {
      obs.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ["class"] });
    }
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
