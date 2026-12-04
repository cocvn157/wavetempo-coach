import type {
  GridLolLaningFeed,
  GridValidationResult,
  LaneKeyframe,
  LaneRole,
  LaningScenarioData,
  MinionComposition,
} from "./types";

const VALID_LANES: LaneRole[] = ["top", "mid", "bot"];

export function fnv1a32(input: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validateMinions(
  value: unknown,
  path: string,
  errors: string[]
): value is MinionComposition {
  if (!isObject(value)) {
    errors.push(`${path} must be an object with melee, caster, and cannon counts`);
    return false;
  }
  for (const key of ["melee", "caster", "cannon"] as const) {
    const n = value[key];
    if (!isFiniteNumber(n) || n < 0 || n > 24) {
      errors.push(`${path}.${key} must be a finite number within [0, 24]`);
    }
  }
  return true;
}

function validateKeyframes(
  frames: unknown,
  path: string,
  errors: string[]
): frames is LaneKeyframe[] {
  if (!Array.isArray(frames) || frames.length < 2) {
    errors.push(`${path} must contain at least 2 keyframes`);
    return false;
  }
  let prevTick = -1;
  for (let i = 0; i < frames.length; i += 1) {
    const frame = frames[i];
    const fp = `${path}[${i}]`;
    if (!isObject(frame)) {
      errors.push(`${fp} must be an object`);
      continue;
    }
    if (!isFiniteNumber(frame.tick) || !Number.isInteger(frame.tick) || frame.tick < 0 || frame.tick > 60) {
      errors.push(`${fp}.tick must be an integer in [0, 60]`);
    } else if (frame.tick <= prevTick) {
      errors.push(`${fp}.tick must be strictly increasing`);
    } else {
      prevTick = frame.tick;
    }

    if (!isFiniteNumber(frame.wavePosX) || frame.wavePosX < 0 || frame.wavePosX > 100) {
      errors.push(`${fp}.wavePosX must be within [0, 100]`);
    }
    if (!isFiniteNumber(frame.blueChampX) || frame.blueChampX < -1 || frame.blueChampX > 100) {
      errors.push(`${fp}.blueChampX must be within [-1, 100]`);
    }
    if (!isFiniteNumber(frame.redChampX) || frame.redChampX < 0 || frame.redChampX > 100) {
      errors.push(`${fp}.redChampX must be within [0, 100]`);
    }
    validateMinions(frame.blueMinions, `${fp}.blueMinions`, errors);
    validateMinions(frame.redMinions, `${fp}.redMinions`, errors);

    if (
      !isFiniteNumber(frame.turretPlatesTakenBlue) ||
      frame.turretPlatesTakenBlue < 0 ||
      frame.turretPlatesTakenBlue > 5
    ) {
      errors.push(`${fp}.turretPlatesTakenBlue must be within [0, 5]`);
    }
    if (
      !isFiniteNumber(frame.turretPlatesLostBlue) ||
      frame.turretPlatesLostBlue < 0 ||
      frame.turretPlatesLostBlue > 5
    ) {
      errors.push(`${fp}.turretPlatesLostBlue must be within [0, 5]`);
    }
  }
  const first = frames[0];
  const last = frames[frames.length - 1];
  if (isObject(first) && first.tick !== 0) {
    errors.push(`${path}[0].tick must start at 0`);
  }
  if (isObject(last) && last.tick !== 60) {
    errors.push(`${path}[last].tick must end at 60`);
  }
  return errors.length === 0;
}

export function validateScenarioData(scenario: unknown): string[] {
  const errors: string[] = [];
  if (!isObject(scenario)) {
    return ["scenario must be a JSON object"];
  }
  if (typeof scenario.id !== "string" || scenario.id.trim().length === 0) {
    errors.push("scenario.id must be a non-empty string");
  }
  if (typeof scenario.title !== "string" || scenario.title.trim().length === 0) {
    errors.push("scenario.title must be a non-empty string");
  }
  if (!VALID_LANES.includes(scenario.lane as LaneRole)) {
    errors.push("scenario.lane must be one of top, mid, bot");
  }
  if (
    !isFiniteNumber(scenario.startClockSec) ||
    scenario.startClockSec < 90 ||
    scenario.startClockSec > 840
  ) {
    errors.push("scenario.startClockSec must be within [90, 840] (01:30–14:00)");
  }
  if (
    !isFiniteNumber(scenario.endClockSec) ||
    scenario.endClockSec < 90 ||
    scenario.endClockSec > 840
  ) {
    errors.push("scenario.endClockSec must be within [90, 840] (01:30–14:00)");
  }
  if (
    isFiniteNumber(scenario.startClockSec) &&
    isFiniteNumber(scenario.endClockSec) &&
    scenario.endClockSec <= scenario.startClockSec
  ) {
    errors.push("scenario.endClockSec must be greater than startClockSec");
  }
  if (
    !isFiniteNumber(scenario.pivotalTick) ||
    !Number.isInteger(scenario.pivotalTick) ||
    scenario.pivotalTick < 0 ||
    scenario.pivotalTick > 60
  ) {
    errors.push("scenario.pivotalTick must be an integer in [0, 60]");
  }
  if (
    !isFiniteNumber(scenario.baselineWinProbBps) ||
    scenario.baselineWinProbBps < 2000 ||
    scenario.baselineWinProbBps > 8000
  ) {
    errors.push("scenario.baselineWinProbBps must be within [2000, 8000]");
  }
  if (!isObject(scenario.recallWindow)) {
    errors.push("scenario.recallWindow is required");
  } else {
    const rw = scenario.recallWindow;
    if (!isFiniteNumber(rw.recallSec) || rw.recallSec <= 0) {
      errors.push("scenario.recallWindow.recallSec must be positive");
    }
    if (!isFiniteNumber(rw.walkSec) || rw.walkSec <= 0) {
      errors.push("scenario.recallWindow.walkSec must be positive");
    }
    if (!isFiniteNumber(rw.spawnIntervalSec) || rw.spawnIntervalSec <= 0) {
      errors.push("scenario.recallWindow.spawnIntervalSec must be positive");
    }
  }
  validateKeyframes(scenario.actualKeyframes, "scenario.actualKeyframes", errors);
  validateKeyframes(scenario.optimalKeyframes, "scenario.optimalKeyframes", errors);
  return errors;
}

export function parseGridLaningFeed(input: string | unknown): GridValidationResult {
  let parsed: unknown = input;
  if (typeof input === "string") {
    try {
      parsed = JSON.parse(input);
    } catch (err) {
      return {
        valid: false,
        errors: [`Invalid JSON syntax: ${err instanceof Error ? err.message : String(err)}`],
      };
    }
  }

  const errors: string[] = [];
  if (!isObject(parsed)) {
    return { valid: false, errors: ["Root GRID payload must be a JSON object"] };
  }

  if (parsed.schemaVersion !== "grid.lol.laning.v2") {
    errors.push('schemaVersion must be "grid.lol.laning.v2"');
  }
  if (parsed.title !== "League of Legends") {
    errors.push('title must be "League of Legends"');
  }
  if (typeof parsed.seriesId !== "string" || parsed.seriesId.trim().length === 0) {
    errors.push("seriesId must be a non-empty string");
  }
  if (!isFiniteNumber(parsed.gameNumber) || parsed.gameNumber < 1) {
    errors.push("gameNumber must be a positive number");
  }

  errors.push(...validateScenarioData(parsed.scenario));

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  const feed = parsed as unknown as GridLolLaningFeed;
  const canonical = JSON.stringify({
    schemaVersion: feed.schemaVersion,
    seriesId: feed.seriesId,
    gameNumber: feed.gameNumber,
    scenarioId: feed.scenario.id,
    startClockSec: feed.scenario.startClockSec,
    endClockSec: feed.scenario.endClockSec,
    actualCount: feed.scenario.actualKeyframes.length,
    optimalCount: feed.scenario.optimalKeyframes.length,
  });

  return {
    valid: true,
    errors: [],
    feed,
    digestHex: fnv1a32(canonical),
  };
}

export function formatClockMmSs(totalSec: number): string {
  const clamped = Math.max(0, Math.round(totalSec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function extractScenarioFromFeed(feed: GridLolLaningFeed): LaningScenarioData {
  return feed.scenario;
}
