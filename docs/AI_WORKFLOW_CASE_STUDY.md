# AI-Powered Workflow Case Study: Building ValoSight

**Target Award:** Cloud9 × JetBrains: Sky's The Limit Hackathon 2026 — **Bonus Prize: Best AI-Powered Workflow Story**  
**Primary Entry:** [ValoSight](https://webinstudio-plugins.github.io/valosight/) — Category 1 (VALORANT / Game Changers Tactical Scouting)  
**Repository:** https://github.com/webinstudio-plugins/valosight

---

## 1. The Challenge
Building a coach-ready VALORANT & Game Changers tactical scouting tool requires combining exact spatial map projections, multi-dimensional round-phase filtering, sniper sightline visualization, and official GRID `.jsonl` + `val-ability-supplements` joining—all without turning the UI into an unreadable developer table or breaking on mobile/print.

## 2. Our Contract-First + JetBrains WebStorm 2026.3 Workflow
1. **Deterministic Spatial & Analytics Core First**: We authored `docs/lib/val-maps.js` (5 architectural VCT map blueprints + world-to-normalized coordinate projection), `docs/lib/val-analytics.js` (placeable-priority heatmaps, `0–20s` vs `20–40s` Operator aggression splits, anti-strat & C9/C9GC self-scout engines), and `docs/lib/val-grid-parser.js` (native `.jsonl` + `grid_event_id` supplement joiner), locking every export contract with `node:test` (`5/5` passing).
2. **Design-Constrained Broadcast UI with Codex (`gpt-6.2-astra`)**: Feeding strict visual references and Zero AI-Slop guidelines alongside our tested ES module APIs produced an obsidian tactical minimap arena paired with crisp light editorial evidence tables and single-page `@media print` match briefs.
3. **JetBrains WebStorm 2026.3 Static Verification**: Opening and inspecting `valosight/` with **JetBrains WebStorm 2026.3.0.1 (`Build #WS-263.7307.348`)** via committed `.idea/` project settings and `inspect.bat` verified clean ES module imports, unused-assignment hygiene, and Markdown link integrity before deployment to GitHub Pages.
