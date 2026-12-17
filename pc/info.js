/* Ultra Stalker for Windows — the Information card (Premium v2.9).

   Like the receiver's YELLOW key: a card over the details page (Classic)
   with the title's logo, a real tagline, rating capsules (IMDb · TMDB · age rating),
   quality and genres, a glass facts box (director, writers, release, running time,
   country, language, studio …), the full story and the cast in round portraits,
   lit by the backdrop and harmonized with the active desktop theme. */
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("us-app")) return;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const isAr = () => !!(window.USLang && window.USLang.ar);
  const L = (en, ar) => (isAr() ? ar : en);
  const parse = (t) => (window.usCards && window.usCards.parse ? window.usCards.parse(t) : { title: String(t || ""), quality: [], lang: [] });
  const IC = {
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/></svg>',
    x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>',
  };
  const CACHE = new Map();
  function load(item) {
    if (!CACHE.has(item)) CACHE.set(item, fetch("api/browse/info?item=" + encodeURIComponent(item), { cache: "no-store" }).then((r) => r.json()).then((j) => {
      if (!j || j.ok === false) throw new Error((j && j.error) || "unavailable");
      return j;
    }).catch((e) => {
      CACHE.delete(item);
      throw e;
    }));
    return CACHE.get(item);
  }
  const hrs = (m) => (m >= 60 ? Math.floor(m / 60) + L("h ", "س ") + (m % 60 ? (m % 60) + L("m", "د") : "") : m + L(" min", " دقيقة")).trim();
  const date = (d) => {
    const x = d ? new Date(d + "T00:00:00") : null;
    return x && !isNaN(x) ? x.toLocaleDateString(isAr() ? "ar-EG-u-nu-latn" : "en-GB", { day: "numeric", month: "long", year: "numeric" }) : "";
  };
  const STATUS = { "Returning Series": ["Still running", "مستمر"], Ended: ["Ended", "انتهى"], Canceled: ["Cancelled", "ملغي"], Released: ["Released", "معروض"], "In Production": ["In production", "قيد التصوير"], "Post Production": ["Coming soon", "قريباً"] };

  let dlg = null;
  async function open(item, hint = {}) {
    if (!item) return;
    close();
    dlg = document.createElement("dialog");
    dlg.className = "usi";
    dlg.setAttribute("data-no-tr", "");
    dlg.dir = isAr() ? "rtl" : "ltr";
    dlg.innerHTML = `<div class="usi-in"><div class="usi-load"><i></i>${esc(L("Loading information…", "جاري تحميل المعلومات…"))}</div></div>`;
    dlg.addEventListener("close", () => dlg && dlg.remove());
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg || e.target.closest(".usi-x")) close();
    });
    document.body.appendChild(dlg);
    dlg.showModal();
    const mine = dlg;
    let j;
    try {
      j = await load(item);
    } catch (e) {
      if (mine !== dlg) return;
      dlg.querySelector(".usi-in").innerHTML = `<button type="button" class="usi-x" aria-label="${esc(L("Close", "إغلاق"))}">${IC.x}</button><div class="usi-load">${esc(L("Information is not available right now.", "المعلومات غير متاحة حالياً."))}</div>`;
      return;
    }
    if (mine !== dlg) return;
    paint(j, hint);
  }
  function paint(j, hint) {
    const p = parse(hint.raw_title || j.raw_title || j.title);
    const title = p.title || j.title;
    const tv = j.media === "series";
    const caps1 = [];
    if (j.imdb > 0) caps1.push(`<span class="usi-cap imdb"><b>IMDb</b>${esc(j.imdb.toFixed(1))}</span>`);
    if (j.tmdb > 0) caps1.push(`<span class="usi-cap tmdb"><b>TMDB</b>${esc(Number(j.tmdb).toFixed(1))}</span>`);
    if (j.age) caps1.push(`<span class="usi-cap age">${esc(j.age)}</span>`);
    const caps2 = [];
    p.quality.forEach((q) => caps2.push(`<span class="usi-cap gold">${esc(q)}</span>`));
    p.lang.forEach((q) => caps2.push(`<span class="usi-cap">${esc(q)}</span>`));
    (j.genres || []).slice(0, 4).forEach((g) => caps2.push(`<span class="usi-cap">${esc(g)}</span>`));
    const st = STATUS[j.status];
    const facts = [
      [tv ? L("Created by", "تأليف") : L("Director", "الإخراج"), (j.directors || []).join(", ")],
      [L("Writers", "الكتابة"), (j.writers || []).join(", ")],
      [tv ? L("First aired", "أول عرض") : L("Release", "تاريخ العرض"), date(j.release) || j.year],
      tv && j.last_air ? [L("Last aired", "آخر عرض"), date(j.last_air)] : null,
      tv ? [L("Seasons", "المواسم"), j.seasons ? j.seasons + (j.episodes ? " · " + j.episodes + " " + L("episodes", "حلقة") : "") : ""] : [L("Running time", "المدة"), j.runtime ? hrs(j.runtime) : ""],
      tv && j.runtime ? [L("Episode length", "مدة الحلقة"), hrs(j.runtime)] : null,
      [L("Status", "الحالة"), st ? L(st[0], st[1]) : j.status],
      [L("Country", "البلد"), (j.countries || []).join(", ")],
      [L("Language", "اللغة"), (j.languages || []).join(", ")],
      [tv ? L("Network", "الشبكة") : L("Studio", "الإنتاج"), (j.studios || []).join(", ")],
      [L("Budget", "الميزانية"), j.budget],
      [L("Box office", "الإيرادات"), j.revenue],
    ].filter((x) => x && x[1]);
    const cast = (j.cast || []).filter((c) => c.name).slice(0, 16);
    // Match the story language currently selected by the user on the Movie/Series detail page (العربية / English)
    const activeCopy = document.querySelector("#movieStage:not(.hidden) .us-story-copy, #seasonsStage:not(.hidden) #seriesStoryBox:not(.hidden) .us-story-copy, #seasonsStage:not(.hidden) #seriesOverview:not(.episodes-mode) .us-story-copy");
    const activeTagEl = document.querySelector("#movieStage:not(.hidden) #movieTagline:not(.hidden), #seasonsStage:not(.hidden) #seriesTagline:not(.hidden)");
    const tagText = (activeTagEl && activeTagEl.textContent.trim()) || j.tagline || "";
    const activeText = activeCopy ? (activeCopy.textContent || "").trim() : "";
    const usePageStory = activeText && !/^loading/i.test(activeText) && !/جاري التحميل/.test(activeText);
    const storyText = usePageStory ? activeText : (j.overview || "");
    const storyDir = usePageStory ? (activeCopy.getAttribute("dir") || (/[؀-ۿ]/.test(activeText) ? "rtl" : "ltr")) : (/[؀-ۿ]/.test(storyText) ? "rtl" : "auto");
    const bg = j.backdrop || j.poster || "";
    dlg.querySelectorAll(":scope > .usi-ambient, :scope > .usi-ambient-veil").forEach((n) => n.remove());
    if (bg) {
      const amb = document.createElement("div");
      amb.className = "usi-ambient";
      amb.style.backgroundImage = `url('${bg.replace(/'/g, "\\'")}')`;
      const veil = document.createElement("div");
      veil.className = "usi-ambient-veil";
      dlg.prepend(amb, veil);
    }
    dlg.querySelector(".usi-in").innerHTML =
      `<button type="button" class="usi-x" aria-label="${esc(L("Close", "إغلاق"))}">${IC.x}</button>` +
      `<div class="usi-hero">` +
        (bg ? `<div class="usi-hero-bg" style="background-image:url('${esc(bg)}')"></div>` : "") +
        `<div class="usi-hero-scrim"></div>` +
        `<div class="usi-hero-content">` +
          (j.logo ? `<img class="usi-logo" alt="${esc(title)}" src="${esc(j.logo)}">` : `<h2 dir="auto">${esc(title)}</h2>`) +
          (tagText ? `<p class="usi-tag" dir="auto">${esc(tagText)}</p>` : "") +
          `<div class="usi-hero-badges">` +
            (caps1.length ? `<div class="usi-caps">${caps1.join("")}</div>` : "") +
            (caps2.length ? `<div class="usi-caps">${caps2.join("")}</div>` : "") +
          `</div>` +
        `</div>` +
      `</div>` +
      `<div class="usi-body">` +
        (storyText ? `<p class="usi-story" dir="${esc(storyDir)}">${esc(storyText)}</p>` : "") +
        (facts.length ? `<div class="usi-facts-grid">${facts.map(([k, v]) => `<div class="usi-fact-cell"><dt>${esc(k)}</dt><dd><bdi>${esc(v)}</bdi></dd></div>`).join("")}</div>` : "") +
        (cast.length ? `<div class="usi-cast"><h3>${esc(L("Cast", "طاقم التمثيل"))}</h3><div class="usi-people">${cast.map((c) => `<div class="usi-p"><span>${c.photo ? `<img loading="lazy" alt="" src="${esc(c.photo)}">` : `<i>${esc(c.name.trim()[0] || "")}</i>`}</span><b dir="auto">${esc(c.name)}</b><small dir="auto">${esc(c.role || "")}</small></div>`).join("")}</div></div>` : "") +
      `</div>`;
    const logo = dlg.querySelector(".usi-logo");
    if (logo) logo.onerror = () => logo.replaceWith(Object.assign(document.createElement("h2"), { textContent: title, dir: "auto" }));
  }
  function close() {
    if (dlg) {
      const d = dlg;
      dlg = null;
      try {
        d.close();
      } catch (_) {}
      d.remove();
    }
  }

  /* the classic details page: an Info button next to the others */
  const seen = (id) => {
    const el = $(id);
    return !!el && !el.classList.contains("hidden") && el.getClientRects().length > 0;
  };
  function current() {
    /* eslint-disable no-undef */
    try {
      if (seen("movieStage") && typeof activeMovie !== "undefined" && activeMovie) return { item: activeMovie.id, row: activeMovie, box: $("movieHeroActions"), stage: $("movieStage") };
      if ((seen("seasonsStage") || seen("episodesStage")) && typeof activeSeries !== "undefined" && activeSeries) return { item: activeSeries.id, row: activeSeries, box: $("seriesHeroActions"), stage: $("seasonsStage") };
    } catch (_) {}
    /* eslint-enable no-undef */
    return null;
  }
  function paintHeroRatings(c) {
    if (!c || !c.item || !c.stage) return;
    const myItem = c.item;
    const meta = c.stage.querySelector(".series-meta");
    if (!meta) return;
    meta.querySelectorAll(".usi-hero-rate").forEach((el) => el.remove());
    load(myItem).then((j) => {
      const now = current();
      if (!now || now.item !== myItem || !now.stage) return;
      const m = now.stage.querySelector(".series-meta");
      if (!m) return;
      m.querySelectorAll(".usi-hero-rate").forEach((el) => el.remove());
      const badges = [];
      if (j && j.imdb > 0) {
        badges.push(`<button type="button" class="usi-cap imdb usi-hero-rate" title="IMDb"><b>IMDb</b><span>${esc(Number(j.imdb).toFixed(1))}</span></button>`);
      }
      if (j && j.tmdb > 0) {
        badges.push(`<button type="button" class="usi-cap tmdb usi-hero-rate" title="TMDB"><b>TMDB</b><span>${esc(Number(j.tmdb).toFixed(1))}</span></button>`);
      }
      if (!badges.length) return;
      // Hide ANY old plain single-star rating chip (even if re-rendered slightly later)
      const hideOldStars = (root) => {
        if (!root) return;
        root.querySelectorAll(".series-chip").forEach((chip) => {
          const txt = (chip.textContent || "").trim();
          if (chip.classList.contains("dk-gold") || /^★/.test(txt) || /★\s*\d/.test(txt)) {
            chip.setAttribute("data-us-old-rating", "1");
            chip.style.setProperty("display", "none", "important");
          }
        });
      };
      hideOldStars(m);
      setTimeout(() => hideOldStars(m), 250);
      setTimeout(() => hideOldStars(m), 900);
      const wrap = document.createElement("span");
      wrap.className = "usi-hero-rates usi-hero-rate";
      wrap.innerHTML = badges.join("");
      wrap.onclick = () => {
        const cur = current();
        if (cur) open(cur.item, cur.row);
      };
      const yearChip = m.querySelector(".dk-year");
      if (yearChip) yearChip.after(wrap);
      else m.prepend(wrap);
    }).catch(() => {});
  }
  function button() {
    const c = current();
    if (!c || !c.box) return;
    const host = c.box.querySelector(".trailer-actions") || c.box;
    let b = host.querySelector(".usi-btn");
    if (!b) {
      b = document.createElement("button");
      b.type = "button";
      b.className = "favorite-action usi-btn";
      b.innerHTML = IC.info + "<span>" + esc(L("Info", "معلومات")) + "</span>";
      b.title = L("Information (I)", "معلومات (I)");
      host.appendChild(b);
    }
    b.onclick = () => {
      const now = current();
      if (now) open(now.item, now.row);
    };
    paintHeroRatings(c);
  }
  document.addEventListener("us-details", () => {
    setTimeout(button, 60);
    setTimeout(button, 360);
    setTimeout(button, 1100);
  });
  ["movieHeroActions", "seriesHeroActions"].forEach((id) => {
    const el = $(id);
    if (!el) return;
    let t = 0;
    new MutationObserver(() => {
      if (el.querySelector(".usi-btn")) return;
      clearTimeout(t);
      t = setTimeout(button, 80);
    }).observe(el, { childList: true, subtree: true });
  });
  document.addEventListener("keydown", (e) => {
    if ((e.key !== "i" && e.key !== "I") || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.target.closest && e.target.closest("input,textarea,[contenteditable]")) return;
    if (dlg) return close();
    const p = document.querySelector(".usp");
    if (p && p.getClientRects().length && getComputedStyle(p).display !== "none") return;
    const c = current();
    if (c) {
      e.preventDefault();
      open(c.item, c.row);
    }
  });

  const css = document.createElement("style");
  css.textContent = `
@keyframes usiIn{from{opacity:0;transform:scale(.96) translateY(8px)}to{opacity:1;transform:none}}
dialog.usi{position:fixed;inset:0;margin:auto;width:min(1180px,92vw);max-height:88vh;padding:0;border:0;border-radius:26px;background:var(--us-dialog-bg,#0d2a22);color:var(--us-ink,#f4ecdb);overflow:hidden;box-shadow:0 60px 140px -40px #000,0 0 0 1px var(--us-rim-gold,rgba(240,207,122,.28));font-family:"US Cairo","US Poppins",system-ui,"Segoe UI",sans-serif;animation:usiIn .22s cubic-bezier(.22,1,.36,1) both}
dialog.usi::backdrop{background:rgba(3,8,7,.74);backdrop-filter:blur(10px)}
.usi-in{position:relative;max-height:88vh;overflow:auto;scrollbar-width:thin;scrollbar-color:var(--us-gold-1,#c99b30) transparent}
.usi-bg{position:absolute;inset:0;background:center 22%/cover no-repeat;opacity:.32;pointer-events:none}
.usi-bg::after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,var(--us-dialog-bg,#0d2a22) 8%,color-mix(in srgb,var(--us-dialog-bg,#0d2a22) 62%,transparent) 55%,color-mix(in srgb,var(--us-dialog-bg,#0d2a22) 22%,transparent)),linear-gradient(0deg,var(--us-dialog-bg,#0d2a22),transparent 62%)}
.usi-load{position:relative;display:flex;align-items:center;justify-content:center;gap:12px;min-height:240px;font-size:15px;color:var(--us-mute,#cbbfa6)}
.usi-load i{width:22px;height:22px;border-radius:50%;border:2.5px solid rgba(240,207,122,.25);border-top-color:#f0cf7a;animation:usiSpin .9s linear infinite}
@keyframes usiSpin{to{transform:rotate(360deg)}}
.usi-x{all:unset;position:absolute;z-index:3;top:18px;right:18px;display:grid;place-items:center;width:42px;height:42px;border-radius:50%;cursor:pointer;color:var(--us-ink,#f4ecdb);background:rgba(255,255,255,.08);box-shadow:inset 0 0 0 1px var(--us-rim,rgba(255,255,255,.16));backdrop-filter:blur(12px);transition:background .18s,transform .18s}
dialog.usi[dir=rtl] .usi-x{right:auto;left:18px}
.usi-x:hover{background:rgba(255,255,255,.18);transform:scale(1.06)}
.usi-x svg{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round}
.usi-top{position:relative;display:grid;grid-template-columns:minmax(0,1.35fr) minmax(280px,.9fr);gap:34px;padding:44px 44px 18px}
.usi-logo{display:block;max-width:min(420px,90%);max-height:130px;object-fit:contain;object-position:left center;filter:drop-shadow(0 10px 30px rgba(0,0,0,.6))}
dialog.usi[dir=rtl] .usi-logo{object-position:right center}
.usi-main h2{margin:0;font-size:clamp(30px,3vw,46px);font-weight:700;line-height:1.1;background:linear-gradient(180deg,#fff9e8,#e9c46b);-webkit-background-clip:text;background-clip:text;color:transparent}
.usi-tag{margin:14px 0 0;font-size:15.5px;font-style:italic;color:var(--us-gold-1,#e2c48c)}
.usi-caps{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}
.usi-caps+.usi-caps{margin-top:9px}
.usi-cap{display:inline-flex;align-items:center;gap:8px;height:34px;padding:0 14px;border-radius:999px;font-size:13.5px;font-weight:700;color:var(--us-ink,#f4ecdb);background:rgba(255,255,255,.07);box-shadow:inset 0 0 0 1px var(--us-rim,rgba(255,255,255,.16));backdrop-filter:blur(14px)}
.usi-cap b{font-size:11.5px;font-weight:900;letter-spacing:.04em;padding:3px 7px;border-radius:7px}
.usi-cap.imdb b{color:#111;background:#f5c518}
.usi-cap.tmdb b{color:#0d253f;background:linear-gradient(90deg,#90cea1,#01b4e4)}
.usi-cap.imdb,.usi-cap.tmdb{height:38px;padding:0 15px 0 6px;font-size:16px}
.usi-cap.age{color:#fff;box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.45)}
.usi-cap.gold{color:#1a1306;background:var(--us-gold-grad,linear-gradient(135deg,#fff3cc,#f0cf7a 40%,#c9962f));box-shadow:none}
.usi-story{margin:20px 0 0;font-size:15.5px;line-height:1.75;color:var(--us-ink,#e6dcc6);opacity:.92}
.usi-facts{align-self:start;margin-top:34px!important;display:grid;grid-template-columns:auto minmax(0,1fr);gap:11px 18px;margin:0;padding:22px 24px;border-radius:20px;background:var(--us-glass,rgba(255,255,255,.055));box-shadow:inset 0 0 0 1px var(--us-rim,rgba(255,255,255,.14));backdrop-filter:blur(18px)}
.usi-facts dt{font-size:12px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;color:var(--us-gold-1,#cdb98a);white-space:nowrap;padding-top:2px}
dialog.usi[dir=rtl] .usi-facts dt{letter-spacing:0;font-size:13px}
dialog.usi[dir=rtl] .usi-bg::after{background:linear-gradient(270deg,var(--us-dialog-bg,#0d2a22) 8%,color-mix(in srgb,var(--us-dialog-bg,#0d2a22) 62%,transparent) 55%,color-mix(in srgb,var(--us-dialog-bg,#0d2a22) 22%,transparent)),linear-gradient(0deg,var(--us-dialog-bg,#0d2a22),transparent 62%)}
.usi-facts dd{margin:0;font-size:14.5px;font-weight:600;color:var(--us-ink,#f4ecdb);line-height:1.45;text-align:start}
.usi-cast{position:relative;padding:8px 44px 36px}
.usi-cast h3{margin:0 0 14px;font-size:19px;font-weight:700}
.usi-people{display:flex;gap:18px;overflow-x:auto;padding-bottom:6px;scrollbar-width:thin;scrollbar-color:var(--us-gold-1,#c99b30) transparent}
.usi-p{flex:none;width:104px;text-align:center;transition:transform .2s ease}
.usi-p:hover{transform:translateY(-3px)}
.usi-p span{display:grid;place-items:center;width:86px;height:86px;margin:0 auto 9px;border-radius:50%;overflow:hidden;background:var(--us-surface,#1a1510);box-shadow:0 0 0 2px var(--us-rim-gold,rgba(240,207,122,.45)),0 14px 28px -14px #000}
.usi-p img{width:100%;height:100%;object-fit:cover}
.usi-p i{font-style:normal;font-size:28px;color:var(--us-gold-1,#e9c46b)}
.usi-p b{display:block;font-size:13px;font-weight:700;line-height:1.3}
.usi-p small{display:block;margin-top:3px;font-size:11.5px;color:var(--us-mute,#a99f8c);line-height:1.3}
.usi-btn svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.9;stroke-linecap:round}
@media(max-width:900px){.usi-top{grid-template-columns:1fr;padding:34px 26px 12px}.usi-cast{padding:8px 26px 28px}}
`;
  document.head.appendChild(css);
  window.usInfo = { open, close };
})();
