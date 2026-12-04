import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AttributionPanel } from "./components/AttributionPanel";
import { LaneWaveCanvas } from "./components/LaneWaveCanvas";
import { LedgerAndGridPanel } from "./components/LedgerAndGridPanel";
import { WhatIfPanel } from "./components/WhatIfPanel";
import {
  buildCoachMarkdownDossier,
  buildVoiceBriefScript,
} from "./engine/exportBuilder";
import { formatClockMmSs } from "./engine/gridAdapter";
import { LANING_SCENARIOS, getScenarioById } from "./engine/matchData";
import type {
  CompareViewMode,
  LaningScenarioData,
  ScenarioId,
  WhatIfParams,
} from "./engine/types";
import {
  DEFAULT_WHAT_IF,
  TOTAL_TICKS,
  compareCounterfactual,
} from "./engine/waveTempoEngine";

function signed(val: number, suffix = ""): string {
  return `${val >= 0 ? "+" : ""}${val}${suffix}`;
}

export default function App() {
  const [scenarioId, setScenarioId] = useState<ScenarioId>("top-cheater-recall");
  const [customScenario, setCustomScenario] = useState<LaningScenarioData | null>(null);
  const [viewMode, setViewMode] = useState<CompareViewMode>("split");
  const [selectedTick, setSelectedTick] = useState<number>(
    getScenarioById("top-cheater-recall").pivotalTick
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [whatIf, setWhatIf] = useState<WhatIfParams>(DEFAULT_WHAT_IF);
  const [isSpeaking, setIsSpeaking] = useState<boolean>(false);

  const activeScenario = useMemo<LaningScenarioData>(() => {
    if (customScenario && customScenario.id === scenarioId) {
      return customScenario;
    }
    return getScenarioById(scenarioId);
  }, [customScenario, scenarioId]);

  // Precompute baseline scenario cards for tab metrics
  const scenarioPreviews = useMemo(() => {
    return LANING_SCENARIOS.map((sc) => {
      const cmp = compareCounterfactual(sc, DEFAULT_WHAT_IF);
      return {
        scenario: sc,
        endGoldSwing: cmp.endGoldSwing,
        endWinProbDeltaBps: cmp.endWinProbDeltaBps,
      };
    });
  }, []);

  const comparison = useMemo(
    () => compareCounterfactual(activeScenario, whatIf),
    [activeScenario, whatIf]
  );

  const clampedTick = Math.max(0, Math.min(TOTAL_TICKS, selectedTick));
  const actualSnap = comparison.actual.ticks[clampedTick];
  const optimalSnap = comparison.optimal.ticks[clampedTick];
  const activeSnap = viewMode === "actual" ? actualSnap : optimalSnap;

  const tickWinProbDeltaBps = optimalSnap.winProbBps - actualSnap.winProbBps;
  const tickGoldSwing = optimalSnap.netGoldSwing - actualSnap.netGoldSwing;
  const tickXpSwing = optimalSnap.xpDeltaBlue - actualSnap.xpDeltaBlue;
  const tickPlateSwing = optimalSnap.plateGoldNet - actualSnap.plateGoldNet;

  const handleSelectScenario = useCallback((id: ScenarioId) => {
    const next = getScenarioById(id);
    setScenarioId(id);
    setCustomScenario(null);
    setSelectedTick(next.pivotalTick);
    setWhatIf(DEFAULT_WHAT_IF);
    setIsPlaying(false);
  }, []);

  const handleImportCustomScenario = useCallback((imported: LaningScenarioData) => {
    setCustomScenario(imported);
    setScenarioId(imported.id);
    setSelectedTick(imported.pivotalTick);
    setIsPlaying(false);
  }, []);

  const handleCycleViewMode = useCallback(() => {
    setViewMode((prev) =>
      prev === "split" ? "actual" : prev === "actual" ? "optimal" : "split"
    );
  }, []);

  // Film-room playback ticker
  useEffect(() => {
    if (!isPlaying) return undefined;
    const interval = window.setInterval(() => {
      setSelectedTick((prev) => {
        if (prev >= TOTAL_TICKS) {
          setIsPlaying(false);
          return TOTAL_TICKS;
        }
        return prev + 1;
      });
    }, 140);
    return () => window.clearInterval(interval);
  }, [isPlaying]);

  // Film-room keyboard shortcuts (Space, Left/Right, C, 1-4)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (event.code === "Space") {
        event.preventDefault();
        setIsPlaying((prev) => {
          if (!prev && selectedTick >= TOTAL_TICKS) {
            setSelectedTick(0);
          }
          return !prev;
        });
      } else if (event.key === "ArrowLeft") {
        event.preventDefault();
        setIsPlaying(false);
        setSelectedTick((prev) => Math.max(0, prev - 1));
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        setIsPlaying(false);
        setSelectedTick((prev) => Math.min(TOTAL_TICKS, prev + 1));
      } else if (event.key.toLowerCase() === "c") {
        event.preventDefault();
        handleCycleViewMode();
      } else if (event.key >= "1" && event.key <= "4") {
        const idx = Number(event.key) - 1;
        if (LANING_SCENARIOS[idx]) {
          event.preventDefault();
          handleSelectScenario(LANING_SCENARIOS[idx].id);
        }
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleCycleViewMode, handleSelectScenario, selectedTick]);

  // Stop speech cleanly on unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleVoiceBrief = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) {
      setIsSpeaking(false);
      return;
    }
    if (isSpeaking) {
      window.speechSynthesis.cancel();
      setIsSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(
      buildVoiceBriefScript(comparison, clampedTick)
    );
    utterance.rate = 1.02;
    utterance.onend = () => setIsSpeaking(false);
    utterance.onerror = () => setIsSpeaking(false);
    setIsSpeaking(true);
    window.speechSynthesis.speak(utterance);
  };

  const handleQuickExportMarkdown = () => {
    const md = buildCoachMarkdownDossier(comparison, clampedTick);
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `wavetempo-dossier-${activeScenario.id}.md`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen bg-[#F6F5F1] text-[#0F172A]">
      {/* Quiet editorial header bar */}
      <header className="border-b border-[#E4E2DA] bg-[#FFFFFF]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {/* Simple flat geometric WaveTempo mark (zero glow, zero gradient) */}
            <div
              className="flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#BFDBFE] bg-[#EFF6FF]"
              aria-hidden="true"
            >
              <svg viewBox="0 0 24 24" className="h-4.5 w-4.5">
                <path
                  d="M3 16 L8 9 L13 14 L18 7 L21 11"
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <circle cx="8" cy="9" r="1.8" fill="#047857" />
                <circle cx="18" cy="7" r="1.8" fill="#B45309" />
              </svg>
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-[16px] font-semibold tracking-[-0.01em] text-[#0F172A]">
                  WaveTempo Coach
                </h1>
                <span className="font-mono text-[12px] text-[#64748B]">
                  GRID v2 · 01:30–14:00 laning physics
                </span>
              </div>
              <p className="text-[12px] text-[#64748B]">
                Early-game wave state, crash-to-recall clock, jungle clear sync &amp; turret-plate counterfactual film room
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleToggleVoiceBrief}
              className={`inline-flex items-center gap-1.5 rounded-[8px] border px-3 py-1.5 text-[13px] font-medium transition-colors ${
                isSpeaking
                  ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]"
                  : "border-[#E4E2DA] bg-[#FAF9F6] text-[#0F172A] hover:border-[#D3D0C5]"
              }`}
            >
              {isSpeaking ? (
                <VolumeX className="h-4 w-4" strokeWidth={1.5} />
              ) : (
                <Volume2 className="h-4 w-4 text-[#475569]" strokeWidth={1.5} />
              )}
              {isSpeaking ? "Stop brief" : "Voice brief"}
            </button>

            <button
              type="button"
              onClick={handleQuickExportMarkdown}
              className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#1D4ED8] px-3 py-1.5 text-[13px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#1E40AF]"
            >
              <Download className="h-4 w-4" strokeWidth={1.5} />
              Export dossier
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] space-y-3 px-4 py-3 sm:px-6">
        {/* Scenario selector strip (4 pro laning scenarios) */}
        <nav
          aria-label="Laning scenarios"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4"
        >
          {scenarioPreviews.map(({ scenario, endGoldSwing, endWinProbDeltaBps }, index) => {
            const isActive = scenario.id === scenarioId;
            return (
              <button
                key={scenario.id}
                type="button"
                onClick={() => handleSelectScenario(scenario.id)}
                className={`flex flex-col justify-between rounded-[12px] border p-3 text-left transition-colors ${
                  isActive
                    ? "border-[#1D4ED8] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(29,78,216,0.08)]"
                    : "border-[#E4E2DA] bg-[#FAF9F6] hover:border-[#D3D0C5] hover:bg-[#FFFFFF]"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    <span className="wt-keycap">{index + 1}</span>
                    <span className="font-mono text-[11px] font-medium text-[#475569] tabular-nums">
                      {scenario.lane} · {formatClockMmSs(scenario.startClockSec)}–
                      {formatClockMmSs(scenario.endClockSec)}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] font-medium text-[#047857] tabular-nums">
                    {signed(endWinProbDeltaBps, " bps")}
                  </span>
                </div>

                <div className="mt-2 text-[13px] font-medium text-[#0F172A]">
                  {scenario.shortTitle}
                </div>

                <div className="mt-1 flex items-center justify-between gap-2 text-[12px] text-[#64748B]">
                  <span className="truncate">{scenario.blueMatchup.split("(")[0].trim()} vs {scenario.redMatchup.split("(")[0].trim()}</span>
                  <span className="shrink-0 font-mono font-medium text-[#B45309] tabular-nums">
                    {signed(endGoldSwing, "g")}
                  </span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Match context strip + 4 clean numeric KPI figures */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-[12px] border border-[#E4E2DA] bg-[#FFFFFF] px-4 py-2.5">
            <div className="text-[12px] text-[#64748B]">Win probability at {activeSnap.clockLabel}</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono tabular-nums">
              <span className="whitespace-nowrap text-[21px] font-medium text-[#0F172A]">
                {activeSnap.winProbPct.toFixed(1)}%
              </span>
              <span
                className="whitespace-nowrap text-[12px] font-medium"
                style={{
                  color: tickWinProbDeltaBps >= 0 ? "#047857" : "#BE123C",
                }}
              >
                {signed(tickWinProbDeltaBps, " bps")} vs actual
              </span>
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E4E2DA] bg-[#FFFFFF] px-4 py-2.5">
            <div className="text-[12px] text-[#64748B]">Counterfactual gold swing</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono tabular-nums">
              <span className="whitespace-nowrap text-[21px] font-medium text-[#B45309]">
                {signed(tickGoldSwing, "g")}
              </span>
              <span className="whitespace-nowrap text-[12px] text-[#64748B]">
                {tickPlateSwing !== 0
                  ? `incl. ${signed(tickPlateSwing, "g")} plates`
                  : `end ${signed(comparison.endGoldSwing, "g")}`}
              </span>
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E4E2DA] bg-[#FFFFFF] px-4 py-2.5">
            <div className="text-[12px] text-[#64748B]">Counterfactual XP &amp; CS swing</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono tabular-nums">
              <span className="whitespace-nowrap text-[21px] font-medium text-[#1D4ED8]">
                {signed(tickXpSwing, " XP")}
              </span>
              <span className="whitespace-nowrap text-[12px] text-[#64748B]">
                {signed(optimalSnap.csDeltaBlue - actualSnap.csDeltaBlue)} CS vs actual
              </span>
            </div>
          </div>

          <div className="rounded-[12px] border border-[#E4E2DA] bg-[#FFFFFF] px-4 py-2.5">
            <div className="text-[12px] text-[#64748B]">Recall tempo margin</div>
            <div className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 font-mono tabular-nums">
              <span
                className="whitespace-nowrap text-[21px] font-medium"
                style={{
                  color: activeSnap.tempoMarginSec >= 0 ? "#047857" : "#BE123C",
                }}
              >
                {signed(activeSnap.tempoMarginSec, "s")}
              </span>
              <span className="whitespace-nowrap text-[12px] text-[#64748B]">
                {activeSnap.roundTripSec}s trip vs {activeSnap.waveSpawnIntervalSec}s wave
              </span>
            </div>
          </div>
        </div>

        {/* Asymmetric 2-column Film-Room Workspace */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.58fr_1fr]">
          {/* Left column: Hero Lane Wave Axis SVG + Scrubber + Coach Verdict */}
          <div className="space-y-4">
            <LaneWaveCanvas
              scenario={activeScenario}
              actualSnap={actualSnap}
              optimalSnap={optimalSnap}
              viewMode={viewMode}
            />

            {/* Film-room playback scrubber & mode toggle */}
            <section className="rounded-[14px] border border-[#E4E2DA] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Transport controls */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedTick((t) => Math.max(0, t - 1));
                    }}
                    aria-label="Step back one tick"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E4E2DA] bg-[#FAF9F6] text-[#475569] transition-colors hover:border-[#D3D0C5] hover:text-[#0F172A]"
                  >
                    <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (!isPlaying && clampedTick >= TOTAL_TICKS) {
                        setSelectedTick(0);
                      }
                      setIsPlaying((p) => !p);
                    }}
                    className="inline-flex h-8 items-center gap-1.5 rounded-[8px] bg-[#0F172A] px-3 text-[13px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#1E293B]"
                  >
                    {isPlaying ? (
                      <Pause className="h-3.5 w-3.5" strokeWidth={1.5} />
                    ) : (
                      <Play className="h-3.5 w-3.5" strokeWidth={1.5} />
                    )}
                    {isPlaying ? "Pause" : "Replay"}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setIsPlaying(false);
                      setSelectedTick((t) => Math.min(TOTAL_TICKS, t + 1));
                    }}
                    aria-label="Step forward one tick"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-[#E4E2DA] bg-[#FAF9F6] text-[#475569] transition-colors hover:border-[#D3D0C5] hover:text-[#0F172A]"
                  >
                    <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                  </button>

                  <span className="ml-2 font-mono text-[13px] font-medium text-[#0F172A] tabular-nums">
                    {activeSnap.clockLabel}
                  </span>
                  <span className="font-mono text-[12px] text-[#64748B] tabular-nums">
                    ({clampedTick}/{TOTAL_TICKS})
                  </span>
                </div>

                {/* Compare mode selector */}
                <div className="flex items-center gap-1 rounded-[8px] border border-[#E4E2DA] bg-[#FAF9F6] p-0.5">
                  {(
                    [
                      { id: "actual", label: "Actual play" },
                      { id: "optimal", label: "Coach optimal" },
                      { id: "split", label: "Split diff" },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setViewMode(item.id)}
                      className={`rounded-[6px] px-2.5 py-1 text-[12px] font-medium transition-colors ${
                        viewMode === item.id
                          ? "bg-[#FFFFFF] text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                          : "text-[#64748B] hover:text-[#0F172A]"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                  <span className="wt-keycap mx-1 hidden sm:inline-flex" title="Press C to switch mode">
                    C
                  </span>
                </div>
              </div>

              {/* Timeline range input */}
              <div className="mt-3">
                <input
                  type="range"
                  aria-label="Laning timeline clock scrubber"
                  min={0}
                  max={TOTAL_TICKS}
                  step={1}
                  value={clampedTick}
                  onChange={(e) => {
                    setIsPlaying(false);
                    setSelectedTick(Number(e.target.value));
                  }}
                  className="wt-slider"
                />
              </div>

              {/* Clickable phase bookmarks */}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeScenario.bookmarks.map((bm) => {
                    const isNear = Math.abs(clampedTick - bm.tick) <= 2;
                    return (
                      <button
                        key={`${bm.tick}-${bm.label}`}
                        type="button"
                        onClick={() => {
                          setIsPlaying(false);
                          setSelectedTick(bm.tick);
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-[7px] border px-2 py-1 text-[12px] transition-colors ${
                          isNear
                            ? "border-[#1D4ED8] bg-[#EFF6FF] text-[#1E3A8A]"
                            : "border-[#E4E2DA] bg-[#FAF9F6] text-[#475569] hover:border-[#D3D0C5] hover:text-[#0F172A]"
                        }`}
                      >
                        <span
                          className="h-1.5 w-1.5 rounded-full"
                          style={{
                            backgroundColor:
                              bm.severity === "warn"
                                ? "#BE123C"
                                : bm.severity === "optimal"
                                  ? "#047857"
                                  : "#1D4ED8",
                          }}
                        />
                        <span className="font-mono text-[11px] tabular-nums">
                          {bm.clockLabel}
                        </span>
                        <span>{bm.label}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="hidden items-center gap-1.5 text-[11px] text-[#64748B] xl:flex">
                  <span className="wt-keycap">Space</span>
                  <span>play</span>
                  <span className="wt-keycap">←</span>
                  <span className="wt-keycap">→</span>
                  <span>step</span>
                </div>
              </div>
            </section>

            {/* Concrete Actual vs Coach Optimal Verdict Sheet */}
            <section className="rounded-[14px] border border-[#E4E2DA] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-[15px] font-medium text-[#0F172A]">
                  Film-room coaching verdict
                </h2>
                <span className="font-mono text-[12px] text-[#64748B]">
                  {activeScenario.matchLabel} · {activeScenario.patch}
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div className="rounded-[10px] border border-[#FECDD3] bg-[#FFF1F2]/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#9F1239]">
                      Actual play breakdown
                    </span>
                    <span className="font-mono text-[12px] text-[#BE123C] tabular-nums">
                      {signed(comparison.actual.endSnapshot.netGoldSwing, "g")} ·{" "}
                      {signed(comparison.actual.endSnapshot.xpDeltaBlue, " XP")}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#475569]">
                    {activeScenario.actualSummary}
                  </p>
                </div>

                <div className="rounded-[10px] border border-[#A7F3D0] bg-[#ECFDF5]/60 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#065F46]">
                      Coach optimal wave tempo
                    </span>
                    <span className="font-mono text-[12px] text-[#047857] tabular-nums">
                      {signed(comparison.optimal.endSnapshot.netGoldSwing, "g")} ·{" "}
                      {signed(comparison.optimal.endSnapshot.xpDeltaBlue, " XP")}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#475569]">
                    {activeScenario.optimalSummary}
                  </p>
                </div>
              </div>

              <div className="mt-3 rounded-[8px] border border-[#E4E2DA] bg-[#FAF9F6] px-3 py-2.5 text-[13px] text-[#0F172A]">
                <span className="font-medium text-[#1D4ED8]">Key coaching rule: </span>
                <span className="text-[#334155]">{activeScenario.coachCallout}</span>
              </div>
            </section>
          </div>

          {/* Right column: 5-Factor Attribution Waterfall + What-If Sliders */}
          <div className="space-y-4">
            <AttributionPanel
              actualSnap={actualSnap}
              optimalSnap={optimalSnap}
              viewMode={viewMode}
            />

            <WhatIfPanel
              whatIf={whatIf}
              onChange={setWhatIf}
              onReset={() => setWhatIf(DEFAULT_WHAT_IF)}
            />

            {/* Matchup & Objective quick reference */}
            <section className="rounded-[14px] border border-[#E4E2DA] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
              <h2 className="text-[14px] font-medium text-[#0F172A]">
                Lane &amp; jungle telemetry context
              </h2>
              <dl className="mt-2.5 space-y-2 text-[13px]">
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[#64748B]">Blue side</dt>
                  <dd className="font-medium text-[#1D4ED8]">{activeScenario.blueMatchup}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[#64748B]">Red side</dt>
                  <dd className="font-medium text-[#BE123C]">{activeScenario.redMatchup}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[#64748B]">Allied jungler</dt>
                  <dd className="text-[#0F172A]">{activeScenario.alliedJungler}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <dt className="text-[#64748B]">Enemy jungler</dt>
                  <dd className="text-[#0F172A]">{activeScenario.enemyJungler}</dd>
                </div>
                <div className="flex items-baseline justify-between gap-2 border-t border-[#F1EFE8] pt-2">
                  <dt className="text-[#64748B]">End-of-window uplift</dt>
                  <dd className="font-mono text-[12px] font-medium text-[#047857] tabular-nums">
                    {signed(comparison.endWinProbDeltaBps, " bps")} ·{" "}
                    {signed(comparison.endGoldSwing, "g")} ·{" "}
                    {signed(comparison.endXpSwing, " XP")}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>

        {/* Bottom Tabbed Reference: Wave Economic Ledger & GRID v2 Inspector */}
        <LedgerAndGridPanel
          comparison={comparison}
          selectedTick={clampedTick}
          onSelectTick={(t) => {
            setIsPlaying(false);
            setSelectedTick(t);
          }}
          onImportCustomScenario={handleImportCustomScenario}
        />
      </main>
    </div>
  );
}
