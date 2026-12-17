/* Ultra Stalker for Windows — Enigma2 Title Cleaner (ported from title_clean.py).
   Provides conservative catalogue/search cleaning and aggressive display-only cleaning
   while protecting real titles like [REC], (500) Days of Summer, X-Men, 1917, Top Gun. */
(function (root) {
  "use strict";

  const TECH = new Set([
    "4k","8k","uhd","fhd","hd","2160p","1080p","720p","3840p","4320p",
    "hdr","hdr10","dolby","atmos","hevc","h265","h264","avc","top","vip",
    "subs","sub","dub","dubs","raw","bluray","bdrip","brrip","hdrip","webrip","webdl",
    "x264","x265","multi","audio","vod","movie","movies","series","tv",
    "ar","en","tr","s","do","fr","de","es","it","pl","nl","ru","pt","br","us","uk","eg","ksa","uae",
    "der","ger","deu","lat","ara","eng","tur","kor","jpn","ind","arabic","english","turkish","مترجم","مدبلج"
  ]);

  const STOP_HEADS = new Set([
    "the","a","an","of","in","on","at","to","and","for",
    "le","la","les","el","al","de","du","der","die","das","il","un","une","los","las","mr","mrs","dr","st"
  ]);

  const DISPLAY_NOISE = new Set([
    "4k","8k","uhd","fhd","hd","sd","2160p","1440p","1080p","720p","576p","480p",
    "hdr","hdr10","hdr10+","dv","dolbyvision","dolby","vision","atmos",
    "hevc","avc","av1","h264","h265","x264","x265","10bit","8bit",
    "webdl","webrip","web","dl","rip","bluray","blurayrip","bdrip","brrip","bdremux","remux","hdtv","cam","camrip","ts","telesync",
    "aac","aac2","aac20","aac51","ac3","eac3","dd","ddp","ddp51","dts","dtshd","truehd","audio","dual","multi",
    "subs","sub","subtitle","subtitles","dub","dubs","dubbed","raw",
    "arabic","english","korean","japanese","chinese","hindi","tamil","telugu","thai","turkish","french","german","spanish","italian","portuguese","russian",
    "ara","eng","kor","jpn","chn","hin","tam","tel","tha","tur","fre","fra","ger","deu","spa","ita","por","rus",
    "netflix","nf","amazon","amzn","prime","primevideo","disney","disney+","dsnp","hbo","max","hmax","appletv","appletv+","aptv","shahid","watchit","osn","starzplay",
    "vip","top","vod","movie","movies","film","films","series","tv","new","latest","exclusive","premiere","pure",
    "مترجم","مدبلج","مترجمة","مدبلجة","حصري","حصريا","حصرياً","حصريًا","جديد","قريبا","قريباً","قريبًا","افلام","أفلام","فيلم","مسلسلات","مسلسل"
  ]);

  const DISPLAY_AMBIGUOUS = new Set(["ar","en","tr","fr","de","es","it","pt","ru","us","uk","in","kr","jp","cn","eg","ae","sa","br"]);
  const DISPLAY_REALWORDS = new Set(["max","web","ts","dd","dual","multi","audio","vision","dolby","sub","dub","raw","top","vip","new","latest","exclusive","premiere","film","films","prime","hbo","disney","netflix","amazon","cam","shahid","osn","pure","movie","movies","series","tv","vod"]);
  const DISPLAY_BARE_SAFE = new Set([...DISPLAY_NOISE].filter((w) => !DISPLAY_AMBIGUOUS.has(w) && !DISPLAY_REALWORDS.has(w)));

  const ROUTE_LANG = "(?:DE|DER|GER|DEU|FR|ES|IT|TR|PL|NL|RU|PT|BR|AR|ARA|EN|ENG|UK|US|EG|KSA|SE|NO|DK|FI|GR|RO|HU|CZ|IN)";
  const ROUTE_LANG_STRICT = "(?:DE|DER|GER|DEU|FR|ES|TR|PL|NL|RU|PT|BR|AR|ARA|EN|ENG|SE|DK|FI|GR|RO|HU|CZ)";
  const ROUTE_TECH = "(?:DV|HDR(?:10)?|PLUS|4K|8K|UHD|FHD|HD|SD|VIP|TOP|3D|ATMOS|HEVC|MULTI|SUBS?|DUBS?|RAW|NF|AMZ|AMZN|DSNP|ATVP|HMAX|PMTP|MOVIES?|SERIES|VOD|WEB|DL)";
  const ROUTE_PREFIX_RE = new RegExp("^\\s*" + ROUTE_LANG + "(?:[\\s\\-_/+]+" + ROUTE_TECH + ")+\\+?\\s*[-_/|:]+\\s+(?=\\S)", "i");
  const ROUTE_PREFIX_RE2 = new RegExp("^\\s*" + ROUTE_LANG + "(?:[\\s\\-_/+]+" + ROUTE_TECH + ")+\\+?\\s+-\\s+(?=\\S)", "i");
  const ROUTE_HEAD_RE = new RegExp("^(?:" + ROUTE_LANG + "|" + ROUTE_TECH + "|AS|D|A|PM|DE|SD)$", "i");
  const ANNOUNCE_SRC = "(?:قريب(?:ا|اً|ًا)?|حصري(?:ا|اً|ًا)?|جديد|قادم|يعرض\\s+الآن|مترجم|مدبلج|soon|coming\\s+soon|new|exclusive|premiere)";

  const BRACKET_MAP = {
    "\uff08": "(", "\uff09": ")", "\ufe59": "(", "\ufe5a": ")",
    "\uff3b": "[", "\uff3d": "]", "\ufe47": "[", "\ufe48": "]",
    "\uff5b": "{", "\uff5d": "}", "\ufe5b": "{", "\ufe5c": "}",
    "\ufd3e": "(", "\ufd3f": ")", "\u2768": "(", "\u2769": ")",
    "\u27ee": "(", "\u27ef": ")"
  };
  const BRACKET_RE = /[\uff08\uff09\ufe59\ufe5a\uff3b\uff3d\ufe47\ufe48\uff5b\uff5d\ufe5b\ufe5c\ufd3e\ufd3f\u2768\u2769\u27ee\u27ef]/g;
  const BIDI_RE = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/g;
  const EDGE_EMOJI_START = /^[\s\u2600-\u27ff\u2b00-\u2bff\u{1F000}-\u{1FAFF}★☆✦✧◆◇●○■□▶▷►]+/u;
  const EDGE_EMOJI_END = /[\s\u2600-\u27ff\u2b00-\u2bff\u{1F000}-\u{1FAFF}★☆✦✧◆◇●○■□▶▷►]+$/u;

  function normalizeDigits(value) {
    return String(value || "").replace(/[٠-٩۰-۹]/g, (d) => String(d.charCodeAt(0) & 15));
  }

  function normalizeDisplayBrackets(value) {
    return String(value || "").replace(BIDI_RE, "").replace(BRACKET_RE, (ch) => BRACKET_MAP[ch] || ch);
  }

  function trimEdges(s) {
    return String(s || "").replace(/^[\s\-_|┃•·:._]+|[\s\-_|┃•·:._]+$/g, "");
  }

  function stripUnbalanced(text) {
    let t = String(text || "").replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "");
    const pairs = { ")": "(", "]": "[", "}": "{" };
    const closers = { "(": ")", "[": "]", "{": "}" };
    const count = (str, ch) => str.split(ch).length - 1;
    for (let i = 0; i < 8; i++) {
      const old = t;
      if (t && "([{".includes(t[t.length - 1])) t = t.slice(0, -1).replace(/[\s\-_|:.]+$/, "");
      if (t && ")]}".includes(t[0])) t = t.slice(1).replace(/^[\s\-_|:.]+/, "");
      if (t && pairs[t[t.length - 1]] && count(t, t[t.length - 1]) > count(t, pairs[t[t.length - 1]])) {
        t = t.slice(0, -1).replace(/[\s\-_|:.]+$/, "");
      }
      if (t && closers[t[0]] && count(t, t[0]) > count(t, closers[t[0]])) {
        t = t.slice(1).replace(/^[\s\-_|:.]+/, "");
      }
      if (t === old) break;
    }
    return t;
  }

  function knownRouteHead(prefix) {
    return ROUTE_HEAD_RE.test(String(prefix || "").split(/[-_]/)[0] || "");
  }

  function stripRoutePrefix(text) {
    for (const rx of [ROUTE_PREFIX_RE, ROUTE_PREFIX_RE2]) {
      const n = text.replace(rx, "");
      if (n.trim() && n !== text) return n;
    }
    return text;
  }

  function displayToken(v) {
    return String(v || "").trim().toLowerCase()
      .replace(/h\.264/g, "h264").replace(/h\.265/g, "h265")
      .replace(/dolby vision/g, "dolbyvision")
      .replace(/[._\-\s]+/g, "");
  }

  function innerIsVocabNoise(inner) {
    const low = String(inner || "").trim().toLowerCase();
    if (!low) return true;
    if (/^(?:19|20)\d{2}$/.test(low)) return true;
    if (new RegExp("^" + ANNOUNCE_SRC + "$", "i").test(low)) return true;
    const words = low.split(/[^\p{L}\p{N}+]+/u).filter(Boolean);
    if (!words.length) return true;
    return words.every((w) => {
      const n = displayToken(w);
      return DISPLAY_NOISE.has(w) || DISPLAY_NOISE.has(n) || DISPLAY_AMBIGUOUS.has(w) ||
        /^(?:\d{3,4}p|[48]k|hdr10?\+?|h\.?26[45]|x26[45]|10bit|8bit)$/i.test(w);
    });
  }

  function displayIsNoiseSegment(value) {
    const raw = String(value || "").replace(/^[\s\-_|┃:;,.()\[\]{}]+|[\s\-_|┃:;,.()\[\]{}]+$/g, "");
    if (!raw) return true;
    if (/^(?:19|20)\d{2}$/.test(raw)) return true;
    if (/^(?:\d{3,4}p|[48]k|hdr10?\+?|web[ ._-]?(?:dl|rip)|blu[ ._-]?ray|h\.?26[45]|x26[45]|ddp?\s*5[ .]?1|aac\s*[25][ .]?[01]|eac3|ac3|dts(?:[ ._-]?hd)?|10bit|8bit)$/i.test(raw)) return true;
    const words = raw.toLowerCase().split(/[^\p{L}\p{N}+]+/u).filter(Boolean);
    if (!words.length) return true;
    const known = words.filter((w) => {
      const n = displayToken(w);
      return DISPLAY_NOISE.has(w) || DISPLAY_NOISE.has(n) || DISPLAY_AMBIGUOUS.has(w) ||
        /^(?:\d{3,4}p|[48]k|(?:19|20)\d{2})$/i.test(w);
    }).length;
    if (known === words.length) return true;
    if (words.length === 1 && /^[A-Z0-9+]{2,7}$/.test(raw) && !/^\d+$/.test(raw)) return true;
    return false;
  }

  function protectTitleWrappers(value) {
    const text = normalizeDisplayBrackets(value).trim();
    let m = text.match(/^\s*[\(\[\{]\s*([^\)\]\}]{1,60}?)\s*[\)\]\}]\s*(.*)$/);
    if (m) {
      const inner = m[1].trim(), rest = m[2].trim();
      const restLetters = rest.replace(/[^\p{L}\p{N}]+/gu, "").length;
      if (/^\d{1,3}$/.test(inner) && restLetters >= 2 && !/^(?:19|20)\d{2}$/.test(inner)) {
        return (inner + " " + rest).trim();
      }
      if (restLetters <= 3 && !innerIsVocabNoise(inner)) {
        return (inner + " " + rest).trim();
      }
    }
    m = text.match(/^\s*[A-Za-z]{2,3}\s*[-:|┃]\s*[\(\[\{]\s*([^\)\]\}]{2,80}?)\s*[\)\]\}](?:\s*[\[(](?:19|20)\d{2}[\])])?\s*$/);
    if (m && !innerIsVocabNoise(m[1])) return m[1].trim();
    return String(value || "");
  }

  function preferWrappedTitle(original, cleaned) {
    let c = String(cleaned || "").trim();
    const lead = c.match(/^[A-Z0-9]{1,4}\s*[-|:]\s*(?=[\(\[\{])/);
    if (lead) {
      c = c.slice(lead[0].length).trim();
      if (!/[\(\[\{]/.test(c)) return cleaned;
      c = lead[0].slice(0, 2).replace(/[\s\-|:]+/g, "").slice(0, 4) || "X";
    }
    if (!/^[A-Z0-9]{1,4}$/.test(c)) return cleaned;
    const rx = /[\(\[\{]\s*([^()\[\]{}]{3,120}?)\s*[\)\]\}]/g;
    let m;
    while ((m = rx.exec(String(original || ""))) !== null) {
      const seg = m[1].replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "");
      const letters = seg.replace(/[^\p{L}]+/gu, "");
      if (letters.length < 3) continue;
      if (/^(?:19|20)\d{2}|\d{3,4}p|[48]k|hdr10?\+?|uhd|fhd|hd|sd|dv|webrip|web-dl|bluray|subs?|dubs?|dubbed|ar|en|ara|eng|us|usa|uk|eg|egy|ksa|مترجم|مدبلج|قريبا|جديد|حصري$/i.test(seg)) continue;
      if (/^(?:[A-Z]{2,3}|S\d+(?:E\d+)?|\d+)$/i.test(seg)) continue;
      return seg;
    }
    return cleaned;
  }

  function rawDisplayBracketPurge(value) {
    let text = normalizeDisplayBrackets(value).trim();
    if (!text) return text;
    // R101 rescue: "SH (سيدو والحرية)" -> keep the wrapped Arabic title
    const shortCode = "[A-Za-z0-9+._-]{1,8}";
    const wrappedAr = "[^()\\[\\]{}]{2,180}[\\u0600-\\u06ff][^()\\[\\]{}]{1,180}";
    const r1 = new RegExp("^\\s*(" + shortCode + ")\\s*(?:[-|┃•·:]+\\s*)?[\\(\\[\\{]\\s*(" + wrappedAr + ")\\s*[\\)\\]\\}]\\s*$", "i");
    const r2 = new RegExp("^\\s*[\\(\\[\\{]\\s*(" + wrappedAr + ")\\s*[\\)\\]\\}]\\s*(?:[-|┃•·:]+\\s*)?(" + shortCode + ")\\s*$", "i");
    const m1 = text.match(r1), m2 = text.match(r2);
    const cand = m1 ? m1[2].trim() : m2 ? m2[1].trim() : "";
    if (cand && cand.replace(/[^\p{L}\p{N}]+/gu, "").length >= 3 && /[\u0600-\u06ff]/.test(cand)) {
      text = cand;
    }

    for (let i = 0; i < 6; i++) {
      const old = text;
      text = text.replace(/\[[^\[\]]{0,180}\]/g, " ")
        .replace(/\([^()]{0,180}\)/g, " ")
        .replace(/\{[^{}]{0,180}\}/g, " ");
      if (text === old) break;
    }

    const prefixNoise = "(?:" + ANNOUNCE_SRC + "|(?:19|20)\\d{2}|4K|8K|UHD|FHD|HD|2160P|1080P|720P|HDR(?:10)?|WEB[ ._-]?(?:DL|RIP)|SUBS?|DUBBED|DUB|ARABIC|ENGLISH|KOREAN|JAPANESE|CHINESE)";
    const preRx1 = new RegExp("^\\s*[\\(\\[\\{]?\\s*" + prefixNoise + "\\s*[\\)\\]\\}]\\s*[-:|┃•·]*\\s*", "i");
    const preRx2 = new RegExp("^\\s*" + prefixNoise + "\\s*[\\)\\]\\}]\\s*[-:|┃•·]*\\s*", "i");
    for (let i = 0; i < 4; i++) {
      const old = text;
      text = text.replace(preRx1, "").replace(preRx2, "");
      if (text === old) break;
    }
    text = text.replace(new RegExp("\\s+[\\(\\[\\{]\\s*" + prefixNoise + "\\s*$", "i"), "");
    text = text.replace(new RegExp("\\s+" + prefixNoise + "\\s*[\\)\\]\\}]\\s*$", "i"), "");

    const openIdx = text.search(/[\(\[\{]/);
    if (openIdx > 0) {
      const head = trimEdges(text.slice(0, openIdx));
      if (head) text = head;
    }
    text = text.replace(/[\)\]\}]/g, " ").replace(/^[\(\[\{]+/, " ");
    return text.replace(/\s+/g, " ").replace(/^[\s\-_|┃•·:._()\[\]{}]+|[\s\-_|┃•·:._()\[\]{}]+$/g, "");
  }

  const CLEAN_CACHE = new Map();
  function cleanTitle(value) {
    const key = String(value || "");
    if (CLEAN_CACHE.has(key)) return CLEAN_CACHE.get(key);
    let text = stripRoutePrefix(normalizeDigits(key).trim());
    text = text.replace(EDGE_EMOJI_START, "").replace(EDGE_EMOJI_END, "");
    text = text.replace(/^[\[\{(]\s*(?:4K|8K|UHD|FHD|HD|AR|EN|ARA|ENG|VIP|TOP|NEW|MOVIE|MOVIES|SERIES|TV)(?:[-_ /|]+(?:4K|8K|UHD|FHD|HD|AR|EN|ARA|ENG|VIP|TOP|NEW|SUBS?|DUBS?))*\s*[\]\})]\s*[-:|]*\s*/i, "");
    const gm = text.match(/^([A-Z0-9]{2,6}(?:[-_][A-Z0-9]{1,6})*)\s+-\s+(.+)$/);
    if (gm && (gm[1].includes("-") || gm[1].includes("_") || /[\u0600-\u06ff]/.test(gm[2])) && knownRouteHead(gm[1])) {
      text = gm[2].trim();
    }
    text = text.replace(/\[(?:[^\]]*?(?:4K|8K|UHD|FHD|HD|2160P|1080P|720P|HDR|DOLBY|SUB|DUB)[^\]]*?)\]/gi, " ");
    text = text.replace(/\((?:US|USA|UK|GB|EG|EGY|KSA|SA|UAE|AE|KR|KOR|TR|TUR|JP|JPN|CN|CHN|IN|IND|AR|EN|SUBS?|DUB|DUBBED|مترجم|مدبلج)\)/gi, " ");
    text = text.replace(/^\s*[\[(]\s*(?:قريب(?:ا[\u064b-\u0652]?|اً)?|حصري(?:ا[\u064b-\u0652]?|اً)?|جديد|قادم|يعرض\s+الآن|soon|coming\s+soon|new)\s*[\])]+\s*/i, " ");
    text = text.replace(/^\s*(?:قريب(?:ا[\u064b-\u0652]?|اً)?|حصري(?:ا[\u064b-\u0652]?|اً)?|جديد|قادم|يعرض\s+الآن)\s*[-:|]+\s*/i, " ");
    text = text.replace(/[\[(]\s*(?:قريب(?:ا[\u064b-\u0652]?|اً)?|حصري(?:ا[\u064b-\u0652]?|اً)?|جديد|قادم|يعرض\s+الآن|soon|coming\s+soon|new)\s*[\])]/gi, " ");
    text = text.replace(/\((?:19|20)\d{2}\)/g, " ");

    const parts = text.split(/\s[-|:]\s/);
    while (parts.length > 1) {
      const first = parts[0].replace(/[^\p{L}\p{N}+]+/gu, " ").trim().toLowerCase();
      const toks = first.split(/\s+/).filter(Boolean);
      const known = toks.filter((t) => TECH.has(t) || /^(?:4k|8k|\d{3,4}p)$/.test(t)).length;
      if (toks.length >= 2 && known >= Math.max(2, toks.length - 1)) parts.shift();
      else break;
    }
    text = parts.join(" - ");
    text = text.replace(/\s+(?:19|20)\d{2}(?=\s+(?:4K|8K|UHD|FHD|HD|2160P|1080P|720P|HDR|DV|DOVI|WEB|BLU))/gi, " ");
    text = text.replace(/(?<![A-Za-z0-9])(?:4K|8K|UHD|FHD|HD|2160P|1080P|720P|3840P|4320P|HDR(?:10)?\+?|DOLBY[ ._-]?VISION|ATMOS|HEVC|X264|X265|BLU[ ._-]?RAY|BDRIP|BRRIP|HDRIP|WEB[ ._-]?(?:DL|RIP)|MULTI[ ._-]?AUDIO|H\.?(?:264|265)|AR[-_ ]?SUBS?|DUBBED)(?![A-Za-z0-9])/gi, " ");
    for (let i = 0; i < 3; i++) {
      const tail = text.replace(/[\s._-]+(?:SUBS?|DUBS?|RAW|ATMOS|DOLBY(?:[ ._-]?VISION)?)\s*$/i, "");
      if (tail.replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "") && tail !== text && !STOP_HEADS.has(tail.trim().toLowerCase())) text = tail;
      else break;
    }
    text = text.replace(/^(?:#+\s*)?(?:AR|EN|BE|UK|US|EG|KSA|TOP|VIP|MOVIES?|SERIES|TV)(?:[-_ ](?:SUBS?|DUBS?|RAW|4K|8K|UHD|HD|TOP))*\s*[:|\-]+\s*/i, "");
    const route = "(?:DER|GER|DEU|DE|ENG|ARA|LAT|AR|EN|TR|DO|FR|ES|IT|PL|NL|RU|PT|BR|US|UK|EG|KSA|UAE|GR|RO|HU|CZ|FI|DK|SE|NF|AMZN?|DSNP|ATVP|HMAX|DV|SUBS?|DUBS?|RAW|4K|8K|UHD|FHD|HD|VIP|TOP)";
    text = text.replace(new RegExp("^(?:" + route + ")(?:[-_/](?:" + route + ")){0,4}\\s*(?:[|┃:/-]+)\\s*(?=.+)", "i"), "");
    text = text.replace(/\s*(?:[|┃/]+)\s*(?:DER|GER|DEU|ENG|ARA|LAT|SUBS?|DUBS?|RAW|4K|8K|UHD|FHD|HD)(?:\s*(?:[|┃/]+)\s*(?:DER|GER|DEU|ENG|ARA|LAT|SUBS?|DUBS?|RAW|4K|8K|UHD|FHD|HD))*\s*$/i, "");
    text = text.replace(/\s*[\[(]\s*(?:[A-Z]{2,3}|USA|UAE|KSA)\s*[\])]?$/i, " ");
    text = text.replace(/\s+(?:[|┃/]+)\s*(?=[A-Z0-9_-]*[A-Z])[A-Z0-9]{2,6}(?:[-_][A-Z0-9]{1,6}){0,4}\s*$/, " ");
    text = text.replace(/^(?:(?:4K|8K|UHD|FHD|HD|AR|EN|ARA|ENG|VIP|TOP|MOVIES?|SERIES|TV|SUBS?|DUBS?)(?:[-_ /]+(?:4K|8K|UHD|FHD|HD|AR|EN|ARA|ENG|VIP|TOP|MOVIES?|SERIES|TV|SUBS?|DUBS?))*)\s*(?:[-:|┃]+)\s*/i, "");
    text = text.replace(/[\(\[\{]\s*[\)\]\}]/g, " ");
    text = text.replace(/\s+/g, " ").replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "");

    const tailLangRx = new RegExp("\\s*[-|┃]+\\s*" + ROUTE_LANG_STRICT + "\\s*$", "i");
    for (let i = 0; i < 3; i++) {
      const old = text;
      let t = text.replace(tailLangRx, "")
        .replace(/\s+[-|┃]\s+(?:19|20)\d{2}\s*$/, "")
        .replace(/\s*[-|┃]\s*(?:DV|DOVI|HDR(?:10)?\+?)\s*$/i, "")
        .replace(/\s+(?:مترجم|مدبلج|مترجمة|مدبلجة)\s*$/, "");
      if (t.split(/\s+/).length > 2) t = t.replace(/(?<=\w)\s+(?:DV|DOVI)(?:\s+HDR(?:10)?\+?)?\s*$/i, "");
      t = t.replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "");
      if (t && t !== text) text = t;
      if (text === old) break;
    }
    text = stripUnbalanced(text) || key.trim();
    if (CLEAN_CACHE.size > 4000) CLEAN_CACHE.clear();
    CLEAN_CACHE.set(key, text);
    return text;
  }

  function tmdbSearchTitle(value) {
    let text = stripRoutePrefix(normalizeDigits(protectTitleWrappers(value)).trim());
    // Repair malformed one-sided years ("Fargo ( 1996") & zero-padded chart numbers ("006-Pulp Fiction")
    text = text.replace(/\s*[\[(]\s*(?:19|20)\d{2}\s*[\])]?\s*$/, " ").trim();
    text = text.replace(/^\s*0\d{2,3}\s*[-.:]\s*(?=\S)/, "").trim() || text;
    const gm = text.match(/^([A-Z0-9]{2,6}(?:[-_][A-Z0-9]{1,6})*)\s+-\s+(.+)$/);
    if (gm && (gm[1].includes("-") || gm[1].includes("_")) && knownRouteHead(gm[1])) text = gm[2].trim();
    text = text.replace(/\s+AR[-_ ]?SUBS?\s*$/i, "");
    const lt = text.match(/^(.{4,}?)\s+(?:DE|TR|FR|ES|IT|AR|PL|NL|PT|RU|EN|GR|RO)$/);
    if (lt) text = lt[1].trim();
    if (!text) return "";

    text = text.replace(EDGE_EMOJI_START, "").replace(EDGE_EMOJI_END, "");
    text = text.replace(new RegExp("^\\s*[\\(\\[\\{]?\\s*" + ANNOUNCE_SRC + "\\s*[\\)\\]\\}]?\\s*[-:|┃•·]*\\s*", "i"), "");
    const edge = "(?:AMZ|AMZN|NF|NETFLIX|AS|A\\+|D\\+|DSNP|DISNEY\\+|APTV|APPLETV\\+|HBO|MAX|HMAX|PM|PRIME|VIP|TOP|VOD|MOVIES?|SERIES|TV|4K|8K|UHD|FHD|HD|AR|ARA|EN|ENG|TR|FR|DE|ES|IT|SUBS?|DUBS?|RAW)";
    text = text.replace(new RegExp("^\\s*[\\[{(]\\s*" + edge + "(?:\\s*[-_/|+]\\s*" + edge + ")*\\s*[\\]})]\\s*[-:|┃]*\\s*", "i"), "");
    text = text.replace(new RegExp("\\s*[-:|┃]*\\s*[\\[{(]\\s*" + edge + "(?:\\s*[-_/|+]\\s*" + edge + ")*\\s*[\\]})]\\s*$", "i"), "");
    const ePre = new RegExp("^\\s*" + edge + "(?:\\s*[-_/+]\\s*" + edge + "){0,4}\\s*(?:[-:|┃]+)\\s*(?=\\S)", "i");
    const eSuf = new RegExp("\\s*(?:[-:|┃]+)\\s*" + edge + "(?:\\s*[-_/+]\\s*" + edge + "){0,4}\\s*$", "i");
    for (let i = 0; i < 3; i++) {
      const old = text;
      text = text.replace(ePre, "").replace(eSuf, "");
      if (text === old) break;
    }
    text = text.replace(/\s*\b\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2}\b/g, " ");
    text = text.replace(/\s*[\[(]\s*(?:19|20)\d{2}\s*[\])]\s*$/, " ");
    text = text.replace(/\s*(?:[-|┃:]+)\s*(?:19|20)\d{2}\s*$/, " ");
    text = text.replace(/\s*(?:[-|┃:/]+)\s*(?:4K|8K|UHD|FHD|HD|2160P|1080P|720P|HDR(?:10)?|DOLBY|ATMOS|HEVC|H\.?26[45]|X26[45]|WEB[ ._-]?(?:DL|RIP)|BLU[ ._-]?RAY|SUBS?|DUBBED|DUB|RAW|AR|EN|ARA|ENG)\s*$/i, " ");
    text = text.replace(/^\s*[A-Z0-9+]{2,6}\s+(?:[-|┃:])\s+(?=\S)/, "");
    text = text.replace(/\s+(?:[-|┃:])\s+[A-Z0-9+]{2,6}\s*$/, "");
    text = text.replace(/^(.+?)[,\s]+the$/i, (_, a) => "The " + a.trim());
    text = text.replace(/^(?:\s*[^|┃]{0,40}[|┃])+\s*/, "");
    text = text.replace(/\([^)]*\)/g, " ").replace(/\[[^\]]*\]/g, " ");
    text = text.replace(/\s+(?:19|20)\d{2}(?=\s+(?:4K|8K|UHD|FHD|HD|2160P|1080P|720P|HDR|DV|DOVI|WEB|BLU))/gi, " ");
    text = text.replace(/(?<![A-Za-z0-9])(?:4K|8K|UHD|FHD|HD|2160P|1080P|720P|HDR(?:10)?\+?|DOLBY[ ._-]?VISION|ATMOS|DOVI|HEVC|H\.?26[45]|X26[45]|BLU[ ._-]?RAY|WEB[ ._-]?(?:DL|RIP)|DUBBED|AR[-_ ]?SUBS?)(?![A-Za-z0-9])/gi, " ");
    if (text.split(/\s+/).length > 2) text = text.replace(/(?<=\w)\s+DV\s*$/i, "");
    text = text.replace(/\s*[\[(]\s*[A-Za-z]{2,3}\s*$/, " ");
    for (let i = 0; i < 3; i++) {
      const t3 = text.replace(/[\s._-]+(?:DOLBY|ATMOS|SUBS?|DUBS?|RAW|VIP|TOP|MOVIES?|SERIES|TV)\s*$/i, "");
      if (t3 !== text && t3.replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "") && !STOP_HEADS.has(t3.trim().toLowerCase())) text = t3;
      else break;
    }
    text = text.replace(/(?:^|\s)(?:مترجم|مدبلج|مترجمة|مدبلجة|حصري|حصريا|حصرياً|جديد|قريبا|قريباً|قريبًا)(?=\s|$)/gi, " ");
    text = text.replace(/[._'*]+/g, " ");
    text = text.replace(/\s+/g, " ").replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "");
    return preferWrappedTitle(value, text || cleanTitle(value));
  }

  function foldLatin(s) {
    return String(s || "")
      .replace(/[ıİ]/g, "i").replace(/[ğĞ]/g, "g").replace(/[şŞ]/g, "s")
      .replace(/[çÇ]/g, "c").replace(/[öÖ]/g, "o").replace(/[üÜ]/g, "u")
      .replace(/[æÆ]/g, "ae").replace(/[øØ]/g, "o").replace(/[ß]/g, "ss")
      .normalize("NFKD").replace(/[\u0300-\u036f]/g, "");
  }

  function normTitle(v) {
    return foldLatin(normalizeDigits(String(v || "")).toLowerCase())
      .replace(/[\u064b-\u065f\u0670\u0640]/g, "")
      .replace(/[أإآٱ]/g, "ا").replace(/[ىئ]/g, "ي").replace(/ؤ/g, "و").replace(/ة/g, "ه")
      .replace(/[^\p{L}\p{N}]+/gu, " ").replace(/\s+/g, " ").trim()
      .replace(/يا ما/g, "ياما");
  }

  function tmdbSearchAliases(value) {
    const full = tmdbSearchTitle(value);
    const out = [];
    const add = (q) => {
      q = String(q || "").replace(/\s+/g, " ").replace(/^[\s\-_|:.]+|[\s\-_|:.]+$/g, "");
      if (q.replace(/[^\p{L}\p{N}]+/gu, "").length >= 2 && !out.includes(q)) out.push(q);
    };
    const hasAscii = /[A-Za-z]/.test(full);
    const hasAr = /[\u0600-\u06ff]/.test(full);
    if (hasAscii && hasAr) {
      add(full.replace(/[\u0600-\u06ff]+/g, " "));
      add(full.replace(/[A-Za-z0-9]+/g, " "));
    }
    add(full);
    const folded = foldLatin(full);
    if (hasAscii && folded !== full) add(folded);
    // Strip trailing part/slot counter ("السفارة 87 - 3")
    const noCounter = full.replace(/\s+[-|:]\s*\d{1,2}\s*$/, "");
    if (noCounter !== full) add(noCounter);
    const clean = cleanTitle(value);
    if (clean && clean !== full) add(clean);
    return out;
  }

  const DISPLAY_CACHE = new Map();
  function displayTitle(value) {
    const original = String(value || "").trim();
    if (!original) return "";
    if (DISPLAY_CACHE.has(original)) return DISPLAY_CACHE.get(original);

    const protectedStr = protectTitleWrappers(original);
    const rawDisp = rawDisplayBracketPurge(protectedStr);
    let text = cleanTitle(rawDisp || protectedStr);
    if (!text) text = rawDisp || original;

    const rawOrphanCloser = /[\)\]\}]\s*$/.test(normalizeDisplayBrackets(original));
    text = text.replace(/^(?:KOR|JPN|CHN|IND|ARA|ENG|TUR|FRA|GER|DEU|SPA|ITA|POR|RUS|THA|HIN|TAM|TEL)\]\s*/i, "");

    for (let i = 0; i < 4; i++) {
      const old = text;
      text = text.replace(/\[[^\[\]]{0,120}\]/g, " ")
        .replace(/\([^()]{0,120}\)/g, " ")
        .replace(/\{[^{}]{0,120}\}/g, " ");
      if (text === old) break;
    }

    text = text.replace(/\s*[\(\[\{][^\)\]\}]{1,120}$/, " ");
    const hadOrphan = rawOrphanCloser || /[\)\]\}]\s*$/.test(text);
    if (hadOrphan) {
      text = text.replace(/[\)\]\}]\s*$/, "").trimEnd();
      text = text.replace(/\s+(?:19|20)\d{2}\s*$/, "");
      for (let i = 0; i < 6; i++) {
        const m = text.match(/(?:\s+|[._]+)([^\s._|┃•·]+)\s*$/);
        if (!m) break;
        const tok = m[1], norm = displayToken(tok), low = tok.toLowerCase();
        const noisy = DISPLAY_NOISE.has(low) || DISPLAY_NOISE.has(norm) ||
          /^(?:\d{3,4}p|[48]k|hdr10?\+?|h\.?26[45]|x26[45]|10bit|8bit)$/i.test(tok);
        if (!noisy) break;
        const head = text.slice(0, m.index).replace(/^[\s\-_|┃•·:._()\[\]{}]+|[\s\-_|┃•·:._()\[\]{}]+$/g, "");
        if (!head || STOP_HEADS.has(head.toLowerCase())) break;
        text = head;
      }
      text = text.replace(/\s*(?:[-|┃•·:]+\s*)?(?:قريب(?:ا|اً|ًا)?|مترجم|مدبلج|حصري(?:ا|اً|ًا)?|جديد)\s*$/i, "");
    }

    const parts = text.split(/\s*(?:\||┃|•|·)\s*|\s+-\s+/).map((p) => p.trim()).filter(Boolean);
    if (parts.length > 1) {
      while (parts.length > 1 && displayIsNoiseSegment(parts[0])) parts.shift();
      while (parts.length > 1 && displayIsNoiseSegment(parts[parts.length - 1])) parts.pop();
      text = parts.join(" - ");
    }

    const platforms = /(?:NF|AMZN|PRIME\s*VIDEO|DISNEY\+|DSNP|HMAX|APPLE\s*TV\+|APTV|WATCHIT|STARZPLAY)/i;
    text = text.replace(new RegExp("^\\s*" + platforms.source + "\\s+(?=\\S)", "i"), "");
    text = text.replace(new RegExp("\\s+" + platforms.source + "\\s*$", "i"), "");

    // Strip trailing year after strong separator (preserving "1917" & "Blade Runner 2049")
    const ym = text.match(/\s*[-|┃•·]\s*((?:19|20)\d{2})\s*$/);
    if (ym) {
      const head = text.slice(0, ym.index).replace(/^[\s\-_|┃•·:.()\[\]{}]+|[\s\-_|┃•·:.()\[\]{}]+$/g, "");
      if (head) text = head;
    }

    // Compound release tails
    const compTail = /[\s._-]+(?:WEB[ ._-]?(?:DL|RIP)|DOLBY[ ._-]?VISION|(?:DUAL|MULTI)[ ._-]?AUDIO|(?:ARABIC|ENGLISH|AR|EN|TR)[ ._-]+(?:SUBS?|DUBS?)|SUBS|DUBS)\s*$/i;
    for (let i = 0; i < 3; i++) {
      if (!compTail.test(text)) break;
      const t2 = text.replace(compTail, "");
      if (t2 !== text && trimEdges(t2) && !STOP_HEADS.has(t2.trim().toLowerCase())) text = t2;
      else break;
    }

    // Peel unbracketed bare-safe technical tails
    for (let i = 0; i < 12; i++) {
      const m = text.match(/(?:\s+|[._]+)([^\s._|┃•·]+)\s*$/);
      if (!m) break;
      const tok = m[1], norm = displayToken(tok), low = tok.toLowerCase();
      const noisy = DISPLAY_BARE_SAFE.has(low) || DISPLAY_BARE_SAFE.has(norm) ||
        /^(?:\d{3,4}p|[48]k|hdr10?\+?|h\.?26[45]|x26[45]|10bit|8bit)$/i.test(tok);
      if (!noisy) break;
      const head = text.slice(0, m.index).replace(/^[\s\-_|┃•·:._()\[\]{}]+|[\s\-_|┃•·:._()\[\]{}]+$/g, "");
      if (!head || STOP_HEADS.has(head.toLowerCase())) break;
      text = head;
    }

    text = text.replace(/^(?:حصري(?:ا|اً|ًا)?|جديد|قريب(?:ا|اً|ًا)?|مترجم|مدبلج|مترجمة|مدبلجة)\s*(?:[-|┃•·:]+\s*)?/i, "");
    text = text.replace(/\s*(?:[-|┃•·:]+\s*)?(?:مترجم|مدبلج|مترجمة|مدبلجة|حصري(?:ا|اً|ًا)?|جديد)\s*$/i, "");

    // Standalone PURE branding
    const withoutPure = text.replace(/(?<![\p{L}\p{N}_])pure(?![\p{L}\p{N}_])/giu, " ").replace(/\s+/g, " ").replace(/^[\s\-_|┃•·:.()\[\]{}]+|[\s\-_|┃•·:.()\[\]{}]+$/g, "");
    if (withoutPure.replace(/[^\p{L}\p{N}]+/gu, "").length >= 2) text = withoutPure;

    // Air-date suffix ("Show 12.10.2026")
    text = text.replace(/\s*\b\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2}\b/g, " ");
    text = text.replace(/\s+/g, " ").replace(/^[\s\-_|┃•·:.()\[\]{}]+|[\s\-_|┃•·:.()\[\]{}]+$/g, "");

    const out = preferWrappedTitle(original, text || cleanTitle(original) || original);
    if (DISPLAY_CACHE.size > 5000) DISPLAY_CACHE.clear();
    DISPLAY_CACHE.set(original, out);
    return out;
  }

  function extractYear(value) {
    const s = normalizeDigits(String(value || ""));
    const br = s.match(/[\[(]\s*((?:19|20)\d{2})\s*[\])]?/);
    if (br) return br[1];
    const sep = s.match(/(?:[-|┃•·])\s*((?:19|20)\d{2})\b/);
    if (sep) return sep[1];
    return "";
  }

  const api = {
    normalizeDigits,
    normalizeDisplayBrackets,
    protectTitleWrappers,
    cleanTitle,
    tmdbSearchTitle,
    tmdbSearchAliases,
    displayTitle,
    foldLatin,
    normTitle,
    extractYear,
  };

  if (typeof module !== "undefined" && module.exports) module.exports = api;
  if (root) root.usTitleClean = api;
})(typeof window !== "undefined" ? window : globalThis);
