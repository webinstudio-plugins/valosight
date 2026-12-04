# ValoSight — VALORANT & Game Changers Tactical Scouting Platform

[![License: MIT](https://img.shields.io/badge/License-MIT-0095FF.svg)](./LICENSE)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-0B101B.svg)](https://webinstudio-plugins.github.io/valosight/)
[![GRID Compatible](https://img.shields.io/badge/GRID_Esports-VALORANT_%2B_Supplements-FF4655.svg)](#3-cloud9--cloud9-game-changers-self-scouting--grid-telemetry-ingestion)
[![Tests](https://img.shields.io/badge/Unit_Tests-6%2F6_Passing-146E51.svg)](#quick-start-15-seconds-locally)

> **Built for Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 — Category 1 (VALORANT / Game Changers: Tactical Scouting, Utility Placement & Operator Profiler)**

**Live Interactive Demo:** https://webinstudio-plugins.github.io/valosight/  
**AI Workflow Case Study (Bonus Prize):** [docs/AI_WORKFLOW_CASE_STUDY.md](./docs/AI_WORKFLOW_CASE_STUDY.md)

---

## Why ValoSight? (Eliminating Manual VALORANT VOD Scrubbing)

Before every VCT Americas and VCT Game Changers match, coaches spend hours manually scrubbing VODs to answer two critical tactical questions:
1. **Where does the opponent repeatedly place Sentinel traps (`Cypher Trapwire`, `Killjoy Alarmbot`, `Vyse Shear`) and recon/smokes across each map, side, and round phase?**
2. **When and where does their star Duelist/Sentinel hold Operator or Outlaw angles (`0–20s` aggressive forward peeks vs. `20–40s` passive pixel-angles), and when does sniper possession shift between players?**

**ValoSight** merges **both Category 1 blueprints**—a **Utility Placement & Ability Analysis Engine** and an **Operator Tendency & Sniper Profiler**—plus **Cloud9 & Cloud9 Game Changers Self-Scouting** and **Data-Backed Anti-Strat Solutions** into a zero-dependency, broadcast-grade tactical war room.

---

## Product Tour

### 1. Utility Placement Density Heatmaps & Hard-Number Evidence
- **5 Official Maps (`Ascent`, `Haven`, `Split`, `Bind`, `Lotus`)** rendered as crisp architectural 2D tactical minimaps with thermal density heat blooms and hard-number cluster pins (e.g., `44/62 rounds · 71%`).
- **Priority Utility Taxonomy**: Placeable Traps (`Cypher Trapwire`, `Killjoy Alarmbot/Turret`, `Vyse Shear`, `Chamber Trademark`) prioritized first, followed by Recon, Smokes, Reactive Stall, and Flashes.
- **Dynamic Multi-Filtering**: Filter instantaneously by Team, Map, Side (`Defense` / `Attack` / `Both`), Round Phase (`0–20s` / `20–40s` / `40s+`), Utility Category, and Agent.
- **Direct Visual Evidence Statements & Cloud9 Anti-Strat Solutions**: Surfaces coach-ready callouts (*"Sentinels most often (71% — 44/62 defense rounds) places Cypher Trapwire at B Main Choke on Ascent"*) alongside 3 timing-specific counter-utility solutions.

![ValoSight Utility Placement Heatmap](./assets/01_utility_heatmap.png)

### 2. Operator & Outlaw Sniper Angle Profiler
- **Directional Sightline Vectors & FOV Cones**: Separates **0–20s Aggressive Forward Angles** (coral) from **20–40s Passive Pixel-Angles** (cobalt) directly on the 2D tactical map.
- **Economy Buy Rate & Multi-Holder Possession Shift Detector**: Flags when sniper economy rotates between primary Duelist and Sentinel/Flex players (e.g., `zekken · Jett · Operator` vs. `johnqt · Cypher · Outlaw`).

![ValoSight Operator Sniper Profiler](./assets/02_operator_profiler.png)

### 3. Cloud9 & Cloud9 Game Changers Self-Scouting + GRID Telemetry Ingestion
- **Dedicated Self-Scout Dossiers (`Cloud9` + `Cloud9 Game Changers`)**: Automatically switches Anti-Strat cards into **Self-Scout Leak Alerts** identifying predictable trapwire repeats and early Operator peek timings.
- **Official Cloud9 GRID `.jsonl` + `val-ability-supplements/*.jsonl` Parser**: Joins ability cast events with `val-ability-supplements` position coordinates via `grid_event_id` (plus 1-click **100 Thieves GRID Sample** and zero-redistribution `STL_DATA_DIR` CLI connector).
- **Single-Page Printable Coach Match Brief (`@media print`)**, Markdown Copy, and Dossier JSON Export.

![ValoSight GRID Import and Match Brief](./assets/03_grid_match_brief.png)

---

## Quick Start (15 Seconds Locally)

Requires **Node.js 20+** (zero `npm install` needed):

```bash
git clone https://github.com/webinstudio-plugins/valosight.git
cd valosight

# Run all 6 tactical scouting & official GRID .jsonl / supplement unit tests
npm test

# Start local server at http://127.0.0.1:3110
npm start

# Optional: Stream official Cloud9 GRID VALORANT .jsonl.zst feeds + ability supplements directly via STL_DATA_DIR (zero decompression, zero redistribution)
STL_DATA_DIR=../stl-hackathon-2026-grid-starter npm run import:grid -- --team "Cloud9" --limit 3
```

### JetBrains WebStorm 2026.3 Integration
Open `valosight/` directly in **JetBrains WebStorm 2026.3** (`.idea/` project settings, Node.js Server/Test run configurations, and static inspection profile are committed to the repository) to run tests, inspect telemetry logic, and verify clean static inspections.

---

## License

MIT License — see [LICENSE](./LICENSE). No proprietary GRID match data is committed or redistributed in this repository (`.gitignore` blocks `*.zst`, `*.jsonl`, and `stl-hackathon-2026-grid-starter/`).
