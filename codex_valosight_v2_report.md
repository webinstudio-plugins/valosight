# ValoSight 2.0 release report

**12 December 2026** · [Live app](https://webinstudio-plugins.github.io/valosight/) · [Application commit 66aff53](https://github.com/webinstudio-plugins/valosight/commit/66aff53d21be1dbed34a4d97455f846a80dfe54a) · [Pages deployment](https://github.com/webinstudio-plugins/valosight/actions/runs/48977230610) · [AI workflow](./docs/AI_WORKFLOW_CASE_STUDY.md)

| Check | Verified result |
| --- | --- |
| Deployment | GitHub Pages returned HTTP 200 for v2. All 25 published files matched the release by SHA-256, totaling 510,279 bytes. |
| Clean release | 134/134 tests passed with zero skips on Node 24.22.1. Zero npm dependencies. `npm start` returned HTTP 200 for the app and worker. |
| Browser | 31/31 Chromium checks passed. Seven widths from 320 to 1440 px, 150 map layout combinations, 1-page A4 brief, 0 console errors and 0 uncaught exceptions. Headless GPU acceleration was disabled. |
| Live smoke test | All five workspaces opened. Playback, local file pairing, digest comparison, narrow layout and clearing the import passed in a fresh browser profile. |
| Reload stability | The browser driver now waits for a new document before checking restored state. All 25 filter reloads and 25 imported-dossier reloads passed. |
| [Generated stress test](./test/ingest.test.mjs) | 60,000 in-memory lines across 500 games. 10,000/10,000 supplements joined, 10,000 unknown events counted, and the dataset digest survived JSON reimport. |
| WebStorm | Build WS-263.7307.348 passed all 7 shared checks. The wider scan flagged 32 uses of dynamic CSS classes exercised by Chromium and 8 style suggestions in unmodified font licenses. |
| Repository | 16/16 ignore probes passed. Zero tracked GRID files, demo frames, video or audio files. No matches in the staged secret-pattern scan. |

## Evidence and limits

The five **Synthetic VCT Calibration Pack** dossiers cover 2,318 team rounds, 304 utility clusters and 154 sightline clusters. Ascent B Main illustrates 44/62 rounds, **71.0%** with a 95% Wilson interval of **58.7%–80.8%**. The observed group won 27/44 versus 8/18, a descriptive **+16.9 percentage points**.

No proprietary match was available for validation. Generated fixtures exercised the GRID schema, CLI and browser join. **Imported GRID Feed** identifies the import path. SHA-256 checks integrity. Analysts should confirm source authenticity, schematic cast origins and proposed counters against licensed footage.

## 1440 × 900 captures

[Utility](./assets/01_utility_heatmap.png) · [Operator](./assets/02_operator_profiler.png) · [Animated replay and counters](./assets/03_animated_replay_antistrat.png) · [GRID import and match brief](./assets/04_grid_import_match_brief.png)
