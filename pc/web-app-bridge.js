/* UltraStalker Web — Full PC Parity Bridge (v6)
   Runs ONLY on Web / Mobile (never inside Electron PC where window.US_APP is already set).
   Activates ALL 10 Windows PC modules (Royal Cinema UI, Portals Lounge, API Keys Studio,
   Direct TMDB/Fanart Title Logos, Online Subtitles, Cards/Continue Watching, Info Card,
   Adult Filter, Next Episode, Sleep Timer, Aspect Ratio) directly in the browser. */
(function () {
  "use strict";
  // If running inside Electron PC app, server.js already handles everything — do nothing!
  if (window.US_APP) return;

  const html = document.documentElement;
  html.classList.add("us-app", "us-web");
  window.US_APP = { version: "1.0.0-web", web: true };

  // Restore theme immediately (shared key with Windows PC: us-desk-theme)
  try {
    const saved = localStorage.getItem("us-desk-theme") || localStorage.getItem("us-mobile-theme") || "emerald";
    const theme = (saved === "obsidian" || saved === "sapphire") ? saved : "emerald";
    html.dataset.usTheme = theme;
    html.setAttribute("data-us-theme", theme);
  } catch (_) {
    html.dataset.usTheme = "emerald";
    html.setAttribute("data-us-theme", "emerald");
  }

  /* === 1. API Keys Storage (100% compatible with PC receiver-keys.js) === */
  const KEYS_STORE = "us_api_keys_v1";
  const KNOWN_KEYS = [
    "TMDB_API_KEY", "TMDB_READ_TOKEN", "TMDB_API_TOKEN",
    "FANART_API_KEY", "FANART_CLIENT_KEY", "FANART_PERSONAL_KEY",
    "SUBDL_API_KEY", "SUBSOURCE_API_KEY"
  ];

  function loadKeys() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEYS_STORE) || "{}");
      return (raw && typeof raw === "object") ? raw : {};
    } catch (_) { return {}; }
  }

  function saveKeys(incoming, replace) {
    const cur = replace ? {} : loadKeys();
    for (const [k, v] of Object.entries(incoming || {})) {
      const ku = String(k || "").trim().toUpperCase();
      const vv = String(v || "").trim();
      if (KNOWN_KEYS.includes(ku)) {
        if (vv) cur[ku] = vv.slice(0, 4096);
        else delete cur[ku];
      }
    }
    try {
      localStorage.setItem(KEYS_STORE, JSON.stringify(cur));
      localStorage.setItem("us_api_keys_conf", exportConfText(cur));
    } catch (_) {}
    window.usWebKeys = cur;
    return status(cur);
  }

  function clearKeys() {
    try {
      localStorage.removeItem(KEYS_STORE);
      localStorage.removeItem("us_api_keys_conf");
    } catch (_) {}
    window.usWebKeys = {};
    return status({});
  }

  function parseApiKeysConf(text) {
    const out = {};
    for (const raw of String(text || "").split(/\r?\n/)) {
      const line = raw.trim();
      if (!line || line.startsWith("#") || line.startsWith(";")) continue;
      const eq = line.indexOf("=");
      if (eq < 1) continue;
      const key = line.slice(0, eq).trim().replace(/^export\s+/i, "").toUpperCase();
      let val = line.slice(eq + 1).trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1).trim();
      }
      if (KNOWN_KEYS.includes(key) && val) out[key] = val.slice(0, 4096);
    }
    return out;
  }

  function exportConfText(k) {
    const src = k || loadKeys();
    return KNOWN_KEYS.filter((n) => src[n]).map((n) => n + "=" + src[n]).join("\n") + (Object.keys(src).length ? "\n" : "");
  }

  function maskKey(v) {
    const s = String(v || "").trim();
    if (!s) return "";
    if (s.length <= 8) return "••••";
    return s.slice(0, 4) + "…" + s.slice(-4);
  }

  function status(k) {
    const src = k || loadKeys();
    const tmdbVal = src.TMDB_READ_TOKEN || src.TMDB_API_TOKEN || src.TMDB_API_KEY || "";
    const fanartVal = src.FANART_API_KEY || src.FANART_CLIENT_KEY || src.FANART_PERSONAL_KEY || "";
    const subdlVal = src.SUBDL_API_KEY || "";
    const subsourceVal = src.SUBSOURCE_API_KEY || "";
    return {
      tmdb: !!tmdbVal,
      fanart: !!fanartVal,
      subdl: !!subdlVal,
      subsource: !!subsourceVal,
      any: !!(tmdbVal || fanartVal || subdlVal || subsourceVal),
      keys: { tmdb: !!tmdbVal, fanart: !!fanartVal, subdl: !!subdlVal, subsource: !!subsourceVal },
      previews: {
        tmdb: maskKey(tmdbVal),
        fanart: maskKey(fanartVal),
        subdl: maskKey(subdlVal),
        subsource: maskKey(subsourceVal)
      }
    };
  }

  window.usWebKeys = loadKeys();

  /* === 2. In-Memory WebVTT Subtitle Store & Converter === */
  const vttStore = new Map();
  function srtToVtt(raw) {
    const txt = String(raw || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    if (/^\s*WEBVTT/i.test(txt)) return txt;
    return "WEBVTT\n\n" + txt.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  }

  /* === 3. Browser Fetch Bridge for /__api/* === */
  const origFetch = window.fetch.bind(window);
  function jsonResp(obj, code) {
    return new Response(JSON.stringify(obj), {
      status: code || 200,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }

  async function handleFanart(url) {
    const k = loadKeys();
    const media = url.searchParams.get("media") || "movie";
    const tmdb = url.searchParams.get("tmdb") || "";
    const tvdb = url.searchParams.get("tvdb") || "";
    const lang = (url.searchParams.get("lang") || "en").toLowerCase();
    const mt = (media === "tv" || media === "series") ? "tv" : "movie";

    // Try TMDB official images logo first if TMDB key is available (fast + CORS-friendly!)
    const tmdbToken = k.TMDB_READ_TOKEN || k.TMDB_API_TOKEN || "";
    const tmdbKey = k.TMDB_API_KEY || "";
    if (tmdb && (tmdbToken || tmdbKey)) {
      try {
        const ep = `https://api.themoviedb.org/3/${mt}/${encodeURIComponent(tmdb)}/images` + (tmdbKey && !tmdbToken ? `?api_key=${encodeURIComponent(tmdbKey)}` : "");
        const hdrs = tmdbToken ? { Authorization: "Bearer " + tmdbToken, Accept: "application/json" } : { Accept: "application/json" };
        const r = await origFetch(ep, { headers: hdrs });
        if (r.ok) {
          const j = await r.json();
          const logos = Array.isArray(j.logos) ? j.logos : [];
          const pick = logos.find((l) => l.iso_639_1 === lang) || logos.find((l) => l.iso_639_1 === "en") || logos[0];
          if (pick && pick.file_path) {
            return { ok: true, logo: "https://image.tmdb.org/t/p/w500" + pick.file_path, source: "tmdb" };
          }
        }
      } catch (_) {}
    }

    // Try Fanart.tv direct
    const fKey = k.FANART_API_KEY || "";
    const fClient = k.FANART_CLIENT_KEY || k.FANART_PERSONAL_KEY || "";
    if (fKey || fClient) {
      try {
        let ident = mt === "tv" ? tvdb : tmdb;
        if (mt === "tv" && !ident && tmdb && (tmdbToken || tmdbKey)) {
          const ep = `https://api.themoviedb.org/3/tv/${encodeURIComponent(tmdb)}/external_ids` + (tmdbKey && !tmdbToken ? `?api_key=${encodeURIComponent(tmdbKey)}` : "");
          const hdrs = tmdbToken ? { Authorization: "Bearer " + tmdbToken } : {};
          const er = await origFetch(ep, { headers: hdrs });
          if (er.ok) {
            const ej = await er.json();
            if (ej && ej.tvdb_id) ident = String(ej.tvdb_id);
          }
        }
        if (ident) {
          const qs = new URLSearchParams();
          if (fKey) qs.set("api_key", fKey);
          if (fClient) qs.set("client_key", fClient);
          const fUrl = `https://webservice.fanart.tv/v3/${mt === "tv" ? "tv" : "movies"}/${encodeURIComponent(ident)}?${qs.toString()}`;
          const fr = await origFetch(fUrl);
          if (fr.ok) {
            const fj = await fr.json();
            const pool = [].concat(fj.hdmovielogo || [], fj.movielogo || [], fj.hdtvlogo || [], fj.clearlogo || []);
            const pick = pool.find((x) => (x.lang || "").toLowerCase() === lang) || pool.find((x) => (x.lang || "").toLowerCase() === "en") || pool[0];
            if (pick && pick.url) return { ok: true, logo: pick.url.replace(/^http:/, "https:"), source: "fanart" };
          }
        }
      } catch (_) {}
    }
    return { ok: false, reason: "no_logo" };
  }

  async function handleSubSearch(url) {
    const k = loadKeys();
    const title = url.searchParams.get("title") || "";
    const media = url.searchParams.get("media") || "movie";
    const year = url.searchParams.get("year") || "";
    const tmdb = url.searchParams.get("tmdb") || "";
    const season = url.searchParams.get("season") || "";
    const episode = url.searchParams.get("episode") || "";
    const lang = (url.searchParams.get("lang") || "AR").toUpperCase();
    const isTv = media === "series" || media === "tv" || media === "episode";
    const results = [];
    const errors = [];

    if (k.SUBDL_API_KEY) {
      try {
        const p = new URLSearchParams({
          api_key: k.SUBDL_API_KEY,
          type: isTv ? "tv" : "movie",
          languages: lang,
          subs_per_page: "20"
        });
        if (tmdb) p.set("tmdb_id", tmdb);
        else if (title) p.set("film_name", title);
        if (year && !tmdb) p.set("year", year);
        if (isTv && season) p.set("season_number", season);
        if (isTv && episode) p.set("episode_number", episode);
        const r = await origFetch("https://api.subdl.com/api/v1/subtitles?" + p.toString());
        if (r.ok) {
          const j = await r.json();
          for (const s of (j.subtitles || [])) {
            if (!s || !s.url) continue;
            results.push({
              provider: "subdl",
              id: s.url,
              name: s.release_name || s.name || title || "Subtitle",
              lang: (s.language || lang).toUpperCase(),
              url: "https://dl.subdl.com" + s.url,
              hi: !!s.hi
            });
          }
        }
      } catch (e) { errors.push("subdl: " + (e && e.message || "error")); }
    }
    return { ok: results.length > 0, results, errors, hasKey: !!(k.SUBDL_API_KEY || k.SUBSOURCE_API_KEY) };
  }

  async function handleSubDownload(payload) {
    const dlUrl = payload && payload.url ? String(payload.url) : "";
    if (!dlUrl) return { ok: false, error: "Missing subtitle URL" };
    try {
      const r = await origFetch(dlUrl);
      if (!r.ok) return { ok: false, error: "Download failed (" + r.status + ")" };
      const text = await r.text();
      const vtt = srtToVtt(text);
      const id = "sub_" + Date.now() + "_" + Math.random().toString(36).slice(2, 8) + ".vtt";
      vttStore.set(id, vtt);
      return { ok: true, file: id, vttUrl: "/__api/subtitles/vtt?file=" + encodeURIComponent(id) };
    } catch (e) {
      return { ok: false, error: String(e && e.message || "CORS blocked subtitle download") };
    }
  }

  window.fetch = async function (input, init) {
    try {
      const rawUrl = typeof input === "string" ? input : (input && input.url ? input.url : "");
      if (rawUrl.startsWith("/__api/") || rawUrl.includes("/__api/")) {
        const u = new URL(rawUrl, location.href);
        const method = ((init && init.method) || "GET").toUpperCase();
        if (u.pathname === "/__api/keys") {
          if (method === "GET") return jsonResp(status());
          if (method === "DELETE") return jsonResp(clearKeys());
          if (method === "POST") {
            const body = init && init.body ? JSON.parse(String(init.body)) : {};
            const parsed = body.confText ? parseApiKeysConf(body.confText) : (body.keys || {});
            return jsonResp(saveKeys(parsed, !!body.replace));
          }
        }
        if (u.pathname === "/__api/keys/export") {
          const confText = exportConfText();
          const count = confText ? confText.trim().split(/\r?\n/).filter(Boolean).length : 0;
          return jsonResp({ confText, count });
        }
        if (u.pathname === "/__api/fanart") return jsonResp(await handleFanart(u));
        if (u.pathname === "/__api/subtitles/search") return jsonResp(await handleSubSearch(u));
        if (u.pathname === "/__api/subtitles/download" && method === "POST") {
          const body = init && init.body ? JSON.parse(String(init.body)) : {};
          return jsonResp(await handleSubDownload(body));
        }
        if (u.pathname === "/__api/subtitles/vtt") {
          const f = u.searchParams.get("file") || "";
          const vtt = vttStore.get(f);
          if (!vtt) return new Response("Not found", { status: 404 });
          return new Response(vtt, { status: 200, headers: { "Content-Type": "text/vtt; charset=utf-8" } });
        }
      }
    } catch (_) {}
    return origFetch(input, init);
  };

  /* === 4. Inject PC Royal Cinema CSS + ALL PC Modules in Exact Order === */
  function loadPcSuite() {
    const head = document.head || document.documentElement;
    if (!document.getElementById("usAppCssLink")) {
      const link = document.createElement("link");
      link.id = "usAppCssLink";
      link.rel = "stylesheet";
      link.href = "pc/desktop-app.css?v=7";
      // Insert BEFORE mobile-royal.css so mobile-royal.css always wins on body.ph
      const mobCss = document.querySelector('link[href*="mobile-royal.css"]');
      if (mobCss && mobCss.parentNode) mobCss.parentNode.insertBefore(link, mobCss);
      else head.appendChild(link);
    }

    const scripts = [
      "pc/adult-filter.js?v=7",
      "pc/title-clean.js?v=7",
      "pc/metadata-match.js?v=7",
      "pc/features.js?v=7",
      "pc/sources-ui.js?v=7",
      "pc/cards.js?v=7",
      "pc/info.js?v=7",
      "pc/window-ui.js?v=7",
      "pc/premium-ui.js?v=7",
      "pc/player-extras.js?v=7"
    ];

    // Load sequentially in exact order after DOM is ready so desktop.js has built the shell
    function loadNext(idx) {
      if (idx >= scripts.length) return;
      const s = document.createElement("script");
      s.src = scripts[idx];
      s.async = false;
      s.onload = () => loadNext(idx + 1);
      s.onerror = () => loadNext(idx + 1);
      head.appendChild(s);
    }

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => loadNext(0));
    } else {
      loadNext(0);
    }
  }

  loadPcSuite();
})();
