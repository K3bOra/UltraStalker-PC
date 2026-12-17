# UltraStalker PC (v2.9.4 Final)

Ultra Stalker for Windows — Live TV, Movies, and Series from your own **Stalker / Ministra MAC Portals**, **Xtream Codes**, and **M3U** playlists.

## Download (Ready-to-Run EXE)

Download the latest **Final** Windows `.exe` directly from the **[Releases](https://github.com/K3bOra/UltraStalker-PC/releases)** page:
- **`UltraStalker-Setup-2.9.4.exe`** — Standard Windows installer (includes Start Menu/Desktop shortcuts and auto-updates).
- **`UltraStalker-2.9.4-Portable.exe`** — Single-file portable EXE (run directly without installing).

Both builds include **VLC 3.0.21** pre-bundled, so no extra setup is required.

## Features

- **Multi-Source Support:** Stalker / Ministra Portals, Xtream Codes API, and M3U playlists.
- **Bundled VLC Engine:** Hardware-accelerated playback (`--avcodec-hw=any`) with live MPEG-TS PCR fix (`--no-ts-trust-pcr`).
- **Clean Live TV Interface:** Direct channel/sidebar navigation without intrusive category overlay cards.
- **Built-in Local Relay:** Fast, stable stream handling (`bundle/relay/index.mjs`).
- **Auto-Updates:** Automatic background updates via GitHub Releases (`K3bOra/UltraStalker-PC`).

## Automated EXE Build (GitHub Actions)

This repository includes `.github/workflows/build-windows.yml`, which automatically builds both the **Setup EXE** and **Portable EXE** (with VLC bundled) on Windows:

1. Open the **Actions** tab on GitHub.
2. Select **Build Windows Final EXE**.
3. Click **Run workflow** (keep *Create/Update GitHub Release* checked) — or push a version tag like `v2.9.4`.
4. Once finished, the ready-to-download `.exe` files appear automatically under **Releases**.

## Local Development

```bash
npm install
npm start
```

> For local `npm run build:win`, place portable VLC 64-bit files in `./vlc/` (so `./vlc/vlc.exe` exists).

## Author

Ahmed L-HadarY (`@K3bOra`)
