import { describe, expect, it } from "vitest";
import {
  extractScenarioFromFeed,
  fnv1a32,
  formatClockMmSs,
  parseGridLaningFeed,
  validateScenarioData,
} from "../engine/gridAdapter";
import { LANING_SCENARIOS, buildGridFeedForScenario, getScenarioById } from "../engine/matchData";

function cloneFeed(scenarioId: "top-cheater-recall" = "top-cheater-recall") {
  return JSON.parse(
    JSON.stringify(buildGridFeedForScenario(getScenarioById(scenarioId)))
  );
}

describe("gridAdapter — GRID v2 laning telemetry validation & parsing", () => {
  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "parses and validates built-in GRID v2 feed for %s with deterministic hex digest",
    (scenarioId) => {
      const feed = buildGridFeedForScenario(getScenarioById(scenarioId));
      const resObj = parseGridLaningFeed(feed);
      const resStr = parseGridLaningFeed(JSON.stringify(feed));

      expect(resObj.valid).toBe(true);
      expect(resObj.errors).toEqual([]);
      expect(resObj.digestHex).toMatch(/^[0-9a-f]{8}$/);
      expect(resStr.valid).toBe(true);
      expect(resStr.digestHex).toBe(resObj.digestHex);
      expect(extractScenarioFromFeed(resObj.feed!).id).toBe(scenarioId);
    }
  );

  it("rejects malformed JSON strings with descriptive error", () => {
    const res = parseGridLaningFeed("{ broken json ");
    expect(res.valid).toBe(false);
    expect(res.errors[0]).toContain("Invalid JSON syntax");
  });

  it("rejects non-object root payloads", () => {
    expect(parseGridLaningFeed([]).valid).toBe(false);
    expect(parseGridLaningFeed("null").valid).toBe(false);
    expect(parseGridLaningFeed(42).valid).toBe(false);
  });

  it("rejects invalid schemaVersion", () => {
    const bad = cloneFeed();
    bad.schemaVersion = "grid.lol.laning.v1";
    const res = parseGridLaningFeed(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("schemaVersion"))).toBe(true);
  });

  it("rejects non-League of Legends titles", () => {
    const bad = cloneFeed();
    bad.title = "VALORANT";
    const res = parseGridLaningFeed(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("title"))).toBe(true);
  });

  it("rejects empty seriesId and non-positive gameNumber", () => {
    const bad = cloneFeed();
    bad.seriesId = "   ";
    bad.gameNumber = 0;
    const res = parseGridLaningFeed(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("seriesId"))).toBe(true);
    expect(res.errors.some((e) => e.includes("gameNumber"))).toBe(true);
  });

  it("rejects invalid lane role", () => {
    const bad = cloneFeed();
    bad.scenario.lane = "jungle";
    const res = parseGridLaningFeed(bad);
    expect(res.valid).toBe(false);
    expect(res.errors.some((e) => e.includes("scenario.lane"))).toBe(true);
  });

  it("rejects clock ranges outside early-game window [90, 840] (01:30–14:00)", () => {
    const early = cloneFeed();
    early.scenario.startClockSec = 60;
    expect(parseGridLaningFeed(early).valid).toBe(false);

    const late = cloneFeed();
    late.scenario.endClockSec = 900;
    expect(parseGridLaningFeed(late).valid).toBe(false);

    const inverted = cloneFeed();
    inverted.scenario.startClockSec = 300;
    inverted.scenario.endClockSec = 250;
    expect(parseGridLaningFeed(inverted).valid).toBe(false);
  });

  it("rejects non-monotonic keyframe ticks or missing 0/60 endpoints", () => {
    const nonMono = cloneFeed();
    nonMono.scenario.actualKeyframes[2].tick = nonMono.scenario.actualKeyframes[1].tick;
    expect(parseGridLaningFeed(nonMono).valid).toBe(false);

    const badStart = cloneFeed();
    badStart.scenario.actualKeyframes[0].tick = 2;
    expect(parseGridLaningFeed(badStart).valid).toBe(false);

    const badEnd = cloneFeed();
    badEnd.scenario.optimalKeyframes[badEnd.scenario.optimalKeyframes.length - 1].tick = 55;
    expect(parseGridLaningFeed(badEnd).valid).toBe(false);
  });

  it("rejects out-of-bounds wavePosX, negative minions, or > 5 turret plates", () => {
    const badWave = cloneFeed();
    badWave.scenario.actualKeyframes[1].wavePosX = 104;
    expect(parseGridLaningFeed(badWave).valid).toBe(false);

    const badMinion = cloneFeed();
    badMinion.scenario.optimalKeyframes[1].blueMinions.caster = -2;
    expect(parseGridLaningFeed(badMinion).valid).toBe(false);

    const badPlate = cloneFeed();
    badPlate.scenario.optimalKeyframes[1].turretPlatesTakenBlue = 6;
    expect(parseGridLaningFeed(badPlate).valid).toBe(false);
  });

  it("rejects invalid recallWindow or baselineWinProbBps", () => {
    const badRecall = cloneFeed();
    badRecall.scenario.recallWindow.recallSec = 0;
    badRecall.scenario.baselineWinProbBps = 9999;
    const errors = validateScenarioData(badRecall.scenario);
    expect(errors.some((e) => e.includes("recallSec"))).toBe(true);
    expect(errors.some((e) => e.includes("baselineWinProbBps"))).toBe(true);
  });

  it("formats early-game clocks accurately in mm:ss", () => {
    expect(formatClockMmSs(90)).toBe("01:30");
    expect(formatClockMmSs(182)).toBe("03:02");
    expect(formatClockMmSs(360)).toBe("06:00");
    expect(formatClockMmSs(840)).toBe("14:00");
    expect(formatClockMmSs(-10)).toBe("00:00");
  });

  it("computes stable 8-character lowercase hex FNV-1a 32-bit digests", () => {
    const h1 = fnv1a32("wavetempo-deterministic-test");
    const h2 = fnv1a32("wavetempo-deterministic-test");
    const h3 = fnv1a32("wavetempo-deterministic-test-2");
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
    expect(h1).toMatch(/^[0-9a-f]{8}$/);
  });
});
