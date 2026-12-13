# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.0.0] - 2026-12-13

### Added
- Interactive 366-day birthday rarity explorer built on the Onyx design system (violet accent, true-black dark and `#e6e6ea` light themes, 12-step monochrome violet heatmap).
- Official open-government birth datasets for 7 countries plus two combined views (`Birth-weighted (6)` default and `Equal-weighted (7)`):
  - United States (CDC / SSA 1994–2014 and CDC NCHS / NBER 1969–1988 era switcher)
  - England & Wales (UK ONS Table 12, 1995–2025)
  - Germany (Destatis Table 12612-20, 2014–2025)
  - France (INSEE T79JNAIS, 1998–2024)
  - Brazil (Ministry of Health DATASUS / SINASC, 1996–2018)
  - New Zealand (Stats NZ 1980–2023 resident-count estimate, explicitly flagged)
  - Malaysia (data.gov.my / JPN, 1920–2022)
- Optional single-year view for individual birth years (lazy-loaded from `data/years/*.json`), showing exact day-of-week, births on that date, and weekend scheduling stripes.
- Country-specific birthday twin estimates (and `1 in N` odds for New Zealand and single-year views).
- Monthly seasonality bar chart and Top 10 / Bottom 10 extremes lists.
- Client-side shareable photo card generator (`Square 1:1`, `Wide 16:9`, `Story 9:16`, Dark & Light themes) with optional name, PNG download, clipboard image copy, and native Web Share API support.
- Zero-dependency data rebuild script (`scripts/build-data.mjs`) and GitHub Actions CI workflow.
