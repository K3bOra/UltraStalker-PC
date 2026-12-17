/* Ultra Stalker for Windows — Receiver Backup API Keys, Direct TMDB, Fanart.tv & Online Subtitles.
   Reads keys imported from an Enigma2 backup (api_keys.conf) and stores them privately
   in the user's AppData folder (never inside the repository). */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import zlib from "node:zlib";

const TMDB_BASE = "https://api.themoviedb.org/3";
const FANART_BASE = "https://webservice.fanart.tv/v3.2";
const SUBDL_SEARCH = "https://api.subdl.com/api/v1/subtitles";
const SUBDL_DOWNLOAD = "https://dl.subdl.com";
const SUBSOURCE_BASE = "https://api.subsource.net/api/v1";
const UA = "UltraStalker-Desktop/2.9.4";

const KNOWN_KEYS = [
  "TMDB_API_KEY",
  "TMDB_READ_TOKEN",
  "TMDB_API_TOKEN",
  "FANART_API_KEY",
  "FANART_CLIENT_KEY",
  "FANART_PERSONAL_KEY",
  "SUBDL_API_KEY",
  "SUBSOURCE_API_KEY",
];

const SUBSOURCE_LANG = {
  AR: "arabic", EN: "english", FR: "french", ES: "spanish", DE: "german",
  TR: "turkish", IT: "italian", PT: "portuguese", NL: "dutch", RU: "russian",
  PL: "polish", EL: "greek", FA: "farsi_persian", KO: "korean", JA: "japanese",
};

export function parseApiKeysConf(text) {
  const out = {};
  for (const raw of String(text || "").split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#") || line.startsWith(";")) continue;
    const eq = line.indexOf("=");
    if (eq < 1) continue;
    let key = line.slice(0, eq).trim().replace(/^export\s+/i, "").toUpperCase();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1).trim();
    }
    if (KNOWN_KEYS.includes(key) && val) out[key] = val.slice(0, 4096);
  }
  return out;
}

/* Minimal pure-Node ZIP extractor for single-file subtitle archives (Store + Deflate). */
function extractZipSubtitle(buf, episodeNum = 0) {
  const entries = [];
  // Find End of Central Directory (EOCD)
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const cdCount = buf.readUInt16LE(eocd + 10);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  let pos = cdOffset;
  for (let n = 0; n < cdCount && pos + 46 <= buf.length; n++) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) break;
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const uncompSize = buf.readUInt32LE(pos + 24);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOff = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    pos += 46 + nameLen + extraLen + commentLen;
    if (uncompSize > 5 * 1024 * 1024 || compSize > 5 * 1024 * 1024) continue;
    const ext = path.extname(name).toLowerCase();
    if (![".srt", ".vtt", ".ass", ".ssa"].includes(ext)) continue;
    entries.push({ name, ext, method, compSize, localOff });
  }
  if (!entries.length) return null;
  const score = (e) => {
    let s = e.ext === ".srt" ? 10 : 0;
    if (episodeNum) {
      const re = new RegExp(`(?:e|ep|episode)[ ._-]*0*${episodeNum}(?:\\D|$)`, "i");
      if (re.test(e.name)) s += 30;
    }
    return s;
  };
  entries.sort((a, b) => score(b) - score(a));
  const best = entries[0];
  if (best.localOff + 30 > buf.length || buf.readUInt32LE(best.localOff) !== 0x04034b50) return null;
  const lName = buf.readUInt16LE(best.localOff + 26);
  const lExtra = buf.readUInt16LE(best.localOff + 28);
  const dataStart = best.localOff + 30 + lName + lExtra;
  const slice = buf.subarray(dataStart, dataStart + best.compSize);
  let raw;
  if (best.method === 0) raw = slice;
  else if (best.method === 8) raw = zlib.inflateRawSync(slice);
  else return null;
  return { raw, ext: best.ext, name: path.basename(best.name) };
}

/* Decode UTF-8 / UTF-16 / Windows-1256 (Arabic) cleanly into UTF-8. */
function decodeSubtitleText(buf) {
  if (buf.length >= 3 && buf[0] === 0xef && buf[1] === 0xbb && buf[2] === 0xbf) {
    return buf.subarray(3).toString("utf8");
  }
  if (buf.length >= 2 && buf[0] === 0xff && buf[1] === 0xfe) {
    return buf.subarray(2).toString("utf16le");
  }
  try {
    const strict = new TextDecoder("utf-8", { fatal: true });
    return strict.decode(buf);
  } catch (_) {}
  try {
    return new TextDecoder("windows-1256").decode(buf);
  } catch (_) {}
  return buf.toString("utf8");
}

function srtToVtt(text) {
  const clean = String(text || "").replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  if (/^WEBVTT/i.test(clean)) return clean;
  const converted = clean.replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
  return "WEBVTT\n\n" + converted;
}

function safeFanartUrl(raw) {
  let u = String(raw || "").trim();
  if (!u) return "";
  if (u.startsWith("//")) u = "https:" + u;
  try {
    const p = new URL(u);
    if (p.hostname.toLowerCase() !== "assets.fanart.tv") return "";
    if (p.protocol === "http:") p.protocol = "https:";
    if (p.protocol !== "https:") return "";
    return p.href;
  } catch (_) {
    return "";
  }
}

function rankFanart(rows, landscape) {
  const good = [];
  for (const row of rows || []) {
    if (!row || typeof row !== "object") continue;
    const url = safeFanartUrl(row.url);
    if (!url) continue;
    const w = Number(row.width) || 0;
    const h = Number(row.height) || 0;
    if (w && h) {
      const ratio = w / h;
      if (landscape && ratio < 1.28) continue;
      if (!landscape && ratio > 1.05) continue;
    }
    const likes = Number(row.likes) || 0;
    const lang = String(row.lang || "00").toLowerCase();
    const langScore = lang === "en" || lang === "00" || !lang ? 2 : 1;
    good.push({ langScore, likes, px: w * h, url });
  }
  good.sort((a, b) => (b.langScore - a.langScore) || (b.likes - a.likes) || (b.px - a.px));
  return good[0]?.url || "";
}

function rankFanartLogo(rows, wantedLang = "en") {
  const want = String(wantedLang || "en").toLowerCase().split("-")[0] || "en";
  const pick = (mode) => {
    const list = [];
    for (const row of rows || []) {
      if (!row || typeof row !== "object") continue;
      const url = safeFanartUrl(row.url);
      if (!url) continue;
      const lang = String(row.lang || "00").toLowerCase().trim() || "00";
      if (mode === "exact" && lang !== want) continue;
      if (mode === "en" && lang !== "en") continue;
      if (mode === "neutral" && lang !== "00" && lang !== "null") continue;
      const likes = Number(row.likes) || 0;
      const w = Number(row.width) || 0;
      const h = Number(row.height) || 0;
      list.push({ likes, px: w * h, w, url });
    }
    list.sort((a, b) => (b.likes - a.likes) || (b.px - a.px) || (b.w - a.w));
    return list[0]?.url || "";
  };
  return pick("exact") || (want !== "en" ? pick("en") : "") || pick("neutral") || pick("any");
}

export function createReceiverKeysService({ userDir, cloudRelay }) {
  const keysFile = path.join(userDir, "api_keys.json");
  const subsDir = path.join(userDir, "subtitles");
  const tmdbCache = new Map();
  const fanartCache = new Map();
  let memKeys = null;

  function loadKeys() {
    if (memKeys) return memKeys;
    const loaded = {};
    try {
      if (fs.existsSync(keysFile)) {
        const parsed = JSON.parse(fs.readFileSync(keysFile, "utf8"));
        if (parsed && typeof parsed === "object") {
          for (const k of KNOWN_KEYS) {
            if (typeof parsed[k] === "string" && parsed[k].trim()) loaded[k] = parsed[k].trim();
          }
        }
      }
    } catch (_) {}
    // Environment variables also supported as optional overrides
    for (const k of KNOWN_KEYS) {
      if (!loaded[k] && process.env[k]) loaded[k] = String(process.env[k]).trim();
    }
    memKeys = loaded;
    return memKeys;
  }

  function saveKeys(updates, replace = false) {
    const cur = replace ? {} : { ...loadKeys() };
    for (const k of KNOWN_KEYS) {
      if (k in updates) {
        const v = String(updates[k] || "").trim().slice(0, 4096);
        if (v) cur[k] = v;
        else delete cur[k];
      }
    }
    fs.mkdirSync(userDir, { recursive: true });
    fs.writeFileSync(keysFile, JSON.stringify(cur, null, 2), { mode: 0o600 });
    memKeys = cur;
    tmdbCache.clear();
    fanartCache.clear();
    return status();
  }

  function clearKeys() {
    memKeys = {};
    tmdbCache.clear();
    fanartCache.clear();
    try { fs.rmSync(keysFile, { force: true }); } catch (_) {}
    return status();
  }

  function maskKey(val) {
    const s = String(val || "").trim();
    if (!s) return "";
    if (s.length <= 6) return "•".repeat(s.length);
    return "••••••" + s.slice(-4);
  }

  function status() {
    const k = loadKeys();
    const tmdbVal = k.TMDB_READ_TOKEN || k.TMDB_API_TOKEN || k.TMDB_API_KEY || "";
    const fanartVal = k.FANART_API_KEY || k.FANART_CLIENT_KEY || k.FANART_PERSONAL_KEY || "";
    const subdlVal = k.SUBDL_API_KEY || "";
    const subsourceVal = k.SUBSOURCE_API_KEY || "";
    const hasTmdb = !!tmdbVal;
    const hasFanart = !!fanartVal;
    const hasSubdl = !!subdlVal;
    const hasSubsource = !!subsourceVal;
    return {
      tmdb: hasTmdb,
      fanart: hasFanart,
      subdl: hasSubdl,
      subsource: hasSubsource,
      any: hasTmdb || hasFanart || hasSubdl || hasSubsource,
      previews: {
        tmdb: maskKey(tmdbVal),
        fanart: maskKey(fanartVal),
        subdl: maskKey(subdlVal),
        subsource: maskKey(subsourceVal),
      },
    };
  }

  function tmdbAuth() {
    const k = loadKeys();
    const raw = k.TMDB_READ_TOKEN || k.TMDB_API_TOKEN || k.TMDB_API_KEY || "";
    if (!raw) return null;
    if (raw.startsWith("eyJ") || raw.length > 64) return { bearer: raw };
    return { apiKey: raw };
  }

  async function fetchTmdb(pathname, search) {
    const cacheKey = pathname + search;
    const hit = tmdbCache.get(cacheKey);
    if (hit && Date.now() - hit.at < 30 * 60 * 1000) return hit;

    const auth = tmdbAuth();
    if (auth) {
      try {
        const rel = pathname.replace(/^\/tmdb\/?/, "");
        const target = new URL(`${TMDB_BASE}/${rel}${search}`);
        const headers = { Accept: "application/json", "User-Agent": UA };
        if (auth.bearer) headers.Authorization = `Bearer ${auth.bearer}`;
        else target.searchParams.set("api_key", auth.apiKey);
        const r = await fetch(target.href, { signal: AbortSignal.timeout(8000), headers });
        const body = Buffer.from(await r.arrayBuffer());
        if (r.ok) {
          const entry = { status: r.status, type: r.headers.get("content-type") || "application/json", body, at: Date.now() };
          if (tmdbCache.size >= 300) tmdbCache.delete(tmdbCache.keys().next().value);
          tmdbCache.set(cacheKey, entry);
          return entry;
        }
        // Only fall back to relay on auth/rate errors, return 404 directly
        if (r.status === 404) return { status: 404, type: "application/json", body };
      } catch (_) {}
    }

    // Fallback to cloudRelay
    const r = await fetch(cloudRelay + pathname + search, {
      signal: AbortSignal.timeout(8500),
      headers: { Origin: "https://k3bora.github.io", Accept: "application/json" },
    });
    const body = Buffer.from(await r.arrayBuffer());
    const entry = { status: r.status, type: r.headers.get("content-type") || "application/json", body, at: Date.now() };
    if (r.ok) {
      if (tmdbCache.size >= 300) tmdbCache.delete(tmdbCache.keys().next().value);
      tmdbCache.set(cacheKey, entry);
    }
    return entry;
  }

  async function fetchFanart({ media, tmdb, tvdb, lang }) {
    const k = loadKeys();
    const project = k.FANART_API_KEY || "";
    const personal = k.FANART_CLIENT_KEY || k.FANART_PERSONAL_KEY || "";
    if (!project && !personal) return { ok: false, reason: "no_key" };
    const mt = media === "tv" || media === "series" ? "tv" : "movie";
    let ident = mt === "tv" ? String(tvdb || "").trim() : String(tmdb || "").trim();

    // Resolve tvdb_id from TMDB external_ids if needed
    if (mt === "tv" && !ident && tmdb) {
      try {
        const ext = await fetchTmdb(`/tmdb/tv/${encodeURIComponent(tmdb)}/external_ids`, "");
        if (ext.status === 200) {
          const parsed = JSON.parse(ext.body.toString("utf8"));
          if (parsed?.tvdb_id) ident = String(parsed.tvdb_id);
        }
      } catch (_) {}
    }
    if (!ident) return { ok: false, reason: "no_id" };

    const cacheKey = `${mt}:${ident}:${lang || "en"}`;
    const hit = fanartCache.get(cacheKey);
    if (hit && Date.now() - hit.at < 15 * 60 * 1000) return hit.val;

    const resource = mt === "tv" ? "tv" : "movies";
    const params = new URLSearchParams();
    if (project) params.set("api_key", project);
    if (personal) params.set(project ? "client_key" : "api_key", personal);

    try {
      const r = await fetch(`${FANART_BASE}/${resource}/${encodeURIComponent(ident)}?${params}`, {
        signal: AbortSignal.timeout(7000),
        headers: { "User-Agent": UA, Accept: "application/json" },
      });
      if (!r.ok) return { ok: false, status: r.status };
      const data = await r.json();
      const logoRows = mt === "tv"
        ? [...(data.hdtvlogo || []), ...(data.clearlogo || [])]
        : [...(data.hdmovielogo || []), ...(data.movielogo || [])];
      const bgRows = mt === "tv" ? (data.showbackground || []) : (data.moviebackground || []);
      const posterRows = mt === "tv" ? (data.tvposter || []) : (data.movieposter || []);
      const val = {
        ok: true,
        logo: rankFanartLogo(logoRows, lang || "en"),
        backdrop: rankFanart(bgRows, true),
        poster: rankFanart(posterRows, false),
      };
      if (fanartCache.size >= 150) fanartCache.delete(fanartCache.keys().next().value);
      fanartCache.set(cacheKey, { at: Date.now(), val });
      return val;
    } catch (_) {
      return { ok: false, reason: "network" };
    }
  }

  async function searchSubtitles({ title, media, year, tmdb, season, episode, lang, release, fps }) {
    const k = loadKeys();
    const code = String(lang || "AR").trim().toUpperCase();
    const isTv = media === "series" || media === "tv" || media === "episode";
    const results = [];
    const errors = [];

    // 1) SubDL
    if (k.SUBDL_API_KEY) {
      try {
        const params = new URLSearchParams({
          api_key: k.SUBDL_API_KEY,
          type: isTv ? "tv" : "movie",
          languages: code,
          subs_per_page: "20",
          releases: "1",
          unpack: "1",
          client: "custom_integration",
        });
        if (tmdb) params.set("tmdb_id", String(tmdb));
        else if (title) {
          params.set("film_name", String(title));
          if (year) params.set("year", String(year));
        }
        if (isTv) {
          if (season) params.set("season_number", String(season));
          if (episode) params.set("episode_number", String(episode));
        }
        const r = await fetch(`${SUBDL_SEARCH}?${params}`, {
          signal: AbortSignal.timeout(12000),
          headers: { Accept: "application/json", "User-Agent": UA },
        });
        const j = await r.json();
        if (j?.status && Array.isArray(j.subtitles)) {
          for (const row of j.subtitles) {
            const release = String(row.release_name || row.name || "Subtitle");
            for (const f of row.unpack_files || []) {
              if (!f?.url) continue;
              const fsNum = Number(f.season) || 0;
              const feNum = Number(f.episode) || 0;
              if (isTv && season && fsNum && fsNum !== Number(season)) continue;
              if (isTv && episode && feNum && feNum !== Number(episode)) continue;
              const fmt = String(f.format || "").toLowerCase();
              const score = 100 + (episode && feNum === Number(episode) ? 50 : 0) + (fmt === "srt" ? 10 : 0);
              results.push({
                provider: "SubDL",
                name: String(f.name || release),
                lang: code,
                format: fmt || "srt",
                url: String(f.url),
                archive: false,
                score,
              });
            }
            if (row.url) {
              results.push({
                provider: "SubDL",
                name: release,
                lang: code,
                format: "zip",
                url: String(row.url),
                archive: true,
                score: 40 + (episode && Number(row.episode) === Number(episode) ? 30 : 0),
              });
            }
          }
        }
      } catch (e) {
        errors.push("SubDL: " + (e.message || e));
      }
    }

    // 2) SubSource
    if (k.SUBSOURCE_API_KEY) {
      try {
        const headers = { Accept: "application/json", "X-API-Key": k.SUBSOURCE_API_KEY, "User-Agent": UA };
        const qParams = new URLSearchParams({ searchType: tmdb ? "tmdb" : "text" });
        if (tmdb) qParams.set("tmdb", String(tmdb));
        else qParams.set("q", String(title || ""));
        if (isTv) qParams.set("type", "tvseries");
        else qParams.set("type", "movie");
        const sr = await fetch(`${SUBSOURCE_BASE}/movies/search?${qParams}`, { signal: AbortSignal.timeout(10000), headers });
        const sj = await sr.json();
        const movies = sj?.data || [];
        const target = movies[0];
        if (target?.movieId || target?.id) {
          const mid = target.movieId || target.id;
          const sp = new URLSearchParams({ movieId: String(mid), language: SUBSOURCE_LANG[code] || "arabic", limit: "20" });
          if (isTv && season) sp.set("season", String(season));
          const lr = await fetch(`${SUBSOURCE_BASE}/subtitles?${sp}`, { signal: AbortSignal.timeout(10000), headers });
          const lj = await lr.json();
          for (const row of lj?.data || []) {
            const sid = row.subtitleId || row.id;
            if (!sid) continue;
            const rel = Array.isArray(row.releaseInfo) ? row.releaseInfo.join(" ") : String(row.releaseInfo || row.release_name || row.title || "SubSource");
            let score = 80;
            if (isTv && season && episode) {
              const epTag = new RegExp(`S0*${season}\\s*[-_. ]?E0*${episode}\\b`, "i");
              if (epTag.test(rel)) score += 60;
            }
            results.push({
              provider: "SubSource",
              name: rel,
              lang: code,
              format: "srt",
              subtitleId: String(sid),
              archive: true,
              score,
            });
          }
        }
      } catch (e) {
        errors.push("SubSource: " + (e.message || e));
      }
    }

    // Smart Auto-Sync scoring: match release source, resolution, codec/group, FPS & prefer non-HI
    const relSrc = String(release || title || "").toLowerCase();
    const wantWeb = /web-?dl|webrip|nf|amzn|dsnp|atvp|hmax/i.test(relSrc);
    const wantBluray = /blu-?ray|bdrip|brrip|remux/i.test(relSrc);
    const want4k = /2160p|4k|uhd/i.test(relSrc);
    const want1080 = /1080p|fhd/i.test(relSrc);
    const want720 = /720p/i.test(relSrc);
    const wantHevc = /hevc|x265|h\.?265/i.test(relSrc);
    const wantFps = parseFloat(String(fps || "")) || 0;
    for (const row of results) {
      const n = String(row.name || "").toLowerCase();
      let bonus = 0;
      if (wantWeb && /web-?dl|webrip|nf|amzn|dsnp|atvp/i.test(n)) bonus += 45;
      else if (wantBluray && /blu-?ray|bdrip|brrip|remux/i.test(n)) bonus += 45;
      else if (!wantWeb && !wantBluray && /web-?dl|blu-?ray|webrip/i.test(n)) bonus += 15;
      if (want4k && /2160p|4k|uhd/i.test(n)) bonus += 25;
      else if (want1080 && /1080p|fhd/i.test(n)) bonus += 25;
      else if (want720 && /720p/i.test(n)) bonus += 20;
      if (wantHevc && /hevc|x265|h\.?265/i.test(n)) bonus += 18;
      if (wantFps >= 24.5 && wantFps <= 25.5 && /25\s*fps|pal/i.test(n)) bonus += 30;
      if (wantFps >= 23 && wantFps <= 24.2 && /23\.976|24\s*fps|ntsc/i.test(n)) bonus += 30;
      if (/(?:hi|sdh|hearing)/i.test(n)) bonus -= 12;
      row.score = (row.score || 0) + bonus;
    }
    results.sort((a, b) => (b.score || 0) - (a.score || 0));
    if (results.length) results[0].bestMatch = true;
    return {
      ok: true,
      configured: !!(k.SUBDL_API_KEY || k.SUBSOURCE_API_KEY),
      results: results.slice(0, 25),
      errors,
    };
  }

  async function downloadSubtitle({ provider, url, subtitleId, archive, format, episode, title, lang }) {
    const k = loadKeys();
    let dlUrl = String(url || "").trim();
    const headers = { "User-Agent": UA, Accept: "*/*" };
    if (provider === "SubSource" && subtitleId) {
      if (!k.SUBSOURCE_API_KEY) throw new Error("SubSource key not configured");
      dlUrl = `${SUBSOURCE_BASE}/subtitles/${encodeURIComponent(subtitleId)}/download`;
      headers["X-API-Key"] = k.SUBSOURCE_API_KEY;
    } else if (dlUrl.startsWith("/")) {
      dlUrl = SUBDL_DOWNLOAD + dlUrl;
    }
    if (!/^https?:\/\//i.test(dlUrl)) throw new Error("Invalid subtitle URL");

    const r = await fetch(dlUrl, { signal: AbortSignal.timeout(15000), headers });
    if (!r.ok) throw new Error("Subtitle download failed (HTTP " + r.status + ")");
    const buf = Buffer.from(await r.arrayBuffer());
    if (buf.length > 8 * 1024 * 1024) throw new Error("Subtitle download too large");

    let raw = buf;
    let ext = format && /^[a-z0-9]{2,4}$/i.test(format) && format !== "zip" ? "." + format.toLowerCase() : ".srt";
    const isZip = archive || (buf.length >= 2 && buf[0] === 0x50 && buf[1] === 0x4b);
    if (isZip) {
      const extracted = extractZipSubtitle(buf, Number(episode) || 0);
      if (!extracted) throw new Error("No supported subtitle found inside archive");
      raw = extracted.raw;
      ext = extracted.ext;
    }
    const text = decodeSubtitleText(raw).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    fs.mkdirSync(subsDir, { recursive: true });
    const hash = crypto.createHash("sha1").update(`${title || ""}|${lang || ""}|${dlUrl}`).digest("hex").slice(0, 16);
    const fileName = `sub-${hash}${ext}`;
    const fullPath = path.join(subsDir, fileName);
    fs.writeFileSync(fullPath, text, "utf8");
    return { ok: true, path: fullPath, file: fileName, vttUrl: `/__api/subtitles/vtt?file=${encodeURIComponent(fileName)}` };
  }

  function readVtt(fileName) {
    const safe = path.basename(String(fileName || ""));
    if (!/^sub-[a-f0-9]+\.(srt|vtt|ass|ssa)$/i.test(safe)) return null;
    const full = path.join(subsDir, safe);
    if (!fs.existsSync(full)) return null;
    return srtToVtt(fs.readFileSync(full, "utf8"));
  }

  function exportConfText() {
    const k = loadKeys();
    const lines = [];
    for (const name of KNOWN_KEYS) {
      const val = String(k[name] || "").trim();
      if (val) lines.push(`${name}=${val}`);
    }
    return lines.length ? lines.join("\n") + "\n" : "";
  }
  return { status, saveKeys, clearKeys, exportConfText, parseApiKeysConf, fetchTmdb, fetchFanart, searchSubtitles, downloadSubtitle, readVtt, subsDir };
}
