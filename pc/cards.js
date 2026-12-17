/* Ultra Stalker for Windows — movie and series cards (Premium v2.9).

   Preserves the website's card structure (poster, title and facts below it), and adds:
   - Quality & language glass badges (4K · HDR · DV · HEVC · FHD · AR) from parse()
   - Season counts / movie runtimes fetched lazily (two at a time, cached locally)
   - Gold progress bar + episode badge (S02E05) + rich watch history for Continue Watching
   - Recent Live channel tracking for the Cinematic Hub */
(function () {
  "use strict";
  const QUALITY = /^(8K|4K|UHD|2160P?|FHD|1080P?|HD|720P?|SD|HEVC|H\.?265|X265|3D|HDR10?\+?|DV|DOLBY ?VISION)$/i;
  const LANG = /^(AR|EN|FR|DE|ES|IT|TR|PT|NL|RU|PL|IN|HI|FA|KU|UR|KR|KO|JP|JA|CN|ZH|GR|SE|NO|DK|FI|RO|AL|BG|HR|RS|EX|NF|MULTI|SUB|DUB|SUBS|VOSTFR|VF|VO|SH|OSN|AMZ|DSNP|HBO|APL|TOD|ST|YT)$/i;
  const COUNTRY = /^[A-Z]{2,3}$/;
  const TOKEN = /[A-Za-z0-9.+]{1,12}/g;

  const isQuality = (t) => QUALITY.test(t);
  const isLang = (t) => LANG.test(t);
  const normQ = (t) => {
    const u = t.toUpperCase().replace(/\s+/g, "");
    if (/^(2160P?|UHD)$/.test(u)) return "4K";
    if (/^1080P?$/.test(u)) return "FHD";
    if (/^720P?$/.test(u)) return "HD";
    if (/^(H\.?265|X265)$/.test(u)) return "HEVC";
    if (/^DOLBYVISION$/.test(u)) return "DV";
    return u;
  };
  const PREMIUM_Q = /^(8K|4K|HDR10?\+?|DV|HEVC)$/;

  /* "4K-AR - MobLand (2025) (GB)" → { title: "MobLand", quality: ["4K"], lang: ["AR"], year: "2025", country: "GB" } */
  function parse(raw) {
    let t = String(raw || "").replace(/\s+/g, " ").trim();
    const out = { title: t, quality: [], lang: [], year: window.USEngine?.desktopTitleYear?.(raw) || "", country: "" };
    if (!t) return out;
    const take = (tokens) => {
      for (const k of tokens) {
        if (isQuality(k)) out.quality.push(normQ(k));
        else if (isLang(k)) out.lang.push(k.toUpperCase());
      }
    };
    // a prefix made only of quality / language codes, then a separator
    for (let i = 0; i < 3; i++) {
      // shortest prefix first: "AR - Mission: Impossible" is AR + the title, not "AR - Mission"
      const m = t.match(/^[\[(|]?\s*([A-Za-z0-9.+]{1,12}(?:\s*[-_/| ]\s*[A-Za-z0-9.+]{1,12}){0,3}?)\s*[\])|]?\s*(?:[-|:•]+\s*|\|\s*)(?=\S)/);
      if (!m) break;
      const tokens = m[1].match(TOKEN) || [];
      if (!tokens.length || !tokens.every((k) => isQuality(k) || isLang(k))) break;
      take(tokens);
      t = t.slice(m[0].length).trim();
    }
    // trailing (2025) (GB) [4K] | AR …
    for (let i = 0; i < 6; i++) {
      const m = t.match(/\s*(?:[(\[]\s*([^()\[\]]{1,24})\s*[)\]]|[|-]\s*([A-Za-z0-9 +.]{2,14}))\s*$/);
      if (!m) break;
      const inner = (m[1] || m[2] || "").trim();
      const tokens = inner.match(TOKEN) || [];
      if (/^(19|20)\d{2}$/.test(inner)) out.year = out.year || inner;
      else if (tokens.length && tokens.every((k) => isQuality(k) || isLang(k))) take(tokens);
      else if (COUNTRY.test(inner) && m[1]) out.country = out.country || inner;
      else break;
      const rest = t.slice(0, t.length - m[0].length).trim();
      if (!rest) break;
      t = rest;
    }
    const tc = window.usTitleClean;
    if (tc && tc.extractYear && !out.year) out.year = tc.extractYear(raw) || "";
    const cleaned = (tc && tc.displayTitle) ? tc.displayTitle(raw) : (window.USEngine?.desktopMetadataTitle?.(t) || t);
    const stripped = (cleaned || t)
      .replace(/[\u2705\u2714\u2B50\u{1F300}-\u{1FAFF}\uFE0F]/gu, " ")
      .replace(/\b\d{1,2}[.\/-]\d{1,2}[.\/-](?:19|20)\d{2}\b/g, " ")
      .replace(/\b(?:19|20)\d{2}[.\/-]\d{1,2}[.\/-]\d{1,2}\b/g, " ")
      .replace(/\s+/g, " ")
      .replace(/[\s\-|:•]+$/, "")
      .trim();
    out.title = stripped || t.replace(/[\s\-|:•]+$/, "").trim() || out.title;
    out.quality = [...new Set(out.quality)].slice(0, 2);
    out.lang = [...new Set(out.lang)].slice(0, 2);
    return out;
  }

  window.usCards = { parse };
  if (typeof document === "undefined" || !document.documentElement.classList.contains("us-app")) return;

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const enc = encodeURIComponent;
  const isAr = () => !!(window.USLang && window.USLang.ar);
  const ICON = {
    star: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.75 5.7 6.25.85-4.55 4.35 1.12 6.2L12 16.9l-5.57 3 1.12-6.2L3 9.35l6.25-.85z"/></svg>',
    seasons: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.5l9 4.8-9 4.8-9-4.8z"/><path d="M3.5 12.4L12 17l8.5-4.6"/><path d="M3.5 16.4L12 21l8.5-4.6"/></svg>',
    time: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/></svg>',
    play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8.5 6.2v11.6a.9.9 0 0 0 1.37.77l9.1-5.8a.9.9 0 0 0 0-1.54l-9.1-5.8A.9.9 0 0 0 8.5 6.2z"/></svg>',
    info: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.4"/></svg>',
  };

  /* ------------------------------------------------------------ small memories */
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
  const account = () => ($("browseAccount") && $("browseAccount").value) || "";
  const keyOf = (title) => account() + "|" + String(title || "").replace(/\s+/g, " ").trim().toLowerCase();

  // season counts, kept for a week (the same series on the same server)
  const SEASONS = "us-desk-season-counts";
  const seasonCounts = store.get(SEASONS, {});
  const WEEK = 7 * 864e5;
  function knownSeasons(k) {
    const v = seasonCounts[k];
    return v && Date.now() - v[1] < WEEK ? v[0] : 0;
  }
  let seasonSave = 0;
  function rememberSeasons(k, n) {
    seasonCounts[k] = [n, Date.now()];
    clearTimeout(seasonSave);
    seasonSave = setTimeout(() => {
      const keys = Object.keys(seasonCounts);
      if (keys.length > 3000) keys.sort((a, b) => seasonCounts[a][1] - seasonCounts[b][1]).slice(0, keys.length - 2500).forEach((x) => delete seasonCounts[x]);
      store.set(SEASONS, seasonCounts);
    }, 800);
  }

  // movies' running times, kept for a month: { key: [minutes, at] }
  const RUNTIMES = "us-desk-runtimes";
  const runtimes = store.get(RUNTIMES, {});
  function knownRuntime(k) {
    const v = runtimes[k];
    if (!v || Date.now() - v[1] >= 30 * 864e5) return -1;
    const m = Number(v[0]);
    if (m > 0 && m < 20) return -1; // self-heal bogus 1m/2m provider durations
    return m;
  }
  let runtimeSave = 0;
  function rememberRuntime(k, n) {
    runtimes[k] = [n, Date.now()];
    clearTimeout(runtimeSave);
    runtimeSave = setTimeout(() => {
      const keys = Object.keys(runtimes);
      if (keys.length > 4000) keys.sort((a, b) => runtimes[a][1] - runtimes[b][1]).slice(0, keys.length - 3200).forEach((x) => delete runtimes[x]);
      store.set(RUNTIMES, runtimes);
    }, 800);
  }

  // what you watched: { key: { p: 0..1, ep: "S02E05", at, title, poster, item, media, account } }
  const WATCH = "us-desk-watching";
  const watched = () => store.get(WATCH, {});

  /* ------------------------------------------------------------ the card */
  const seasonsLabel = (n) => n + (n === 1 ? " Season" : " Seasons");

  function factsOf(card) {
    const f = { rating: "", year: "", age: "", seasons: 0 };
    card.querySelectorAll(".poster-fact").forEach((el) => {
      const v = (el.textContent || "").trim();
      if (el.classList.contains("rating")) f.rating = v;
      else if (el.classList.contains("year")) f.year = v;
      else if (el.classList.contains("age")) f.age = v;
      else if (el.classList.contains("seasons")) f.seasons = parseInt(v, 10) || 0;
    });
    return f;
  }

  // a movie's running time, like the seasons chip of a series ("2h 28m")
  const timeLabel = (m) => (m >= 60 ? Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "") : m + "m");
  function runtimeFact(m) {
    const el = document.createElement("span");
    el.className = "poster-fact runtime usc-fact" + (m > 0 ? "" : " wait");
    el.innerHTML = ICON.time + '<span class="poster-fact-text">' + (m > 0 ? esc(timeLabel(m)) : "") + "</span>";
    return el;
  }

  // the page's own fact chip, with its seasons icon
  function seasonsFact(n) {
    const el = document.createElement("span");
    el.className = "poster-fact seasons usc-fact" + (n ? "" : " wait");
    el.innerHTML = ICON.seasons + '<span class="poster-fact-text">' + (n ? esc(seasonsLabel(n)) : "") + "</span>";
    return el;
  }

  /* Enigma2-style 4-corner frosted glass capsules on .poster-frame:
     TL: Year (+Quality) · TR: Rating (★ 8.0) · BL: Seasons / Movie Runtime · BR: Age Rating */
  async function fetchTmdbMovieRuntime(rawTitle, year) {
    try {
      const clean = parse(rawTitle).title;
      if (!clean) return 0;
      const q = "/tmdb/search/movie?query=" + enc(clean) + (year ? "&year=" + enc(year) : "");
      const r = await fetch(q);
      if (!r.ok) return 0;
      const d = await r.json();
      const hit = d?.results?.[0];
      if (!hit?.id) return 0;
      const r2 = await fetch("/tmdb/movie/" + enc(hit.id));
      if (!r2.ok) return 0;
      const d2 = await r2.json();
      const rt = Number(d2?.runtime || 0);
      return rt >= 20 ? rt : 0;
    } catch (_) {
      return 0;
    }
  }

  function syncCapsules(card) {
    if (!card || !card.isConnected) return;
    const frame = card.querySelector(".poster-frame");
    if (!frame) return;
    const f = factsOf(card);
    const parsed = parse(card.dataset.t || card.querySelector(".item-title")?.textContent || card.title || "");
    const year = f.year || parsed.year || "";
    const quality = parsed.quality[0] || "";
    const ratingNum = parseFloat((f.rating || "").replace(/[^\d.]/g, ""));
    const rating = Number.isFinite(ratingNum) && ratingNum > 0 ? ratingNum.toFixed(1) : "";
    const age = f.age || "";

    let metaText = "";
    let metaIcon = "";
    const rtEl = card.querySelector(".poster-fact.runtime:not(.wait) .poster-fact-text");
    const seEl = card.querySelector(".poster-fact.seasons:not(.wait) .poster-fact-text");
    if (f.seasons > 0) {
      metaText = seasonsLabel(f.seasons);
      metaIcon = ICON.seasons;
    } else if (seEl && seEl.textContent.trim()) {
      metaText = seEl.textContent.trim();
      metaIcon = ICON.seasons;
    } else if (card.dataset.uscKey) {
      const isSeries = card.classList.contains("series-result");
      if (isSeries) {
        const n = knownSeasons(card.dataset.uscKey);
        if (n > 0) { metaText = seasonsLabel(n); metaIcon = ICON.seasons; }
      } else {
        const m = knownRuntime(card.dataset.uscKey);
        if (m >= 20) { metaText = timeLabel(m); metaIcon = ICON.time; }
      }
    }
    if (!metaText && rtEl && rtEl.textContent.trim()) {
      const txt = rtEl.textContent.trim();
      const isBogus = /^[1-9]m$|^1\dm$/.test(txt);
      if (!isBogus) { metaText = txt; metaIcon = ICON.time; }
    }

    const put = (cls, html, extraCls) => {
      let el = frame.querySelector("." + cls);
      if (!html) {
        if (el) el.remove();
        return;
      }
      if (!el) {
        el = document.createElement("span");
        el.setAttribute("aria-hidden", "true");
        frame.appendChild(el);
      }
      el.className = "usc-cap " + cls + (extraCls ? " " + extraCls : "");
      if (el.innerHTML !== html) el.innerHTML = html;
    };

    const tlHtml = year && quality
      ? `<span>${esc(year)}</span><em class="usc-cap-sep">·</em><b class="usc-cap-qtxt${PREMIUM_Q.test(quality) ? " gold" : ""}">${esc(quality)}</b>`
      : year ? esc(year)
      : quality ? `<b class="usc-cap-qtxt${PREMIUM_Q.test(quality) ? " gold" : ""}">${esc(quality)}</b>`
      : "";
    put("usc-cap-tl", tlHtml, "usc-cap-year");
    put("usc-cap-tr", rating ? (ICON.star + "<span>" + esc(rating) + "</span>") : "", "usc-cap-rate");
    put("usc-cap-bl", metaText ? (metaIcon + "<span>" + esc(metaText) + "</span>") : "", "usc-cap-meta");
    put("usc-cap-br", age ? esc(age) : "", "usc-cap-age" + (/^(18\+|R|NC-17|TV-MA|MA)$/i.test(age) ? " mature" : ""));
    const pf = card.querySelector(".poster-facts");
    if (pf && pf.style.display !== "none") pf.style.setProperty("display", "none", "important");
    const pc = card.querySelector(".poster-copy");
    if (pc && !pc.dataset.uscPad && document.body.classList.contains("desk")) {
      pc.dataset.uscPad = "1";
      pc.style.setProperty("padding-top", "36px", "important");
      pc.style.setProperty("padding-bottom", "14px", "important");
    }
  }

  // Upgrade missing provider posters only when their cards enter the viewport.
  // The browser's normal lazy image loader still owns valid provider art.
  const artworkQueue = [];
  let artworkRequests = 0;
  const artworkObserver = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      artworkObserver.unobserve(target);
      artworkQueue.push(target);
    }
    loadFallbackArtwork();
  }, { rootMargin: "120px" });

  function loadFallbackArtwork() {
    while (artworkRequests < 2 && artworkQueue.length) {
      const card = artworkQueue.shift();
      if (!card.isConnected) continue;
      const media = card.classList.contains("series-result") ? "series" : "vod";
      const token = card.dataset.item;
      const source = account();
      if (!window.USEngine?.hasWatchItem(token, source, media)) continue;
      artworkRequests++;
      window.USEngine.featuredMedia(token, source, media).then((metadata) => {
        if (!metadata?.poster || !card.isConnected || account() !== source) return;
        const image = card.querySelector(".poster-image");
        if (!image || new URL(metadata.poster, location.href).href === image.src) return;
        image.src = metadata.poster;
        const title = card.querySelector(".item-title");
        if (title && !title.textContent.trim() && metadata.title) title.textContent = metadata.title;
      }).catch(() => {}).finally(() => {
        artworkRequests--;
        loadFallbackArtwork();
      });
    }
  }

  function watchMissingPoster(card, image) {
    function schedule() {
      if (card.dataset.artworkQueued) return;
      card.dataset.artworkQueued = "1";
      artworkObserver.observe(card);
    }
    if (/(?:^|\/)poster-(?:movie|series)\.png(?:\?|$)/.test(image.getAttribute("src") || "")) schedule();
    else image.addEventListener("error", schedule, { once: true });
  }


  /* The card stays the website's card (poster, title and facts below it); it gets
     quality/language glass pills, a quick-info hover button, season/runtime chip,
     and a thin gold progress line + episode pill for what you started. */
  function enhance(card) {
    if (card.classList.contains("usc") || !card.dataset.item) return;
    const frame = card.querySelector(".poster-frame");
    const copy = card.querySelector(".poster-copy");
    const titleEl = copy && copy.querySelector(".item-title");
    if (!frame || !titleEl) return;
    card.classList.add("usc");
    const posterImg = frame.querySelector("img");
    if (posterImg) {
      posterImg.decoding = "async";
      if (!posterImg.getAttribute("loading")) posterImg.loading = "lazy";
      watchMissingPoster(card, posterImg);
    }
    const raw = (titleEl.textContent || card.title || "").trim();
    const parsed = parse(raw);
    if (card.closest("#browseItems, #favoritesResults, #localResults")) {
      const featured = /^TOP\b/i.test($("dkTvCat")?.textContent || $("itemsTitle")?.textContent || "");
      const displayTitle = featured ? parsed.title.replace(/^TOP\s*[-–—|:]\s*/i, "") : parsed.title;
      titleEl.textContent = displayTitle || raw;
      card.dataset.t = raw;
      if (parsed.year && !copy.querySelector(".poster-fact.year")) {
        const facts = copy.querySelector(".poster-facts") || copy.appendChild(document.createElement("div"));
        facts.classList.add("poster-facts");
        const year = document.createElement("span");
        year.className = "poster-fact year";
        year.textContent = parsed.year;
        facts.prepend(year);
      }
    }
    card.dataset.uscKey = keyOf(parsed.title);

    // 4-corner glass capsules (Year / Quality / Seasons-Runtime / Age) synced below

    const series = card.classList.contains("series-result");
    if (series && !factsOf(card).seasons) {
      let facts = copy.querySelector(".poster-facts");
      if (!facts) {
        facts = document.createElement("div");
        facts.className = "poster-facts";
        copy.appendChild(facts);
      }
      const n = knownSeasons(card.dataset.uscKey);
      facts.appendChild(seasonsFact(n));
      if (!n) watchSeasons(card);
    } else if (!series && (card.classList.contains("movie-result") || document.body.dataset.media === "vod" || (typeof browseMedia !== "undefined" && browseMedia === "vod"))) {
      let facts = copy.querySelector(".poster-facts");
      if (!facts) {
        facts = document.createElement("div");
        facts.className = "poster-facts";
        copy.appendChild(facts);
      }
      const m = knownRuntime(card.dataset.uscKey);
      if (m !== 0) {
        facts.appendChild(runtimeFact(m));
        if (m < 0) {
          card.dataset.uscRt = "1";
          watchSeasons(card);
        }
      }
    }
    const epPill = document.createElement("span");
    epPill.className = "usc-ep-pill";
    epPill.hidden = true;
    frame.appendChild(epPill);

    const bar = document.createElement("span");
    bar.className = "usc-bar";
    bar.innerHTML = "<i></i>";
    frame.appendChild(bar);
    progress(card);
    syncCapsules(card);
  }

  function progress(card) {
    const w = watched()[card.dataset.uscKey];
    const bar = card.querySelector(".usc-bar");
    const epPill = card.querySelector(".usc-ep-pill");
    if (!bar) return;
    card.classList.toggle("usc-watched", !!w);
    if (w) {
      bar.firstChild.style.width = Math.round(Math.min(1, Math.max(0.03, w.p || 0)) * 100) + "%";
      if (epPill) {
        epPill.textContent = w.ep || "";
        epPill.hidden = !w.ep;
      }
    } else if (epPill) {
      epPill.hidden = true;
    }
  }

  /* ------------------------------------------------------------ season counts (visible cards, two at a time) */
  const waiting = new Set();
  let busy = 0;
  const seen = "IntersectionObserver" in window
    ? new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) waiting.add(e.target);
        else waiting.delete(e.target);
      }
      pump();
    }, { rootMargin: "150px 0px" })
    : null;
  function watchSeasons(card) {
    if (seen) seen.observe(card);
  }
  function pump() {
    for (const card of [...waiting]) {
      if (busy >= 2) return;
      waiting.delete(card);
      seen.unobserve(card);
      if (!card.isConnected) continue;
      busy++;
      if (card.dataset.uscRt) {
        fetch("api/browse/runtime?item=" + enc(card.dataset.item), { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then(async (j) => {
            let m = (j && Number(j.runtime)) || 0;
            if (m < 20) {
              const f = factsOf(card);
              const rawT = card.dataset.t || card.querySelector(".item-title")?.textContent || card.title || "";
              m = await fetchTmdbMovieRuntime(rawT, f.year || parse(rawT).year || "");
            }
            const slot = card.querySelector(".usc-fact.runtime.wait");
            rememberRuntime(card.dataset.uscKey, m >= 20 ? m : 0);
            if (slot) m >= 20 ? slot.replaceWith(runtimeFact(m)) : slot.remove();
            syncCapsules(card);
          })
          .catch(() => {
            const slot = card.querySelector(".usc-fact.runtime.wait");
            if (slot) slot.remove();
          })
          .finally(() => {
            busy--;
            pump();
          });
        continue;
      }
      fetch("api/browse/season-count?item=" + enc(card.dataset.item), { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          const n = j && Number(j.count);
          const slot = card.querySelector(".usc-fact.wait");
          if (Number.isSafeInteger(n) && n > 0) {
            rememberSeasons(card.dataset.uscKey, n);
            if (slot) slot.replaceWith(seasonsFact(n));
            syncCapsules(card);
          } else if (slot) slot.remove();
        })
        .catch(() => {
          const slot = card.querySelector(".usc-fact.wait");
          if (slot) slot.remove();
        })
        .finally(() => {
          busy--;
          pump();
        });
    }
  }

  /* ------------------------------------------------------------ remember what plays (the player tells us its time) */
  let playing = null; // { key, ep, title, poster, item, media, account }
  const has = (n) => typeof window[n] === "function";
  if (has("openPlayerSheet")) {
    const orig = window.openPlayerSheet;
    window.openPlayerSheet = function (row) {
      playing = null;
      try {
        const acc = account();
        // eslint-disable-next-line no-undef
        const series = row?.watchSeries || (typeof activeSeries !== "undefined" && row && (row.season || row.episode) ? activeSeries : null);
        if (acc && row) {
          if (series) {
            const ep = Number(row.episode || 0) || 0;
            const code = (row.season ? "S" + String(row.season).padStart(2, "0") : "") + (ep ? "E" + String(ep).padStart(2, "0") : "");
            const cleanTitle = parse(series.title || series.raw_title || "").title;
            playing = {
              key: keyOf(cleanTitle),
              ep: code,
              title: cleanTitle || series.title || "",
              poster: window.USEngine.art(series.id, "series") || series.poster || series.cover || series.screenshot_uri || "",
              item: String(series.id || ""),
              media: "series",
              account: acc,
            };
          } else if (row.media_type === "vod") {
            const cleanTitle = parse(row.title || row.raw_title || "").title;
            playing = {
              key: keyOf(cleanTitle),
              ep: "",
              title: cleanTitle || row.title || "",
              poster: window.USEngine.art(row.id, "vod") || row.poster || row.cover || row.screenshot_uri || "",
              item: String(row.id || ""),
              media: "vod",
              account: acc,
            };
          }
        }
      } catch (_) {}
      return orig.apply(this, arguments);
    };
  }
  setInterval(() => {
    if (!playing || typeof window.usxState !== "function") return;
    const s = window.usxState();
    if (!s || s.live || !(s.d > 60) || !(s.t > 0)) return;
    const all = watched();
    const p = s.t / s.d;
    if (p > 0.95 && !playing.ep) delete all[playing.key];
    else {
      all[playing.key] = {
        p: +p.toFixed(3),
        seconds: Math.round(s.t),
        ep: playing.ep,
        at: Date.now(),
        title: playing.title,
        poster: window.USEngine.extras(playing.item)?.poster || playing.poster,
        backdrop: window.USEngine.extras(playing.item)?.backdrop || all[playing.key]?.backdrop || "",
        item: playing.item,
        media: playing.media,
        account: playing.account,
      };
    }
    const keys = Object.keys(all);
    if (keys.length > 500) keys.sort((a, b) => all[a].at - all[b].at).slice(0, keys.length - 400).forEach((x) => delete all[x]);
    store.set(WATCH, all);
    document.querySelectorAll(`:is(#browseItems, #favoritesResults, #localResults) .poster-card.usc[data-usc-key="${CSS.escape(playing.key)}"]`).forEach(progress);
    document.dispatchEvent(new CustomEvent("us-history-changed"));
  }, 5000);

  /* ------------------------------------------------------------ every card, now and later */
  let pendingCards = [];
  let rafId = 0;
  function flushCards() {
    rafId = 0;
    const batch = pendingCards.splice(0, 48);
    for (let i = 0; i < batch.length; i++) {
      if (batch[i].isConnected) enhance(batch[i]);
    }
    if (pendingCards.length) rafId = requestAnimationFrame(flushCards);
  }
  function enqueueCards(nodes) {
    let immediate = 0;
    for (let i = 0; i < nodes.length; i++) {
      const c = nodes[i];
      if (!c || c.classList.contains("usc")) continue;
      if (immediate < 24) {
        enhance(c);
        immediate++;
      } else {
        pendingCards.push(c);
      }
    }
    if (pendingCards.length && !rafId) rafId = requestAnimationFrame(flushCards);
  }
  function scan(root) {
    enqueueCards((root || document).querySelectorAll(":is(#browseItems, #favoritesResults, #localResults) .poster-card:not(.usc)"));
  }
  function start() {
    const boxes = ["browseItems", "favoritesResults", "localResults"].map($).filter(Boolean);
    if (!boxes.length) return;
    const pendingResync = new Set();
    let resyncRaf = 0;
    const observer = new MutationObserver((list) => {
      const added = [];
      const resync = new Set();
      for (const m of list) {
        for (const n of m.addedNodes) {
          if (n.nodeType !== 1) continue;
          if (n.classList.contains("poster-card")) added.push(n);
          else if (n.classList.contains("poster-fact") || n.classList.contains("poster-facts")) {
            const c = n.closest(".poster-card.usc");
            if (c) resync.add(c);
          } else if (n.querySelector) n.querySelectorAll(".poster-card:not(.usc)").forEach((c) => added.push(c));
        }
      }
      if (added.length) enqueueCards(added);
      if (resync.size) {
        resync.forEach((c) => pendingResync.add(c));
        if (!resyncRaf) {
          resyncRaf = requestAnimationFrame(() => {
            resyncRaf = 0;
            const list = [...pendingResync];
            pendingResync.clear();
            for (let i = 0; i < list.length; i++) if (list[i].isConnected) syncCapsules(list[i]);
          });
        }
      }
    });
    boxes.forEach((box) => observer.observe(box, { childList: true, subtree: true }));
    scan();
    document.body.classList.add("usc-on");
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();
