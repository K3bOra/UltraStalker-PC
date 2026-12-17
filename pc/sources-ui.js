/* Ultra Stalker for Windows — the Servers & Backup page, laid out for the program.

   The website's page stacks four big panels; here they become one page with a menu:
   a header with the counts, a list of sections on the left (Add · Manage · Import ·
   Backup) and one section at a time on the right. Manage shows the saved servers as a
   list to pick from instead of a drop-down. The page's own forms, buttons and code
   stay as they are — only where they sit changes. */
(function () {
  "use strict";
  if (!document.documentElement.classList.contains("us-app")) return;
  const $ = (id) => document.getElementById(id);
  if (!$("connectionPanel") || !$("managerPanel")) return;

  const SECTIONS = [
    ["connectionPanel", "Add a server", "إضافة سيرفر", "plus"],
    ["managerPanel", "My servers", "سيرفراتي", "servers"],
    ["importPanel", "Import a file", "استيراد ملف", "file"],
    ["backupPanel", "Backup & Restore", "باك اب الرسيفر", "backup"],
    ["keysPanel", "API Keys", "مفاتيح الـ API", "keys"],
  ];
  const ICONS = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    servers: '<svg viewBox="0 0 24 24"><rect x="3.5" y="4" width="17" height="6.5" rx="2"/><rect x="3.5" y="13.5" width="17" height="6.5" rx="2"/><path d="M7.5 7.25h.01M7.5 16.75h.01"/></svg>',
    file: '<svg viewBox="0 0 24 24"><path d="M14 3.5H7.5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2V8z"/><path d="M14 3.5V8h4.5M12 11.5v5M9.5 14l2.5 2.5 2.5-2.5"/></svg>',
    backup: '<svg viewBox="0 0 24 24"><path d="M7 18.5a4.5 4.5 0 0 1-.6-8.96A6 6 0 0 1 18 9.5a4 4 0 0 1-.5 8.97"/><path d="M12 12v8M9 15l3-3 3 3"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    pick: '<svg viewBox="0 0 24 24"><path d="M4 7h16M4 12h10M4 17h7"/></svg>',
    keys: '<svg viewBox="0 0 24 24"><circle cx="7.5" cy="15.5" r="4.5"/><path d="m21 2-9.6 9.6"/><path d="m15.5 7.5 3 3L22 7l-3-3"/></svg>',
  };
  // One language at a time: English, or Arabic when the program is set to Arabic.
  const AR = !!(window.USLang && window.USLang.ar);
  const L = (en, a) => (AR ? a : en);
  const esc = (t) => String(t || "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function build() {
    if ($("usSrv")) return;
    document.body.classList.add("us-srv-page");
    const main = document.querySelector("main.shell");
    const page = document.createElement("div");
    page.id = "usSrv";
    page.className = "us-srv";
    page.innerHTML =
      '<header class="us-srv-head"><div class="us-srv-title">' +
      '' + L("<h1>Your <span>servers</span></h1><p>Add, edit and import your Stalker, Xtream and M3U servers, and move them to and from the receiver.</p>", "<h1><span>سيرفراتك</span></h1><p>ضيف وعدّل واستورد سيرفرات الستالكر والـ Xtream والـ M3U، وانقلها من وإلى الرسيفر.</p>") + '</div>' +
      '<div class="us-srv-stats"><div><b id="usStatAll">—</b><span>' + L("Servers", "سيرفر") + '</span></div><div><b id="usStatPortal">—</b><span>Stalker</span></div><div><b id="usStatXtream">—</b><span>Xtream / M3U</span></div></div></header>' +
      '<div class="us-srv-body"><nav class="us-srv-nav" aria-label="Sections"></nav><div class="us-srv-stage"></div></div>';
    main.parentNode.insertBefore(page, main);
    const nav = page.querySelector(".us-srv-nav");
    const stage = page.querySelector(".us-srv-stage");
    if (!$("keysPanel")) {
      const kp = document.createElement("section");
      kp.id = "keysPanel";
      kp.className = "glass connection-panel keys-panel";
      kp.innerHTML =
        `<div class="connection-head"><h2>${L("API Keys", "مفاتيح الـ API")}</h2>` +
        `<p>${L("View and verify TMDB, Fanart.tv, SubDL, and SubSource keys imported from your Enigma2 backup (stored locally on this PC only).", "شوف واتأكد من تفعيل مفاتيح TMDB و Fanart.tv و SubDL و SubSource المستوردة من باك أب الإنيجما (محفوظة على جهازك فقط).")}</p></div>`;
      main.appendChild(kp);
    }
    for (const [id, en, ar, icon] of SECTIONS) {
      const panel = $(id);
      if (!panel) continue;
      const a = document.createElement("a");
      a.href = "#" + id;
      a.dataset.sec = id;
      a.innerHTML = `<i>${ICONS[icon]}</i><span><b>${L(en, ar)}</b></span><em></em>`;
      nav.appendChild(a);
      panel.classList.add("us-srv-sec");
      stage.appendChild(panel);
    }
    manageList();
    counts();
    mountReceiverKeysCard();
    applyPortalGlass();
    show(location.hash.slice(1));
    setTimeout(applyPortalGlass, 180);
  }

  /* one section at a time; the drawer's links and the page's own links lead here too */
  function show(id) {
    if (!SECTIONS.some((s) => s[0] === id)) id = "connectionPanel";
    document.querySelectorAll("#usSrv .us-srv-sec").forEach((p) => p.classList.toggle("on", p.id === id));
    document.querySelectorAll("#usSrv .us-srv-nav a, .dk-tools a[data-sec]").forEach((a) => {
      const current = a.dataset.sec === id;
      a.classList.toggle("on", current);
      if (current) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    applyPortalGlass();
    if (location.hash !== "#" + id) history.replaceState(history.state, "", "#" + id);
    window.scrollTo({ top: 0 });
  }
  document.addEventListener(
    "click",
    (e) => {
      const a = e.target.closest && e.target.closest('a[href^="#"], a[href^="sources.html#"], a[data-sec]');
      if (!a || !$("usSrv")) return;
      const id = a.dataset.sec || (a.getAttribute("href").split("#")[1] || "");
      if (!SECTIONS.some((s) => s[0] === id)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      show(id);
      if (document.body.classList.contains("dk-drawer-open")) {
        const x = document.querySelector(".dk-drawer-x");
        if (x) x.click();
      }
    },
    true,
  );
  window.addEventListener("hashchange", () => show(location.hash.slice(1)));

  /* My servers: a list to pick from (the page's drop-down stays, hidden, and drives the form) */
  function manageList() {
    const select = $("managerSelect");
    const panel = $("managerPanel");
    if (!select || panel.querySelector(".us-srv-list")) return;
    const wrap = document.createElement("div");
    wrap.className = "us-srv-manage";
    const list = document.createElement("div");
    list.className = "us-srv-listbox";
    list.innerHTML = `<label class="us-srv-find">${ICONS.search}<input type="search" placeholder="${L("Find a server", "دوّر على سيرفر")}" autocomplete="off"></label><div class="us-srv-list" role="listbox"></div>`;
    const edit = document.createElement("div");
    edit.className = "us-srv-edit";
    edit.innerHTML = `<div class="us-srv-empty">${ICONS.pick}<b>${L("Choose a server from the list", "اختار سيرفر من القايمة")}</b><span>${L("Pick one to edit it, change its order or remove it.", "اختار سيرفر من القايمة عشان تعدّله أو تغيّر ترتيبه أو تمسحه.")}</span></div>`;
    const grid = $("managerFields");
    const actions = panel.querySelector(".manager-actions");
    const result = $("managerResult");
    select.closest(".manager-select-wrap").after(wrap);
    wrap.append(list, edit);
    edit.append(grid, actions, result);
    const box = list.querySelector(".us-srv-list");
    const find = list.querySelector("input");
    function draw() {
      const q = find.value.trim().toLowerCase();
      const opts = [...select.options].filter((o) => o.value);
      box.innerHTML = opts.length
        ? opts
            .map((o) => {
              const m = o.text.match(/^(\d+)\s*—\s*(.*)$/) || [null, "", o.text];
              const parts = m[2].split(" · ");
              const kind = parts.length > 1 ? parts.pop() : "";
              const name = parts.join(" · ") || kind;
              return `<button type="button" role="option" data-v="${esc(o.value)}" class="${o.value === select.value ? "on" : ""}"${q && !m[2].toLowerCase().includes(q) ? " hidden" : ""}><i>${esc(m[1])}</i><span><b>${esc(name)}</b><small>${esc(kind)}</small></span></button>`;
            })
            .join("")
        : `<div class="us-srv-none">${L("No saved servers in this group yet", "مفيش سيرفرات هنا لسه")}</div>`;
      edit.classList.toggle("picked", !!select.value);
    }
    box.addEventListener("click", (e) => {
      const b = e.target.closest("button[data-v]");
      if (!b || select.disabled) return;
      select.value = b.dataset.v;
      select.dispatchEvent(new Event("change", { bubbles: true }));
      draw();
    });
    find.addEventListener("input", draw);
    new MutationObserver(draw).observe(select, { childList: true, attributes: true });
    select.addEventListener("change", draw);
    draw();
  }

  /* the header's counts, from the page's own group counts */
  function counts() {
    const read = () => {
      const n = (g) => {
        const el = document.querySelector(`.manager-group-tab[data-group="${g}"] .manager-group-count`);
        const v = el ? parseInt(el.textContent, 10) : NaN;
        return Number.isFinite(v) ? v : null;
      };
      const p = n("stalker"), x = n("xtream");
      if (p === null || x === null) return;
      $("usStatAll").textContent = p + x;
      $("usStatPortal").textContent = p;
      $("usStatXtream").textContent = x;
    };
    document.querySelectorAll(".manager-group-count").forEach((el) => new MutationObserver(read).observe(el, { childList: true, characterData: true, subtree: true }));
    read();
  }


  /* Receiver Backup API Keys (TMDB · Fanart.tv · SubDL · SubSource) */
  async function extractApiKeysConfFromZipBytes(bytes) {
    if (!bytes || !bytes.length) return "";
    if (!window.fflate) {
      await new Promise((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "vendor/fflate.min.js";
        s.onload = resolve;
        s.onerror = reject;
        document.head.appendChild(s);
      }).catch(() => {});
    }
    if (!window.fflate) return "";
    try {
      const files = window.fflate.unzipSync(new Uint8Array(bytes));
      if (!files || !files["api_keys.conf"]) return "";
      return new TextDecoder("utf-8").decode(files["api_keys.conf"]).replace(/^\uFEFF/, "");
    } catch (_) {
      return "";
    }
  }

  async function readSavedBackupBytes() {
    return new Promise((resolve) => {
      try {
        const req = indexedDB.open("ultrastalker-web", 1);
        req.onerror = () => resolve(null);
        req.onupgradeneeded = () => {
          if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv");
        };
        req.onsuccess = () => {
          try {
            const db = req.result;
            if (!db.objectStoreNames.contains("kv")) return resolve(null);
            const tx = db.transaction("kv", "readonly");
            const g = tx.objectStore("kv").get("base");
            g.onsuccess = () => resolve(g.result || null);
            g.onerror = () => resolve(null);
          } catch (_) { resolve(null); }
        };
      } catch (_) { resolve(null); }
    });
  }

  async function syncKeysFromBytes(bytes) {
    const confText = await extractApiKeysConfFromZipBytes(bytes);
    if (!confText) return null;
    const res = await fetch("/__api/keys", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ confText }),
    });
    return res.ok ? await res.json() : null;
  }

  function mountReceiverKeysCard() {
    const keysPanel = $("keysPanel");
    const backupPanel = $("backupPanel");

    const buildCardHtml = (isFull) =>
      `<div class="us-rkeys-head"><div><strong>${L("Receiver Backup API Keys", "مفاتيح الـ API من باك أب الرسيفر")}</strong>` +
      `<p>${L("Automatically imported from api_keys.conf when you restore an Enigma2 backup (stored locally on this PC only).", "تُستورد تلقائيًا من ملف api_keys.conf عند استرجاع باك أب الإنيجما 2 (محفوظة محليًا على جهازك فقط).")}</p></div>` +
      `<div class="us-rkeys-actions">` +
        (isFull ? `<label class="us-rkeys-upload">${L("Import ZIP / .conf", "استيراد ملف")}<input type="file" accept=".zip,.conf,.txt" hidden></label>` : "") +
        `<button type="button" class="us-rkeys-sync">${L("Sync from backup", "مزامنة من الباك أب")}</button>` +
        `<button type="button" class="us-rkeys-clear">${L("Clear", "مسح")}</button>` +
      `</div></div>` +
      `<div class="${isFull ? "us-rkeys-grid" : "us-rkeys-pills"}"></div><div class="us-rkeys-note"></div>`;

    const cards = [];
    if (keysPanel && !keysPanel.querySelector(".us-rkeys-card")) {
      const c = document.createElement("div");
      c.className = "us-rkeys-card us-rkeys-full";
      c.innerHTML = buildCardHtml(true);
      keysPanel.appendChild(c);
      cards.push({ el: c, full: true });
    }
    if (backupPanel && !backupPanel.querySelector(".us-rkeys-card")) {
      const c = document.createElement("div");
      c.className = "us-rkeys-card";
      c.innerHTML = buildCardHtml(false);
      backupPanel.appendChild(c);
      cards.push({ el: c, full: false });
    }
    if (!cards.length) return;

    const renderAll = (st) => {
      const p = st?.previews || {};
      const items = [
        ["TMDB", !!st?.tmdb, p.tmdb || "", L("Fast details, cast, backdrops & runtime", "تفاصيل سريعة وباكدروب ووقت الأفلام"), "tmdb", L("Paste TMDB API Key or Read Token…", "الصق مفتاح TMDB أو Read Token…")],
        ["Fanart.tv", !!st?.fanart, p.fanart || "", L("HD title logos & extra artwork", "لوجوهات HD وباكدروب إضافي"), "fanart", L("Paste Fanart.tv API Key…", "الصق مفتاح Fanart.tv…")],
        ["SubDL", !!st?.subdl, p.subdl || "", L("Online subtitles inside the player", "ترجمة أونلاين داخل المشغل"), "subdl", L("Paste SubDL API Key…", "الصق مفتاح SubDL…")],
        ["SubSource", !!st?.subsource, p.subsource || "", L("Extra online subtitle source", "مصدر ترجمة أونلاين إضافي"), "subsource", L("Paste SubSource API Key…", "الصق مفتاح SubSource…")],
      ];
      for (const { el, full } of cards) {
        const box = el.querySelector(full ? ".us-rkeys-grid" : ".us-rkeys-pills");
        if (!box) continue;
        if (full) {
          const prevVals = {};
          box.querySelectorAll("input[data-kfield]").forEach((inp) => {
            if (inp.value) prevVals[inp.dataset.kfield] = inp.value;
          });
          box.innerHTML = items
            .map(([name, on, mask, tip, field, ph]) =>
              `<div class="us-rkeys-item${on ? " on" : ""}">` +
                `<div class="us-rkeys-item-top"><b>${esc(name)}</b><span class="us-rkeys-badge${on ? " on" : ""}">${on ? L("Active", "مفعّل") : L("Not set", "غير مفعّل")}</span></div>` +
                `<small>${esc(tip)}</small>` +
                (mask ? `<code>${esc(mask)}</code>` : `<code class="empty">${L("No key loaded", "لا يوجد مفتاح")}</code>`) +
                `<div class="us-rkeys-inrow"><input type="password" class="us-rkeys-in" data-kfield="${field}" placeholder="${esc(ph)}" autocomplete="off" spellcheck="false" value="${esc(prevVals[field] || "")}"><button type="button" class="us-rkeys-eye" title="${esc(L("Show / Hide", "إظهار / إخفاء"))}">👁</button></div>` +
              `</div>`
            )
            .join("");
          if (!el.querySelector(".us-rkeys-save-bar")) {
            const bar = document.createElement("div");
            bar.className = "us-rkeys-save-bar";
            bar.innerHTML = `<button type="button" class="us-rkeys-save">${L("Save Manual Keys", "حفظ المفاتيح اليدوية")}</button>`;
            box.after(bar);
            bar.querySelector(".us-rkeys-save").onclick = async () => {
              const keys = {};
              const tmdb = (el.querySelector('input[data-kfield="tmdb"]')?.value || "").trim();
              const fanart = (el.querySelector('input[data-kfield="fanart"]')?.value || "").trim();
              const subdl = (el.querySelector('input[data-kfield="subdl"]')?.value || "").trim();
              const subsource = (el.querySelector('input[data-kfield="subsource"]')?.value || "").trim();
              if (tmdb) {
                if (tmdb.startsWith("eyJ") || tmdb.length > 64) keys.TMDB_READ_TOKEN = tmdb;
                else keys.TMDB_API_KEY = tmdb;
              }
              if (fanart) keys.FANART_API_KEY = fanart;
              if (subdl) keys.SUBDL_API_KEY = subdl;
              if (subsource) keys.SUBSOURCE_API_KEY = subsource;
              if (!Object.keys(keys).length) {
                setNotes(L("Paste at least one API key first.", "الصق مفتاح واحد على الأقل الأول."));
                return;
              }
              try {
                const res = await fetch("/__api/keys", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ keys }),
                });
                if (res.ok) {
                  el.querySelectorAll("input[data-kfield]").forEach((inp) => { inp.value = ""; });
                  renderAll(await res.json());
                  setNotes(L("Saved & activated your API keys!", "تم حفظ وتفعيل المفاتيح بنجاح!"));
                }
              } catch (_) {}
            };
            el.addEventListener("click", (e) => {
              const eye = e.target.closest(".us-rkeys-eye");
              if (!eye) return;
              const inp = eye.previousElementSibling;
              if (inp && inp.tagName === "INPUT") inp.type = inp.type === "password" ? "text" : "password";
            });
          }
        } else {
          box.innerHTML = items
            .map(([name, on, _mask, tip]) => `<span class="us-rkeys-pill${on ? " on" : ""}" title="${esc(tip)}"><i></i><b>${esc(name)}</b><small>${on ? L("Active", "مفعّل") : L("Not set", "غير مفعّل")}</small></span>`)
            .join("");
        }
      }
    };

    const setNotes = (msg) => cards.forEach(({ el }) => { const n = el.querySelector(".us-rkeys-note"); if (n) n.textContent = msg; });

    const loadStatus = async (autoSyncIfEmpty = false) => {
      try {
        const r = await fetch("/__api/keys", { cache: "no-store" });
        const st = r.ok ? await r.json() : {};
        renderAll(st);
        if (autoSyncIfEmpty && !st.any) {
          const saved = await readSavedBackupBytes();
          if (saved) {
            const synced = await syncKeysFromBytes(saved);
            if (synced?.any) {
              renderAll(synced);
              setNotes(L("Activated keys from your saved Enigma2 backup.", "تم تفعيل المفاتيح تلقائيًا من باك أب الإنيجما المحفوظ."));
            }
          }
        }
      } catch (_) {}
    };

    const handleSync = async () => {
      setNotes(L("Checking saved backup…", "جاري فحص الباك أب المحفوظ…"));
      const saved = await readSavedBackupBytes();
      if (!saved) {
        setNotes(L("No saved Enigma2 backup found yet. Restore a backup file in Backup & Restore first.", "لا يوجد باك أب محفوظ بعد. استرجع ملف الباك أب من قسم الباك أب أو استورده هنا."));
        return;
      }
      const synced = await syncKeysFromBytes(saved);
      if (synced?.any) {
        renderAll(synced);
        setNotes(L("Keys synced and activated from api_keys.conf!", "تم تفعيل المفاتيح بنجاح من api_keys.conf!"));
      } else {
        setNotes(L("This backup did not contain api_keys.conf (or keys were empty).", "ملف الباك أب لا يحتوي على مفاتيح داخل api_keys.conf."));
      }
    };

    const handleClear = async () => {
      try {
        const r = await fetch("/__api/keys", { method: "DELETE" });
        if (r.ok) {
          renderAll(await r.json());
          setNotes(L("Cleared saved API keys.", "تم مسح المفاتيح المحفوظة."));
        }
      } catch (_) {}
    };

    for (const { el } of cards) {
      el.querySelector(".us-rkeys-sync").onclick = handleSync;
      el.querySelector(".us-rkeys-clear").onclick = handleClear;
      const up = el.querySelector('.us-rkeys-upload input[type="file"]');
      if (up) {
        up.addEventListener("change", async () => {
          const file = up.files && up.files[0];
          if (!file) return;
          try {
            let synced = null;
            if (/\.zip$/i.test(file.name)) {
              synced = await syncKeysFromBytes(await file.arrayBuffer());
            } else {
              const confText = (await file.text()).replace(/^﻿/, "");
              const res = await fetch("/__api/keys", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ confText }),
              });
              synced = res.ok ? await res.json() : null;
            }
            if (synced?.any) {
              renderAll(synced);
              setNotes(L("Imported & activated API keys!", "تم استيراد وتفعيل المفاتيح بنجاح!"));
            } else {
              setNotes(L("No valid API keys found in this file.", "لم يتم العثور على مفاتيح صالحة في هذا الملف."));
            }
          } catch (_) {}
          up.value = "";
        });
      }
    }

    if (backupPanel) {
      backupPanel.addEventListener("change", async (e) => {
        const input = e.target;
        if (!input || input.type !== "file" || !input.files || !input.files[0]) return;
        try {
          const buf = await input.files[0].arrayBuffer();
          const synced = await syncKeysFromBytes(buf);
          if (synced?.any) {
            renderAll(synced);
            setNotes(L("Imported & activated API keys from your Enigma2 backup!", "تم استيراد وتفعيل مفاتيح الـ API من باك أب الإنيجما بنجاح!"));
          }
        } catch (_) {}
      }, true);
    }

    loadStatus(true);
  }


  function applyPortalGlass() {
    // Styling is handled cleanly by unified @layer windowsGlass Royal Emerald Glass CSS in desktop-app.css
  }

  build();
})();
