import { formatClockMmSs } from "./gridAdapter";
import type { CounterfactualComparison, WaveTickSnapshot } from "./types";

export interface WaveTempoDossierJson {
  schemaVersion: "wavetempo.dossier.v1";
  gridSchemaVersion: "grid.lol.laning.v2";
  scenarioId: string;
  title: string;
  lane: string;
  matchLabel: string;
  patch: string;
  window: string;
  replayDigestHex: string;
  conservationValid: boolean;
  attributionDriftBps: number;
  selectedTick: number;
  selectedClock: string;
  whatIf: {
    crashTimingOffsetSec: number;
    trimmedCasterCount: number;
    jungleSyncDeltaSec: number;
  };
  counterfactualSummary: {
    pivotalWinProbDeltaBps: number;
    endWinProbDeltaBps: number;
    pivotalGoldSwing: number;
    endGoldSwing: number;
    pivotalXpSwing: number;
    endXpSwing: number;
    plateGoldSwing: number;
    csSwing: number;
  };
  actualAtTick: WaveTickSnapshot;
  optimalAtTick: WaveTickSnapshot;
  coachCallout: string;
}

function signed(n: number, suffix = ""): string {
  return `${n >= 0 ? "+" : ""}${n}${suffix}`;
}

export function buildGridJsonDossier(
  comparison: CounterfactualComparison,
  selectedTick: number
): WaveTempoDossierJson {
  const { scenario } = comparison.optimal;
  const clampedTick = Math.max(0, Math.min(60, Math.round(selectedTick)));
  const actualAtTick = comparison.actual.ticks[clampedTick];
  const optimalAtTick = comparison.optimal.ticks[clampedTick];

  return {
    schemaVersion: "wavetempo.dossier.v1",
    gridSchemaVersion: "grid.lol.laning.v2",
    scenarioId: scenario.id,
    title: scenario.title,
    lane: scenario.lane,
    matchLabel: scenario.matchLabel,
    patch: scenario.patch,
    window: `${formatClockMmSs(scenario.startClockSec)}–${formatClockMmSs(scenario.endClockSec)}`,
    replayDigestHex: comparison.replayDigestHex,
    conservationValid:
      comparison.actual.conservationValid && comparison.optimal.conservationValid,
    attributionDriftBps: optimalAtTick.attributionDriftBps,
    selectedTick: clampedTick,
    selectedClock: optimalAtTick.clockLabel,
    whatIf: comparison.optimal.whatIf,
    counterfactualSummary: {
      pivotalWinProbDeltaBps: comparison.pivotalWinProbDeltaBps,
      endWinProbDeltaBps: comparison.endWinProbDeltaBps,
      pivotalGoldSwing: comparison.pivotalGoldSwing,
      endGoldSwing: comparison.endGoldSwing,
      pivotalXpSwing: comparison.pivotalXpSwing,
      endXpSwing: comparison.endXpSwing,
      plateGoldSwing: comparison.plateGoldSwing,
      csSwing: comparison.csSwing,
    },
    actualAtTick,
    optimalAtTick,
    coachCallout: scenario.coachCallout,
  };
}

export function buildCoachMarkdownDossier(
  comparison: CounterfactualComparison,
  selectedTick: number
): string {
  const dossier = buildGridJsonDossier(comparison, selectedTick);
  const { scenario } = comparison.optimal;
  const actual = dossier.actualAtTick;
  const optimal = dossier.optimalAtTick;

  const lines: string[] = [
    `# WaveTempo Coach Dossier — ${scenario.title}`,
    "",
    `- **Match:** ${scenario.matchLabel} (${scenario.patch})`,
    `- **Matchup:** ${scenario.blueMatchup} vs ${scenario.redMatchup}`,
    `- **Junglers:** ${scenario.alliedJungler} vs ${scenario.enemyJungler}`,
    `- **Window:** ${dossier.window} (Focus Frame: \`${dossier.selectedClock}\`, Tick ${dossier.selectedTick}/60)`,
    `- **Replay Digest:** \`${dossier.replayDigestHex}\` · **Conservation:** \`${dossier.conservationValid ? "VALID (0 bps drift)" : "INVALID"}\``,
    "",
    "## Counterfactual Swing Summary (Coach Optimal vs Actual Play)",
    "",
    `| Metric | Actual Play (${dossier.selectedClock}) | Coach Optimal (${dossier.selectedClock}) | End-of-Window Swing |`,
    "| --- | ---: | ---: | ---: |",
    `| Win Probability | ${actual.winProbPct.toFixed(2)}% | ${optimal.winProbPct.toFixed(2)}% | ${signed(dossier.counterfactualSummary.endWinProbDeltaBps, " bps")} |`,
    `| Net Gold Swing | ${signed(actual.netGoldSwing, "g")} | ${signed(optimal.netGoldSwing, "g")} | ${signed(dossier.counterfactualSummary.endGoldSwing, "g")} |`,
    `| Net XP Swing | ${signed(actual.xpDeltaBlue, " XP")} | ${signed(optimal.xpDeltaBlue, " XP")} | ${signed(dossier.counterfactualSummary.endXpSwing, " XP")} |`,
    `| Turret Plates (125g ea) | ${signed(actual.plateGoldNet, "g")} | ${signed(optimal.plateGoldNet, "g")} | ${signed(dossier.counterfactualSummary.plateGoldSwing, "g")} |`,
    `| CS Differential | ${signed(actual.csDeltaBlue)} CS | ${signed(optimal.csDeltaBlue)} CS | ${signed(dossier.counterfactualSummary.csSwing)} CS |`,
    `| Recall Round-Trip Margin | ${signed(actual.tempoMarginSec, "s")} | ${signed(optimal.tempoMarginSec, "s")} | ${optimal.roundTripSec}s vs ${optimal.waveSpawnIntervalSec}s spawn |`,
    "",
    `## 5-Factor Basis-Point Attribution at ${dossier.selectedClock} (Optimal)`,
    "",
    "| Factor | Delta (bps) | Telemetry Readout |",
    "| --- | ---: | --- |",
    ...optimal.attribution.map(
      (f) => `| ${f.label} | ${signed(f.deltaBps, " bps")} | ${f.detail} |`
    ),
    `| **Total Attribution Sum** | **${signed(optimal.rawDeltaBps, " bps")}** | Drift: ${optimal.attributionDriftBps} bps |`,
    "",
    "## Film-Room Verdict",
    "",
    `- **Actual Play:** ${scenario.actualSummary}`,
    `- **Coach Optimal:** ${scenario.optimalSummary}`,
    `- **Key Rule:** ${scenario.coachCallout}`,
    "",
  ];

  return lines.join("\n");
}

export function buildVoiceBriefScript(
  comparison: CounterfactualComparison,
  selectedTick: number
): string {
  const dossier = buildGridJsonDossier(comparison, selectedTick);
  const { scenario } = comparison.optimal;
  const opt = dossier.optimalAtTick;
  const swingBps = dossier.counterfactualSummary.endWinProbDeltaBps;
  const swingGold = dossier.counterfactualSummary.endGoldSwing;
  const swingXp = dossier.counterfactualSummary.endXpSwing;

  return [
    `WaveTempo Coach brief for ${scenario.title}.`,
    `At ${dossier.selectedClock}, the optimal wave state is ${opt.waveStateLabel} at lane axis ${opt.wavePosX}.`,
    `Recall round-trip is ${opt.roundTripSec} seconds against the ${opt.waveSpawnIntervalSec} second wave spawn clock.`,
    `Switching from the actual overstay to the optimal sequence recovers ${swingBps} basis points of win probability, ${swingGold} gold, and ${swingXp} experience.`,
    scenario.coachCallout,
  ].join(" ");
}
