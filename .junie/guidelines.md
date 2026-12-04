# WaveTempo Coach — JetBrains AI (Junie) Engineering Guidelines

This specification defines the deterministic League of Legends early-game laning physics (`01:30–14:00`), crash-to-recall round-trip tempo contracts, 4-caster freeze invariants, jungle clear synchronization rules, GRID-compatible telemetry parsing guarantees, and Analyst Ivory film-room UI craft standards for **WaveTempo Coach** (Cloud9 x JetBrains: Sky's The Limit 2026 — Category 2: Comprehensive Assistant Coach, League of Legends).

## 1. Architecture Boundaries
- `src/engine/` — Pure, runtime-agnostic TypeScript lane-wave & tempo engine (`types.ts`, `matchData.ts`, `gridAdapter.ts`, `waveTempoEngine.ts`, `exportBuilder.ts`).
  - Zero DOM APIs, zero `window`, zero network I/O, zero `Math.random()`, zero `Date.now()` in any simulation or telemetry evaluation path.
  - Identical inputs (`scenarioId`, `mode`, `whatIf`) must produce bit-identical `replayDigestHex` (`fnv1a32`) and `0 bps` attribution drift.
- `src/components/` — React 19 + Vite + Tailwind CSS v4 + precision interactive SVG Lane Wave Axis & Jungle Pathing Synchronization Diagram (`LaneWaveCanvas.tsx`), counterfactual film-room clock scrubber, 5-factor gold/XP/win-probability waterfall (`AttributionPanel.tsx`), interactive What-If tempo controls (`WhatIfPanel.tsx`), economic wave ledger, Web Speech coaching brief, and GRID telemetry inspector.
- `.idea/` — Shared JetBrains WebStorm / IntelliJ IDEA module definition (`wavetempo-coach.iml`, `modules.xml`, `vcs.xml`) and executable run configurations (`Dev Server`, `Vitest Suite`, `Typecheck`).

## 2. Typed Early-Game Lane Wave & Tempo Invariants (Must Never Break)
1. **Laning Clock & Discrete Tick Contract (`01:30–14:00`):**
   - Every scenario evaluates 61 discrete integer ticks (`tick = 0..60`), mapped monotonically from `startClockSec` to `endClockSec` inside `[90, 840]` seconds (`01:30–14:00`).
   - All wave collision coordinates (`wavePosX`) and champion/jungler progress markers are clamped strictly to `[0, 100]` along the normalized lane axis:
     - `0..18`: Blue Tier-1 turret kill zone (`turretX = 10`)
     - `18..36`: Blue optimal 4-caster freeze pocket
     - `45..55`: Neutral mid-lane clash zone
     - `64..82`: Red freeze pocket
     - `82..100`: Red Tier-1 turret kill zone (`turretX = 90`)
2. **Recall-on-Cannon Round-Trip Tempo Math:**
   - Standard wave spawn cadence is `WAVE_SPAWN_INTERVAL_SEC = 30`.
   - Recall channel is `RECALL_CHANNEL_SEC = 8`.
   - Base-to-lane walk time is `24s` for Top and Bot sidelanes (`roundTripSec = 32s` vs `30s` wave spawn) and `18s` for Mid lane (`roundTripSec = 26s`).
   - `whatIf.crashTimingOffsetSec` (`-12..+12s`) shifts crash-to-recall execution timing; moving from late overstay (`+12s`) toward synced crash (`0s`) must monotonically improve or hold `waveCrashTempo` basis points.
3. **4-Caster Freeze Threshold Discipline:**
   - A stable Blue-side freeze requires `FREEZE_CASTER_MIN = 4` to `FREEZE_CASTER_MAX = 6` excess living enemy caster minions inside the Blue freeze pocket (`18 <= wavePosX <= 36`).
   - `casterMargin < 4` fails to hold the incoming allied wave (`unfrozen` / slow bounce); `casterMargin > 6` deals excessive tanking damage or pulls into turret (`breaking`).
   - On freeze-focused states, setting `whatIf.trimmedCasterCount = 4` must maximize `freezeDiscipline` basis points relative to `0` (untrimmed over-shove) or `8` (over-stacked break).
4. **Jungle Clear Sync & Voidgrubs (`06:00`) Priority:**
   - Enemy full-clear gank windows (`03:15–03:30`) and Voidgrubs (`06:00`) river priority locks are modeled explicitly against lane wave position.
   - Tightening `whatIf.jungleSyncDeltaSec` from `±12s` desync toward `0s` synchronization must monotonically improve or hold `jungleSyncSafety` basis points.
5. **Turret Plate & Minion Gold/XP Accounting:**
   - Each turret plate is valued at `PLATE_GOLD = 125` gold.
   - Minion baselines: Melee (`21g`, `60 XP`), Caster (`14g`, `30 XP`), Cannon (`60g`, `93 XP`).
6. **Exact 5-Factor Gold/XP & Win-Probability Basis-Point Conservation:**
   For every `WaveTickSnapshot`:
   ```ts
   sum(attribution.map(f => f.deltaBps)) === rawDeltaBps
   winProbBps === clamp(baselineWinProbBps + rawDeltaBps, 500, 9500)
   attributionDriftBps === 0
   ```
   The 5 exhaustive attribution dimensions are:
   - `waveCrashTempo` (Crash-to-Recall Tempo & Round-Trip Window)
   - `freezeDiscipline` (4-Caster Freeze Lock & Trim Margin)
   - `jungleSyncSafety` (Jungle Clear Sync & Gank/Dive Timing)
   - `plateAndObjectivePriority` (Turret Plate 125g & Voidgrubs 06:00 Priority)
   - `goldXpEfficiency` (Net CS, XP & Recall Item-Spike Economy)
7. **Counterfactual Uplift Invariant:**
   Across all 4 scenarios (`top-cheater-recall`, `bot-lvl2-freeze`, `mid-cannon-voidgrubs`, `top-stacked-dive`), `Coach Optimal` (`mode = "optimal"`) must yield strictly positive `counterfactualWinProbDeltaBps > 0`, strictly positive `goldSwingVsActual > 0`, and strictly positive `xpSwingVsActual > 0` during the pivotal coaching window and at end-of-window evaluation.

## 3. GRID Telemetry & Export Contracts
- Input/Export JSON follows `schemaVersion: "grid.lol.laning.v2"` validated by `parseGridLaningFeed()`.
- Coach dossier exports emit both structured Markdown review briefs and deterministic GRID-linked JSON dossiers (`schemaVersion: "wavetempo.dossier.v1"`) carrying `replayDigestHex`, `attributionDriftBps: 0`, and `conservationValid: true`.

## 4. UI Craft Standards (Warm Analyst Ivory Film Room)
- Palette: `#F6F5F1` Warm Analyst Ivory canvas, `#FFFFFF` report sheets, `#0F172A` primary slate ink, `#1D4ED8` Blue-Side sapphire, `#BE123C` Red-Side crimson, `#B45309` Tempo Gold, `#047857` Optimal Freeze Emerald.
- Typography: Bundled `IBM Plex Sans` + `IBM Plex Mono` with `tabular-nums`, weights 400–600, sentence case labels throughout (zero uppercase tracked badges, zero emojis, zero neon glows, zero purple gradients, zero looping pulse animations).
- Icons: `lucide-react` at uniform 16px (`strokeWidth={1.5}`).

## 5. Mandatory Verification Commands
Before any commit or release:
1. `npx.cmd vitest run` — Must pass all 55+ deterministic wave-physics, GRID adapter, conservation, and monotonicity tests.
2. `npx.cmd tsc --noEmit` — Must exit `0` with zero TypeScript errors.
3. `npm.cmd run build` — Must build `dist/` cleanly with zero warnings/errors.
