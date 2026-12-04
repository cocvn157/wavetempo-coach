import { describe, expect, it } from "vitest";
import { LANING_SCENARIOS, getScenarioById } from "../engine/matchData";
import {
  BLUE_FREEZE_MAX,
  BLUE_FREEZE_MIN,
  DEFAULT_WHAT_IF,
  RED_TURRET_ZONE_MIN,
  classifyWaveState,
  compareCounterfactual,
  evaluateScenario,
} from "../engine/waveTempoEngine";

describe("scenarioPhysics — geometry, bookmarks & wave classification integrity", () => {
  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "keeps wavePosX, blueChampX, redChampX, and jungler coordinates strictly inside lane bounds for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      for (const mode of ["actual", "optimal"] as const) {
        const ev = evaluateScenario(scenario, mode, DEFAULT_WHAT_IF);
        for (const snap of ev.ticks) {
          expect(snap.wavePosX).toBeGreaterThanOrEqual(0);
          expect(snap.wavePosX).toBeLessThanOrEqual(100);
          expect(snap.blueChampX).toBeGreaterThanOrEqual(-1);
          expect(snap.blueChampX).toBeLessThanOrEqual(100);
          expect(snap.redChampX).toBeGreaterThanOrEqual(0);
          expect(snap.redChampX).toBeLessThanOrEqual(100);
          expect(snap.alliedJunglerPos.x).toBeGreaterThanOrEqual(0);
          expect(snap.alliedJunglerPos.x).toBeLessThanOrEqual(100);
          expect(snap.enemyJunglerPos.x).toBeGreaterThanOrEqual(0);
          expect(snap.enemyJunglerPos.x).toBeLessThanOrEqual(100);
        }
      }
    }
  );

  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "has strictly increasing, in-bounds timeline bookmarks for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      expect(scenario.bookmarks.length).toBeGreaterThanOrEqual(4);
      let prev = -1;
      for (const bm of scenario.bookmarks) {
        expect(bm.tick).toBeGreaterThan(prev);
        expect(bm.tick).toBeLessThanOrEqual(60);
        expect(bm.clockLabel).toMatch(/^\d{2}:\d{2}$/);
        expect(bm.label.trim().length).toBeGreaterThan(0);
        prev = bm.tick;
      }
    }
  );

  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "maintains non-negative minion counts matching blueWaveSize and redWaveSize across all ticks for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);
      for (const snap of [...cmp.actual.ticks, ...cmp.optimal.ticks]) {
        expect(snap.blueMinions.melee).toBeGreaterThanOrEqual(0);
        expect(snap.blueMinions.caster).toBeGreaterThanOrEqual(0);
        expect(snap.blueMinions.cannon).toBeGreaterThanOrEqual(0);
        expect(snap.blueWaveSize).toBe(
          snap.blueMinions.melee + snap.blueMinions.caster + snap.blueMinions.cannon
        );
        expect(snap.redWaveSize).toBe(
          snap.redMinions.melee + snap.redMinions.caster + snap.redMinions.cannon
        );
      }
    }
  );

  it("classifies blue-crash at x >= 82 and red-crash at x <= 18", () => {
    expect(classifyWaveState(RED_TURRET_ZONE_MIN, 8, 2, -2, "unfrozen").tag).toBe("blue-crash");
    expect(classifyWaveState(90, 10, 1, -4, "unfrozen").tag).toBe("blue-crash");
    expect(classifyWaveState(16, 2, 7, 3, "unfrozen").tag).toBe("red-crash");
    expect(classifyWaveState(18, 1, 6, 4, "unfrozen").tag).toBe("red-crash");
  });

  it("classifies blue-freeze-lock inside [18..36] when freezeStatus is locked", () => {
    expect(classifyWaveState(BLUE_FREEZE_MIN + 4, 2, 5, 4, "locked").tag).toBe(
      "blue-freeze-lock"
    );
    expect(classifyWaveState(BLUE_FREEZE_MAX - 2, 2, 6, 5, "locked").tag).toBe(
      "blue-freeze-lock"
    );
  });

  it("classifies red-freeze-lock, blue-slow-push, bouncing-to-blue, and neutral-clash accurately", () => {
    expect(classifyWaveState(74, 3, 7, 3, "unfrozen").tag).toBe("red-freeze-lock");
    expect(classifyWaveState(62, 10, 5, -3, "unfrozen").tag).toBe("blue-slow-push");
    expect(classifyWaveState(48, 3, 7, 2, "unfrozen").tag).toBe("bouncing-to-blue");
    expect(classifyWaveState(50, 6, 6, 0, "unfrozen").tag).toBe("neutral-clash");
  });

  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "keeps winProbBps strictly inside [500, 9500] and winProbPct aligned to winProbBps / 100 for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      const ev = evaluateScenario(scenario, "optimal", DEFAULT_WHAT_IF);
      for (const snap of ev.ticks) {
        expect(snap.winProbBps).toBeGreaterThanOrEqual(500);
        expect(snap.winProbBps).toBeLessThanOrEqual(9500);
        expect(snap.winProbPct).toBeCloseTo(snap.winProbBps / 100, 2);
      }
    }
  );

  it("gives strictly better tempoMarginSec on Optimal mode than Actual mode at pivotal tick across all scenarios", () => {
    for (const scenario of LANING_SCENARIOS) {
      const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);
      expect(cmp.optimal.pivotalSnapshot.tempoMarginSec).toBeGreaterThan(
        cmp.actual.pivotalSnapshot.tempoMarginSec
      );
    }
  });

  it("preserves strictly lower netGoldSwing when crashTimingOffsetSec degrades from 0s to +10s", () => {
    for (const scenario of LANING_SCENARIOS) {
      const clean = evaluateScenario(scenario, "optimal", DEFAULT_WHAT_IF);
      const late = evaluateScenario(scenario, "optimal", {
        ...DEFAULT_WHAT_IF,
        crashTimingOffsetSec: 10,
      });
      expect(clean.endSnapshot.netGoldSwing).toBeGreaterThan(late.endSnapshot.netGoldSwing);
      expect(clean.endSnapshot.winProbBps).toBeGreaterThan(late.endSnapshot.winProbBps);
    }
  });
});
