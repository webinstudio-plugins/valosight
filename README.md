# ValoSight 2.0

**VALORANT and Game Changers tactical scouting for Cloud9 × JetBrains, Sky’s The Limit 2026 · Category 1**

[Open the scouting room](https://webinstudio-plugins.github.io/valosight/) · [AI workflow case study](./docs/AI_WORKFLOW_CASE_STUDY.md) · [Mobile preview](./assets/04_mobile_utility.png) · [MIT license](./LICENSE)

Should Cloud9 spend early utility clearing B Main or save it for site entry? ValoSight lets a coach inspect the underlying rounds, check whether the read survives an economy split, and take a timed plan into review.

On a fresh visit, **Sentinels → Ascent → Defense** shows a synthetic `Cypher` Trapwire at B Main in **44 of 62 rounds**. Select **44/62 rounds** to compare the 27 wins in those 44 rounds with 8 wins in 18 omissions. Pick a timestamp to replay the cast, or select **Games** to check whether the setup has changed.

![Ascent defense. Selectable heatmap and B Main inspector with a 71.0% frequency, Wilson interval, economy breakdown and timed responses](./assets/01_utility_heatmap.png)

## Where the evidence comes from

| Badge in the app and exports | Meaning |
| --- | --- |
| **Synthetic VCT Calibration Pack** | Reproducible demonstrations for Sentinels, G2 Esports, Cloud9, Cloud9 Game Changers and 100 Thieves. All team and player scenarios are fictional. The five packs contain 2,318 simulated team rounds, 304 utility clusters and 154 sightline clusters. |
| **Imported GRID Feed** | GRID-format events you load locally, or a checksummed v2 export of that evidence. The badge describes the import path. File provenance is the analyst’s responsibility. |
| **Imported Match Pack** | A legacy or unverified aggregate. When round records are absent, the app leaves outcome, buy and timing comparisons unavailable. |

No account, backend, data upload, tracking script or remote font is required. The public demo contains no proprietary GRID feed. The importer retains a derived dossier and your notes in this browser’s local storage. **Clear import** removes that dossier and its notes. Keep derived exports private under your data agreement.

## Coach walkthrough

| Workspace | What to do |
| --- | --- |
| [Utility Heatmap](https://webinstudio-plugins.github.io/valosight/#utility) | Choose Ascent, Haven, Split, Bind or Lotus. Filter by side, agent, phase, buy and ability category. Check placements, recon, smokes, stall and flashes. Select a pin or table row to inspect it. |
| [Operator Profiler](https://webinstudio-plugins.github.io/valosight/#sniper) | Compare forward and passive angles. Filter to Outlaw and Half-Buy / Force. Inspect role changes, simultaneous holders and the round-level buy evidence. **Cues** opens the proposed response for that angle. |
| [Self-Scout](https://webinstudio-plugins.github.io/valosight/#self) | Switch between Cloud9 and Cloud9 Game Changers. Open a repeated choke, early Operator lane or eco setup in the five-map leak matrix. Coral indicates more than 65% concentration. An asterisk flags fewer than 12 rounds. |
| [Map Veto](https://webinstudio-plugins.github.io/valosight/#veto) | Pick either team, swap perspectives and compare all five maps. Open a play from either team to see its timing on the map. |
| [Match Brief](https://webinstudio-plugins.github.io/valosight/#brief) | Import evidence, add map and side-specific prep notes, copy Markdown, download the complete JSON dossier or print the filtered brief. Print and Markdown include notes. Dossier JSON excludes them. |

![Operator and Outlaw profiles with selectable direction cones, confidence intervals, holder changes and a force-buy alert](./assets/02_operator_profiler.png)

### Replay a setup

1. On Ascent defense, select **G1 · R9** from **Composite round**. Turn on **Sightlines** and **Counters** alongside heat, pins and labels.
2. Press **Play**, switch to **2x**, pause or scrub from 0 to 100 seconds. The opening ends at 20s and the execute window begins at 40s. Reset returns to the all-observations overview.
3. Select a suggested cue to seek to it. In this simulated round the B Main plan has a recon dart at 0:04, a shock dart at 0:07 and a flash at 0:10. Test the timings against VOD and team composition.

Composite mode shows each cluster at its median first observation, using the earlier middle value for even samples. A single round uses its own recorded time, position and vector. The percentages still describe the selected cohort. Untimed and post-100s evidence stays available in the overview and round log.

![A single simulated round at 2x speed with timed anti-strat arcs, heat, sightlines and an active timeline](./assets/03_animated_replay_antistrat.png)

The SVG floor plans are original tactical schematics. GRID positions use reported map bounds when available, with the existing map-specific projection as fallback. A pin represents a reported location or cast origin. Nearest callouts, direction cones and proposed timing arcs are review aids. A cast origin alone cannot establish the final landing spot or a trigger. Dense views prioritize the selection and show up to 32 ranked tags. The evidence table retains every cluster.

## Run locally

Use Node.js 20 or newer. Node 24 is recommended for native Zstandard support. No package installation or build is needed. On Windows PowerShell, `npm.cmd` also works when the npm PowerShell wrapper is blocked.

```powershell
$env:CUDA_VISIBLE_DEVICES = ""
npm.cmd start
```

Open [127.0.0.1 on port 3110](http://127.0.0.1:3110/). Set `PORT` to change the port. GitHub Pages serves [docs/](./docs/) directly from `main`. All browser asset paths are relative.

## Import your GRID data

In **Match Brief**, drop one `events_<seriesId>_grid.jsonl` and optionally the matching `val-ability-supplements/<seriesId>.jsonl`. Either file can come first. You can also paste `JSON` or `JSONL` text, or reopen an exported dossier. Enter the precise team name when similar rosters appear in one feed. Choose **Parse telemetry**, review the diagnostics and select **Inspect on map**.

![Local GRID drop zone alongside the explicitly synthetic 100 Thieves coach match brief and export controls](./assets/04_grid_import_match_brief.png)

The browser worker and CLI share [one parser](./docs/lib/val-grid-parser.js). It accepts event envelopes or standalone records. The parser reads `seriesState.games`, rosters, sides, map bounds, freeze inventories, round outcomes, `player-used-ability` casts and `player-killed-player` events. It joins `ev.id` to `grid_event_id` and checks `game_id` before using `interpolated.position`. Explicit `player-held-sniper` observations can supply a direction and style. An inventory item establishes possession. A kill vector establishes an observed line. Unknown styles remain unclassified.

The importer counts malformed lines, invalid rows, duplicate IDs, unsupported maps, out-of-range positions, join conflicts and untimed observations. Check these before interpreting omissions. Missing data can lower the observed frequency.

### Streaming CLI

Point `STL_DATA_DIR` to a private starter directory containing `val/series.csv`, `val/events_<id>_grid.jsonl[.zst]` and optional `val-ability-supplements/<id>.jsonl[.zst]`. The CLI decodes compressed files in memory and clears the supplement index between series.

```powershell
$env:CUDA_VISIBLE_DEVICES = ""
$env:STL_DATA_DIR = ".\stl-hackathon-2026-grid-starter"
npm.cmd run import:grid -- --team "Cloud9" --limit 3
```

To control the comparison order, supply numeric IDs in baseline-to-recent order, for example `--series 123,456 --team "Cloud9"`. These IDs illustrate the syntax. The default output is `data-local/val-grid-dossier.json`. Change it with `--out data-local/review.json`. Keep raw data and derived files out of `docs/` and version control.

## How to read the numbers

- **Opportunity set.** A cluster counts at most once per matching team round, map, side, player, agent, ability or weapon, callout and phase. An angle rate uses rounds with that weapon. Buy rate uses known freeze inventories. Possession shifts compare successive observed sniper rounds within the same game. The multi-holder count measures distinct players in a single round.
- **Uncertainty.** Every frequency uses the [95% Wilson score interval](https://www.itl.nist.gov/div898/handbook/prc/section2/prc241.htm) without continuity correction. High starts at 30 opportunities, Moderate at 12, and Small Sample covers fewer than 12. For 44/62 the interval is 58.7%–80.8%. Win-rate lift is the difference in known win percentages with and without the observation, +16.9 percentage points in this example. This is a descriptive association.
- **Economy.** Explicit buy labels take priority. Otherwise, rounds 1 and 13 are pistol rounds. Reported bonus and force flags come next. Average equipped value below 1,500 implies Eco / Save, 1,500–3,899 implies Half-Buy / Force, and higher values imply Full Buy. Missing inputs remain Unknown.
- **Drift.** Compare the first six and last six regulation rounds of each half, or split ordered games in two with the extra game in the baseline. An alert needs six opportunities per window, a change of at least 15 percentage points and a two-sided [Fisher exact test](https://stat.ethz.ch/R-manual/R-devel/library/stats/html/fisher.test.html) below .05. Treat these as exploratory VOD leads. Multiple comparisons and repeated rounds can affect interpretation.
- **Veto and recommendations.** Utility entropy is normalized Shannon entropy over named callouts. Aggression is the share of equipped rounds with a classified early forward observation. Site concentration is the largest share of distinct placeable round and zone pairs. The playbook favors repeatable threats by the lower Wilson bound within tactical priority.
- **Integrity.** `datasetDigest` covers the canonical derived evidence. `checksum` covers the complete canonical export except that field itself. Object keys sort recursively and arrays retain order. SHA-256 detects unexpected changes. It cannot authenticate a data supplier.

## Verification and WebStorm

```sh
npm test
npm run test:browser
npm run screenshots
```

The suite uses Node’s test runner and a local Chrome, Chromium or Edge executable. Set `CHROME_PATH` if automatic discovery fails. Chromium runs headlessly with GPU acceleration disabled and a disposable profile under `.local/`. Tests use generated schema fixtures. They cover math, parser joins, CLI parity, browser drag-and-drop, playback, one-page A4 printing, deterministic downloads and layouts from 320 to 1440 pixels.

Open this directory in JetBrains WebStorm. The shared [run configurations](./.idea/runConfigurations/) launch the server, tests, browser QA and screenshot capture. The [inspection profile](./.idea/inspectionProfiles/Project_Default.xml) and [engineering case study](./docs/AI_WORKFLOW_CASE_STUDY.md) explain the checks behind the release.

The code is [MIT licensed](./LICENSE). Bundled Plus Jakarta Sans and JetBrains Mono retain their [original font licenses](./docs/fonts/). Team names are used to make the calibration scenarios recognizable. No affiliation or match result is implied.
