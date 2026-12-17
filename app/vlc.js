/* VLC inside Ultra Stalker.

   The program starts one VLC (the copy shipped with Ultra Stalker, else an installed one)
   with no window of its own and its remote-control interface on a private local port.
   VLC draws into a plain borderless window owned by the main window, which the page keeps
   exactly over the free part of the player — so the picture is VLC's (graphics-card
   decoding, every codec) while the gold controls stay the app's own and drive VLC. */
import { BaseWindow, BrowserWindow, ipcMain, app, shell, desktopCapturer, screen } from "electron";
import { spawn } from "node:child_process";
import net from "node:net";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
const APP_DIR = path.dirname(fileURLToPath(import.meta.url));
import { Rc, parseInfo, parseTracks, parseStats } from "./vlc-rc.js";
import { singleFlight } from "./single-flight.js";

const WIN = process.platform === "win32";

export function findVlc(bundle) {
  const list = [];
  if (process.env.US_VLC_PATH) list.push(process.env.US_VLC_PATH);
  if (WIN) {
    list.push(path.join(bundle, "..", "vlc", "vlc.exe"), path.join(bundle, "vlc", "vlc.exe"));
    for (const pf of [process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.ProgramW6432, "C:\\Program Files", "C:\\Program Files (x86)"]) {
      if (pf) list.push(path.join(pf, "VideoLAN", "VLC", "vlc.exe"));
    }
  } else list.push("/usr/bin/vlc", "/usr/local/bin/vlc", "/Applications/VLC.app/Contents/MacOS/VLC");
  return (
    list.find((f) => {
      try {
        return fs.statSync(f).isFile();
      } catch (_) {
        return false;
      }
    }) || ""
  );
}

/* "3.0.21" from the VLC folder (NEWS.txt ships with every Windows build). */
function vlcVersion(exe) {
  try {
    const news = fs.readFileSync(path.join(path.dirname(exe), "NEWS.txt"), "utf8").slice(0, 400);
    const m = news.match(/Changes between [\d.]+ and ([\d.]+)/);
    return m ? m[1] : "";
  } catch (_) {
    return "";
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const s = net.createServer();
    s.unref();
    s.on("error", reject);
    s.listen(0, "127.0.0.1", () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

/* The program's own log (user folder → ultra-stalker-log.txt), for "why didn't it play?". */
const LOG_DIR = () => app.getPath("userData");
export function log(...parts) {
  try {
    const file = path.join(LOG_DIR(), "ultra-stalker-log.txt");
    try {
      if (fs.statSync(file).size > 1024 * 1024) fs.writeFileSync(file, "");
    } catch (_) {}
    fs.appendFileSync(file, new Date().toISOString() + "  " + parts.map(String).join(" ") + "\n");
  } catch (_) {}
}

/* The page's volume (0-256, 256 = full) → VLC's. VLC on Windows cubes what it is
   given (its sound output is "tapered"), so a straight value made the bar quiet for most
   of its length and loud only at the end. Sent as √v, the sound follows v^1.5: half the
   bar is about -9 dB, three quarters about -4 dB — an even feel along the bar. */
export function vlcVolume(n) {
  const v = Math.max(0, Math.min(1, (Number(n) || 0) / 256));
  return Math.round(256 * Math.sqrt(v));
}

export function setupVlc({ win, bundle, shortLink, snapDir }) {
  const exe = findVlc(bundle);
  const vlcLog = path.join(LOG_DIR(), "vlc-log.txt");
  let logMark = 0;
  log("program", app.getVersion(), process.platform, process.arch, "· VLC:", exe || "not found");
  /* VLC's own error lines since the current channel started (e.g. "HTTP 403"). */
  function vlcErrors() {
    try {
      const all = fs.readFileSync(vlcLog, "utf8");
      const lines = all.slice(logMark).split(/\r?\n/).filter((l) => /error|warning: (?:http|access)/i.test(l) && !/dbus|interface "|no suitable interface/i.test(l));
      return lines.slice(-3).map((l) => l.replace(/^.*?(?:main |)(\w+ (?:error|warning)):?\s*/i, "$1: ").slice(0, 160)).join(" · ");
    } catch (_) {
      return "";
    }
  }
  let proc = null, rc = null, starting = null, vwin = null;
  const version = vlcVersion(exe);
  let rect = null, fit = "fit", info = {}, polls = 0, lastStats = null, unclear = 0, saidStopped = false, playStartedAt = 0;
  let position = { time: 0, length: 0 };
  let ops = Promise.resolve(), pendingVol = null, lastPlay = null;
  /* While VLC is paused its control answers only "pause" (everything else gets "Type
     'pause' to continue"), so un-pause before stopping, switching or seeking. */
  async function resumeIfPaused(r) {
    const st = await r.cmd("status");
    if (/Type 'pause' to continue/.test(st.join("\n"))) {
      await r.cmd("pause");
      r.state = "playing";
      if (pendingVol != null) {
        await r.cmd("volume " + pendingVol);
        pendingVol = null;
      }
      return true;
    }
    return false;
  }
  const queue = (fn) => {
    const p = ops.then(fn, fn);
    ops = p.catch(() => {});
    return p;
  };

  ipcMain.on("vlc:available", (e) => (e.returnValue = !!exe));

  function videoWindow() {
    if (vwin && !vwin.isDestroyed()) return vwin;
    vwin = new BaseWindow({
      parent: win,
      show: false,
      frame: false,
      focusable: false,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      hasShadow: false,
      roundedCorners: false,
      thickFrame: false,
      backgroundColor: "#000000",
      width: 320,
      height: 180,
      title: "Ultra Stalker video",
    });
    return vwin;
  }

  /* ------------------------------------------------------------ Zero-Stop Online Subtitle Overlay (Enigma2 Style) */
  let subWin = null, subReady = null, subActive = false, curRate = 1;
  let clickWin = null, clickReady = false;
  let subStyleState = { size: 30, pos: 8, color: "#ffffff", bg: "glass" };
  let subSyncState = { offsetSec: 0, fpsRatio: 1 };

  function parseSubTime(ts) {
    const m = String(ts || "").trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{2})(?:[.,](\d{1,3}))?$/);
    if (!m) return NaN;
    const h = Number(m[1] || 0), min = Number(m[2] || 0), sec = Number(m[3] || 0);
    const ms = Number((m[4] || "0").padEnd(3, "0").slice(0, 3));
    return h * 3600 + min * 60 + sec + ms / 1000;
  }

  function cleanSubText(raw) {
    return String(raw || "")
      .replace(/\{\\[^}]*\}/g, "")
      .replace(/\\N|\\n/g, "\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/?(?:i|b|u|s|font|span|c)[^>]*>/gi, "")
      .replace(/\u200e|\u200f/g, "")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean)
      .join("\n")
      .trim();
  }

  function parseSubtitleCues(text) {
    const src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
    const cues = [];
    if (/^\[Script Info\]/im.test(src) && /^Dialogue:/im.test(src)) {
      for (const line of src.split("\n")) {
        if (!/^Dialogue:/i.test(line)) continue;
        const parts = line.replace(/^Dialogue:\s*/i, "").split(",");
        if (parts.length < 10) continue;
        const s = parseSubTime(parts[1]), e = parseSubTime(parts[2]);
        const t = cleanSubText(parts.slice(9).join(","));
        if (isFinite(s) && isFinite(e) && e > s && t) cues.push({ s, e, t });
      }
    } else {
      const blocks = src.split(/\n{2,}/);
      for (const blk of blocks) {
        const lines = blk.split("\n").map((l) => l.trim()).filter(Boolean);
        if (!lines.length) continue;
        const idx = lines.findIndex((l) => l.includes("-->"));
        if (idx < 0) continue;
        const tm = lines[idx].match(/((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})\s*-->\s*((?:\d+:)?\d{1,2}:\d{2}[.,]\d{1,3})/);
        if (!tm) continue;
        const s = parseSubTime(tm[1]), e = parseSubTime(tm[2]);
        const t = cleanSubText(lines.slice(idx + 1).join("\n"));
        if (isFinite(s) && isFinite(e) && e > s && t) cues.push({ s, e, t });
      }
    }
    cues.sort((a, b) => a.s - b.s);
    return cues;
  }

  function subOverlayHtml() {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:transparent!important;user-select:none;pointer-events:none;font-family:"Cairo","Segoe UI",Tahoma,Arial,sans-serif}
#wrap{position:fixed;left:4%;right:4%;bottom:8%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;text-align:center;pointer-events:none}
#cue{display:none;max-width:92%;white-space:pre-line;line-height:1.42;font-weight:700;letter-spacing:0.01em;border-radius:10px;padding:6px 16px;transition:opacity 0.08s linear}
#cue.on{display:inline-block}
</style></head><body><div id="wrap"><div id="cue"></div></div><script>
let cues=[],style={size:30,pos:8,color:"#ffffff",bg:"glass"},sync={offsetSec:0,fpsRatio:1};
let clk={baseTime:0,baseAt:performance.now(),playing:false,rate:1};
let lastTxt="";
const wrap=document.getElementById("wrap"),cueEl=document.getElementById("cue");
function applyStyle(){
  const sz=Math.max(18,Math.min(60,Number(style.size)||30));
  const pos=Math.max(2,Math.min(38,Number(style.pos)||8));
  wrap.style.bottom=pos+"%";
  cueEl.style.fontSize=sz+"px";
  cueEl.style.color=style.color||"#ffffff";
  const bg=style.bg||"glass";
  if(bg==="outline"){
    cueEl.style.background="transparent";
    cueEl.style.border="0";
    cueEl.style.padding="2px 6px";
    cueEl.style.boxShadow="none";
    cueEl.style.textShadow="0 2px 6px #000,0 0 12px #000,-1.5px -1.5px 0 #000,1.5px -1.5px 0 #000,-1.5px 1.5px 0 #000,1.5px 1.5px 0 #000";
  }else if(bg==="solid"){
    cueEl.style.background="rgba(0,0,0,0.88)";
    cueEl.style.border="1px solid rgba(255,255,255,0.12)";
    cueEl.style.padding="6px 18px";
    cueEl.style.boxShadow="0 8px 24px rgba(0,0,0,0.65)";
    cueEl.style.textShadow="0 1px 3px rgba(0,0,0,0.9)";
  }else if(bg==="emerald"){
    cueEl.style.background="linear-gradient(155deg,rgba(16,48,39,0.88),rgba(8,24,20,0.92))";
    cueEl.style.border="1px solid rgba(234,207,154,0.42)";
    cueEl.style.padding="6px 18px";
    cueEl.style.boxShadow="0 10px 28px rgba(0,0,0,0.72)";
    cueEl.style.textShadow="0 1px 4px rgba(0,0,0,0.92)";
  }else{
    cueEl.style.background="rgba(0,0,0,0.58)";
    cueEl.style.border="1px solid rgba(255,255,255,0.08)";
    cueEl.style.padding="5px 16px";
    cueEl.style.boxShadow="0 6px 20px rgba(0,0,0,0.5)";
    cueEl.style.textShadow="0 2px 4px rgba(0,0,0,0.92)";
  }
}
function render(){
  if(!cues.length){if(lastTxt){lastTxt="";cueEl.classList.remove("on");cueEl.textContent="";}return;}
  const now=clk.baseTime+(clk.playing?((performance.now()-clk.baseAt)/1000)*(clk.rate||1):0);
  const t=now*(sync.fpsRatio||1)+(sync.offsetSec||0);
  let out=[];
  let lo=0,hi=cues.length-1,pos=cues.length;
  while(lo<=hi){const mid=(lo+hi)>>1;if(cues[mid].s<=t){pos=mid;lo=mid+1;}else hi=mid-1;}
  if(pos<cues.length){
    for(let i=Math.max(0,pos-6);i<=Math.min(cues.length-1,pos+2);i++){
      if(cues[i].s<=t&&t<=cues[i].e) out.push(cues[i].t);
    }
  }
  const txt=out.join("\\n");
  if(txt!==lastTxt){
    lastTxt=txt;
    if(txt){
      cueEl.dir=/[\\u0600-\\u06FF]/.test(txt)?"rtl":"ltr";
      cueEl.textContent=txt;
      cueEl.classList.add("on");
    }else{
      cueEl.classList.remove("on");
      cueEl.textContent="";
    }
  }
}
setInterval(render,60);
window.__usSubSet=(c,st,sy,cl)=>{cues=Array.isArray(c)?c:[];if(st)style=Object.assign({},style,st);if(sy)sync=Object.assign({},sync,sy);if(cl)clk={baseTime:Number(cl.time)||0,baseAt:performance.now(),playing:!!cl.playing,rate:Number(cl.rate)||1};lastTxt="";applyStyle();render();};
window.__usSubStyle=(st)=>{style=Object.assign({},style,st||{});applyStyle();};
window.__usSubSync=(sy)=>{sync=Object.assign({},sync,sy||{});render();};
window.__usSubClock=(cl)=>{clk={baseTime:Number(cl.time)||0,baseAt:performance.now(),playing:!!cl.playing,rate:Number(cl.rate)||1};render();};
window.__usSubClear=()=>{cues=[];lastTxt="";cueEl.classList.remove("on");cueEl.textContent="";};
applyStyle();
</script></body></html>`;
  }

  async function ensureSubWindow() {
    if (subWin && !subWin.isDestroyed()) {
      if (subReady) await subReady;
      return subWin;
    }
    subWin = new BrowserWindow({
      parent: videoWindow(),
      show: false,
      frame: false,
      transparent: true,
      focusable: false,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      hasShadow: false,
      roundedCorners: false,
      thickFrame: false,
      backgroundColor: "#00000000",
      webPreferences: { sandbox: true, contextIsolation: true },
    });
    subWin.setIgnoreMouseEvents(true);
    subReady = subWin.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(subOverlayHtml()));
    await subReady;
    return subWin;
  }


  /* Transparent mouse-capture overlay over VLC's Direct3D11 window so left-click (Play/Pause),
     double-click (Fullscreen), mousemove (wake controls), and scroll wheel (volume) work
     natively without ever touching WS_EX_LAYERED on vwin itself. */
  function clickOverlayHtml() {
    return `<!doctype html><html><head><meta charset="utf-8"><style>
html,body{margin:0;padding:0;width:100%;height:100%;overflow:hidden;background:rgba(0,0,0,0.004);user-select:none;-webkit-user-select:none;cursor:default;}
</style></head><body><script>
let ct = 0, lastMv = 0;
const send = (ev) => { try { window.usNative && window.usNative.vlc && window.usNative.vlc.overlayEvent(ev); } catch (_) {} };
document.addEventListener("click", (e) => {
  if (e.button !== 0) return;
  clearTimeout(ct);
  ct = setTimeout(() => { ct = 0; send("single"); }, 230);
});
document.addEventListener("dblclick", (e) => {
  if (e.button !== 0) return;
  clearTimeout(ct);
  ct = 0;
  send("double");
});
document.addEventListener("mousemove", () => {
  const now = Date.now();
  if (now - lastMv > 120) { lastMv = now; send("move"); }
});
document.addEventListener("wheel", (e) => {
  e.preventDefault();
  send(e.deltaY < 0 ? "wheel:1" : "wheel:-1");
}, { passive: false });
document.addEventListener("contextmenu", (e) => e.preventDefault());
</script></body></html>`;
  }

  function ensureClickWindow() {
    if (clickWin && !clickWin.isDestroyed()) return clickWin;
    clickReady = false;
    clickWin = new BrowserWindow({
      parent: videoWindow(),
      show: false,
      frame: false,
      transparent: true,
      focusable: false,
      skipTaskbar: true,
      resizable: false,
      movable: false,
      minimizable: false,
      maximizable: false,
      fullscreenable: false,
      hasShadow: false,
      roundedCorners: false,
      thickFrame: false,
      backgroundColor: "#00000000",
      webPreferences: {
        preload: path.join(APP_DIR, "preload.cjs"),
        sandbox: true,
        contextIsolation: true,
      },
    });
    clickWin.loadURL("data:text/html;charset=utf-8," + encodeURIComponent(clickOverlayHtml())).then(() => {
      clickReady = true;
    }).catch(() => {});
    return clickWin;
  }

  ipcMain.on("vlc:overlay-event", (_, ev) => {
    if (!win || win.isDestroyed()) return;
    const kind = String(ev || "");
    if (kind === "move") {
      win.webContents.send("vlc:pointer");
      return;
    }
    if (kind === "single" || kind === "double" || kind === "wheel:1" || kind === "wheel:-1") {
      if ((kind === "single" || kind === "double") && !win.isFocused()) {
        try { win.focus(); } catch (_) {}
      }
      win.webContents
        .executeJavaScript(`window.USPlayer&&window.USPlayer._vlcClick&&window.USPlayer._vlcClick(${JSON.stringify(kind)})`, true)
        .catch(() => {});
    }
  });

  function pushSubClock(time, playing) {
    if (!subActive || !subWin || subWin.isDestroyed()) return;
    const payload = JSON.stringify({ time: Number(time) || 0, playing: !!playing, rate: curRate || 1 });
    subWin.webContents.executeJavaScript(`window.__usSubClock&&window.__usSubClock(${payload})`).catch(() => {});
  }

  function clearSubOverlay() {
    subActive = false;
    if (subWin && !subWin.isDestroyed()) {
      subWin.webContents.executeJavaScript(`window.__usSubClear&&window.__usSubClear()`).catch(() => {});
      if (subWin.isVisible()) subWin.hide();
    }
  }

  function handleArg() {
    const h = videoWindow().getNativeWindowHandle();
    if (WIN) return "--drawable-hwnd=" + (h.length >= 8 ? h.readBigUInt64LE(0) : BigInt(h.readUInt32LE(0))).toString();
    if (process.platform === "darwin") return "";
    return "--drawable-xid=" + h.readUInt32LE(0);
  }

  async function ensure() {
    if (rc && !rc.closed && proc && proc.exitCode === null) return rc;
    if (starting) return starting;
    starting = (async () => {
      kill();
      if (!exe) throw new Error("VLC isn't installed");
      await pluginCache();
      const port = await freePort();
      try {
        fs.writeFileSync(vlcLog, "");
      } catch (_) {}
      logMark = 0;
      const args = [
        "--intf=dummy",
        "--extraintf=oldrc",
        "--rc-host=127.0.0.1:" + port,
        WIN ? "--rc-quiet" : "--rc-fake-tty",
        WIN ? "--dummy-quiet" : "",
        "--ignore-config",
        "--no-video-title-show",
        "--no-osd",
        "--no-snapshot-preview",
        "--no-mouse-events",
        "--no-keyboard-events",
        "--no-video-deco",
        "--no-sub-autodetect-file",
        "--no-metadata-network-access",
        WIN ? "--vout=direct3d11" : "",
        "--avcodec-hw=any",
        "--avcodec-threads=0",
        "--drop-late-frames",
        "--skip-frames",
        "--no-audio-time-stretch",
        "--no-ts-trust-pcr",
        "--network-caching=1500",
        "--live-caching=1200",
        "--file-caching=1200",
        // pictures (S): VLC saves them here, the program renames them
        snapDir ? "--snapshot-path=" + snapDir : "",
        "--snapshot-format=png",
        "--snapshot-prefix=ultra-stalker-vlc-",
        "--no-snapshot-sequential",
        "--stats",
        "--verbose=0",
        "--file-logging",
        "--logfile=" + vlcLog,
        "--log-verbose=0",
        handleArg(),
      ].filter(Boolean);
      log("starting VLC", exe, args.join(" "));
      // (no windowsHide: VLC's picture window must be allowed to show)
      proc = spawn(exe, args, { stdio: ["ignore", "ignore", "pipe"], env: Object.assign({}, process.env, { LANGUAGE: "en", LC_ALL: "C", LANG: "C" }) });
      let stderr = "";
      proc.stderr.on("data", (d) => (stderr = (stderr + d).slice(-2000)));
      proc.on("error", (e) => log("VLC failed to start:", e.message));
      proc.on("exit", (code) => {
        log("VLC exited", code, stderr.trim().split(/\r?\n/).slice(-3).join(" | "), "· log:", vlcErrors());
        if (rc) rc.closed = true;
      });
      // connect to its control port (VLC needs a moment to start)
      const t0 = Date.now();
      let sock = null;
      // The first start on a computer can be slow (antivirus scanning VLC's files):
      // keep waiting for this same VLC rather than starting another one.
      while (!sock && Date.now() - t0 < 45000) {
        if (proc.exitCode !== null) throw new Error("VLC closed right away (" + proc.exitCode + ") " + stderr.trim().split(/\r?\n/).slice(-1)[0]);
        sock = await new Promise((r) => {
          const s = net.connect(port, "127.0.0.1");
          s.once("connect", () => r(s));
          s.once("error", () => r(null));
        });
        if (!sock) await new Promise((r) => setTimeout(r, 150));
      }
      if (!sock) {
        log("VLC control didn't answer; VLC", proc.exitCode === null ? "still running" : "exited " + proc.exitCode, "· log:", vlcErrors() || "(empty)");
        throw new Error("VLC's control didn't answer on port " + port);
      }
      log("VLC control connected on port", port, "after", Date.now() - t0, "ms");
      rc = new Rc(sock);
      await rc.cmd("volume", { timeout: 1500 }); // answers once VLC is ready
      return rc;
    })();
    try {
      return await starting;
    } finally {
      starting = null;
    }
  }
  /* VLC lists its plugins in plugins.dat; when that list doesn't match the files
     (fresh install) every start scans ~400 files. Build it once per version here. */
  async function pluginCache() {
    const gen = path.join(path.dirname(exe), "vlc-cache-gen.exe");
    const mark = path.join(LOG_DIR(), "vlc-plugins-" + (version || "x") + ".ok");
    if (!WIN || !fs.existsSync(gen) || fs.existsSync(mark)) return;
    const t0 = Date.now();
    const code = await new Promise((resolve) => {
      try {
        const p = spawn(gen, [path.join(path.dirname(exe), "plugins")], { stdio: "ignore", windowsHide: true });
        const t = setTimeout(() => (p.kill(), resolve("timeout")), 90000);
        p.on("exit", (c) => (clearTimeout(t), resolve(c)));
        p.on("error", (e) => (clearTimeout(t), resolve(e.message)));
      } catch (e) {
        resolve(e.message);
      }
    });
    log("VLC plugin list built:", code, "in", Date.now() - t0, "ms");
    if (code === 0) {
      try {
        fs.writeFileSync(mark, new Date().toISOString());
      } catch (_) {}
    }
  }
  /* Start VLC in the background when the program opens, so it's ready for the first channel. */
  function warm() {
    if (!exe || rc || starting) return;
    ensure().then(
      () => log("VLC ready (started in the background)"),
      (e) => log("VLC background start failed:", (e && e.message) || e),
    );
  }

  function kill() {
    try {
      if (rc && !rc.closed) rc.sock.end("quit\n");
    } catch (_) {}
    rc = null;
    if (proc && proc.exitCode === null) {
      const p = proc;
      setTimeout(() => p.exitCode === null && p.kill(), 800);
    }
    proc = null;
  }

  /* VLC's picture is a window of its own, so the page doesn't see the mouse moving over
     it. Watch the cursor while the picture shows and tell the page (the controls come
     back on a move, and hide again when the mouse rests). */
  let ptrTimer = null, lastPt = null;
  function pointerWatch(on) {
    if (on && !ptrTimer) {
      ptrTimer = setInterval(() => {
        if (!vwin || vwin.isDestroyed() || !vwin.isVisible() || win.isDestroyed()) return;
        const p = screen.getCursorScreenPoint();
        if (lastPt && (p.x !== lastPt.x || p.y !== lastPt.y)) {
          const b = vwin.getBounds();
          if (p.x >= b.x && p.y >= b.y && p.x < b.x + b.width && p.y < b.y + b.height) win.webContents.send("vlc:pointer");
        }
        lastPt = p;
      }, 200);
    } else if (!on && ptrTimer) {
      clearInterval(ptrTimer);
      ptrTimer = null;
      lastPt = null;
    }
  }
  let lastBoundsKey = "";
  /* Picture placement: page coordinates (CSS px) → screen, in step with the window. */
  function place() {
    if (!vwin || vwin.isDestroyed()) return;
    if (!rect || !win || win.isDestroyed() || win.isMinimized() || !win.isVisible()) {
      if (vwin.isVisible()) vwin.hide();
      if (clickWin && !clickWin.isDestroyed() && clickWin.isVisible()) clickWin.hide();
      if (subWin && !subWin.isDestroyed() && subWin.isVisible()) subWin.hide();
      lastBoundsKey = "";
      pointerWatch(false);
      return;
    }
    const cb = win.getContentBounds();
    const z = win.webContents.getZoomFactor() || 1;
    const b = { x: Math.round(cb.x + rect.x * z), y: Math.round(cb.y + rect.y * z), width: Math.max(2, Math.round(rect.w * z)), height: Math.max(2, Math.round(rect.h * z)) };
    const bKey = `${b.x},${b.y},${b.width},${b.height}`;
    const cw = ensureClickWindow();
    if (bKey !== lastBoundsKey) {
      lastBoundsKey = bKey;
      vwin.setBounds(b);
      if (cw && !cw.isDestroyed()) cw.setBounds(b);
      if (subWin && !subWin.isDestroyed()) subWin.setBounds(b);
    }
    if (!vwin.isVisible()) vwin.showInactive();
    if (cw && !cw.isDestroyed()) {
      cw.setBounds(b);
      if (!cw.isVisible()) cw.showInactive();
    }
    if (subWin && !subWin.isDestroyed()) {
      if (subActive) {
        subWin.setBounds(b);
        if (!subWin.isVisible()) subWin.showInactive();
      } else if (subWin.isVisible()) {
        subWin.hide();
      }
    }
    pointerWatch(true);
    applyFit();
  }
  let fitKey = "";
  function applyFit() {
    if (!rc || rc.closed || !rect) return;
    // Never send vcrop during normal "fit" playback (reinitializing the D3D11 crop filter
    // mid-stream causes freezes/glitches on 4K HDR HEVC streams). Only crop in "fill" mode.
    if (fit === "fill" && rect.w && rect.h) {
      const crop = rect.w + ":" + rect.h;
      if (crop !== fitKey) {
        fitKey = crop;
        rc.cmd("vcrop " + crop).catch(() => {});
      }
    } else if (fitKey && fitKey !== "default") {
      fitKey = "default";
      rc.cmd("vcrop default").catch(() => {});
    }
  }
  for (const ev of ["move", "resize", "maximize", "unmaximize", "restore", "enter-full-screen", "leave-full-screen", "show"]) win.on(ev, place);
  win.on("minimize", () => (vwin && !vwin.isDestroyed() && vwin.hide(), clickWin && !clickWin.isDestroyed() && clickWin.hide(), subWin && !subWin.isDestroyed() && subWin.hide(), pointerWatch(false)));
  win.on("hide", () => (vwin && !vwin.isDestroyed() && vwin.hide(), clickWin && !clickWin.isDestroyed() && clickWin.hide(), subWin && !subWin.isDestroyed() && subWin.hide()));
  win.webContents.on("render-process-gone", () => {
    rect = null;
    place();
    queue(async () => rc && !rc.closed && (await resumeIfPaused(rc), await rc.cmd("stop"), await rc.cmd("clear")));
  });
  win.webContents.on("did-start-navigation", (e) => {
    if (e.isMainFrame && !e.isSameDocument) {
      rect = null;
      place();
      queue(async () => rc && !rc.closed && (await resumeIfPaused(rc), await rc.cmd("stop"), await rc.cmd("clear")));
    }
  });

  const play = (o) =>
    queue(async () => {
      try {
        if (!o || !/^https?:\/\//i.test(String(o.url || ""))) throw new Error("bad link");
        if (process.env.US_DEBUG) console.log("[vlc] play", o.url);
        const r = await ensure();
        clearSubOverlay();
        curRate = 1;
        info = {};
        fitKey = "";
        polls = 0;
        unclear = 0;
        saidStopped = false;
        position = { time: 0, length: 0 };
        lastStats = null;
        fit = o.fit === "fill" ? "fill" : "fit";
        pendingVol = null;
        await resumeIfPaused(r);
        if (r.state !== "stopped") await r.cmd("stop");
        await r.cmd("clear");
        const is4k = /4k|2160|uhd|hdr|remux|hevc/i.test(String(o.title || "") + " " + String(o.url || ""));
        const defaultCache = o.live ? 900 : (is4k ? 2200 : 1400);
        const caching = Math.max(400, Math.min(12000, +o.caching || defaultCache));
        const opts = [];
        if (o.subtitle && fs.existsSync(String(o.subtitle))) {
          opts.push(":sub-file=" + String(o.subtitle), ":subsdec-encoding=UTF-8");
        }
        if (o.startTime > 0) opts.push(":start-time=" + Math.floor(Number(o.startTime)));
        lastPlay = { url: String(o.url), caching, volume: o.volume, fit };
        const link = shortLink ? shortLink(String(o.url)) : String(o.url);
        playStartedAt = Date.now();
        try {
          logMark = fs.statSync(vlcLog).size;
        } catch (_) {
          logMark = 0;
        }
        const addLine = opts.length
          ? ("add " + link.replace(/\s/g, "%20") + " " + opts.join(" "))
          : ("add " + link.replace(/\s/g, "%20"));
        await r.cmd(addLine);
        if (o.volume != null) await r.cmd("volume " + vlcVolume(o.volume));
        log("VLC playing", link);
        return { ok: true, version };
      } catch (e) {
        log("VLC play failed:", (e && e.message) || e);
        return { ok: false, error: String((e && e.message) || e) };
      }
    });
  ipcMain.handle("vlc:play", (_, o) => play(o));
  ipcMain.handle("vlc:subtitle", async (_, filePath, opts = {}) => {
    try {
      const target = path.resolve(String(filePath || ""));
      const subsRoot = path.resolve(path.join(app.getPath("userData"), "subtitles"));
      if (!target.startsWith(subsRoot + path.sep) || !fs.existsSync(target)) return { ok: false, error: "Invalid subtitle file" };
      const raw = fs.readFileSync(target, "utf8");
      const cues = parseSubtitleCues(raw);
      if (!cues.length) return { ok: false, error: "Subtitle file has no readable lines" };

      // Auto-sync FPS detection: compare video FPS vs subtitle release name (25fps PAL vs 23.976/24fps NTSC)
      let autoFpsRatio = 1;
      const vFps = Number(info && info.fps) || 0;
      const relName = String((opts && opts.releaseName) || "");
      if (vFps >= 23 && vFps <= 24.2 && /\b25\s*fps|\bpal\b/i.test(relName)) {
        autoFpsRatio = 25 / 23.976;
      } else if (vFps >= 24.5 && vFps <= 25.5 && /\b23\.976|\b24\s*fps|\bntsc\b/i.test(relName)) {
        autoFpsRatio = 23.976 / 25;
      }
      if (opts && opts.style && typeof opts.style === "object") {
        subStyleState = Object.assign({}, subStyleState, opts.style);
      }
      subSyncState = {
        offsetSec: Number(opts && opts.offsetSec) || 0,
        fpsRatio: Number(opts && opts.fpsRatio) || autoFpsRatio || 1,
      };

      // Turn off any embedded VLC subtitle track so online subtitles never double-stack
      if (rc && !rc.closed) {
        rc.cmd("strack -1").catch(() => {});
      }

      const sw = await ensureSubWindow();
      subActive = true;
      const clk = { time: (position && position.time) || 0, playing: !!(rc && rc.state === "playing"), rate: curRate || 1 };
      const safeJson = (v) => JSON.stringify(v).replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
      await sw.webContents.executeJavaScript(
        `window.__usSubSet(${safeJson(cues)}, ${safeJson(subStyleState)}, ${safeJson(subSyncState)}, ${safeJson(clk)})`
      );
      place();
      log("Online subtitle overlay loaded:", cues.length, "cues, fpsRatio:", subSyncState.fpsRatio);
      return { ok: true, count: cues.length, autoFpsRatio, videoFps: vFps };
    } catch (e) {
      log("Online subtitle overlay failed:", (e && e.message) || e);
      return { ok: false, error: String((e && e.message) || e) };
    }
  });
  ipcMain.handle("vlc:subStyle", async (_, style) => {
    subStyleState = Object.assign({}, subStyleState, style || {});
    if (subWin && !subWin.isDestroyed()) {
      await subWin.webContents.executeJavaScript(`window.__usSubStyle&&window.__usSubStyle(${JSON.stringify(subStyleState)})`).catch(() => {});
    }
    return { ok: true };
  });
  ipcMain.handle("vlc:subSync", async (_, sync) => {
    subSyncState = Object.assign({}, subSyncState, sync || {});
    if (subWin && !subWin.isDestroyed()) {
      await subWin.webContents.executeJavaScript(`window.__usSubSync&&window.__usSubSync(${JSON.stringify(subSyncState)})`).catch(() => {});
    }
    return { ok: true };
  });
  ipcMain.handle("vlc:subClear", async () => {
    clearSubOverlay();
    return { ok: true };
  });
  ipcMain.on("vlc:stop", () => {
    clearSubOverlay();
    rect = null;
    place();
    info = {};
    position = { time: 0, length: 0 };
    queue(async () => {
      if (rc && !rc.closed) {
        await resumeIfPaused(rc);
        await rc.cmd("stop");
        await rc.cmd("clear");
      }
    });
  });
  const ALLOWED = { pause: false, play: false, volume: true, seek: true, atrack: true, strack: true };
  /* Playback speed: VLC's control has no "rate", but "normal", "faster" and "slower"
     step through VLC's own speeds (… ½ · ⅔ · 1 · 1.5 · 2 …). The page offers these four. */
  const RATES = { "0.50": ["slower", "slower"], "1.00": [], "1.50": ["faster"], "2.00": ["faster", "faster"] };
  function rateLines(arg) {
    const key = Number.isFinite(Number(arg)) ? Number(arg).toFixed(2) : "";
    return RATES[key] ? ["normal"].concat(RATES[key]) : null;
  }
  ipcMain.handle("vlc:cmd", async (_, name, arg) => {
    if (name === "volume" && /^-?\d{1,9}$/.test(String(arg))) arg = String(vlcVolume(arg));
    if (name === "rate") {
      const lines = rateLines(arg);
      if (!lines || !rc || rc.closed) return false;
      curRate = Number(arg) || 1;
      return queue(async () => {
        await resumeIfPaused(rc);
        for (const l of lines) await rc.cmd(l);
        pushSubClock(position.time, true);
        return true;
      });
    }
    if (!(name in ALLOWED) || !rc || rc.closed) return false;
    let line = name;
    if (ALLOWED[name]) {
      if (!/^-?\d{1,9}$/.test(String(arg))) return false;
      line += " " + arg;
    }
    // "pause" toggles in VLC: only send it when the state really changes
    if (name === "pause") {
      if (rc.state === "paused") return true;
      await rc.cmd("pause");
      rc.state = "paused";
      pushSubClock(position.time, false);
      return true;
    }
    if (name === "play") return queue(async () => { const ok = await resumeIfPaused(rc); pushSubClock(position.time, true); return ok; });
    if (rc.state === "paused") {
      // volume waits for play; seeking or changing a track resumes playback
      if (name === "volume") {
        pendingVol = arg;
        return true;
      }
      return queue(async () => {
        await resumeIfPaused(rc);
        await rc.cmd(line);
        return true;
      });
    }
    await rc.cmd(line);
    if (name === "seek") { position.time = Number(arg) || 0; pushSubClock(position.time, rc.state !== "paused"); }
    return true;
  });
  const status = singleFlight(async () => {
    if (!rc || rc.closed) return { state: starting ? "opening" : "stopped", time: 0, length: 0, error: rc && rc.closed ? "VLC closed" : "" };
    const st = await rc.cmd("status");
    const txt = st.join("\n");
    let state = rc.state;
    if (/Type 'pause' to continue/.test(txt)) state = "paused";
    // VLC's RC interface does not accept time/info commands while paused.
    // Keep the last position instead of queuing several commands that time out.
    if (state === "paused") {
      rc.state = state;
      pushSubClock(position.time, false);
      return { state, ...position, info, stats: lastStats, version, error: "" };
    }
    // A slow or unclear answer is not "stopped": keep what we knew (a busy VLC must
    // not make the page give up on a stream that is playing).
    let time = await rc.numberOrNaN("get_time");
    let length = await rc.numberOrNaN("get_length");
    const playing = await rc.numberOrNaN("is_playing");
    if (!isFinite(time)) time = position.time;
    if (!isFinite(length)) length = position.length;
    position = { time, length };
    if (!isFinite(playing)) {
      unclear++;
      if (state === "stopped" && unclear < 8) state = "opening";
    } else {
      unclear = 0;
      if (!playing && state !== "paused") {
        const openingGrace = Date.now() - playStartedAt < 8500 && !vlcErrors();
        state = openingGrace ? "opening" : "stopped";
      } else if (playing && (state === "stopped" || state === "opening")) {
        state = "playing";
      }
    }
    rc.state = state;
    pushSubClock(time, state === "playing");
    if (state === "stopped" && !saidStopped) {
      saidStopped = true;
      log("VLC reports stopped:", JSON.stringify({ time, length, playing, status: txt.replace(/\s+/g, " ").slice(0, 300), errors: vlcErrors() }));
    }
    polls++;
    if (state !== "stopped" && (!info.width || polls % 12 === 0)) {
      const i = parseInfo(await rc.cmd("info", { block: /end of stream info|^no input/ }));
      if (i.vcodec || i.acodec) {
        const was = info.width;
        info = i;
        if (!was) applyFit();
      }
      lastStats = parseStats(await rc.cmd("stats"));
    }
    return { state, time, length, info, stats: lastStats, version, error: state === "stopped" ? vlcErrors() : "" };
  });
  ipcMain.handle("vlc:status", () => status());
  ipcMain.on("app:logs", () => shell.showItemInFolder(path.join(LOG_DIR(), "ultra-stalker-log.txt")));
  ipcMain.handle("vlc:tracks", async () => {
    if (!rc || rc.closed) return { audio: [], subs: [] };
    return { audio: parseTracks(await rc.cmd("atrack")), subs: parseTracks(await rc.cmd("strack")) };
  });
  ipcMain.on("vlc:place", (_, r) => {
    if (r && [r.x, r.y, r.w, r.h].every((n) => Number.isFinite(n)) && r.w > 0 && r.h > 0) {
      const cutouts = Array.isArray(r.cutouts)
        ? r.cutouts.filter((c) => c && [c.x, c.y, c.w, c.h].every((n) => Number.isFinite(n)) && c.w > 0 && c.h > 0)
        : [];
      rect = { x: r.x, y: r.y, w: r.w, h: r.h, cutouts };
    } else {
      rect = null;
    }
    place();
  });
  ipcMain.on("vlc:fit", (_, f) => {
    fit = f === "fill" ? "fill" : "fit";
    fitKey = "";
    applyFit();
  });

  /* A picture of what VLC shows (S): the file VLC writes into snapDir. */
  async function snapshot() {
    if (!rc || rc.closed || !snapDir) throw new Error("VLC isn't playing");
    fs.mkdirSync(snapDir, { recursive: true });
    const before = new Set(fs.readdirSync(snapDir));
    await queue(async () => {
      await resumeIfPaused(rc);
      await rc.cmd("snapshot");
    });
    for (let i = 0; i < 40; i++) {
      const fresh = fs.readdirSync(snapDir).filter((f) => f.startsWith("ultra-stalker-vlc-") && !before.has(f));
      if (fresh.length) {
        const f = path.join(snapDir, fresh[0]);
        // wait until VLC has finished writing it
        let size = -1;
        for (let j = 0; j < 20; j++) {
          const now = fs.statSync(f).size;
          if (now > 0 && now === size) return f;
          size = now;
          await new Promise((r) => setTimeout(r, 100));
        }
        return f;
      }
      await new Promise((r) => setTimeout(r, 100));
    }
    throw new Error("VLC didn't save a picture");
  }

  app.on("before-quit", kill);
  win.on("closed", () => {
    kill();
    if (subWin && !subWin.isDestroyed()) subWin.destroy();
    if (vwin && !vwin.isDestroyed()) vwin.destroy();
  });
  /* Self-test (build machine): play a file in the window, read VLC's state, take a
     picture of the screen and say whether VLC's picture is really there. */
  async function selfTest({ url, outDir }) {
    const result = { exe, version, steps: [] };
    const tStart = Date.now();
    try {
      await ensure();
      result.startMs = Date.now() - tStart;
    } catch (e) {
      result.startError = String(e.message || e);
    }
    const step = (k, v) => result.steps.push([k, v]);
    rect = { x: 120, y: 160, w: 640, h: 360 };
    const r = await play({ url, live: true, caching: 1500, volume: 0 });
    step("play", r);
    let last = null;
    for (let i = 0; i < 24; i++) {
      await new Promise((ok) => setTimeout(ok, 500));
      last = await status();
      if (i % 4 === 0) step("status", { state: last.state, time: last.time, info: last.info, error: last.error });
      if (last.time >= 2 && last.info && last.info.width) break;
    }
    place();
    await new Promise((ok) => setTimeout(ok, 1500));
    result.status = last;
    result.window = vwin && !vwin.isDestroyed() ? { visible: vwin.isVisible(), bounds: vwin.getBounds() } : null;
    try {
      const d = screen.getPrimaryDisplay();
      const shots = await desktopCapturer.getSources({ types: ["screen"], thumbnailSize: { width: d.size.width, height: d.size.height } });
      const img = shots[0].thumbnail;
      fs.writeFileSync(path.join(outDir, "screen.png"), img.toPNG());
      // how colourful is the area where VLC draws? (black = no picture)
      const b = result.window.bounds, scale = img.getSize().width / d.size.width;
      const crop = img.crop({ x: Math.round((b.x - d.bounds.x) * scale), y: Math.round((b.y - d.bounds.y) * scale), width: Math.round(b.width * scale), height: Math.round(b.height * scale) }).toBitmap();
      let lit = 0, n = 0;
      for (let i = 0; i < crop.length; i += 4 * 97, n++) if (crop[i] + crop[i + 1] + crop[i + 2] > 120) lit++;
      result.pictureLit = n ? Math.round((lit / n) * 100) : 0;
    } catch (e) {
      result.captureError = String(e.message || e);
    }
    result.ok = !!(r && r.ok && last && last.time >= 1 && last.info && last.info.width && result.pictureLit > 20);
    if (result.ok) {
      await rc.cmd("pause");
      rc.state = "paused";
      const begin = Date.now();
      const [paused] = await Promise.all([status(), status()]);
      result.pausedPollMs = Date.now() - begin;
      result.pausedPollOk = paused.state === "paused" && paused.time === last.time && result.pausedPollMs < 1500;
      result.ok = result.pausedPollOk;
      await resumeIfPaused(rc);
      // pictures (S) and speed (2.6): reported, the release doesn't wait for them
      try {
        // a fresh start of the test file, so it doesn't run out during the check
        await play({ url, live: false, caching: 1000, volume: 0 });
        for (let i = 0; i < 20 && (await rc.number("get_time")) < 1; i++) await new Promise((ok) => setTimeout(ok, 250));
        const samples = [];
        for (const l of rateLines("2.00")) samples.push(l + " → " + (await rc.cmd(l)).join(" ").slice(0, 80));
        // 3 seconds at double speed: about 6 seconds of picture (the test file restarts
        // every 8 seconds, so only forward steps count)
        let moved = 0, last = await rc.number("get_time");
        for (let i = 0; i < 12; i++) {
          await new Promise((ok) => setTimeout(ok, 250));
          const t = await rc.number("get_time");
          if (t > last && t - last <= 2) moved += t - last;
          samples.push(t);
          last = t;
        }
        for (const l of rateLines("1.00")) await rc.cmd(l);
        result.rate = { ok: moved >= 4.5, advanced: moved, playing: await rc.number("is_playing"), samples };
      } catch (e) {
        result.rate = { ok: false, error: String((e && e.message) || e) };
      }
      try {
        const f = await snapshot();
        const bytes = fs.statSync(f).size;
        fs.copyFileSync(f, path.join(outDir, "snapshot.png"));
        result.snapshot = { ok: bytes > 1000, bytes };
      } catch (e) {
        result.snapshot = { ok: false, error: String((e && e.message) || e) };
      }
    }
    try {
      result.log = fs.readFileSync(path.join(LOG_DIR(), "ultra-stalker-log.txt"), "utf8").slice(-4000);
      result.vlcLog = fs.readFileSync(vlcLog, "utf8").slice(-3000);
    } catch (_) {}
    return result;
  }

  return { exe, selfTest, warm, snapshot, rateLines };
}
