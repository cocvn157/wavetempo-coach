export type LaneRole = "top" | "mid" | "bot";

export type ScenarioId =
  | "top-cheater-recall"
  | "bot-lvl2-freeze"
  | "mid-cannon-voidgrubs"
  | "top-stacked-dive";

export type SimulationMode = "actual" | "optimal";

export type CompareViewMode = "actual" | "optimal" | "split";

export type WaveStateTag =
  | "blue-crash"
  | "blue-slow-push"
  | "neutral-clash"
  | "blue-freeze-lock"
  | "red-freeze-lock"
  | "red-crash"
  | "bouncing-to-blue"
  | "bouncing-to-red";

export type FreezeStability = "locked" | "breaking" | "unfrozen";

export type RecallStatus =
  | "in-lane"
  | "channeling"
  | "walking-back"
  | "synced-return"
  | "overstayed";

export type JungleThreatLevel = "safe" | "watch" | "gank-window" | "dive-synced";

export type PrimaryMechanic =
  | "cheater-recall"
  | "four-caster-freeze"
  | "cannon-objective-sync"
  | "stacked-turret-dive";

export interface MinionComposition {
  melee: number;
  caster: number;
  cannon: number;
}

export interface JunglerPoint {
  x: number;
  y: number;
  label: string;
}

export interface LaneKeyframe {
  tick: number;
  wavePosX: number;
  blueMinions: MinionComposition;
  redMinions: MinionComposition;
  blueChampX: number;
  redChampX: number;
  recallStatus: RecallStatus;
  recallElapsedSec: number;
  alliedJunglerPos: JunglerPoint;
  enemyJunglerPos: JunglerPoint;
  enemyGankEtaSec: number;
  alliedSyncEtaSec: number;
  turretPlatesTakenBlue: number;
  turretPlatesLostBlue: number;
  csDeltaBlue: number;
  xpDeltaBlue: number;
  killGoldBlue: number;
  objectivePriorityReady: boolean;
  eventNote?: string;
}

export interface TimelineBookmark {
  tick: number;
  clockLabel: string;
  label: string;
  severity: "info" | "warn" | "optimal";
}

export interface RecallWindowSpec {
  recallSec: number;
  walkSec: number;
  spawnIntervalSec: number;
  targetCrashClockSec: number;
  actualCrashClockSec: number;
}

export interface LaningScenarioData {
  id: ScenarioId;
  title: string;
  shortTitle: string;
  lane: LaneRole;
  matchLabel: string;
  patch: string;
  startClockSec: number;
  endClockSec: number;
  pivotalTick: number;
  baselineWinProbBps: number;
  blueMatchup: string;
  redMatchup: string;
  alliedJungler: string;
  enemyJungler: string;
  objectiveFocus: string;
  primaryMechanic: PrimaryMechanic;
  defaultTrimCasters: number;
  actualSummary: string;
  optimalSummary: string;
  coachCallout: string;
  recallWindow: RecallWindowSpec;
  bookmarks: TimelineBookmark[];
  actualKeyframes: LaneKeyframe[];
  optimalKeyframes: LaneKeyframe[];
}

export interface GridLolLaningFeed {
  schemaVersion: "grid.lol.laning.v2";
  seriesId: string;
  gameNumber: number;
  title: "League of Legends";
  patch: string;
  generatedBy: "WaveTempo Coach GRID Adapter";
  scenario: LaningScenarioData;
}

export interface WhatIfParams {
  crashTimingOffsetSec: number;
  trimmedCasterCount: number;
  jungleSyncDeltaSec: number;
}

export type AttributionFactorKey =
  | "waveCrashTempo"
  | "freezeDiscipline"
  | "jungleSyncSafety"
  | "plateAndObjectivePriority"
  | "goldXpEfficiency";

export interface AttributionFactor {
  key: AttributionFactorKey;
  label: string;
  deltaBps: number;
  detail: string;
}

export interface WaveTickSnapshot {
  tick: number;
  clockSec: number;
  clockLabel: string;
  mode: SimulationMode;
  wavePosX: number;
  waveState: WaveStateTag;
  waveStateLabel: string;
  blueMinions: MinionComposition;
  redMinions: MinionComposition;
  blueWaveSize: number;
  redWaveSize: number;
  casterMargin: number;
  freezeStatus: FreezeStability;
  blueChampX: number;
  redChampX: number;
  recallStatus: RecallStatus;
  recallChannelSec: number;
  laneWalkSec: number;
  roundTripSec: number;
  waveSpawnIntervalSec: number;
  tempoMarginSec: number;
  alliedJunglerPos: JunglerPoint;
  enemyJunglerPos: JunglerPoint;
  enemyGankEtaSec: number;
  alliedSyncEtaSec: number;
  jungleThreat: JungleThreatLevel;
  gankVulnerabilityScore: number;
  objectivePriorityReady: boolean;
  turretPlatesTakenBlue: number;
  turretPlatesLostBlue: number;
  plateGoldNet: number;
  csDeltaBlue: number;
  xpDeltaBlue: number;
  killGoldBlue: number;
  netGoldSwing: number;
  baselineWinProbBps: number;
  rawDeltaBps: number;
  winProbBps: number;
  winProbPct: number;
  attribution: AttributionFactor[];
  attributionDriftBps: number;
  eventNote: string;
}

export interface ScenarioEvaluation {
  scenario: LaningScenarioData;
  mode: SimulationMode;
  whatIf: WhatIfParams;
  ticks: WaveTickSnapshot[];
  pivotalSnapshot: WaveTickSnapshot;
  endSnapshot: WaveTickSnapshot;
  replayDigestHex: string;
  conservationValid: boolean;
}

export interface CounterfactualComparison {
  actual: ScenarioEvaluation;
  optimal: ScenarioEvaluation;
  pivotalWinProbDeltaBps: number;
  endWinProbDeltaBps: number;
  pivotalGoldSwing: number;
  endGoldSwing: number;
  pivotalXpSwing: number;
  endXpSwing: number;
  plateGoldSwing: number;
  csSwing: number;
  peakCounterfactualTick: number;
  peakWinProbDeltaBps: number;
  replayDigestHex: string;
}

export interface GridValidationResult {
  valid: boolean;
  errors: string[];
  feed?: GridLolLaningFeed;
  digestHex?: string;
}
