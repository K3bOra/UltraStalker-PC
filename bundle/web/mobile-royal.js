/* UltraStalker Mobile — Royal Theme Switcher (Emerald / Obsidian / Sapphire) */
(function () {
  "use strict";
  const KEY = "us-mobile-theme";
  const THEMES = [
    { id: "emerald", color: "#102c24", en: "Royal Emerald", ar: "الزمردي الملكي" },
    { id: "obsidian", color: "#080a0d", en: "Obsidian Noir", ar: "الأسود الفاخر" },
    { id: "sapphire", color: "#091324", en: "Royal Sapphire", ar: "الأزرق الياقوتي" }
  ];

  function getSaved() {
    try {
      const v = localStorage.getItem(KEY);
      if (THEMES.some((t) => t.id === v)) return v;
    } catch (_) {}
    return "emerald";
  }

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
    if (notify) showToast(info);
  }

  let toastTimer = 0;
  function showToast(info) {
    let el = document.querySelector(".us-mob-toast");
    if (!el) {
      el = document.createElement("div");
      el.className = "us-mob-toast";
      document.body.appendChild(el);
    }
    const isAr = !!(window.USLang && window.USLang.ar) || document.documentElement.lang === "ar";
    el.textContent = isAr ? ("الثيم: " + info.ar) : ("Theme: " + info.en);
    el.classList.add("on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("on"), 1500);
  }

  function cycleTheme() {
    const cur = document.documentElement.getAttribute("data-us-theme") || "emerald";
    const idx = THEMES.findIndex((t) => t.id === cur);
    const next = THEMES[(idx + 1) % THEMES.length];
    applyTheme(next.id, true);
  }

  function mountButton() {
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
    const lang = top.querySelector(".dk-lang");
    if (lang && lang.parentNode === top) top.insertBefore(btn, lang);
    else top.appendChild(btn);
  }

  // Apply immediately to avoid dark flash
  applyTheme(getSaved(), false);

  function init() {
    mountButton();
    const obs = new MutationObserver(() => {
      if (document.querySelector(".dk-top .us-mob-theme-btn")) {
        obs.disconnect();
        return;
      }
      mountButton();
    });
    if (document.body) obs.observe(document.body, { childList: true, attributes: true, attributeFilter: ["class"] });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
