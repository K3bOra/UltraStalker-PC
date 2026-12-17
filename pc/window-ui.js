/* Ultra Stalker for Windows: the window's own buttons in the gold top bar
   (minimise · full screen / window · close). The program has no Windows frame. */
(function () {
  const W = window.usNative && window.usNative.win;
  if (!document.documentElement.classList.contains('us-app')) return;
  const isAr = () => !!(window.USLang && window.USLang.ar);
  const L = (en, ar) => (isAr() ? ar : en);
  // The program's own version where the website shows its own (drawer, footer).
  const appVersion = (window.US_APP && window.US_APP.version) || "";
  function showVersion() {
    if (!appVersion) return;
    const label = "Program · V" + appVersion;
    const v = document.getElementById("dkVer");
    if (v && v.textContent !== label) v.textContent = label;
    document.querySelectorAll(".footer").forEach((f) => {
      if (/Web · V/.test(f.textContent)) f.innerHTML = "<b>Ultra Stalker</b> · " + label;
    });
  }
  // the page writes its own version once the drawer is built: put ours back then
  let tries = 0;
  const keep = setInterval(() => {
    showVersion();
    if (++tries > 20) clearInterval(keep);
  }, 500);
  document.addEventListener("DOMContentLoaded", showVersion);
  // the clear top bar gets a shade once the page scrolls under it
  const scrolled = () => document.body && document.body.classList.toggle("us-scrolled", window.scrollY > 24);
  window.addEventListener("scroll", scrolled, { passive: true });
  document.addEventListener("DOMContentLoaded", scrolled);
  // A section change uses the current source. Keep the items stage (and its
  // three tabs) on screen while the shared browser loads the new categories.
  async function switchSection(event) {
    const tab = event.target.closest('#dkTvCats .dk-secseg button[data-go], #usPrimaryNav button[data-go]:not([data-go="home"])');
    if (!tab) return;
    const byId = (id) => document.getElementById(id);
    const account = byId("browseAccount").value;
    if (!account || byId("itemsStage").classList.contains("hidden")) return;
    event.stopPropagation();
    const media = tab.dataset.go;
    const column = byId("dkTvCats").querySelector(".dk-tvc-body");
    if (media === browseMedia && !column.querySelector(".us-section-retry")) return;

    browseMedia = media;
    syncMediaButtons();
    const loaded = loadCategories(true);
    const generation = categoryGeneration;
    // loadCategories has reset the old item request and history synchronously.
    showItems();
    const items = byId("browseItems");
    items.replaceChildren();
    byId("itemsSummary").textContent = "";
    byId("dkTvFind").value = "";
    byId("dkTvCat").textContent = mediaName(media);
    byId("dkTvCount").textContent = "";
    delete column.dataset.sig;
    const status = document.createElement("p");
    status.className = "us-section-status";
    status.setAttribute("role", "status");
    status.textContent = L("Loading " + tab.textContent.trim() + "…", "جاري تحميل " + tab.textContent.trim() + "…");
    column.replaceChildren(status);
    window.scrollTo({ top: 0, behavior: "instant" });

    await loaded;
    if (generation !== categoryGeneration || browseMedia !== media ||
        byId("browseAccount").value !== account || byId("itemsStage").classList.contains("hidden")) return;
    const categories = [...byId("browseCategories").querySelectorAll(".category")];
    if (categories.length) {
      const key = media === "itv" ? "us-web-livecat:" : "us-web-cat:" + media + ":";
      let remembered;
      try { remembered = localStorage.getItem(key + account); } catch (_) {}
      const category = categories.find((el) => (el.dataset.categoryId || "*") === remembered) || categories[0];
      await openCategory({ id: category.dataset.categoryId || "*", title: category.title }, false);
      return;
    }
    // Empty libraries and provider errors stay in the frame and can be retried.
    const empty = byId("browseCategories").querySelector(".empty");
    const summary = byId("browseStatus").textContent;
    status.textContent = /^0 (categories|قسم)/.test(summary) ? empty?.textContent || L("No categories returned.", "مفيش أقسام متاحة هنا.") : summary;
    const retry = document.createElement("button");
    retry.type = "button";
    retry.className = "us-section-retry";
    retry.textContent = L("Try again", "جرّب تاني");
    retry.onclick = () => tab.click();
    column.replaceChildren(retry);
    // A non-empty wall suppresses the poster placeholders when loading is over.
    items.replaceChildren(status);
  }
  document.addEventListener("click", switchSection, true);

  // The desktop auto-opens categories without pushing a history entry. Mark
  // that entry as the loaded wall before the details page pushes its own entry.
  function rememberWall(event) {
    if (event.type === "keydown" && !["Enter", " "].includes(event.key)) return;
    const card = event.target.closest("body.dk-vg-mode #browseItems .poster-card");
    if (!card || event.target.closest(".favorite-action,.usc-quick") || !activeCategory || !history.state?.usBrowse) return;
    history.replaceState({ ...history.state, view: "items", category: { ...activeCategory },
      account: document.getElementById("browseAccount").value, media: browseMedia,
      scrollY: window.scrollY, posterItem: card.dataset.item }, document.title);
  }
  document.addEventListener("click", rememberWall, true);
  document.addEventListener("keydown", rememberWall, true);
  window.addEventListener("popstate", ({state}) => {
    if (state?.view !== "items" || !state.posterItem) return;
    requestAnimationFrame(() => {
      const card = document.querySelector("#browseItems .poster-card[data-item=" + CSS.escape(state.posterItem) + "]");
      card?.focus({ preventScroll: true });
    });
  });

  if (W) {

  // the story in the program's language, unless one was picked with the story buttons
  let storyLanguage = isAr() ? "ar" : "en";
  try { const v = localStorage.getItem("us-story-language"); if (v === "en" || v === "ar") storyLanguage = v; } catch (_) {}
  const storyObservers = new Map();
  function showTrailer(videoId, title) {
    const dialog = document.createElement("dialog");
    dialog.className = "us-trailer-dialog";
    dialog.setAttribute("aria-label", L("Trailer", "الإعلان الرسمي"));
    const header = document.createElement("header");
    const heading = document.createElement("strong");
    heading.textContent = title ? L("Trailer · ", "الإعلان · ") + title : L("Trailer", "الإعلان");
    heading.dir = "auto";
    const close = document.createElement("button");
    close.type = "button";
    close.textContent = L("Close", "إغلاق");
    close.autofocus = true;
    close.onclick = () => dialog.close();
    header.append(heading, close);
    const frame = document.createElement("iframe");
    frame.title = heading.textContent;
    frame.setAttribute("credentialless", "");
    frame.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
    frame.allow = "autoplay; encrypted-media; fullscreen; picture-in-picture";
    frame.allowFullscreen = true;
    frame.referrerPolicy = "strict-origin-when-cross-origin";
    const dismiss = () => dialog.close();
    const offline = document.createElement("p");
    offline.textContent = L("Could not connect to the trailer player.", "تعذّر الاتصال بمشغّل الإعلان.");
    offline.hidden = true;
    frame.onerror = () => { offline.hidden = false; };
    dialog.append(header, frame, offline);
    dialog.addEventListener("close", () => {
      window.removeEventListener("popstate", dismiss);
      dialog.remove();
    }, {once: true});
    window.addEventListener("popstate", dismiss);
    document.body.append(dialog);
    dialog.showModal();
    frame.src = "https://www.youtube-nocookie.com/embed/" + videoId + "?autoplay=1&playsinline=1";
  }
  const seasonStoryCache = new Map();
  const seasonObservers = new Map();
  function stripTashkeel(t) {
    return String(t || "").replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "").trim();
  }
  function cleanTagline(t) {
    return stripTashkeel(t).replace(/\s+/g, " ").replace(/^["'\u201c\u201d]+|["'\u201c\u201d]+$/g, "").trim();
  }

  document.addEventListener("us-details", async ({detail}) => {
    if (!detail || !["vod", "series"].includes(detail.media)) return;
    const series = detail.media === "series";
    const current = () => (series ? activeSeries : activeMovie)?.id === detail.item;
    if (!current()) return;
    const prefix = series ? "series" : "movie";
    const overview = document.getElementById(prefix + "Overview");
    const actions = document.getElementById(prefix + "HeroActions");
    const taglineEl = document.getElementById(prefix + "Tagline");
    storyObservers.get(prefix)?.disconnect();
    seasonObservers.get(prefix)?.disconnect();
    const existingStoryBox = series ? document.getElementById("seriesStoryBox") : null;
    if (existingStoryBox) existingStoryBox.classList.add("hidden");
    const observer = new MutationObserver(() => { mount(); if (series) syncSeriesStoryBox(); });
    storyObservers.set(prefix, observer);
    let payload;
    if (detail.tmdb) {
      payload = await window.USEngine.tmdbGet((series ? "tv/" : "movie/") + detail.tmdb,
        { language: "en-US", append_to_response: "translations,videos" });
    }
    if (!current() || storyObservers.get(prefix) !== observer) return;
    // Enrich Details page with Fanart.tv HD ClearLogo / Backdrop when TMDB lacks one
    if (detail.tmdb) {
      const titleEl = document.getElementById(prefix + "Title");
      const bgEl = document.getElementById(prefix + "Backdrop");
      const needsLogo = titleEl && !titleEl.querySelector("img");
      const needsBg = bgEl && (bgEl.classList.contains("poster-fallback") || !bgEl.getAttribute("src"));
      if (needsLogo || needsBg) {
        fetch(`/__api/fanart?media=${series ? "tv" : "movie"}&tmdb=${encodeURIComponent(detail.tmdb)}&lang=${isAr() ? "ar" : "en"}`, { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((fa) => {
            if (!fa?.ok || !current()) return;
            if (fa.logo && titleEl && !titleEl.querySelector("img")) {
              const txt = titleEl.textContent.trim();
              const img = document.createElement("img");
              img.className = "us-title-logo";
              img.src = fa.logo;
              img.alt = txt;
              img.onerror = () => { titleEl.textContent = txt; };
              titleEl.textContent = "";
              titleEl.appendChild(img);
            }
            if (fa.backdrop && bgEl && (bgEl.classList.contains("poster-fallback") || !bgEl.getAttribute("src"))) {
              bgEl.onload = () => {
                if (current()) bgEl.classList.remove("poster-fallback");
              };
              bgEl.src = fa.backdrop;
            }
          })
          .catch(() => {});
      }
    }
    const translations = payload?.translations?.translations || [];
    const textFor = lang => stripTashkeel(translations.find(row => row.iso_639_1 === lang && row.data?.overview?.trim())?.data.overview || "");
    const tagFor = lang => cleanTagline(translations.find(row => row.iso_639_1 === lang && row.data?.tagline?.trim())?.data.tagline || "");
    const origOverview = (!overview.classList.contains("episodes-mode") && !overview.querySelector(".us-story-head"))
      ? overview.textContent.trim()
      : (series && typeof activeSeriesOverview === "string" ? activeSeriesOverview.trim() : "");
    const origLang = /[\u0600-\u06ff]/.test(origOverview) ? "ar" : "en";
    const stories = { ar: textFor("ar"), en: textFor("en") || stripTashkeel(payload?.overview || "") };
    const origTagline = taglineEl ? cleanTagline(taglineEl.textContent) : "";
    const taglines = {
      ar: tagFor("ar"),
      en: tagFor("en") || cleanTagline(payload?.tagline || "") || origTagline,
    };
    // Seed English season overviews already present in payload.seasons
    const baseSeasonEn = new Map();
    for (const s of (payload?.seasons || [])) {
      if (s && s.season_number != null && s.overview && s.overview.trim()) {
        baseSeasonEn.set(String(s.season_number), stripTashkeel(s.overview));
      }
    }

    function paintTagline() {
      if (!taglineEl) return;
      const ar = storyLanguage === "ar";
      const chosenTag = taglines[storyLanguage] || taglines[ar ? "en" : "ar"] || origTagline;
      if (chosenTag) {
        taglineEl.textContent = chosenTag;
        const tagAr = /[\u0600-\u06ff]/.test(chosenTag);
        taglineEl.dir = tagAr ? "rtl" : "ltr";
        taglineEl.lang = tagAr ? "ar" : "en";
        taglineEl.classList.remove("hidden");
      }
    }

    const videos = (payload?.videos?.results || []).filter(v => v.site === "YouTube" && v.type === "Trailer" && /^[a-zA-Z0-9_-]{11}$/.test(v.key));
    const trailer = videos.find(v => v.official) || videos[0];
    actions.querySelector(".us-trailer")?.remove();
    if (trailer) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "us-trailer";
      button.textContent = L("Trailer", "الإعلان");
      button.lang = isAr() ? "ar" : "en";
      button.setAttribute("aria-haspopup", "dialog");
      button.onclick = () => showTrailer(trailer.key, document.getElementById(prefix + "Title").textContent);
      actions.insertBefore(button, actions.querySelector(".series-season-stack"));
    }

    function renderStoryInto(container, activeStories, seasonLabel) {
      const head = document.createElement("div");
      head.className = "us-story-head";
      head.innerHTML = '<strong></strong><div role="group"><button type="button" lang="ar" data-lang="ar">العربية</button><button type="button" lang="en" data-lang="en">English</button></div>';
      const copy = document.createElement("p");
      copy.className = "us-story-copy";
      const note = document.createElement("small");
      note.className = "us-story-note";
      function paint() {
        const ar = storyLanguage === "ar";
        const useSeason = !!(activeStories && (activeStories.ar || activeStories.en));
        const pool = useSeason ? activeStories : stories;
        const chosen = pool[storyLanguage] || (!useSeason && origLang === storyLanguage ? origOverview : "");
        const other = pool[ar ? "en" : "ar"] || (!useSeason ? origOverview : (stories[storyLanguage] || stories[ar ? "en" : "ar"] || origOverview));
        head.dir = ar ? "rtl" : "ltr";
        head.lang = storyLanguage;
        head.querySelector("strong").textContent = useSeason && seasonLabel
          ? (ar ? `القصة · الموسم ${seasonLabel}` : `Story · Season ${seasonLabel}`)
          : (ar ? "القصة" : "Story");
        head.querySelector('[role="group"]').setAttribute("aria-label", ar ? "لغة القصة" : "Story language");
        head.querySelectorAll("button").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === storyLanguage)));
        copy.textContent = chosen || other;
        copy.lang = chosen ? storyLanguage : pool[ar ? "en" : "ar"] ? (ar ? "en" : "ar") : origLang;
        copy.dir = copy.lang === "ar" ? "rtl" : "ltr";
        note.dir = head.dir;
        note.lang = storyLanguage;
        note.textContent = chosen ? "" : ar ? "الوصف العربي غير متاح لهذا العنوان." : "An English description is unavailable for this title.";
        paintTagline();
      }
      head.onclick = (e) => {
        const button = e.target.closest("button[data-lang]");
        if (!button) return;
        storyLanguage = button.dataset.lang;
        try { localStorage.setItem("us-story-language", storyLanguage); } catch (_) {}
        paint();
      };
      paint();
      container.replaceChildren(head, note, copy);
    }

    function mount() {
      if (!current() || overview.classList.contains("episodes-mode") || overview.querySelector(".us-story-head")) return;
      renderStoryInto(overview, null, "");
    }

    let seasonFetchToken = 0;
    let lastSyncedKey = "";
    function ensureSeriesStoryBox() {
      let box = document.getElementById("seriesStoryBox");
      if (!box) {
        box = document.createElement("div");
        box.id = "seriesStoryBox";
        box.className = "series-overview detail-overview hidden";
        overview.before(box);
      }
      return box;
    }

    async function syncSeriesStoryBox() {
      if (!series || !current()) return;
      const box = ensureSeriesStoryBox();
      const inEp = overview.classList.contains("episodes-mode");
      if (!inEp) {
        if (lastSyncedKey !== "off") {
          lastSyncedKey = "off";
          box.classList.add("hidden");
        }
        return;
      }
      const selBtn = document.querySelector("#seriesSeasonStack .series-season-btn.season-selected");
      const seasonNum = selBtn ? String(selBtn.dataset.seasonNumber || "").trim() : "";
      const syncKey = `ep:${seasonNum}:${storyLanguage}`;
      if (syncKey === lastSyncedKey && !box.classList.contains("hidden") && box.querySelector(".us-story-head")) return;
      lastSyncedKey = syncKey;
      box.classList.remove("hidden");
      const token = ++seasonFetchToken;

      if (!detail.tmdb || !seasonNum) {
        renderStoryInto(box, null, "");
        return;
      }
      const cacheKey = `${detail.tmdb}:${seasonNum}`;
      if (seasonStoryCache.has(cacheKey)) {
        const cachedSeason = seasonStoryCache.get(cacheKey);
        const hasOwn = !!(cachedSeason && (cachedSeason.ar || cachedSeason.en));
        renderStoryInto(box, hasOwn ? cachedSeason : null, hasOwn ? seasonNum : "");
        return;
      }
      // Show series story immediately while checking if this season has its own overview (zero flash/blank)
      const seedEn = baseSeasonEn.get(seasonNum) || "";
      renderStoryInto(box, seedEn ? { ar: "", en: seedEn } : null, seedEn ? seasonNum : "");
      try {
        const sp = await window.USEngine.tmdbGet(`tv/${detail.tmdb}/season/${encodeURIComponent(seasonNum)}`, {
          language: "en-US",
          append_to_response: "translations",
        });
        if (!current() || token !== seasonFetchToken || !overview.classList.contains("episodes-mode")) return;
        const sTr = sp?.translations?.translations || [];
        const sText = lang => stripTashkeel(sTr.find(r => r.iso_639_1 === lang && r.data?.overview?.trim())?.data.overview || "");
        const seasonStories = {
          ar: sText("ar"),
          en: sText("en") || stripTashkeel(sp?.overview || "") || seedEn,
        };
        seasonStoryCache.set(cacheKey, seasonStories);
        const hasOwn = !!(seasonStories.ar || seasonStories.en);
        renderStoryInto(box, hasOwn ? seasonStories : null, hasOwn ? seasonNum : "");
      } catch (_) {
        if (!current() || token !== seasonFetchToken || !overview.classList.contains("episodes-mode")) return;
        const fallback = seedEn ? { ar: "", en: seedEn } : null;
        seasonStoryCache.set(cacheKey, fallback || { ar: "", en: "" });
        renderStoryInto(box, fallback, fallback ? seasonNum : "");
      }
    }

    paintTagline();
    mount();
    observer.observe(overview, { childList: true, attributes: true, attributeFilter: ["class"] });
    if (series) {
      syncSeriesStoryBox();
      const stage = document.getElementById("seasonsStage");
      if (stage) {
        let stmr = 0;
        const sObs = new MutationObserver(() => {
          clearTimeout(stmr);
          stmr = setTimeout(syncSeriesStoryBox, 30);
        });
        sObs.observe(stage, { subtree: true, attributes: true, attributeFilter: ["class"] });
        seasonObservers.set(prefix, sObs);
      }
    }
  });
  const I = {
    min: '<svg viewBox="0 0 24 24"><path d="M6 12.5h12"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V5a1 1 0 0 1 1-1h4M20 9V5a1 1 0 0 0-1-1h-4M4 15v4a1 1 0 0 0 1 1h4M20 15v4a1 1 0 0 1-1 1h-4"/></svg>',
    window: '<svg viewBox="0 0 24 24"><path d="M9 4v4a1 1 0 0 1-1 1H4M15 4v4a1 1 0 0 0 1 1h4M9 20v-4a1 1 0 0 0-1-1H4M15 20v-4a1 1 0 0 1 1-1h4"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/></svg>',
  };
  function add() {
    const right = document.querySelector("#dkBar .dk-bar-right");
    if (!right) return setTimeout(add, 150);
    if (right.querySelector(".usw")) return;
    // The compact title bar hides the text visually; keep the button names.
    for (const button of right.querySelectorAll(".dk-qb")) {
      button.setAttribute("aria-label", button.textContent.trim());
      button.querySelector(".dk-ic")?.setAttribute("aria-hidden", "true");
    }
    const box = document.createElement("div");
    box.className = "usw";
    box.innerHTML =
      `<button type="button" class="dk-bar-icon usw-min" data-a="min" title="${L("Minimise", "تصغير")}">${I.min}</button>` +
      `<button type="button" class="dk-bar-icon usw-full" data-a="full" title="${L("Full screen (F11)", "ملء الشاشة (F11)")}">${I.full}</button>` +
      `<button type="button" class="dk-bar-icon usw-x" data-a="close" title="${L("Close", "إغلاق")}">${I.close}</button>`;
    right.appendChild(box);
    const closeBtn = box.querySelector(".usw-x");
    if (closeBtn) {
      closeBtn.style.setProperty("background", "linear-gradient(180deg, #dc2626, #b91c1c)", "important");
      closeBtn.style.setProperty("background-color", "#dc2626", "important");
      closeBtn.style.setProperty("border-color", "rgba(255, 190, 180, .6)", "important");
      closeBtn.style.setProperty("color", "#ffffff", "important");
      closeBtn.style.setProperty("box-shadow", "0 4px 12px -4px rgba(220, 38, 38, .7)", "important");
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-a]");
      if (b) W.cmd(b.dataset.a);
    });
    const paint = (s) => {
      document.documentElement.classList.toggle("us-full", !!(s && s.full));
      const f = box.querySelector(".usw-full");
      f.innerHTML = s && s.full ? I.window : I.full;
      f.title = s && s.full ? L("Window (F11)", "نافذة عادية (F11)") : L("Full screen (F11)", "ملء الشاشة (F11)");
    };
    W.onState(paint);
    paint(W.state());
  }
  // Esc leaves the player's full screen (a browser does this by itself; the program must)
  document.addEventListener(
    "keydown",
    (e) => {
      // F11: normally the program catches it first; this is the fallback
      if (e.key === "F11") {
        e.preventDefault();
        W.cmd("full");
        return;
      }
      if (e.key === "Escape" && document.fullscreenElement) {
        e.preventDefault();
        e.stopImmediatePropagation();
        document.exitFullscreen().catch(() => {});
      }
    },
    true
  );
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", add);
  else add();

  }
})();
