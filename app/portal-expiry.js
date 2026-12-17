/* Calendar days and a 365-day scale, as on the receiver's Portals cards. */
const EXPIRY_DAY_MS = 86400000;

export function portalExpiryDay(value, allowTimestamp = true) {
  const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
  const raw = String(value ?? "").trim().replace(/\s+/g, " ");
  if (allowTimestamp && /^(?:[1-9]\d{8,10}|[1-9]\d{11,12})$/.test(raw)) {
    const date = new Date(Number(raw) * (raw.length <= 11 ? 1000 : 1));
    return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / EXPIRY_DAY_MS);
  }
  let parts;
  let match = raw.match(/\b((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/);
  if (match) parts = match.slice(1).map(Number);
  else if ((match = raw.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.]((?:19|20)\d{2})\b/))) {
    parts = [Number(match[3]), Number(match[2]), Number(match[1])];
  } else if ((match = raw.match(/\b(?:([a-z]{3,})\.?\s+(\d{1,2})|(\d{1,2})\s+([a-z]{3,})\.?),?\s+((?:19|20)\d{2})\b/i))) {
    const month = months.indexOf((match[1] || match[4]).slice(0, 3).toLowerCase()) + 1;
    parts = [Number(match[5]), month, Number(match[2] || match[3])];
  }
  if (!parts) return null;
  const [year, month, day] = parts;
  const stamp = Date.UTC(year, month - 1, day);
  const date = new Date(stamp);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() + 1 !== month || date.getUTCDate() !== day) return null;
  return stamp / EXPIRY_DAY_MS;
}

export function portalExpiryValue(value, allowTimestamp = true) {
  if (typeof value !== "number" && typeof value !== "string") return "";
  const raw = String(value).trim().slice(0, 80);
  if (/^(unlimited|lifetime|never|no expiry)$/i.test(raw)) return "unlimited";
  return Number.isFinite(portalExpiryDay(raw, allowTimestamp)) ? raw : "";
}

export function portalExpiryStatus(result, now = new Date()) {
  if (result?.expired) return { type: "expired", percent: 0 };
  const rawExp = String(result?.expiry ?? "").trim();
  if (/^(?:[1-9]\d{8,10}|[1-9]\d{11,12})$/.test(rawExp)) {
    const tsMs = Number(rawExp) * (rawExp.length <= 11 ? 1000 : 1);
    if (tsMs <= now.getTime()) return { type: "expired", percent: 0 };
  }
  const day = portalExpiryDay(result?.expiry);
  if (Number.isFinite(day)) {
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / EXPIRY_DAY_MS;
    const days = day - today;
    if (days < 0) return { type: "expired", percent: 0 };
    return { type: days === 0 ? "today" : days <= 14 ? "urgent" : days <= 60 ? "soon" : "active",
      days, percent: Math.min(100, days * 100 / 365) };
  }
  if (/^(unlimited|lifetime|never|no expiry)$/i.test(rawExp)) return { type: "unlimited" };
  return { type: "unknown" };
}

export function createPortalExpiry({ check, translate, getProfiles }) {
  const key = "us-desktop-portal-expiry-v1";
  const ttl = 6 * 60 * 60 * 1000;
  const retryDelay = 15 * 60 * 1000;
  let cache;
  try { cache = new Map(Object.entries(JSON.parse(localStorage.getItem(key)) || {})); }
  catch (_) { cache = new Map(); }
  const cards = new Map();
  const inFlight = new Map();
  const retryAt = new Map();
  const deleting = new Set();
  let active = false;
  let pending = 0;
  let saveTimer = 0;
  let displayDay;
  let batch = null;
  let lastBatch = null;
  let checkButton = null;
  let checkNote = null;
  let grid = null;
  let originalOrder = [];
  let activeFirst = false;
  let orderFrame = 0;

  function queueSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      try { localStorage.setItem(key, JSON.stringify(Object.fromEntries(cache))); }
      catch (_) { /* Storage is optional. */ }
    }, 200);
  }

  function applyOrder() {
    cancelAnimationFrame(orderFrame);
    orderFrame = 0;
    if (!grid) return;
    const original = originalOrder.filter(element => element.parentNode === grid);
    const ordered = activeFirst
      ? original.filter(element => element.dataset.accountActive === "true")
        .concat(original.filter(element => element.dataset.accountActive !== "true"))
      : original;
    let next = grid.querySelector(".dk-src-none");
    for (const element of ordered.reverse()) {
      if (element.nextElementSibling !== next) {
        if (grid.moveBefore) grid.moveBefore(element, next);
        else grid.insertBefore(element, next);
      }
      next = element;
    }
  }

  function paint(id) {
    const card = cards.get(id);
    if (!card) return;
    const record = cache.get(id);
    const state = portalExpiryStatus(record || { expiry: card.profile.expiry });
    const status = record?.status;
    const isActive = String(status === "online" && state.type !== "expired");
    if (card.element.dataset.accountActive !== isActive) {
      card.element.dataset.accountActive = isActive;
      if (activeFirst && !orderFrame) orderFrame = requestAnimationFrame(applyOrder);
    }
    let label;
    switch (state.type) {
      case "expired": label = translate("Expired", "انتهى الاشتراك"); break;
      case "today": label = translate("Expires today", "ينتهي اليوم"); break;
      case "unlimited": label = translate("Unlimited", "غير محدد المدة"); break;
      case "unknown": label = status === "online"
        ? translate("Expiry not reported", "السيرفر لم يرسل تاريخ الانتهاء")
        : translate("Expiry unavailable", "تاريخ الانتهاء غير متاح"); break;
      default:
        label = translate(state.days === 1 ? "1 day left" : `${state.days} days left`,
          state.days === 1 ? "متبقي يوم واحد" : state.days === 2 ? "متبقي يومان" :
          state.days <= 10 ? `متبقي ${state.days} أيام` : `متبقي ${state.days} يومًا`);
    }
    card.row.dataset.state = state.type;
    card.label.textContent = label;
    const isCheckingNow = !!(batch && inFlight.has(id));
    const shownStatus = isCheckingNow ? "checking" : (status === "online" && state.type === "expired" ? "expired" : status);
    card.connection.dataset.status = shownStatus || "";
    const statusLabels = {
      checking: translate("Checking…", "جاري الفحص…"),
      online: translate("Account active", "الحساب نشط"),
      expired: translate("Expired", "منتهي"),
      rejected: translate("Account rejected", "الحساب مرفوض"),
      unverified: translate("Check inconclusive", "الفحص غير حاسم"),
    };
    card.connection.textContent = state.type === "expired" && shownStatus === "expired" ? "" : statusLabels[shownStatus] || "";
    card.connection.hidden = !card.connection.textContent;
    card.track.hidden = state.percent === undefined;
    if (!card.track.hidden) card.fill.style.width = `${Math.max(state.percent, state.days > 0 ? 1 : 0)}%`;
  }

  function updateCheckButton() {
    if (!checkButton) return;
    const total = [...cards.values()].filter(card => card.kind !== "m3u").length;
    checkButton.disabled = !!batch || !total;
    checkButton.setAttribute("aria-busy", String(!!batch));
    checkButton.querySelector("span").textContent = batch
      ? translate(`Checking ${batch.done}/${batch.total}`, `جاري الفحص ${batch.done}/${batch.total}`)
      : translate("Check All", "فحص الكل");
    if (checkNote) {
      const s = batch || lastBatch;
      checkNote.textContent = s ? translate(
        `${s.done}/${s.total} checked · ${s.online} active · ${s.expired} expired · ${s.rejected} rejected · ${s.unverified} inconclusive${s.skipped ? ` · ${s.skipped} M3U skipped` : ""}`,
        `تم فحص ${s.done}/${s.total} · ${s.online} نشط · ${s.expired} منتهي · ${s.rejected} مرفوض · ${s.unverified} غير حاسم${s.skipped ? ` · ${s.skipped} M3U تم تخطيه` : ""}`) : "";
      checkNote.hidden = !s;
    }
  }

  function finishItem(id, outcome) {
    if (!batch || !batch.ids.delete(id)) return;
    if (outcome === "skipped") { batch.skipped++; batch.total--; }
    else { batch.done++; batch[outcome]++; }
    if (!batch.ids.size) { lastBatch = batch; batch = null; }
    updateCheckButton();
  }

  function startAll() {
    if (batch) return;
    const ids = new Set([...cards].filter(([id, card]) => card.kind !== "m3u" && !deleting.has(id)).map(([id]) => id));
    if (!ids.size) return;
    batch = { ids, total: ids.size, done: 0, online: 0, expired: 0, rejected: 0, unverified: 0,
      skipped: [...cards.values()].filter(card => card.kind === "m3u").length };
    lastBatch = null;
    updateCheckButton();
    schedule(0);
  }

  function schedule(delay = 100) {
    clearTimeout(pending);
    if ((batch || (active && !document.hidden)) && cards.size) pending = setTimeout(pump, batch ? 10 : delay);
  }

  function pump() {
    const maxConcurrent = batch ? 6 : 3;
    if ((!batch && (!active || document.hidden)) || inFlight.size >= maxConcurrent) return;
    const now = Date.now();
    const day = new Date(now).toDateString();
    if (day !== displayDay) {
      displayDay = day;
      for (const id of cards.keys()) paint(id);
    }
    let next = now + ttl;
    for (const [id, card] of cards) {
      if (card.kind === "m3u" || inFlight.has(id) || deleting.has(id)) continue;
      if (batch && !batch.ids.has(id)) continue;
      const record = cache.get(id);
      const needsExpiryRefresh = record?.status === "online" && !record.expiryChecked && !portalExpiryValue(record.expiry);
      const due = Math.max(Number(retryAt.get(id)) || 0, !needsExpiryRefresh && record?.checkedAt ? record.checkedAt + ttl : 0);
      if (!batch && due > now) { next = Math.min(next, due); continue; }
      const controller = new AbortController();
      let timedOut = false;
      const checkTimer = setTimeout(() => { timedOut = true; controller.abort(); }, 15000);
      inFlight.set(id, controller);
      if (batch) paint(id);
      let outcome = "unverified";
      Promise.resolve().then(() => check(card.profile, controller.signal)).then((result) => {
        if (!controller.signal.aborted && result && cards.has(id) && !deleting.has(id)) {
          const state = portalExpiryStatus(result);
          outcome = state.type === "expired" && result.status !== "unverified" ? "expired" : result.status || "unverified";
          const keep = state.type === "unknown";
          const previous = portalExpiryValue(record?.expiry) || portalExpiryValue(card.profile.expiry);
          const expiry = keep && outcome === "online" && portalExpiryStatus({ expiry: previous }).type === "expired"
            ? "" : keep ? previous : result.expiry;
          cache.set(id, { expiry, status: outcome, expiryChecked: true,
            expired: keep ? outcome === "unverified" && !!record?.expired : !!result.expired,
            checkedAt: outcome === "unverified" ? 0 : Date.now() });
          if (outcome === "unverified") retryAt.set(id, Date.now() + retryDelay);
          else retryAt.delete(id);
          queueSave();
        }
      }).catch(() => {
        if ((!controller.signal.aborted || timedOut) && cards.has(id)) {
          retryAt.set(id, Date.now() + retryDelay);
          cache.set(id, { ...record, expiry: record?.expiry || card.profile.expiry, status: "unverified", checkedAt: 0 });
          queueSave();
        }
      }).finally(() => {
        clearTimeout(checkTimer);
        inFlight.delete(id);
        if (cards.has(id)) paint(id);
        if (!controller.signal.aborted || timedOut) finishItem(id, outcome);
        try { window.dispatchEvent(new CustomEvent("us-portal-expiry-updated")); } catch (_) {}
        schedule();
      });
      if (inFlight.size >= maxConcurrent) return;
    }
    if (!batch) schedule(Math.max(1000, Math.min(next - now, 60 * 1000)));
  }

  function refresh() {
    clearTimeout(pending);
    if (batch || (active && !document.hidden)) {
      for (const id of cards.keys()) paint(id);
      schedule(400);
    } else {
      for (const controller of inFlight.values()) controller.abort();
    }
  }
  document.addEventListener("visibilitychange", refresh);

  async function remove(id, button) {
    if (deleting.has(id)) return;
    const entry = getProfiles().get(id);
    if (!entry) return;
    const name = cards.get(id)?.element.querySelector(".dk-src-name")?.textContent || entry.profile.name || translate("this source", "هذا السيرفر");
    if (!window.confirm(translate(`Remove “${name}” from your saved sources?`, `حذف «${name}» من السيرفرات المحفوظة؟`))) return;
    deleting.add(id);
    button.disabled = true;
    try {
      const engine = window.USEngine;
      const response = await fetch("api/connection-delete", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: engine.profileKey(entry.profile) }),
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error("Remove failed");
      inFlight.get(id)?.abort();
      cards.get(id)?.element.remove();
      cards.delete(id);
      cache.delete(id);
      retryAt.delete(id);
      finishItem(id, "skipped");
      queueSave();
      try { if (localStorage.getItem("us-web-last-src") === id) localStorage.removeItem("us-web-last-src"); } catch (_) {}
      // The existing desktop observer redraws the cards and counts on option changes.
      const select = document.getElementById("browseAccount");
      if (select) {
        [...select.options].find(option => option.value === id)?.remove();
        const count = document.getElementById("accountCount");
        const n = [...select.options].filter(option => option.value).length;
        if (count) count.textContent = `${n} saved source${n === 1 ? "" : "s"}`;
      }
      updateCheckButton();
    } catch (_) {
      window.alert(translate("Unable to remove this source. Please try again.", "تعذر حذف السيرفر. حاول مرة أخرى."));
    } finally {
      deleting.delete(id);
      button.disabled = false;
      schedule(0);
    }
  }

  function installControls(box) {
    if (!document.getElementById("us-portal-controls-style")) {
      const style = document.createElement("style");
      style.id = "us-portal-controls-style";
      style.textContent = `
        #dkWelcome .dk-expiry-actions{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;margin-inline:auto 12px}
        #dkWelcome .dk-expiry-check{display:inline-flex;align-items:center;gap:8px;white-space:nowrap;background:linear-gradient(135deg,#f6e4b8,#d9b775);color:#201709;border:1px solid #ead09b;border-radius:11px;padding:8px 13px;font:inherit;font-weight:750;cursor:pointer}
        #dkWelcome .dk-expiry-check:disabled{opacity:.65;cursor:default}
        #dkWelcome .dk-active-sort{white-space:nowrap;background:#ffffff0c;color:#f0dab2;border:1px solid #ead09b42;border-radius:11px;padding:8px 13px;font:inherit;font-weight:750;cursor:pointer}
        #dkWelcome .dk-active-sort[aria-pressed="true"]{background:#d9b775;color:#201709;border-color:#ead09b}
        #dkWelcome .dk-expiry-check svg,#dkWelcome .dk-expiry-delete svg{width:17px;height:17px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
        #dkWelcome .dk-expiry-check[aria-busy="true"] svg{animation:dkExpirySpin 1.4s linear infinite}
        @keyframes dkExpirySpin{to{transform:rotate(360deg)}}
        #dkWelcome .dk-expiry-note{display:block;margin:0 0 12px;padding:8px 12px;border-inline-start:2px solid #d9b775;border-radius:6px;background:rgba(255,255,255,.07);color:#dfd4b5;font-size:12px}
        #dkWelcome .dk-expiry-note[hidden]{display:none}
        #dkWelcome .dk-src-expiry-lines{display:flex;align-items:center;flex-wrap:wrap;gap:4px 8px;min-width:0}
        #dkWelcome .dk-src-expiry-state{display:inline-flex;align-items:center;gap:5px;max-width:100%;padding:3px 7px;border-radius:7px;background:rgba(255,255,255,.08);font-size:10.5px;font-weight:600;color:#c7d0c0}
        #dkWelcome .dk-src-expiry-state::before{content:"";width:5px;height:5px;flex:none;border-radius:50%;background:currentColor}
        #dkWelcome .dk-src-expiry-state[hidden]{display:none}
        #dkWelcome .dk-src-expiry-state[data-status="checking"]{color:#f0dab2}
        #dkWelcome .dk-src-expiry-state[data-status="online"]{color:#97d4ad}
        #dkWelcome .dk-src-expiry-state:is([data-status="rejected"],[data-status="expired"]){color:#ffac9d}
        #dkWelcome .dk-src-expiry{grid-template-columns:minmax(0,1fr) auto;align-items:center}
        #dkWelcome .dk-src-expiry-track{grid-column:1/-1}
        #dkWelcome .dk-expiry-delete{display:grid;place-items:center;width:26px;height:25px;padding:0;border:1px solid transparent;border-radius:8px;background:none;color:#b9bfa9;cursor:pointer}
        #dkWelcome .dk-expiry-delete:hover{background:rgba(245,90,78,.16);color:#ff9187;border-color:#c76e66}
        #dkWelcome .dk-expiry-delete:disabled{opacity:.4;cursor:default}
        #dkWelcome .dk-src-arrow{cursor:pointer;padding:0;font-family:inherit}
        #dkWelcome :is(.dk-active-sort,.dk-expiry-check,.dk-expiry-delete,.dk-src-arrow):focus-visible{outline:2px solid #f5d894;outline-offset:2px}
        html.us-app body.desk #dkWelcome.dk-compact .dk-src[hidden]:not(#_):not(#__){display:none!important}
      `;
      document.head.append(style);
    }
    const heading = box.querySelector(".dk-row-h");
    checkButton = null; checkNote = null;
    if (!heading) return;
    const wrap = document.createElement("span");
    wrap.className = "dk-expiry-actions";
    const sortButton = document.createElement("button");
    sortButton.type = "button";
    sortButton.className = "dk-active-sort";
    sortButton.textContent = translate("Active first", "النشطة أولًا");
    sortButton.setAttribute("aria-pressed", String(activeFirst));
    sortButton.addEventListener("click", () => {
      activeFirst = !activeFirst;
      sortButton.setAttribute("aria-pressed", String(activeFirst));
      applyOrder();
    });
    checkButton = document.createElement("button");
    checkButton.type = "button";
    checkButton.className = "dk-expiry-check";
    checkButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 7v5h-5M4 17v-5h5M20 12a8 8 0 0 0-14-5M4 12a8 8 0 0 0 14 5"/></svg><span></span>';
    checkButton.addEventListener("click", event => { event.stopPropagation(); startAll(); });
    checkNote = document.createElement("span");
    checkNote.className = "dk-expiry-note";
    checkNote.setAttribute("role", "status");
    wrap.append(sortButton, checkButton);
    heading.insertBefore(wrap, heading.lastElementChild);
    (box.querySelector(".dk-ptabs") || heading).after(checkNote);
    updateCheckButton();
  }

  return {
    setActive(value) {
      if (active === value) return;
      active = value;
      refresh();
    },
    render(box) {
      const profiles = getProfiles();
      let removed = false;
      for (const id of cache.keys()) {
        if (!profiles.has(id)) { cache.delete(id); removed = true; }
      }
      for (const [id, controller] of inFlight) if (!profiles.has(id)) controller.abort();
      if (batch) for (const id of [...batch.ids]) if (!profiles.has(id)) finishItem(id, "skipped");
      if (removed) queueSave();
      cards.clear();
      grid = box.querySelector(".dk-sources");
      if (!grid) { checkButton = null; checkNote = null; return; }
      const buttons = [...grid.querySelectorAll(".dk-src[data-v]")];
      buttons.sort((a, b) => Number(b.dataset.g === grid.dataset.show) - Number(a.dataset.g === grid.dataset.show));
      for (const button of buttons) {
        const id = button.dataset.v;
        const entry = profiles.get(id);
        if (!entry) continue;
        // Separate native Open and Delete buttons; no nested interactive buttons.
        const element = document.createElement("div");
        for (const attr of button.attributes) if (attr.name !== "type") element.setAttribute(attr.name, attr.value);
        element.append(...button.childNodes);
        button.replaceWith(element);
        const arrow = element.querySelector(".dk-src-arrow");
        if (arrow) {
          const open = document.createElement("button");
          open.type = "button";
          open.className = arrow.className;
          open.textContent = arrow.textContent;
          open.setAttribute("aria-label", translate("Open source", "فتح السيرفر") + ": " + (element.querySelector(".dk-src-name")?.textContent || ""));
          arrow.replaceWith(open);
        }
        const row = document.createElement("span");
        row.className = "dk-src-expiry";
        row.innerHTML = '<span class="dk-src-expiry-lines"><span class="dk-src-expiry-label"></span><small class="dk-src-expiry-state" hidden></small></span><span class="dk-expiry-actions"><button class="dk-expiry-fav" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.8l2.85 5.78 6.38.93-4.62 4.5 1.09 6.36L12 17.36l-5.7 3.01 1.09-6.36-4.62-4.5 6.38-.93L12 2.8z"/></svg></button><button class="dk-expiry-delete" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/></svg></button></span><span class="dk-src-expiry-track" aria-hidden="true"><span></span></span>';
        const favBtn = row.querySelector(".dk-expiry-fav");
        const syncFavBtn = (on) => {
          element.dataset.fav = on ? "1" : "0";
          favBtn.classList.toggle("on", on);
          favBtn.setAttribute("aria-pressed", String(on));
          const favLbl = on ? translate("Remove from Favorites", "إزالة من المفضلة") : translate("Add to Favorites", "إضافة للمفضلة");
          favBtn.title = favLbl;
          favBtn.setAttribute("aria-label", favLbl + ": " + (element.querySelector(".dk-src-name")?.textContent || ""));
        };
        let initFav = element.dataset.fav === "1";
        try {
          const savedFavs = new Set(JSON.parse(localStorage.getItem("us-portal-favorites") || "[]"));
          initFav = savedFavs.has(id);
        } catch (_) {}
        syncFavBtn(initFav);
        favBtn.addEventListener("click", event => {
          event.preventDefault();
          event.stopPropagation();
          let favSet = new Set();
          try { favSet = new Set(JSON.parse(localStorage.getItem("us-portal-favorites") || "[]")); } catch (_) {}
          const next = !favSet.has(id);
          if (next) favSet.add(id);
          else favSet.delete(id);
          try { localStorage.setItem("us-portal-favorites", JSON.stringify([...favSet])); } catch (_) {}
          syncFavBtn(next);
          const favCount = [...grid.querySelectorAll('.dk-src[data-fav="1"]')].length;
          const favBadge = box.querySelector('.dk-ptabs button[data-g="favorites"] i');
          if (favBadge) favBadge.textContent = String(favCount);
          const favEmpty = grid.querySelector(".dk-src-fav-empty");
          if (favEmpty) favEmpty.hidden = !(grid.dataset.show === "favorites" && favCount === 0);
        });
        const del = row.querySelector(".dk-expiry-delete");
        const label = translate("Remove saved source", "حذف السيرفر المحفوظ");
        del.title = label;
        del.setAttribute("aria-label", label + ": " + (element.querySelector(".dk-src-name")?.textContent || ""));
        del.disabled = deleting.has(id);
        del.addEventListener("click", event => { event.preventDefault(); event.stopPropagation(); void remove(id, del); });
        element.append(row);
        cards.set(id, { ...entry, element, row, label: row.querySelector(".dk-src-expiry-label"),
          connection: row.querySelector(".dk-src-expiry-state"), track: row.lastElementChild,
          fill: row.lastElementChild.firstElementChild });
        paint(id);
      }
      originalOrder = [...grid.querySelectorAll(".dk-src[data-v]")];
      applyOrder();
      installControls(box);
      schedule(400);
    },
  };
}
