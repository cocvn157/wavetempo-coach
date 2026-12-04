# Devpost Submission Copy — WaveTempo Coach

- **Hackathon:** Cloud9 × JetBrains: Sky's The Limit 2026
- **Category:** Category 2 — Comprehensive Assistant Coach (League of Legends) + JetBrains AI Bonus (`$1,000`)
- **Project Name:** WaveTempo Coach
- **Tagline:** Deterministic League of Legends early-game lane wave physics (`01:30–14:00`), crash-to-recall tempo clocks, jungle clear sync & turret-plate counterfactual film room
- **Live App URL:** https://cocvn157.github.io/wavetempo-coach/
- **GitHub Repository:** https://github.com/cocvn157/wavetempo-coach
- **Demo Video URL:** https://cdn.jsdelivr.net/gh/cocvn157/wavetempo-coach@media/wavetempo-coach-demo.mp4

---

## Inspiration

In professional League of Legends, laning phase outcomes between `01:30` and `14:00` are rarely decided by coin-flip mechanics—they are governed by strict wave-state physics. Staying 12 seconds too long after a 3rd-wave cannon push instead of taking a `32s` cheater recall (`8s` channel + `24s` sidelane walk vs `30s` wave spawn) turns a winning top-lane matchup into a `03:20` full-clear gank death and an enemy freeze. Failing to trim a bouncing bot wave to an exact `4-caster` margin lets a scaling ADC recover two free waves. Recalling late on a non-cannon wave at `05:44` surrenders mid priority and `06:00` Voidgrubs.

Coaches and players need a transparent, deterministic film room that translates raw GRID match telemetry into exact wave-axis physics, recall round-trip margins, and verifiable Gold/XP/Win-Probability counterfactuals (`Actual Play` vs `Coach Optimal Wave Tempo`).

## What it does

**WaveTempo Coach** is a deterministic early-game LoL coaching workbench built around 4 realistic pro laning scenarios in GRID-compatible telemetry (`grid.lol.laning.v2`):

1. **Top Lane 3-Wave Cheater Recall vs Overstay Gank (`02:55–03:35`):** Contrasts an incomplete crash and `03:21` Maokai full-clear gank against a clean `03:02` cannon crash + `32s` cheater recall returning into a Blue `4-caster` freeze (`+660g`, `+580 XP`, `+1472 bps`).
2. **Bot Lane Level-2 Rush & 4-Caster Freeze Lock (`02:05–04:15`):** Shows how converting a Level-2 spike and `02:58` Wave 3 crash (`125g` turret plate) into a locked `4-caster` freeze at `x=26` blanks Sejuani's `03:25` botside hover (`+675g`, `+600 XP`, `+1502 bps`).
3. **Mid Lane Cannon-Wave Recall Sync for `06:00` Voidgrubs (`05:15–06:25`):** Compares greedy non-cannon plate chip (`+18s` late recall) against a synchronized `05:26` cannon recall (`26s` mid round-trip) with Lost Chapter that locks `06:00` Voidgrubs priority and flips `250g` in mid turret plates (`+570g`, `+500 XP`, `+1261 bps`).
4. **Top-Side Stacked 2.5-Wave Turret Dive (`07:10–08:10`):** Compares a premature thin crash (`-14s` jungle desync) against a stacked `13`-minion 2.5-wave crash synchronized with Elise at `07:38` (`0s` delta) yielding a clean dive kill (`+300g`), `2` turret plates (`+250g`), and `15` denied enemy minions (`+930g`, `+580 XP`, `+1652 bps`).

Key interactive tools:
- **Precision SVG Lane Wave Axis & Jungle Pathing Synchronization Diagram:** Visualizes Blue/Red Tier-1 turrets & plate pips (`125g`/plate), `0..100` lane axis, `4-caster` freeze pocket (`18..36`), live Melee/Caster/Cannon minion formations, allied/enemy jungler timers, counterfactual wave shift arrows, and a live `Recall Round-Trip Clock` (`8s + 24s/18s` vs `30s` wave spawn).
- **5-Factor Gold/XP & Win-Probability Attribution Waterfall (`0 bps` drift):** Conservatively decomposes win probability across *Crash-to-recall tempo*, *4-caster freeze discipline*, *Jungle clear sync*, *Plates & objective priority*, and *Net CS, XP & item spike*, displaying live `0 bps drift` verification and FNV-1a replay digests (`replayDigestHex`).
- **Interactive What-If Tempo Controls:** Live sliders for `Crash timing offset (-12s..+12s)`, `Trimmed caster count (0..8)`, and `Jungle sync delta (-12s..+12s)` with monotonic engine responses.
- **GRID v2 Telemetry Importer, Coach Dossier Export & Voice Brief:** Validate and simulate custom `grid.lol.laning.v2` JSON feeds in-browser, download structured Markdown briefs or `wavetempo.dossier.v1` JSON reports, scrub via keyboard shortcuts (`Space`, `←/→`, `C`, `1–4`), and play Web Speech coaching briefs.

## How we built it & JetBrains AI (Junie) Workflow

- **Pure Deterministic Engine (`src/engine/`):** TypeScript modules (`types.ts`, `matchData.ts`, `gridAdapter.ts`, `waveTempoEngine.ts`, `exportBuilder.ts`) with zero randomness, zero wall-clock dependencies, and 61 discrete evaluation ticks (`0..60`) per scenario.
- **JetBrains AI & Junie Integration (`.junie/` & `.idea/`):** Authored `.junie/guidelines.md` to formalize every wave-physics invariant (`4-caster` freeze bounds, `32s`/`26s` recall round-trip math, `125g` plate accounting, `0 bps` basis-point conservation, and GRID v2 schema constraints), paired with `.idea/` WebStorm/IDEA module and run configurations (`Dev Server`, `Typecheck`, `Vitest Suite`) so Junie and engineers validate every change directly against `npx vitest run` and `npx tsc --noEmit`.
- **Analyst Film-Room UI (`src/`):** Built with React 19, Vite 7, Tailwind CSS v4, Lucide icons (`16px`, `1.5` stroke), and bundled `IBM Plex Sans` + `IBM Plex Mono` (`tabular-nums`) in a calm Warm Analyst Ivory (`#F6F5F1`) visual language designed for long pro-coaching review sessions.

## Challenges we ran into

- Balancing exact basis-point conservation (`sum(attribution) === rawDeltaBps`, `0 bps` drift) across all 488 discrete baseline snapshots AND arbitrary What-If slider permutations while keeping monotonic responses for late recalls, over-trimmed/under-trimmed freezes, and jungle desyncs.
- Designing a single SVG schematic capable of rendering turrets, turret plates, `4-caster` freeze pockets, distinct Melee/Caster/Cannon shapes, jungle clear vectors, counterfactual ghost waves, and a recall round-trip ruler cleanly without any label collisions at both desktop (`1280×720`) and mobile (`390×844`) viewports.

## Accomplishments that we're proud of

- **72/72 Vitest unit & physics tests passing** in `<600ms`, proving exact `0 bps` attribution drift, bit-identical FNV-1a replay digests, GRID v2 schema validation, and What-If monotonicity across all 4 scenarios.
- **Zero-error Chrome QA** at `1280×720` desktop and `390×844` mobile (`0` console errors, `0` page errors, `0px` horizontal overflow).
- **Zero-backend, instant static deployment** on GitHub Pages with offline-capable bundled typography and live GRID JSON replay.

## What's next

- Live GRID Esports GraphQL / WebSocket ingestion for real-time scrim & stage laning replay streams.
- Champion-specific waveclear breakpoints (e.g., Lost Chapter Level-7 caster one-shot thresholds and boots-tier movement speed walk-time modifiers).
- Multi-lane synchronized wave states (tracking simultaneous Mid + Side bounce timers for 3-man turret dives and Dragon/Voidgrubs cross-map trades).

## Built With

`TypeScript`, `React`, `Vite`, `Tailwind CSS`, `Vitest`, `SVG`, `GRID Esports Telemetry`, `JetBrains WebStorm`, `JetBrains AI (Junie)`, `Web Speech API`, `GitHub Pages`
