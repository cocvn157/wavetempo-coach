import { fnv1a32, formatClockMmSs } from "./gridAdapter";
import type {
  AttributionFactor,
  CounterfactualComparison,
  FreezeStability,
  JungleThreatLevel,
  LaneKeyframe,
  LaneRole,
  LaningScenarioData,
  MinionComposition,
  ScenarioEvaluation,
  SimulationMode,
  WaveStateTag,
  WaveTickSnapshot,
  WhatIfParams,
} from "./types";

export const TOTAL_TICKS = 60;
export const WAVE_SPAWN_INTERVAL_SEC = 30;
export const RECALL_CHANNEL_SEC = 8;
export const FREEZE_CASTER_MIN = 4;
export const FREEZE_CASTER_MAX = 6;
export const PLATE_GOLD = 125;
export const MELEE_GOLD = 21;
export const CASTER_GOLD = 14;
export const CANNON_GOLD = 60;
export const MELEE_XP = 60;
export const CASTER_XP = 30;
export const CANNON_XP = 93;
export const BLENDED_CS_GOLD = 20;

export const BLUE_TURRET_X = 10;
export const BLUE_TURRET_ZONE_MAX = 18;
export const BLUE_FREEZE_MIN = 18;
export const BLUE_FREEZE_MAX = 36;
export const RED_FREEZE_MIN = 64;
export const RED_FREEZE_MAX = 82;
export const RED_TURRET_ZONE_MIN = 82;
export const RED_TURRET_X = 90;

export const LANE_WALK_SEC_BY_LANE: Record<LaneRole, number> = {
  top: 24,
  mid: 18,
  bot: 24,
};

export const DEFAULT_WHAT_IF: WhatIfParams = {
  crashTimingOffsetSec: 0,
  trimmedCasterCount: 4,
  jungleSyncDeltaSec: 0,
};

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function sanitizeWhatIf(whatIf?: Partial<WhatIfParams>): WhatIfParams {
  return {
    crashTimingOffsetSec: Math.round(
      clamp(whatIf?.crashTimingOffsetSec ?? DEFAULT_WHAT_IF.crashTimingOffsetSec, -12, 12)
    ),
    trimmedCasterCount: Math.round(
      clamp(whatIf?.trimmedCasterCount ?? DEFAULT_WHAT_IF.trimmedCasterCount, 0, 8)
    ),
    jungleSyncDeltaSec: Math.round(
      clamp(whatIf?.jungleSyncDeltaSec ?? DEFAULT_WHAT_IF.jungleSyncDeltaSec, -12, 12)
    ),
  };
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function interpolateMinions(
  a: MinionComposition,
  b: MinionComposition,
  t: number
): MinionComposition {
  return {
    melee: Math.max(0, Math.round(lerp(a.melee, b.melee, t))),
    caster: Math.max(0, Math.round(lerp(a.caster, b.caster, t))),
    cannon: Math.max(0, Math.round(lerp(a.cannon, b.cannon, t))),
  };
}

function interpolateKeyframe(keyframes: LaneKeyframe[], tick: number): LaneKeyframe {
  const clampedTick = clamp(Math.round(tick), 0, TOTAL_TICKS);
  let prev = keyframes[0];
  let next = keyframes[keyframes.length - 1];

  for (let i = 0; i < keyframes.length; i += 1) {
    const kf = keyframes[i];
    if (kf.tick <= clampedTick) {
      prev = kf;
    }
    if (kf.tick >= clampedTick) {
      next = kf;
      break;
    }
  }

  if (prev.tick === next.tick) {
    return prev;
  }

  const alpha = (clampedTick - prev.tick) / (next.tick - prev.tick);
  const discreteTarget = alpha >= 0.75 ? next : prev;

  return {
    tick: clampedTick,
    wavePosX: clamp(Number(lerp(prev.wavePosX, next.wavePosX, alpha).toFixed(1)), 0, 100),
    blueMinions: interpolateMinions(prev.blueMinions, next.blueMinions, alpha),
    redMinions: interpolateMinions(prev.redMinions, next.redMinions, alpha),
    blueChampX: clamp(Number(lerp(prev.blueChampX, next.blueChampX, alpha).toFixed(1)), -1, 100),
    redChampX: clamp(Number(lerp(prev.redChampX, next.redChampX, alpha).toFixed(1)), 0, 100),
    recallStatus: discreteTarget.recallStatus,
    recallElapsedSec: Math.max(0, Math.round(lerp(prev.recallElapsedSec, next.recallElapsedSec, alpha))),
    alliedJunglerPos: {
      x: clamp(Number(lerp(prev.alliedJunglerPos.x, next.alliedJunglerPos.x, alpha).toFixed(1)), 0, 100),
      y: clamp(Number(lerp(prev.alliedJunglerPos.y, next.alliedJunglerPos.y, alpha).toFixed(1)), 0, 100),
      label: discreteTarget.alliedJunglerPos.label,
    },
    enemyJunglerPos: {
      x: clamp(Number(lerp(prev.enemyJunglerPos.x, next.enemyJunglerPos.x, alpha).toFixed(1)), 0, 100),
      y: clamp(Number(lerp(prev.enemyJunglerPos.y, next.enemyJunglerPos.y, alpha).toFixed(1)), 0, 100),
      label: discreteTarget.enemyJunglerPos.label,
    },
    enemyGankEtaSec: Math.round(lerp(prev.enemyGankEtaSec, next.enemyGankEtaSec, alpha)),
    alliedSyncEtaSec: Math.round(lerp(prev.alliedSyncEtaSec, next.alliedSyncEtaSec, alpha)),
    turretPlatesTakenBlue: discreteTarget.turretPlatesTakenBlue,
    turretPlatesLostBlue: discreteTarget.turretPlatesLostBlue,
    csDeltaBlue: Math.round(lerp(prev.csDeltaBlue, next.csDeltaBlue, alpha)),
    xpDeltaBlue: Math.round(lerp(prev.xpDeltaBlue, next.xpDeltaBlue, alpha)),
    killGoldBlue: discreteTarget.killGoldBlue,
    objectivePriorityReady: discreteTarget.objectivePriorityReady,
    eventNote: discreteTarget.eventNote ?? prev.eventNote ?? "",
  };
}

export function classifyFreezeStability(
  wavePosX: number,
  casterMargin: number
): FreezeStability {
  const inBlueFreezePocket = wavePosX >= BLUE_FREEZE_MIN && wavePosX <= BLUE_FREEZE_MAX;
  if (!inBlueFreezePocket) {
    return "unfrozen";
  }
  if (casterMargin >= FREEZE_CASTER_MIN && casterMargin <= FREEZE_CASTER_MAX) {
    return "locked";
  }
  if (casterMargin > FREEZE_CASTER_MAX || casterMargin === FREEZE_CASTER_MIN - 1) {
    return "breaking";
  }
  return "unfrozen";
}

export function classifyWaveState(
  wavePosX: number,
  blueWaveSize: number,
  redWaveSize: number,
  casterMargin: number,
  freezeStatus: FreezeStability
): { tag: WaveStateTag; label: string } {
  if (wavePosX >= RED_TURRET_ZONE_MIN) {
    return { tag: "blue-crash", label: "Blue turret crash" };
  }
  if (wavePosX <= BLUE_TURRET_ZONE_MAX) {
    return { tag: "red-crash", label: "Red turret crash" };
  }
  if (freezeStatus === "locked") {
    return { tag: "blue-freeze-lock", label: "Blue 4-caster freeze" };
  }
  if (wavePosX >= RED_FREEZE_MIN && wavePosX <= RED_FREEZE_MAX && casterMargin >= 2) {
    return { tag: "red-freeze-lock", label: "Red freeze danger" };
  }
  if (blueWaveSize - redWaveSize >= 3) {
    return { tag: "blue-slow-push", label: "Blue stacked slow-push" };
  }
  if (redWaveSize - blueWaveSize >= 3 && wavePosX < 68) {
    return { tag: "bouncing-to-blue", label: "Bounce to Blue pocket" };
  }
  if (blueWaveSize > redWaveSize && wavePosX > 55) {
    return { tag: "bouncing-to-red", label: "Pushing toward Red T1" };
  }
  return { tag: "neutral-clash", label: "Neutral wave clash" };
}

export function computeTrimDisciplineDeltaBps(trimmedCasterCount: number): number {
  switch (trimmedCasterCount) {
    case 4:
      return 0; // Exact 4-caster freeze sweet spot
    case 5:
      return -12;
    case 6:
      return -38;
    case 3:
      return -48;
    case 7:
      return -88;
    case 2:
      return -85;
    case 1:
      return -120;
    case 8:
      return -145;
    case 0:
    default:
      return -160;
  }
}

export function computeMinionWaveGoldValue(minions: MinionComposition): number {
  return (
    minions.melee * MELEE_GOLD +
    minions.caster * CASTER_GOLD +
    minions.cannon * CANNON_GOLD
  );
}

export function computeMinionWaveXpValue(minions: MinionComposition): number {
  return (
    minions.melee * MELEE_XP +
    minions.caster * CASTER_XP +
    minions.cannon * CANNON_XP
  );
}

function evaluateSingleTick(
  scenario: LaningScenarioData,
  mode: SimulationMode,
  tick: number,
  whatIf: WhatIfParams
): WaveTickSnapshot {
  const keyframes =
    mode === "optimal" ? scenario.optimalKeyframes : scenario.actualKeyframes;
  const frame = interpolateKeyframe(keyframes, tick);
  const progress = tick / TOTAL_TICKS;
  const clockSec = Math.round(
    lerp(scenario.startClockSec, scenario.endClockSec, progress)
  );
  const clockLabel = formatClockMmSs(clockSec);

  const recallChannelSec = scenario.recallWindow.recallSec;
  const laneWalkSec = LANE_WALK_SEC_BY_LANE[scenario.lane];
  const roundTripSec = recallChannelSec + laneWalkSec;
  const waveSpawnIntervalSec = scenario.recallWindow.spawnIntervalSec;

  // Apply deterministic What-If wave position shift when crash timing is delayed/rushed
  const waveShift =
    whatIf.crashTimingOffsetSec > 0
      ? -whatIf.crashTimingOffsetSec * 0.45
      : Math.abs(whatIf.crashTimingOffsetSec) * 0.25;
  const effectiveWavePosX = clamp(
    Number((frame.wavePosX + waveShift).toFixed(1)),
    6,
    94
  );

  const blueWaveSize =
    frame.blueMinions.melee + frame.blueMinions.caster + frame.blueMinions.cannon;
  const redWaveSize =
    frame.redMinions.melee + frame.redMinions.caster + frame.redMinions.cannon;

  const rawCasterMargin = frame.redMinions.caster - frame.blueMinions.caster;
  const inBlueSideHalf = effectiveWavePosX <= 42;
  const effectiveCasterMargin =
    inBlueSideHalf && mode === "optimal"
      ? whatIf.trimmedCasterCount
      : inBlueSideHalf
        ? rawCasterMargin + (whatIf.trimmedCasterCount - DEFAULT_WHAT_IF.trimmedCasterCount)
        : rawCasterMargin;

  const freezeStatus = classifyFreezeStability(
    effectiveWavePosX,
    effectiveCasterMargin
  );
  const { tag: waveState, label: waveStateLabel } = classifyWaveState(
    effectiveWavePosX,
    blueWaveSize,
    redWaveSize,
    effectiveCasterMargin,
    freezeStatus
  );

  // Recall round-trip tempo margin:
  // A clean cannon crash grants +10s bounce buffer against the 30s wave spawn cadence.
  // Sidelanes (32s round-trip) yield +8s buffer on clean cannon crash; Mid (26s) yields +14s.
  const baseBounceBufferSec =
    mode === "optimal"
      ? 10
      : frame.recallStatus === "overstayed"
        ? -8
        : -2;
  const offsetDrainSec =
    whatIf.crashTimingOffsetSec >= 0
      ? whatIf.crashTimingOffsetSec
      : Math.round(Math.abs(whatIf.crashTimingOffsetSec) * 0.6);
  const tempoMarginSec = Math.round(
    waveSpawnIntervalSec + baseBounceBufferSec - roundTripSec - offsetDrainSec
  );

  // Jungle timing & vulnerability calculation
  const syncAbsSec = Math.abs(whatIf.jungleSyncDeltaSec);
  const adjustedEnemyEtaSec = frame.enemyGankEtaSec;
  const adjustedAlliedEtaSec = Math.max(0, frame.alliedSyncEtaSec + syncAbsSec);

  const isBlueExposedForward = frame.blueChampX >= 66 && frame.recallStatus !== "walking-back";
  const isEnemyNearGank = adjustedEnemyEtaSec >= -2 && adjustedEnemyEtaSec <= 12;

  let baseVulnerability = 12;
  if (frame.recallStatus === "walking-back" || frame.blueChampX <= 26) {
    baseVulnerability = 8;
  } else if (isBlueExposedForward && isEnemyNearGank) {
    baseVulnerability = mode === "actual" ? 88 : 42;
  } else if (isBlueExposedForward) {
    baseVulnerability = mode === "actual" ? 54 : 26;
  } else if (freezeStatus === "locked") {
    baseVulnerability = 10;
  } else {
    baseVulnerability = mode === "actual" ? 36 : 18;
  }
  const gankVulnerabilityScore = Math.round(
    clamp(baseVulnerability + syncAbsSec * 2.5, 4, 98)
  );

  let jungleThreat: JungleThreatLevel = "safe";
  if (
    scenario.primaryMechanic === "stacked-turret-dive" &&
    mode === "optimal" &&
    adjustedAlliedEtaSec <= 4 &&
    effectiveWavePosX >= 75
  ) {
    jungleThreat = "dive-synced";
  } else if (gankVulnerabilityScore >= 70) {
    jungleThreat = "gank-window";
  } else if (gankVulnerabilityScore >= 40) {
    jungleThreat = "watch";
  }

  // Economic & XP adjustments from What-If perturbations
  const csPenaltyFromTiming =
    whatIf.crashTimingOffsetSec > 0
      ? Math.round(whatIf.crashTimingOffsetSec * 0.35)
      : Math.round(Math.abs(whatIf.crashTimingOffsetSec) * 0.2);
  const csPenaltyFromTrim =
    whatIf.trimmedCasterCount === 4
      ? 0
      : Math.round(Math.abs(whatIf.trimmedCasterCount - 4) * 0.5);
  const csDeltaBlue = frame.csDeltaBlue - csPenaltyFromTiming - csPenaltyFromTrim;
  const xpDeltaBlue =
    frame.xpDeltaBlue -
    csPenaltyFromTiming * 35 -
    csPenaltyFromTrim * 30;
  const plateGoldNet =
    (frame.turretPlatesTakenBlue - frame.turretPlatesLostBlue) * PLATE_GOLD;
  const syncKillPenaltyGold =
    frame.killGoldBlue > 0 && syncAbsSec >= 6 ? Math.round(syncAbsSec * 12) : 0;
  const netGoldSwing =
    csDeltaBlue * BLENDED_CS_GOLD +
    plateGoldNet +
    frame.killGoldBlue -
    syncKillPenaltyGold;

  // === 5-Factor Basis-Point Attribution (exact 0 bps drift by construction) ===
  const ramp = 0.45 + 0.55 * progress;

  // 1. Wave Crash-to-Recall Tempo
  const crashOffsetPenaltyBps =
    whatIf.crashTimingOffsetSec >= 0
      ? Math.round(whatIf.crashTimingOffsetSec * 14)
      : Math.round(Math.abs(whatIf.crashTimingOffsetSec) * 9);
  let baseCrashTempoBps = 0;
  if (mode === "optimal") {
    if (frame.recallStatus === "synced-return" || frame.recallStatus === "channeling") {
      baseCrashTempoBps = 190;
    } else if (effectiveWavePosX >= RED_TURRET_ZONE_MIN) {
      baseCrashTempoBps = 175;
    } else {
      baseCrashTempoBps = 115;
    }
  } else {
    if (frame.recallStatus === "overstayed") {
      baseCrashTempoBps = -155;
    } else if (effectiveWavePosX <= BLUE_TURRET_ZONE_MAX) {
      baseCrashTempoBps = -170;
    } else {
      baseCrashTempoBps = -65;
    }
  }
  const waveCrashTempoBps = Math.round(baseCrashTempoBps * ramp) - crashOffsetPenaltyBps;

  // 2. 4-Caster Freeze Lock & Trim Discipline
  const trimModBps = computeTrimDisciplineDeltaBps(whatIf.trimmedCasterCount);
  let baseFreezeBps = 0;
  if (freezeStatus === "locked") {
    baseFreezeBps = 165;
  } else if (waveState === "red-freeze-lock") {
    baseFreezeBps = -145;
  } else if (mode === "optimal") {
    baseFreezeBps = 70;
  } else {
    baseFreezeBps = -45;
  }
  const freezeDisciplineBps = Math.round(baseFreezeBps * ramp) + trimModBps;

  // 3. Jungle Clear Sync & Gank/Dive Timing
  const syncPenaltyBps = Math.round(syncAbsSec * 13);
  let baseJungleBps = 0;
  if (jungleThreat === "dive-synced") {
    baseJungleBps = 205;
  } else if (mode === "optimal") {
    baseJungleBps = gankVulnerabilityScore <= 25 ? 145 : 75;
  } else {
    baseJungleBps = gankVulnerabilityScore >= 70 ? -215 : -80;
  }
  const jungleSyncSafetyBps = Math.round(baseJungleBps * ramp) - syncPenaltyBps;

  // 4. Turret Plates (125g) & Voidgrubs (06:00) Priority
  const plateBps = (frame.turretPlatesTakenBlue - frame.turretPlatesLostBlue) * 95;
  const objectiveBps = frame.objectivePriorityReady
    ? Math.round(95 * ramp)
    : Math.round(-105 * ramp);
  const plateAndObjectivePriorityBps = plateBps + objectiveBps;

  // 5. Net CS, XP & Recall Item-Spike Economy
  const goldXpEfficiencyBps = Math.round(
    csDeltaBlue * 11 + xpDeltaBlue * 0.34 + (frame.killGoldBlue - syncKillPenaltyGold) * 0.62
  );

  const attribution: AttributionFactor[] = [
    {
      key: "waveCrashTempo",
      label: "Crash-to-recall tempo",
      deltaBps: waveCrashTempoBps,
      detail: `${roundTripSec}s round-trip vs ${waveSpawnIntervalSec}s spawn (${tempoMarginSec >= 0 ? "+" : ""}${tempoMarginSec}s margin)`,
    },
    {
      key: "freezeDiscipline",
      label: "4-caster freeze discipline",
      deltaBps: freezeDisciplineBps,
      detail:
        freezeStatus === "locked"
          ? `Locked ${effectiveCasterMargin}-caster freeze at x=${effectiveWavePosX}`
          : `Trim target ${whatIf.trimmedCasterCount} casters (${freezeStatus})`,
    },
    {
      key: "jungleSyncSafety",
      label: "Jungle clear sync",
      deltaBps: jungleSyncSafetyBps,
      detail:
        jungleThreat === "dive-synced"
          ? `Synced dive window (${adjustedAlliedEtaSec}s delta)`
          : `Gank exposure ${gankVulnerabilityScore}/100 (${whatIf.jungleSyncDeltaSec >= 0 ? "+" : ""}${whatIf.jungleSyncDeltaSec}s sync)`,
    },
    {
      key: "plateAndObjectivePriority",
      label: "Plates & objective priority",
      deltaBps: plateAndObjectivePriorityBps,
      detail: `${plateGoldNet >= 0 ? "+" : ""}${plateGoldNet}g plates · ${frame.objectivePriorityReady ? "Priority locked" : "Priority conceded"}`,
    },
    {
      key: "goldXpEfficiency",
      label: "Net CS, XP & item spike",
      deltaBps: goldXpEfficiencyBps,
      detail: `${csDeltaBlue >= 0 ? "+" : ""}${csDeltaBlue} CS · ${xpDeltaBlue >= 0 ? "+" : ""}${xpDeltaBlue} XP`,
    },
  ];

  const rawDeltaBps = attribution.reduce((acc, factor) => acc + factor.deltaBps, 0);
  const attributionDriftBps =
    rawDeltaBps -
    (waveCrashTempoBps +
      freezeDisciplineBps +
      jungleSyncSafetyBps +
      plateAndObjectivePriorityBps +
      goldXpEfficiencyBps);

  const winProbBps = clamp(scenario.baselineWinProbBps + rawDeltaBps, 500, 9500);
  const winProbPct = Number((winProbBps / 100).toFixed(2));

  return {
    tick,
    clockSec,
    clockLabel,
    mode,
    wavePosX: effectiveWavePosX,
    waveState,
    waveStateLabel,
    blueMinions: frame.blueMinions,
    redMinions: frame.redMinions,
    blueWaveSize,
    redWaveSize,
    casterMargin: effectiveCasterMargin,
    freezeStatus,
    blueChampX: frame.blueChampX,
    redChampX: frame.redChampX,
    recallStatus: frame.recallStatus,
    recallChannelSec,
    laneWalkSec,
    roundTripSec,
    waveSpawnIntervalSec,
    tempoMarginSec,
    alliedJunglerPos: frame.alliedJunglerPos,
    enemyJunglerPos: frame.enemyJunglerPos,
    enemyGankEtaSec: adjustedEnemyEtaSec,
    alliedSyncEtaSec: adjustedAlliedEtaSec,
    jungleThreat,
    gankVulnerabilityScore,
    objectivePriorityReady: frame.objectivePriorityReady,
    turretPlatesTakenBlue: frame.turretPlatesTakenBlue,
    turretPlatesLostBlue: frame.turretPlatesLostBlue,
    plateGoldNet,
    csDeltaBlue,
    xpDeltaBlue,
    killGoldBlue: frame.killGoldBlue,
    netGoldSwing,
    baselineWinProbBps: scenario.baselineWinProbBps,
    rawDeltaBps,
    winProbBps,
    winProbPct,
    attribution,
    attributionDriftBps,
    eventNote: frame.eventNote ?? "",
  };
}

export function evaluateScenario(
  scenario: LaningScenarioData,
  mode: SimulationMode,
  whatIfInput?: Partial<WhatIfParams>
): ScenarioEvaluation {
  const whatIf = sanitizeWhatIf(whatIfInput);
  const ticks: WaveTickSnapshot[] = [];

  for (let tick = 0; tick <= TOTAL_TICKS; tick += 1) {
    ticks.push(evaluateSingleTick(scenario, mode, tick, whatIf));
  }

  const pivotalSnapshot = ticks[clamp(scenario.pivotalTick, 0, TOTAL_TICKS)];
  const endSnapshot = ticks[TOTAL_TICKS];
  const conservationValid = ticks.every(
    (snap) =>
      snap.attributionDriftBps === 0 &&
      snap.attribution.reduce((sum, f) => sum + f.deltaBps, 0) === snap.rawDeltaBps &&
      snap.winProbBps === clamp(snap.baselineWinProbBps + snap.rawDeltaBps, 500, 9500)
  );

  const digestPayload = JSON.stringify({
    scenarioId: scenario.id,
    mode,
    whatIf,
    pivotalWinProbBps: pivotalSnapshot.winProbBps,
    endWinProbBps: endSnapshot.winProbBps,
    endGold: endSnapshot.netGoldSwing,
    endXp: endSnapshot.xpDeltaBlue,
  });

  return {
    scenario,
    mode,
    whatIf,
    ticks,
    pivotalSnapshot,
    endSnapshot,
    replayDigestHex: fnv1a32(digestPayload),
    conservationValid,
  };
}

export function compareCounterfactual(
  scenario: LaningScenarioData,
  whatIfInput?: Partial<WhatIfParams>
): CounterfactualComparison {
  const actual = evaluateScenario(scenario, "actual", DEFAULT_WHAT_IF);
  const optimal = evaluateScenario(scenario, "optimal", whatIfInput);

  let peakCounterfactualTick = 0;
  let peakWinProbDeltaBps = -Infinity;
  for (let i = 0; i <= TOTAL_TICKS; i += 1) {
    const delta = optimal.ticks[i].winProbBps - actual.ticks[i].winProbBps;
    if (delta > peakWinProbDeltaBps) {
      peakWinProbDeltaBps = delta;
      peakCounterfactualTick = i;
    }
  }

  const pivotalWinProbDeltaBps =
    optimal.pivotalSnapshot.winProbBps - actual.pivotalSnapshot.winProbBps;
  const endWinProbDeltaBps =
    optimal.endSnapshot.winProbBps - actual.endSnapshot.winProbBps;
  const pivotalGoldSwing =
    optimal.pivotalSnapshot.netGoldSwing - actual.pivotalSnapshot.netGoldSwing;
  const endGoldSwing =
    optimal.endSnapshot.netGoldSwing - actual.endSnapshot.netGoldSwing;
  const pivotalXpSwing =
    optimal.pivotalSnapshot.xpDeltaBlue - actual.pivotalSnapshot.xpDeltaBlue;
  const endXpSwing =
    optimal.endSnapshot.xpDeltaBlue - actual.endSnapshot.xpDeltaBlue;
  const plateGoldSwing =
    optimal.endSnapshot.plateGoldNet - actual.endSnapshot.plateGoldNet;
  const csSwing =
    optimal.endSnapshot.csDeltaBlue - actual.endSnapshot.csDeltaBlue;

  return {
    actual,
    optimal,
    pivotalWinProbDeltaBps,
    endWinProbDeltaBps,
    pivotalGoldSwing,
    endGoldSwing,
    pivotalXpSwing,
    endXpSwing,
    plateGoldSwing,
    csSwing,
    peakCounterfactualTick,
    peakWinProbDeltaBps,
    replayDigestHex: fnv1a32(`${actual.replayDigestHex}:${optimal.replayDigestHex}`),
  };
}
