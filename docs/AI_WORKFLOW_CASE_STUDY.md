# The 18 rounds that changed the ValoSight workflow

[Try ValoSight](https://webinstudio-plugins.github.io/valosight/) · [Source and setup](https://github.com/webinstudio-plugins/valosight) · [Cloud9 × JetBrains hackathon](https://cloud9.devpost.com/rules)

**Category 1 · VALORANT and Game Changers**

**Workflow · Codex, JetBrains WebStorm 2026.3.0.1, Node.js and Chromium**

The December 4 prototype could show a `Cypher` Trapwire at B Main in 44 of 62 rounds. A coach still needed to answer a second question. What happened in the other 18?

That question shaped the v2 upgrade. Codex helped trace the original parser, write the analytics and build browser checks. WebStorm’s inspection runner checked the changes in the same project a developer can open from the repository. The evidence that settled a design decision had to be reproducible in a test or visible in the product.

## 1. Make the denominator inspectable

The old aggregate was enough to draw a pin. It could never tell us the result of an omitted round. We kept the six existing tests and separated two sources of evidence.

- **Calibration** generates repeatable round histories for the bundled scenarios. Each carries a synthetic label through the UI, printed brief, Markdown and JSON.
- **Import** records only the round facts available in the supplied feed. A freeze inventory can establish possession. A missing timestamp stays unknown. An omitted observation only means that the feed has no matching record.

The new [round log](https://github.com/webinstudio-plugins/valosight/blob/main/docs/lib/round-log.js) makes that choice visible. Open the synthetic Sentinels defense on Ascent and select **44/62 rounds**. The observed group won 27/44, the other group 8/18. The difference is +16.9 percentage points. The placement frequency has a 95% Wilson interval of 58.7%–80.8%. Neither number establishes what caused the wins.

Click a timestamp. The map now shows that round’s clock, position and direction. Its evidence card keeps the comparison set intact.

## 2. Use a failing test to question the read

A first pass through the holder logic counted a change between the end of one game and the start of another. Resetting that comparison at each game boundary fixed the counting error. It also broke a browser test that expected the panel to show a Duelist-to-Sentinel change.

The calculated data explained the failure. In the synthetic Ascent example, eight transitions went from Sentinel to Duelist and six went the other way. The interface only showed the most frequent direction. We changed the panel to show both counts and a separate figure for three rounds with multiple holders. The [browser test](https://github.com/webinstudio-plugins/valosight/blob/main/test/browser.test.mjs) now checks all three.

A second boundary mattered in the [parser](https://github.com/webinstudio-plugins/valosight/blob/main/docs/lib/val-grid-parser.js). A delayed cast can refer to an earlier game in the same series. The join uses `grid_event_id`, checks `game_id` and applies that game’s bounds. A generated two-game fixture proves the next event stays on the current map. No private GRID logs were used in this workflow.

## 3. Run WebStorm against the actual project

We used WebStorm build `WS-263.7307.348` through `inspect.bat` on Windows. Its early findings included an unused import and ambiguous markup in template strings. We removed the import and centralized escaping for dynamic button attributes. A fresh local inspection cache kept earlier findings from being mistaken for current results.

The [shared profile](https://github.com/webinstudio-plugins/valosight/blob/main/.idea/inspectionProfiles/Project_Default.xml) checks unused imports, assignments and global symbols, deprecated JavaScript APIs, HTML attributes and their values, and Markdown header references. The [four run configurations](https://github.com/webinstudio-plugins/valosight/tree/main/.idea/runConfigurations) cover the server, test suite, browser checks and screenshots.

WebStorm also flagged CSS selectors that JavaScript adds after interaction. We kept the inspection enabled. A Chromium check now reaches 21 distinct flagged classes by selecting pins, changing economy, switching teams, playing the timeline and dropping files. This gave us a way to separate a static-analysis limitation from an unused style.

## 4. Review the screen a coach will see

A screenshot at 390 pixels wide exposed a missing site letter. The layout already prevented text collisions, so the earlier test passed even when a label disappeared. We added an assertion that every site survives. The layout test covers five packs × five maps × three side settings × two display modes, or **150 combinations**.

A separate browser pass measures rendered boxes at seven widths from 320 to 1440 pixels. It also exercises a real download, checks its SHA-256 independently, renders the coach sheet to A4 and fails on browser console errors or uncaught exceptions.

## Reproduce the workflow

From the repository root, use Node 24 and a local Chromium browser. No npm installation is needed. The inspection command assumes `WEBSTORM_HOME` points to a WebStorm installation.

```powershell
$env:CUDA_VISIBLE_DEVICES = ""
npm.cmd test
npm.cmd run screenshots
& "$env:WEBSTORM_HOME\bin\inspect.bat" "$PWD" "$PWD\.idea\inspectionProfiles\Project_Default.xml" "$PWD\.local\inspections" -v2
```

The maps are schematics and the suggested counters are coaching hypotheses. The next step for an analyst with licensed data is to compare a few joined cast origins and timing windows against the corresponding VOD. That check belongs with the person who has the match footage. The public build keeps its evidence reproducible without distributing it.
