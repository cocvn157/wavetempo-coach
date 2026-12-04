# WaveTempo Coach

Deterministic **League of Legends Early-Game Lane Wave Management (`01:30–14:00`), Crash-to-Recall Tempo, Jungle Clear Sync & Tower-Plating Counterfactual Assistant Coach** built for **Cloud9 × JetBrains: Sky's The Limit 2026** (Category 2: Comprehensive Assistant Coach — League of Legends + JetBrains AI Bonus).

- **Live Demo (GitHub Pages):** https://cocvn157.github.io/wavetempo-coach/
- **HD Demo Video (1280×720 30fps H.264):** https://cdn.jsdelivr.net/gh/cocvn157/wavetempo-coach@media/wavetempo-coach-demo.mp4
- **Repository:** https://github.com/cocvn157/wavetempo-coach

![WaveTempo Coach Film Room](demo/screenshot.png)

## Why WaveTempo Coach

Pro League of Legends early games (`01:30–14:00`) are decided by deterministic wave physics long before mid-game Baron fights: whether a 3rd-wave cannon actually crashes cleanly under Tier-1 before an `03:20` full-clear gank, whether an `8s recall + 24s sidelane walk = 32s` round-trip beats the `30s` wave spawn clock, whether a bouncing wave is trimmed to an exact `4-caster` freeze lock (`18..36` lane axis), and whether a `05:26` mid cannon crash unlocks `06:00` Voidgrubs river priority.

**WaveTempo Coach** models these exact laning physics in a zero-RNG, reproducible TypeScript engine connected to a GRID-compatible (`grid.lol.laning.v2`) telemetry adapter and an interactive analyst film room.

## Core Capabilities

1. **4 Pro LoL Laning Counterfactual Scenarios (`01:30–14:00`):**
   - **Top Lane 3-Wave Cheater Recall vs Overstay Gank (`02:55–03:35`)** — Jax vs Renekton; dodging Maokai's `03:20` topside full clear via clean `03:02` cannon crash + `32s` cheater recall (`+660g`, `+580 XP`, `+1472 bps` end-of-window swing).
   - **Bot Lane Level-2 Rush & 4-Caster Freeze Lock (`02:05–04:15`)** — Caitlyn/Lux vs Kai'Sa/Rell; turning Level-2 priority + Wave 3 crash (`125g` plate) into a sustained `4-caster` freeze at `x=26` that blanks Sejuani's `03:25` botside hover (`+675g`, `+600 XP`, `+1502 bps`).
   - **Mid Lane Cannon-Wave Recall Sync for `06:00` Voidgrubs (`05:15–06:25`)** — Orianna vs Azir; trading a greedy non-cannon stay for a `05:26` cannon recall (`26s` mid round-trip) with Lost Chapter to flip `250g` in turret plates and lock `06:00` Voidgrubs river priority (`+570g`, `+500 XP`, `+1261 bps`).
   - **Top-Side Stacked 2.5-Wave Turret Dive (`07:10–08:10`)** — Aatrox + Elise vs K'Sante; replacing a premature thin crash (`-14s` desync) with a stacked `13`-minion 2.5-wave crash at `07:38` synchronized to Elise (`0s` delta) for a dive kill (`+300g`), `2` turret plates (`+250g`), and `15` denied minions (`+930g`, `+580 XP`, `+1652 bps`).
2. **Interactive SVG Lane Wave Axis & Jungle Pathing Synchronization Diagram:**
   - Displays Blue/Red Tier-1 turrets & attack radii, turret plate pips (`125g`/plate), normalized `0..100` wave clash axis, `4-caster` freeze zone bracket (`18..36`), live Melee/Caster/Cannon minion formations, allied & enemy jungler clear/gank timers, counterfactual ghost wave vectors, and a live `Recall round-trip clock` (`8s recall + 24s/18s walk` vs `30s` wave spawn cadence).
3. **5-Factor Gold/XP & Win-Probability Attribution (`0 bps` Drift Conservation):**
   - Decomposes every tick (`0..60`) across 5 exhaustive factors — *Crash-to-recall tempo*, *4-caster freeze discipline*, *Jungle clear sync*, *Plates & objective priority*, and *Net CS, XP & item spike* — guaranteeing `sum(attribution) === rawDeltaBps` with `0 bps` attribution drift and bit-identical FNV-1a replay digests (`replayDigestHex`).
4. **Interactive What-If Tempo Controls:**
   - Perturb `Crash timing offset (-12s..+12s)`, `Trimmed caster count (0..8)`, and `Jungle sync delta (-12s..+12s)` in real time with mathematically verified monotonicity.
5. **GRID v2 Telemetry Import, Dossier Export & Voice Brief:**
   - Built-in `grid.lol.laning.v2` validator and live JSON replay importer, one-click Markdown Coach Dossier and `wavetempo.dossier.v1` GRID JSON exports, keyboard film-room shortcuts (`Space`, `←/→`, `C`, `1–4`), and Web Speech API voice coaching brief.

## JetBrains AI & Junie Integration

WaveTempo Coach is configured natively for JetBrains WebStorm / IntelliJ IDEA and JetBrains AI (Junie):
- [`.junie/guidelines.md`](.junie/guidelines.md) encodes all deterministic wave-physics invariants, `0 bps` conservation contracts, recall-clock equations, GRID v2 validation boundaries, and Analyst Ivory UI rules for Junie-assisted engineering.
- [`.idea/`](.idea/) ships project module descriptors (`wavetempo-coach.iml`, `modules.xml`, `vcs.xml`) and executable run configurations (`Dev Server`, `Typecheck`, `Vitest Suite`).

## Architecture

```text
.junie/
  guidelines.md               # JetBrains AI / Junie deterministic engineering contract
.idea/
  wavetempo-coach.iml         # JetBrains WebStorm / IDEA module configuration
  runConfigurations/          # Dev Server, Typecheck, and Vitest Suite launch configs
src/
  engine/
    types.ts                  # Typed lane wave, GRID v2, attribution & counterfactual contracts
    matchData.ts              # 4 pro LoL early-game scenarios (01:30–14:00) in GRID v2 format
    gridAdapter.ts            # Strict grid.lol.laning.v2 parser, validator & fnv1a32 digest
    waveTempoEngine.ts        # Deterministic 61-tick lane physics, 4-caster freeze & 5-factor bps engine
    exportBuilder.ts          # Markdown dossier, GRID-linked JSON dossier & Web Speech script builder
  components/
    LaneWaveCanvas.tsx        # Precision SVG Lane Wave Axis, Jungle Sync & Recall Clock diagram
    AttributionPanel.tsx      # 5-factor mirrored win-probability waterfall with 0 bps drift audit
    WhatIfPanel.tsx           # Deterministic crash-clock, caster-trim & jungle-sync sliders
    LedgerAndGridPanel.tsx    # Wave economic ledger + live GRID v2 JSON validator/importer
  __tests__/                  # 72 deterministic Vitest tests across 4 suites
```

## Quick Start & Verification

```bash
npm install
npx vitest run      # 72 passed (72) across 4 suites (0 bps drift verified)
npx tsc --noEmit    # 0 TypeScript errors
npm run build       # Clean Vite production bundle into dist/
npm run dev         # Local film-room preview
```

## License

MIT — see [LICENSE](LICENSE).
