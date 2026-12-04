import { describe, expect, it } from "vitest";
import { LANING_SCENARIOS, getScenarioById } from "../engine/matchData";
import {
  CANNON_GOLD,
  CASTER_GOLD,
  DEFAULT_WHAT_IF,
  LANE_WALK_SEC_BY_LANE,
  MELEE_GOLD,
  PLATE_GOLD,
  RECALL_CHANNEL_SEC,
  TOTAL_TICKS,
  WAVE_SPAWN_INTERVAL_SEC,
  classifyFreezeStability,
  compareCounterfactual,
  computeMinionWaveGoldValue,
  computeMinionWaveXpValue,
  computeTrimDisciplineDeltaBps,
  evaluateScenario,
  sanitizeWhatIf,
} from "../engine/waveTempoEngine";

describe("waveTempoEngine — core deterministic wave physics", () => {
  it("evaluates exactly 61 discrete integer ticks (0..60) per scenario and mode", () => {
    for (const scenario of LANING_SCENARIOS) {
      for (const mode of ["actual", "optimal"] as const) {
        const result = evaluateScenario(scenario, mode, DEFAULT_WHAT_IF);
        expect(result.ticks).toHaveLength(TOTAL_TICKS + 1);
        expect(result.ticks[0].tick).toBe(0);
        expect(result.ticks[TOTAL_TICKS].tick).toBe(TOTAL_TICKS);
        expect(result.ticks[0].clockSec).toBe(scenario.startClockSec);
        expect(result.ticks[TOTAL_TICKS].clockSec).toBe(scenario.endClockSec);
      }
    }
  });

  it("keeps all scenario clocks strictly inside the 01:30–14:00 (90–840s) early-game window", () => {
    for (const scenario of LANING_SCENARIOS) {
      const result = evaluateScenario(scenario, "optimal", DEFAULT_WHAT_IF);
      for (let i = 0; i < result.ticks.length; i += 1) {
        const snap = result.ticks[i];
        expect(snap.clockSec).toBeGreaterThanOrEqual(90);
        expect(snap.clockSec).toBeLessThanOrEqual(840);
        if (i > 0) {
          expect(snap.clockSec).toBeGreaterThanOrEqual(result.ticks[i - 1].clockSec);
        }
      }
    }
  });

  it("is 100% deterministic: identical inputs produce bit-identical replay digests and snapshots", () => {
    const scenario = getScenarioById("top-cheater-recall");
    const customWhatIf = {
      crashTimingOffsetSec: 4,
      trimmedCasterCount: 5,
      jungleSyncDeltaSec: -3,
    };
    const runA = evaluateScenario(scenario, "optimal", customWhatIf);
    const runB = evaluateScenario(scenario, "optimal", customWhatIf);
    expect(runA.replayDigestHex).toBe(runB.replayDigestHex);
    expect(runA.pivotalSnapshot).toEqual(runB.pivotalSnapshot);
    expect(runA.endSnapshot).toEqual(runB.endSnapshot);
  });

  it("conserves 5-factor basis-point attribution with exact 0 bps drift across all 488 snapshots", () => {
    for (const scenario of LANING_SCENARIOS) {
      for (const mode of ["actual", "optimal"] as const) {
        const evalResult = evaluateScenario(scenario, mode, DEFAULT_WHAT_IF);
        expect(evalResult.conservationValid).toBe(true);
        for (const snap of evalResult.ticks) {
          expect(snap.attribution).toHaveLength(5);
          expect(snap.attributionDriftBps).toBe(0);
          const sum = snap.attribution.reduce((acc, f) => acc + f.deltaBps, 0);
          expect(sum).toBe(snap.rawDeltaBps);
          const expectedClamped = Math.max(
            500,
            Math.min(9500, snap.baselineWinProbBps + snap.rawDeltaBps)
          );
          expect(snap.winProbBps).toBe(expectedClamped);
        }
      }
    }
  });

  it("enforces exact recall round-trip clocks (32s top/bot sidelane, 26s mid vs 30s wave spawn)", () => {
    expect(RECALL_CHANNEL_SEC).toBe(8);
    expect(LANE_WALK_SEC_BY_LANE.top).toBe(24);
    expect(LANE_WALK_SEC_BY_LANE.bot).toBe(24);
    expect(LANE_WALK_SEC_BY_LANE.mid).toBe(18);
    expect(WAVE_SPAWN_INTERVAL_SEC).toBe(30);

    const topEval = evaluateScenario(getScenarioById("top-cheater-recall"), "optimal");
    expect(topEval.pivotalSnapshot.roundTripSec).toBe(32);
    expect(topEval.pivotalSnapshot.waveSpawnIntervalSec).toBe(30);

    const midEval = evaluateScenario(getScenarioById("mid-cannon-voidgrubs"), "optimal");
    expect(midEval.pivotalSnapshot.roundTripSec).toBe(26);
    expect(midEval.pivotalSnapshot.waveSpawnIntervalSec).toBe(30);
  });

  it("computes exact minion wave gold and XP values and 125g turret plate value", () => {
    expect(PLATE_GOLD).toBe(125);
    expect(MELEE_GOLD).toBe(21);
    expect(CASTER_GOLD).toBe(14);
    expect(CANNON_GOLD).toBe(60);

    const cannonWave = { melee: 3, caster: 3, cannon: 1 };
    expect(computeMinionWaveGoldValue(cannonWave)).toBe(3 * 21 + 3 * 14 + 60);
    expect(computeMinionWaveXpValue(cannonWave)).toBe(3 * 60 + 3 * 30 + 93);
  });

  it("classifies 4-caster freeze stability deterministically across pocket boundaries", () => {
    expect(classifyFreezeStability(26, 4)).toBe("locked");
    expect(classifyFreezeStability(26, 5)).toBe("locked");
    expect(classifyFreezeStability(26, 6)).toBe("locked");
    expect(classifyFreezeStability(26, 3)).toBe("breaking");
    expect(classifyFreezeStability(26, 7)).toBe("breaking");
    expect(classifyFreezeStability(26, 2)).toBe("unfrozen");
    expect(classifyFreezeStability(12, 4)).toBe("unfrozen"); // inside turret range
    expect(classifyFreezeStability(52, 4)).toBe("unfrozen"); // mid lane neutral
  });

  it("clamps and sanitizes out-of-range What-If parameters safely", () => {
    const sanitized = sanitizeWhatIf({
      crashTimingOffsetSec: 99,
      trimmedCasterCount: -4,
      jungleSyncDeltaSec: -50,
    });
    expect(sanitized.crashTimingOffsetSec).toBe(12);
    expect(sanitized.trimmedCasterCount).toBe(0);
    expect(sanitized.jungleSyncDeltaSec).toBe(-12);
  });
});

describe("waveTempoEngine — scenario counterfactual uplift & domain mechanics", () => {
  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "yields strictly positive win-prob, gold, XP, and CS counterfactual gains for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);

      expect(cmp.pivotalWinProbDeltaBps).toBeGreaterThan(150);
      expect(cmp.endWinProbDeltaBps).toBeGreaterThan(250);
      expect(cmp.pivotalGoldSwing).toBeGreaterThan(0);
      expect(cmp.endGoldSwing).toBeGreaterThan(200);
      expect(cmp.pivotalXpSwing).toBeGreaterThan(0);
      expect(cmp.endXpSwing).toBeGreaterThan(200);
      expect(cmp.csSwing).toBeGreaterThan(5);
      expect(cmp.peakWinProbDeltaBps).toBeGreaterThanOrEqual(cmp.pivotalWinProbDeltaBps);
    }
  );

  it("Scenario 1 (Top Cheater Recall): dodges 03:20 enemy gank and locks Blue bounce freeze", () => {
    const scenario = getScenarioById("top-cheater-recall");
    const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);

    expect(cmp.actual.pivotalSnapshot.gankVulnerabilityScore).toBeGreaterThanOrEqual(75);
    expect(cmp.optimal.pivotalSnapshot.gankVulnerabilityScore).toBeLessThanOrEqual(20);
    expect(cmp.optimal.endSnapshot.freezeStatus).toBe("locked");
    expect(cmp.optimal.endSnapshot.recallStatus).toBe("synced-return");
    expect(cmp.endGoldSwing).toBeGreaterThanOrEqual(600);
  });

  it("Scenario 2 (Bot Lv2 & 4-Caster Freeze): locks exact 4-caster freeze and captures 125g plate", () => {
    const scenario = getScenarioById("bot-lvl2-freeze");
    const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);

    expect(cmp.optimal.pivotalSnapshot.freezeStatus).toBe("locked");
    expect(cmp.optimal.pivotalSnapshot.casterMargin).toBe(4);
    expect(cmp.optimal.pivotalSnapshot.waveState).toBe("blue-freeze-lock");
    expect(cmp.optimal.endSnapshot.turretPlatesTakenBlue).toBe(1);
    expect(cmp.plateGoldSwing).toBe(125);
  });

  it("Scenario 3 (Mid Cannon Voidgrubs): preserves 06:00 river priority and flips 250g plate swing", () => {
    const scenario = getScenarioById("mid-cannon-voidgrubs");
    const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);

    expect(cmp.actual.pivotalSnapshot.objectivePriorityReady).toBe(false);
    expect(cmp.optimal.pivotalSnapshot.objectivePriorityReady).toBe(true);
    expect(cmp.actual.endSnapshot.turretPlatesLostBlue).toBe(1);
    expect(cmp.optimal.endSnapshot.turretPlatesTakenBlue).toBe(1);
    expect(cmp.plateGoldSwing).toBe(250);
  });

  it("Scenario 4 (Top Stacked 2.5-Wave Dive): stacks >= 12 minions, triggers dive-synced, and wins 250g plates + 300g kill", () => {
    const scenario = getScenarioById("top-stacked-dive");
    const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);

    expect(cmp.optimal.pivotalSnapshot.blueWaveSize).toBeGreaterThanOrEqual(12);
    expect(cmp.optimal.pivotalSnapshot.jungleThreat).toBe("dive-synced");
    expect(cmp.optimal.endSnapshot.turretPlatesTakenBlue).toBe(2);
    expect(cmp.plateGoldSwing).toBe(250);
    expect(cmp.optimal.endSnapshot.killGoldBlue).toBe(300);
    expect(cmp.endGoldSwing).toBeGreaterThanOrEqual(900);
  });
});

describe("waveTempoEngine — What-If slider monotonicity invariants", () => {
  it("monotonically improves waveCrashTempo bps & tempoMarginSec as crashTimingOffsetSec tightens from +12s to 0s", () => {
    const scenario = getScenarioById("mid-cannon-voidgrubs");
    const offsets = [12, 8, 4, 0];
    const crashBpsSeries = offsets.map((offset) => {
      const ev = evaluateScenario(scenario, "optimal", {
        ...DEFAULT_WHAT_IF,
        crashTimingOffsetSec: offset,
      });
      return ev.pivotalSnapshot.attribution.find((f) => f.key === "waveCrashTempo")!.deltaBps;
    });
    const marginSeries = offsets.map((offset) => {
      const ev = evaluateScenario(scenario, "optimal", {
        ...DEFAULT_WHAT_IF,
        crashTimingOffsetSec: offset,
      });
      return ev.pivotalSnapshot.tempoMarginSec;
    });

    for (let i = 1; i < crashBpsSeries.length; i += 1) {
      expect(crashBpsSeries[i]).toBeGreaterThan(crashBpsSeries[i - 1]);
      expect(marginSeries[i]).toBeGreaterThan(marginSeries[i - 1]);
    }
  });

  it("peaks freezeDiscipline bps at trimmedCasterCount = 4 relative to 0 (untrimmed) and 8 (over-stacked)", () => {
    const scenario = getScenarioById("bot-lvl2-freeze");
    const getFreezeBps = (casters: number) =>
      evaluateScenario(scenario, "optimal", {
        ...DEFAULT_WHAT_IF,
        trimmedCasterCount: casters,
      }).pivotalSnapshot.attribution.find((f) => f.key === "freezeDiscipline")!.deltaBps;

    const bps0 = getFreezeBps(0);
    const bps2 = getFreezeBps(2);
    const bps4 = getFreezeBps(4);
    const bps6 = getFreezeBps(6);
    const bps8 = getFreezeBps(8);

    expect(bps4).toBeGreaterThan(bps2);
    expect(bps2).toBeGreaterThan(bps0);
    expect(bps4).toBeGreaterThan(bps6);
    expect(bps6).toBeGreaterThan(bps8);
    expect(computeTrimDisciplineDeltaBps(4)).toBe(0);
  });

  it("monotonically improves jungleSyncSafety bps as jungleSyncDeltaSec tightens toward 0s from both +12s and -12s", () => {
    const scenario = getScenarioById("top-stacked-dive");
    const getJungleMetrics = (delta: number) => {
      const snap = evaluateScenario(scenario, "optimal", {
        ...DEFAULT_WHAT_IF,
        jungleSyncDeltaSec: delta,
      }).pivotalSnapshot;
      return {
        bps: snap.attribution.find((f) => f.key === "jungleSyncSafety")!.deltaBps,
        vuln: snap.gankVulnerabilityScore,
      };
    };

    const posSeries = [12, 8, 4, 0].map(getJungleMetrics);
    const negSeries = [-12, -8, -4, 0].map(getJungleMetrics);

    for (let i = 1; i < posSeries.length; i += 1) {
      expect(posSeries[i].bps).toBeGreaterThan(posSeries[i - 1].bps);
      expect(posSeries[i].vuln).toBeLessThanOrEqual(posSeries[i - 1].vuln);
      expect(negSeries[i].bps).toBeGreaterThan(negSeries[i - 1].bps);
      expect(negSeries[i].vuln).toBeLessThanOrEqual(negSeries[i - 1].vuln);
    }
  });

  it("maintains 0 bps conservation drift under extreme What-If slider permutations across all scenarios", () => {
    const extremePresets = [
      { crashTimingOffsetSec: 12, trimmedCasterCount: 0, jungleSyncDeltaSec: 12 },
      { crashTimingOffsetSec: -12, trimmedCasterCount: 8, jungleSyncDeltaSec: -12 },
      { crashTimingOffsetSec: 5, trimmedCasterCount: 3, jungleSyncDeltaSec: -7 },
    ];
    for (const scenario of LANING_SCENARIOS) {
      for (const preset of extremePresets) {
        const ev = evaluateScenario(scenario, "optimal", preset);
        expect(ev.conservationValid).toBe(true);
        expect(ev.pivotalSnapshot.attributionDriftBps).toBe(0);
        expect(ev.endSnapshot.attributionDriftBps).toBe(0);
      }
    }
  });

  it("reflects different replay digests when What-If controls change", () => {
    const scenario = getScenarioById("top-cheater-recall");
    const base = evaluateScenario(scenario, "optimal", DEFAULT_WHAT_IF);
    const perturbed = evaluateScenario(scenario, "optimal", {
      ...DEFAULT_WHAT_IF,
      crashTimingOffsetSec: 8,
    });
    expect(base.replayDigestHex).not.toBe(perturbed.replayDigestHex);
  });
});
