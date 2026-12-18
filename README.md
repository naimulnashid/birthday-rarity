# <img src="icon.svg" alt="Birthday Rarity app icon: purple rounded calendar tile" width="40" height="40" align="absmiddle"> Birthday Rarity

[![CI](https://github.com/naimulnashid/birthday-rarity/actions/workflows/ci.yml/badge.svg)](https://github.com/naimulnashid/birthday-rarity/actions/workflows/ci.yml)
[![Latest release](https://img.shields.io/github/v/release/naimulnashid/birthday-rarity)](https://github.com/naimulnashid/birthday-rarity/releases/latest)
[![MIT license](https://img.shields.io/github/license/naimulnashid/birthday-rarity)](LICENSE)
[![Website](https://img.shields.io/badge/website-live-8b5cf6)](https://birthday-rarity.pages.dev)

An interactive 366-day birthday frequency explorer built on official open-government birth datasets across 7 countries. Pick any calendar date—or a specific birth year—to see its exact rank, 12-step calendar heatmap, monthly seasonality, and generate a shareable social photo card.

> **Status:** complete, usable as a standalone static site. Requires no backend, database, or signup; serve the repository root with any static HTTP server.

## Screenshots

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png">
  <img src="docs/screenshots/overview-light.png" alt="Birthday Rarity showing February 29 ranked #1 rarest of 366 days on the Combined birth-weighted dataset, with score cards, Around the world 7-country comparison, 12-step monochrome violet 366-day heatmap, monthly bar chart, and Rarest / Most common extremes" width="100%">
</picture>

*Captured at 2x Retina from the real public open-government birth datasets (`?country=allWeighted&m=2&d=29`) in both Onyx light (default) and dark themes.*

## Features

- **7 official national datasets + 2 combined views:**
  - **Combined** — `Birth-weighted (6)` (default, summing average daily births across the 6 daily-birth countries) and `Equal-weighted (7)` (1/7 normalized index per country).
  - **United States** — CDC / SSA `1994–2014` and CDC NCHS / NBER `1969–1988` via an in-card era switcher.
  - **England & Wales** — UK ONS Table 12 (`1995–2025`, 31 years).
  - **Germany** — Destatis Table `12612-20` (`2014–2025`, 12 years).
  - **France** — INSEE `T79JNAIS` (`1998–2024`, 27 years, France entière).
  - **Brazil** — Ministry of Health DATASUS / SINASC (`1996–2018`, 68.2M live births aggregated into a compact daily CSV).
  - **New Zealand** — Stats NZ (`1980–2023`, explicitly flagged as a living resident-count estimate scaled to 5.4M population rather than raw daily births).
  - **Malaysia** — `data.gov.my` / JPN (`1920–2022`, 103 complete years).
- **Optional single-year mode:** Choose any individual birth year on the 6 daily-birth country tabs (lazy-loaded from `data/years/*.json`) to see exact births on that date, the day of the week it fell on, rank out of 365/366 days, and weekend scheduling stripes on the heatmap.
- **366-day monochrome violet heatmap:** 12-step Onyx violet ramp (dim-to-bright on dark, pale-to-dark on light) with hover/focus inspection and arrow-key navigation.
- **Country-specific birthday twins & odds:** Estimates birthday twins scaled to each country's population (or `1 in N` odds for New Zealand and single-year views).
- **Client-side shareable photo card:** Enter an optional name, pick `Square (1:1)`, `Wide (16:9)`, or `Story (9:16)` in Dark or Light theme, and download a high-res PNG, copy the image to clipboard, or share directly via the native Web Share API.
- **Zero runtime dependencies:** Plain HTML, CSS (Onyx tokens in `onyx.css`), and ES modules.

## Installation and getting started

No build step or package installation is required to run the site—only a static HTTP server (because ES modules and `data/years/*.json` are loaded via HTTP). To rebuild the generated datasets from the raw source files in `data/`, Node.js 20 or newer is required.

```bash
git clone https://github.com/naimulnashid/birthday-rarity.git
cd birthday-rarity
npx serve .
```

Open the printed local URL in your browser. There are no downloadable binary builds because the repository itself is the complete static web app.

## Configuration

No configuration needed.

## Usage

1. Select a country tab in the top bar (or stay on **Combined** to compare across datasets).
2. Choose a **Month** and **Day**—and optionally a specific **Birth year** on individual country tabs—or click any square on the 366-day heatmap, any bar in **Births by month**, or any date in **The extremes**.
3. Use **Copy result** in the top bar to copy a one-line text summary, or click **Share card** in the hero card to generate and download/share a PNG photo card.
4. Deep-link directly to any view using URL parameters, e.g. `?country=us&m=9&d=9&y=1998`.

## Tech stack and architecture

Plain HTML, CSS (`onyx.css` design tokens with `data-accent="violet"`), and vanilla ES modules (`data.js`, `app.js`, `card.js`). A zero-dependency Node.js script (`scripts/build-data.mjs`) parses the raw CSV and XLSX files in `data/` into `datasets.generated.js` and lazy-loaded per-year files under `data/years/`.

```mermaid
flowchart LR
  Raw[data/*.csv & *.xlsx] --> Build[scripts/build-data.mjs]
  Build --> Gen[datasets.generated.js]
  Build --> Years[data/years/*.json]
  Gen --> Data[data.js]
  Years -. lazy fetch .-> Data
  Data --> App[app.js]
  Data --> Card[card.js Canvas PNG]
  Onyx[onyx.css + styles.css] --> UI[index.html]
  App --> UI
  Card --> UI
```

## Security and privacy

All data processing, URL parsing, and photo card rendering happen locally in the browser. The app stores only your theme choice (`onyx.theme.v1`) in `localStorage`, collects no analytics, and sends no user input (including names typed into the photo card) to any server. The only external network request is loading the Geist font from Google Fonts.

For vulnerability reporting and scope, see [SECURITY.md](SECURITY.md).

## Development

Run all commands from the repository root (`birthday-rarity/`) in PowerShell or bash:

```bash
# Rebuild datasets.generated.js and data/years/*.json from raw files in data/
node scripts/build-data.mjs

# Validate all 366-day datasets load cleanly with no missing values
node -e "import('./data.js').then(({DATASET_ORDER, getDataset}) => { for (const id of [...DATASET_ORDER, 'all', 'us1969']) { const ds = getDataset(id); console.log(id, ds.days.length, ds.mostCommon.shortLabel); } })"
```

## Contributing, license and support

- **Contributing:** See [CONTRIBUTING.md](CONTRIBUTING.md).
- **License:** [MIT](LICENSE) — © 2026 Naimul Nashid.
- **Support:** Report bugs or suggest official daily birth datasets in the [issue tracker](https://github.com/naimulnashid/birthday-rarity/issues).
