import { describe, expect, it } from "vitest";
import {
  buildCoachMarkdownDossier,
  buildGridJsonDossier,
  buildVoiceBriefScript,
} from "../engine/exportBuilder";
import { LANING_SCENARIOS, getScenarioById } from "../engine/matchData";
import { DEFAULT_WHAT_IF, compareCounterfactual } from "../engine/waveTempoEngine";

describe("exportBuilder — Coach Markdown, GRID JSON & Voice Brief exports", () => {
  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "builds valid wavetempo.dossier.v1 JSON linked to grid.lol.laning.v2 for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);
      const dossier = buildGridJsonDossier(cmp, scenario.pivotalTick);

      expect(dossier.schemaVersion).toBe("wavetempo.dossier.v1");
      expect(dossier.gridSchemaVersion).toBe("grid.lol.laning.v2");
      expect(dossier.scenarioId).toBe(scenarioId);
      expect(dossier.conservationValid).toBe(true);
      expect(dossier.attributionDriftBps).toBe(0);
      expect(dossier.replayDigestHex).toBe(cmp.replayDigestHex);
      expect(dossier.selectedTick).toBe(scenario.pivotalTick);
      expect(dossier.counterfactualSummary.endWinProbDeltaBps).toBeGreaterThan(0);
      expect(dossier.counterfactualSummary.endGoldSwing).toBeGreaterThan(0);
      expect(dossier.counterfactualSummary.endXpSwing).toBeGreaterThan(0);
    }
  );

  it("clamps out-of-range tick indices cleanly when generating JSON dossiers", () => {
    const scenario = getScenarioById("top-cheater-recall");
    const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);
    expect(buildGridJsonDossier(cmp, -15).selectedTick).toBe(0);
    expect(buildGridJsonDossier(cmp, 120).selectedTick).toBe(60);
  });

  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "builds structured Markdown coach dossier with 5-factor table and 0 bps drift for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);
      const md = buildCoachMarkdownDossier(cmp, scenario.pivotalTick);

      expect(md).toContain(`# WaveTempo Coach Dossier — ${scenario.title}`);
      expect(md).toContain(scenario.blueMatchup);
      expect(md).toContain(scenario.redMatchup);
      expect(md).toContain("VALID (0 bps drift)");
      expect(md).toContain("Crash-to-recall tempo");
      expect(md).toContain("4-caster freeze discipline");
      expect(md).toContain("Jungle clear sync");
      expect(md).toContain("Plates & objective priority");
      expect(md).toContain("Net CS, XP & item spike");
      expect(md).toContain(cmp.replayDigestHex);
    }
  );

  it.each(LANING_SCENARIOS.map((s) => s.id))(
    "generates clean Web Speech coach brief script without markdown or emojis for %s",
    (scenarioId) => {
      const scenario = getScenarioById(scenarioId);
      const cmp = compareCounterfactual(scenario, DEFAULT_WHAT_IF);
      const script = buildVoiceBriefScript(cmp, scenario.pivotalTick);

      expect(script).toContain(scenario.title);
      expect(script).toContain("basis points of win probability");
      expect(script).toContain("round-trip");
      expect(script).not.toContain("#");
      expect(script).not.toContain("**");
      expect(script.length).toBeGreaterThan(100);
    }
  );

  it("produces bit-identical JSON and Markdown output across repeated invocations", () => {
    const scenario = getScenarioById("top-stacked-dive");
    const cmp = compareCounterfactual(scenario, {
      crashTimingOffsetSec: 2,
      trimmedCasterCount: 4,
      jungleSyncDeltaSec: -2,
    });
    expect(JSON.stringify(buildGridJsonDossier(cmp, 32))).toBe(
      JSON.stringify(buildGridJsonDossier(cmp, 32))
    );
    expect(buildCoachMarkdownDossier(cmp, 32)).toBe(
      buildCoachMarkdownDossier(cmp, 32)
    );
  });
});
