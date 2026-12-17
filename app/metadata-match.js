// Catalogue identity & TMDB search rules ported from Enigma2 title_clean.py + tmdb_impl.py,
// enhanced with portal language auto-detection + TMDB translations/alternative_titles verification
// so localized Spanish/French/German/Italian/Turkish/Portuguese/Russian/Arabic titles match accurately.
// Runs inside bundle/web/engine.js (spliced by server.js) and uses window.usTitleClean when present.
function desktopProviderBackdrop(value, row, provider, profile) {
  const base = provider.c?.base || profile.portal;
  return [value, row.backdrop_url, row.backdrop_urls, row.backdrop, row.backdrop_path]
    .flat()
    .filter(value => typeof value === "string" && value.trim())
    .map(value => imageUrl(value, base))
    .find(Boolean) || "";
}

function desktopDiceSimilarity(a, b) {
  if (!a || !b) return 0;
  if (a === b) return 1;
  if (a.length < 2 || b.length < 2) return 0;
  const bigrams = new Map();
  for (let i = 0; i < a.length - 1; i++) {
    const bg = a.slice(i, i + 2);
    bigrams.set(bg, (bigrams.get(bg) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < b.length - 1; i++) {
    const bg = b.slice(i, i + 2);
    const n = bigrams.get(bg) || 0;
    if (n > 0) {
      bigrams.set(bg, n - 1);
      hits++;
    }
  }
  return (2 * hits) / ((a.length - 1) + (b.length - 1));
}

function desktopEnigmaNorm(value) {
  const tc = typeof window !== "undefined" && window.usTitleClean;
  if (tc && tc.normTitle) return tc.normTitle(value);
  return typeof tmdbNorm === "function" ? tmdbNorm(value) : String(value || "").toLowerCase().trim();
}

function desktopDetectContentLangs(title, item, hint) {
  const langs = [];
  const add = (l) => { if (l && !langs.includes(l)) langs.push(l); };
  const langMap = {
    es: "es-ES", fr: "fr-FR", de: "de-DE", it: "it-IT", pt: "pt-BR",
    tr: "tr-TR", ru: "ru-RU", nl: "nl-NL", pl: "pl-PL", ar: "ar",
    ko: "ko-KR", ja: "ja-JP", zh: "zh-CN", hi: "hi-IN", sv: "sv-SE",
    no: "nb-NO", da: "da-DK", en: "en-US"
  };
  if (hint?.language && langMap[hint.language]) add(langMap[hint.language]);

  const genres = Array.isArray(item?.genres) ? item.genres.map(g => typeof g === "string" ? g : g?.name || "").join(" ") : String(item?.genre || item?.genres || "");
  const sample = `${title || ""} ${genres} ${hint?.overview || ""}`;
  const low = sample.toLowerCase();

  if (/[\u0600-\u06ff]/.test(sample)) add("ar");
  if (/[\u0400-\u04ff]/.test(sample)) add("ru-RU");
  if (/[\uac00-\ud7af]/.test(sample)) add("ko-KR");
  if (/[\u3040-\u30ff]/.test(sample)) add("ja-JP");
  if (/[ğşıİĞŞ]/.test(sample)) add("tr-TR");
  if (/[¿¡ñ]/.test(sample) || /\b(?:ciencia ficci[oó]n|acci[oó]n|aventura|pel[ií]cula|oscura|oscuro|m[aá]s|seg[uú]n|tambi[eé]n|despu[eé]s|contra|entre|sobre|hacia|cuando|mientras|enemigo|historia|familia|muerte|mundo|vida|noche|ciudad)\b/i.test(low)) {
    add("es-ES");
    add("es-MX");
  }
  if (/[œæ]/.test(sample) || /\b(?:avec|dans|pour|mais|comme|aussi|entre|après|avant|monde|guerre|amour|mort|histoire|femme|homme|action|aventure|com[eé]die|drame)\b/i.test(low)) {
    add("fr-FR");
  }
  if (/[ßäöü]/.test(sample) || /\b(?:und|der|die|das|nicht|sich|mit|einem|einer|durch|gegen|über|abenteuer|komödie|krimi)\b/i.test(low)) {
    add("de-DE");
  }
  if (/\b(?:della|delle|degli|nella|questo|questa|anche|dopo|prima|storia|guerra|avventura|azione|commedia|drammatico|fantascienza)\b/i.test(low)) {
    add("it-IT");
  }
  if (/[ãõ]/.test(sample) || /\b(?:tamb[eé]m|depois|contra|sobre|hist[oó]ria|fam[ií]lia|mundo|guerra|a[cç][aã]o|fic[cç][aã]o|com[eé]dia)\b/i.test(low)) {
    add("pt-BR");
  }
  return langs;
}

function desktopMetadataQueries(item, title) {
  const tc = typeof window !== "undefined" && window.usTitleClean;
  const fields = ["_raw_name", "_provider_name", "original_name", "original_title", "o_name", "movie_name", "series_name", "title", "name", "display_name"];
  const seen = new Set();
  const queries = [];
  const pushQuery = (q) => {
    const cleaned = String(q || "").replace(/\s+/g, " ").replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "");
    const key = desktopEnigmaNorm(cleaned);
    if (key.length < 2 || seen.has(key)) return;
    seen.add(key);
    queries.push(cleaned);
  };
  for (const raw of [title, ...fields.map(field => item && item[field])]) {
    if (!raw) continue;
    if (tc && tc.tmdbSearchAliases) {
      for (const alias of tc.tmdbSearchAliases(raw)) {
        pushQuery(alias);
        if (queries.length >= 6) return queries;
      }
    }
    if (typeof tmdbQueries === "function") {
      const variants = tmdbQueries(raw);
      const clean = desktopEnigmaNorm(variants.base);
      const fuller = variants.filter(variant => desktopEnigmaNorm(variant).includes(" ") || !clean.includes(" "));
      for (const query of fuller.length ? fuller : [variants.base]) {
        pushQuery(query);
        if (queries.length >= 6) return queries;
      }
    }
  }
  // If primary query has a colon franchise prefix (e.g. "X-Men: Fénix oscura"), also keep the part after ":" as a fallback alias
  if (queries.length && queries.length < 6 && queries[0].includes(":")) {
    const afterColon = queries[0].split(":").slice(1).join(":").trim();
    if (afterColon.split(/\s+/).length >= 2) pushQuery(afterColon);
  }
  return queries;
}

function desktopMetadataHint(item, title, year) {
  const countries = { TR: "tr", KR: "ko", JP: "ja", CN: "zh", IN: "hi", TH: "th", ID: "id", MY: "ms", PH: "tl", EG: "ar", SA: "ar", AE: "ar", FR: "fr", DE: "de", IT: "it", ES: "es", MX: "es", AR: "es", LAT: "es", GB: "en", UK: "en", US: "en", RU: "ru", NL: "nl", PL: "pl", PT: "pt", BR: "pt", SE: "sv", NO: "no", DK: "da" };
  const tags = [...String(title || "").matchAll(/(?:^|[[(_|\s-])([A-Z]{2,3})(?=$|[\])_|\s-])/g)].map(match => match[1]);
  const country = [item?.country_code, item?.origin_country, ...tags]
    .flat().map(code => String(code || "").toUpperCase()).find(code => countries[code]) || "";
  const imdb = [item?.imdb_id, item?.imdb, item?.external_imdb_id]
    .map(value => String(value || "").match(/tt\d{5,10}\b/i)?.[0].toLowerCase()).find(Boolean) || "";
  const tmdb = [item?.tmdb_id, item?.tmdbid, item?.tmdb]
    .map(value => String(value || "").match(/(?:^|[/\s])([1-9]\d{1,8})(?!\d)/)?.[1]).find(Boolean) || "";
  const tc = typeof window !== "undefined" && window.usTitleClean;
  const resolvedYear = year || (tc && tc.extractYear ? tc.extractYear(title) : "") || "";
  return { country: country === "UK" ? "GB" : country, language: countries[country] || "", imdb, tmdb, year: resolvedYear, overview: String(item?.overview || item?.plot || item?.description || "") };
}

function desktopWordOverlap(a, b, minimumLength = 0, compareUnion = false) {
  const words = value => new Set(desktopEnigmaNorm(value).split(" ").filter(word => word.length > minimumLength));
  const left = words(a), right = words(b);
  if (!left.size || !right.size) return 0;
  const shared = [...left].filter(word => right.has(word)).length;
  return shared / Math.max(1, compareUnion ? left.size + right.size - shared : Math.max(left.size, right.size));
}

function desktopMetadataScore(query, row, type, requested, hint, imdbMatch, extraNames) {
  const title = desktopEnigmaNorm(query);
  if (!title) return 0;
  const rawNames = [row.title || row.name, row.original_title || row.original_name];
  if (Array.isArray(extraNames)) rawNames.push(...extraNames);
  const names = [...new Set(rawNames.map(desktopEnigmaNorm).filter(Boolean))];
  if (!names.length) return 0;

  const exact = names.includes(title);
  const overlap = Math.max(0, ...names.map(name => desktopWordOverlap(title, name)));
  const dice = Math.max(0, ...names.map(name => desktopDiceSimilarity(title, name)));
  const arabic = /[\u0600-\u06ff]/.test(query);
  const qTokens = title.split(" ").filter(Boolean);
  const multiword = qTokens.length >= 2;

  const suffix = names.some(name => name.startsWith(title + " ") || title.startsWith(name + " ") || name.endsWith(" " + title) || title.endsWith(" " + name));
  const subset = multiword && names.some(name => {
    const cTokens = name.split(" ").filter(Boolean);
    if (cTokens.length < qTokens.length || cTokens.length - qTokens.length > 3) return false;
    const cSet = new Set(cTokens);
    return qTokens.every(tok => cSet.has(tok));
  });

  // Enigma2 tmdb_impl.py strong title gate: exact, prefix/suffix, subset, or high fuzzy similarity
  const strong = exact ||
    (multiword && (suffix || subset || overlap >= .72 || (overlap >= .62 && dice >= .78) || (arabic && dice >= .76))) ||
    (!multiword && title.length >= 6 && dice >= .86);

  const actualYear = yearOf(type === "tv" ? row.first_air_date : row.release_date);
  const distance = hint.year && actualYear ? Math.abs(Number(hint.year) - Number(actualYear)) : null;
  const countryMatch = !!hint.country && (row.origin_country?.includes(hint.country) ||
    row.production_countries?.some(entry => entry.iso_3166_1 === hint.country) ||
    hint.language === row.original_language);
  const description = hint.overview.length >= 24 && String(row.overview || "").length >= 24 ?
    desktopWordOverlap(hint.overview, row.overview, 2, true) : 0;
  const pop = Number(row.popularity) || 0;
  const yearConflict = distance !== null && distance >= 3;

  // Accept verified multiword matches, exact matches with year/country/plot/Arabic-lang,
  // or prominent single-word exact matches when no year/country contradicts them.
  const singleWordOk = exact && !yearConflict && (
    distance === 0 || distance === 1 || countryMatch || description >= .16 ||
    (arabic && row.original_language === "ar") ||
    (pop >= 8 && (!hint.country || countryMatch))
  );

  const verified = imdbMatch || (strong && !yearConflict && (multiword || singleWordOk));
  if (!verified) return 0;

  const yearBonus = distance === 0 ? .16 : distance === 1 ? .05 : 0;
  const countryBonus = countryMatch ? .12 : 0;
  const plotBonus = description >= .28 ? .16 : description >= .16 ? .08 : 0;
  const shape = exact ? 1 : suffix ? .96 : subset ? .91 : Math.max(overlap, dice);
  const score = shape + yearBonus + countryBonus + plotBonus - (type === requested ? 0 : .22) + Math.min(.025, pop / 12000);
  if (!imdbMatch && type !== requested && score < .84 && !(exact && (countryMatch || yearBonus > 0))) return 0;
  return imdbMatch ? 2 : score;
}

async function desktopFindMetadata(title, year, media, item, language, get) {
  const requested = media === "series" ? "tv" : "movie";
  const alternate = requested === "tv" ? "movie" : "tv";
  const queries = desktopMetadataQueries(item, title);
  if (!queries.length) return null;
  const hint = desktopMetadataHint(item, title, year);
  const wantedYear = hint.year || year || "";
  const contentLangs = desktopDetectContentLangs(title, item, hint);

  let best = null;
  const rawCandidates = new Map();
  const trackCandidate = (row, type, rank) => {
    if (!row?.id || row.adult === true) return;
    const key = type + ":" + row.id;
    const actualYear = yearOf(type === "tv" ? row.first_air_date : row.release_date);
    const dist = wantedYear && actualYear ? Math.abs(Number(wantedYear) - Number(actualYear)) : null;
    if (dist !== null && dist >= 3) return;
    const priority = (type === requested ? 10 : 0) + (dist === 0 ? 12 : dist === 1 ? 6 : 0) + Math.max(0, 6 - rank) + Math.min(4, (Number(row.popularity) || 0) / 25);
    const prev = rawCandidates.get(key);
    if (!prev || priority > prev.priority) rawCandidates.set(key, { row, type, priority, dist });
  };

  const record = (rows, type, query, imdbMatch = false, extraNames = null) => {
    const list = (rows || []).slice(0, 20);
    for (let idx = 0; idx < list.length; idx++) {
      const row = list[idx];
      if (!row?.id || row.adult === true) continue;
      if (idx < 6) trackCandidate(row, type, idx);
      const score = desktopMetadataScore(query, row, type, requested, hint, imdbMatch, extraNames);
      if (score && (!best || score > best.score)) best = { row, type, score };
    }
  };

  // Direct authoritative TMDB ID from portal (trust unless year severely contradicts)
  if (hint.tmdb) {
    for (const t of [requested, alternate]) {
      const row = await get(t + "/" + hint.tmdb, { language });
      if (row && row.id) {
        const actualYear = yearOf(t === "tv" ? row.first_air_date : row.release_date);
        const dist = wantedYear && actualYear ? Math.abs(Number(wantedYear) - Number(actualYear)) : null;
        if (dist === null || dist <= 3) return { row, type: t, score: 2 };
      }
    }
  }
  if (hint.imdb) {
    const found = await get("find/" + hint.imdb, { external_source: "imdb_id", language });
    record(found?.[requested + "_results"], requested, queries[0], true);
    record(found?.[alternate + "_results"], alternate, queries[0], true);
    if (best?.score === 2) return best;
  }

  // Search languages: detected portal/content language first (e.g. es-ES for Spanish portals),
  // plus UI language (ar) and en-US so localized titles match on the very first pass.
  const searchLangs = (q) => {
    const langs = [];
    const push = (l) => { if (l && !langs.includes(l)) langs.push(l); };
    const hasAr = /[\u0600-\u06ff]/.test(q) || /[\u0600-\u06ff]/.test(String(title || ""));
    if (hasAr) {
      push(language || "ar");
      push("en-US");
    } else {
      for (const cl of contentLangs.slice(0, 2)) push(cl);
      push("en-US");
      if (language && language !== "en-US" && /[^\x00-\x7f]/.test(q)) push(language);
    }
    return langs;
  };

  const search = (type, query, scoped, lang) => {
    const params = { query, language: lang || "en-US", include_adult: "false" };
    if (scoped && wantedYear) params[type === "tv" ? "first_air_date_year" : "year"] = wantedYear;
    return get("search/" + type, params);
  };

  let firstCallOk = true;
  // Stage 1: requested media type across cleaned queries (with year, then without)
  for (let i = 0; i < queries.length; i++) {
    const query = queries[i];
    const attempts = wantedYear ? [true, false] : [false];
    for (const scoped of attempts) {
      for (const lang of searchLangs(query)) {
        const res = await search(requested, query, scoped, lang);
        if (i === 0 && !res) firstCallOk = false;
        record(res?.results, requested, query);
        if (best?.score >= 1.0) return best;
      }
      if (!firstCallOk) return best;
      if (best?.score >= .92) break;
    }
    if (best?.score >= .90) break;
  }

  // Stage 2: alternate media type (movie <-> tv) when requested match is weak or missing
  if (!best || best.score < .86) {
    for (const query of queries.slice(0, 3)) {
      for (const lang of searchLangs(query)) {
        const res = await search(alternate, query, !!wantedYear, lang);
        record(res?.results, alternate, query);
        if (best?.type === alternate && best.score >= .88) return best;
      }
    }
  }

  // Stage 3: multi-search last resort (even when provider year was wrong/misfiled)
  if (!best || best.score < .72) {
    for (const lang of searchLangs(queries[0])) {
      const rows = (await search("multi", queries[0], false, lang))?.results || [];
      for (const type of [requested, alternate]) {
        record(rows.filter(row => row.media_type === type), type, queries[0]);
      }
      if (best?.score >= .86) break;
    }
  }

  // Stage 4: Localized title verification via TMDB /translations + /alternative_titles
  // Handles ANY foreign/regional title (e.g. "X-Men: Fénix oscura" -> "Dark Phoenix") where
  // TMDB's search index already found the right movie/series under an en-US or ar search.
  if ((!best || best.score < .80) && rawCandidates.size) {
    const top = [...rawCandidates.values()]
      .sort((a, b) => b.priority - a.priority)
      .slice(0, 3);
    for (const cand of top) {
      const extraNames = [];
      const tr = await get(cand.type + "/" + cand.row.id + "/translations", {});
      for (const entry of (tr?.translations || [])) {
        const t = entry?.data?.title || entry?.data?.name;
        if (t) extraNames.push(t);
      }
      if (extraNames.length) {
        for (const q of queries.slice(0, 3)) {
          record([cand.row], cand.type, q, false, extraNames);
        }
        if (best?.score >= .90) return best;
      }
      const alt = await get(cand.type + "/" + cand.row.id + "/alternative_titles", {});
      const altList = (alt?.titles || alt?.results || []).map(a => a?.title).filter(Boolean);
      if (altList.length) {
        for (const q of queries.slice(0, 3)) {
          record([cand.row], cand.type, q, false, altList);
        }
        if (best?.score >= .90) return best;
      }
    }
  }

  return best;
}

function desktopProviderIdentity(info) {
  return Object.fromEntries(
    ["tmdb_id", "tmdbid", "tmdb", "imdb_id", "imdb", "original_title", "original_name", "country_code", "origin_country"]
      .filter(key => info[key])
      .map(key => [key, info[key]])
  );
}
