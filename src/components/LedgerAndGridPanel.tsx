import { useState } from "react";
import { Check, Copy, Download, FileCode2, Table2, Upload } from "lucide-react";
import { buildCoachMarkdownDossier, buildGridJsonDossier } from "../engine/exportBuilder";
import { parseGridLaningFeed } from "../engine/gridAdapter";
import { buildGridFeedForScenario } from "../engine/matchData";
import type { CounterfactualComparison, LaningScenarioData } from "../engine/types";

interface LedgerAndGridPanelProps {
  comparison: CounterfactualComparison;
  selectedTick: number;
  onSelectTick: (tick: number) => void;
  onImportCustomScenario: (scenario: LaningScenarioData) => void;
}

const LEDGER_TICKS = [0, 12, 24, 36, 48, 60];

function signed(val: number, suffix = ""): string {
  return `${val >= 0 ? "+" : ""}${val}${suffix}`;
}

function triggerDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function LedgerAndGridPanel({
  comparison,
  selectedTick,
  onSelectTick,
  onImportCustomScenario,
}: LedgerAndGridPanelProps) {
  const [activeTab, setActiveTab] = useState<"ledger" | "grid">("ledger");
  const [copiedDigest, setCopiedDigest] = useState(false);
  const [jsonDraft, setJsonDraft] = useState("");
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const { scenario } = comparison.optimal;
  const gridFeed = buildGridFeedForScenario(scenario);
  const gridFeedFormatted = JSON.stringify(gridFeed, null, 2);

  const handleCopyDigest = async () => {
    try {
      await navigator.clipboard.writeText(comparison.replayDigestHex);
      setCopiedDigest(true);
      window.setTimeout(() => setCopiedDigest(false), 1800);
    } catch {
      setCopiedDigest(false);
    }
  };

  const handleDownloadMarkdown = () => {
    const md = buildCoachMarkdownDossier(comparison, selectedTick);
    triggerDownload(
      `wavetempo-dossier-${scenario.id}.md`,
      md,
      "text/markdown;charset=utf-8"
    );
  };

  const handleDownloadGridJson = () => {
    const json = JSON.stringify(
      buildGridJsonDossier(comparison, selectedTick),
      null,
      2
    );
    triggerDownload(
      `wavetempo-grid-dossier-${scenario.id}.json`,
      json,
      "application/json;charset=utf-8"
    );
  };

  const handleLoadTemplateIntoEditor = () => {
    setJsonDraft(gridFeedFormatted);
    setImportErrors([]);
    setImportSuccess(null);
  };

  const handleValidateAndApply = () => {
    const raw = jsonDraft.trim() || gridFeedFormatted;
    const result = parseGridLaningFeed(raw);
    if (!result.valid || !result.feed) {
      setImportErrors(result.errors);
      setImportSuccess(null);
      return;
    }
    setImportErrors([]);
    setImportSuccess(
      `Validated ${result.feed.schemaVersion} · digest ${result.digestHex}`
    );
    onImportCustomScenario(result.feed.scenario);
  };

  return (
    <section className="rounded-[14px] border border-[#E4E2DA] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Header tabs + export toolbar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-[#ECEAE3] pb-3">
        <div className="flex items-center gap-1 rounded-[8px] border border-[#E4E2DA] bg-[#FAF9F6] p-1">
          <button
            type="button"
            onClick={() => setActiveTab("ledger")}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
              activeTab === "ledger"
                ? "bg-[#FFFFFF] text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <Table2 className="h-4 w-4" strokeWidth={1.5} />
            Wave &amp; economic ledger
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("grid")}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1.5 text-[13px] font-medium transition-colors ${
              activeTab === "grid"
                ? "bg-[#FFFFFF] text-[#0F172A] shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                : "text-[#64748B] hover:text-[#0F172A]"
            }`}
          >
            <FileCode2 className="h-4 w-4" strokeWidth={1.5} />
            GRID v2 telemetry &amp; import
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleCopyDigest}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E4E2DA] bg-[#FAF9F6] px-2.5 py-1.5 font-mono text-[12px] text-[#475569] transition-colors hover:border-[#D3D0C5] hover:text-[#0F172A]"
          >
            {copiedDigest ? (
              <Check className="h-3.5 w-3.5 text-[#047857]" strokeWidth={1.5} />
            ) : (
              <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
            )}
            Digest {comparison.replayDigestHex}
          </button>

          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E4E2DA] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-medium text-[#0F172A] transition-colors hover:bg-[#FAF9F6]"
          >
            <Download className="h-3.5 w-3.5 text-[#475569]" strokeWidth={1.5} />
            Markdown brief
          </button>

          <button
            type="button"
            onClick={handleDownloadGridJson}
            className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E4E2DA] bg-[#FFFFFF] px-3 py-1.5 text-[12px] font-medium text-[#0F172A] transition-colors hover:bg-[#FAF9F6]"
          >
            <Download className="h-3.5 w-3.5 text-[#475569]" strokeWidth={1.5} />
            GRID JSON
          </button>
        </div>
      </div>

      {activeTab === "ledger" ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] border-collapse text-left text-[13px]">
            <thead>
              <tr className="border-b border-[#E4E2DA] text-[12px] font-medium text-[#64748B]">
                <th className="py-2 pr-3 font-medium">Clock</th>
                <th className="px-3 py-2 font-medium">Actual wave state</th>
                <th className="px-3 py-2 font-medium">Coach optimal state</th>
                <th className="px-3 py-2 text-right font-medium">Tempo margin</th>
                <th className="px-3 py-2 text-right font-medium">Gold swing</th>
                <th className="px-3 py-2 text-right font-medium">XP swing</th>
                <th className="py-2 pl-3 text-right font-medium">Win-prob delta</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1EFE8]">
              {LEDGER_TICKS.map((tick) => {
                const act = comparison.actual.ticks[tick];
                const opt = comparison.optimal.ticks[tick];
                const isSelected = Math.abs(selectedTick - tick) <= 5;
                const goldSwing = opt.netGoldSwing - act.netGoldSwing;
                const xpSwing = opt.xpDeltaBlue - act.xpDeltaBlue;
                const bpsSwing = opt.winProbBps - act.winProbBps;

                return (
                  <tr
                    key={tick}
                    onClick={() => onSelectTick(tick)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? "bg-[#EFF6FF]/60"
                        : "hover:bg-[#FAF9F6]"
                    }`}
                  >
                    <td className="py-2.5 pr-3 font-mono text-[12px] font-medium text-[#0F172A] tabular-nums">
                      {opt.clockLabel}
                    </td>
                    <td className="px-3 py-2.5 text-[#475569]">
                      <span className="font-mono text-[12px] text-[#BE123C] tabular-nums">
                        x={act.wavePosX}
                      </span>{" "}
                      · {act.waveStateLabel}
                    </td>
                    <td className="px-3 py-2.5 text-[#0F172A]">
                      <span className="font-mono text-[12px] text-[#047857] tabular-nums">
                        x={opt.wavePosX}
                      </span>{" "}
                      · {opt.waveStateLabel}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[12px] tabular-nums">
                      <span className="text-[#BE123C]">{signed(act.tempoMarginSec, "s")}</span>
                      <span className="mx-1 text-[#94A3B8]">/</span>
                      <span className="font-medium text-[#047857]">
                        {signed(opt.tempoMarginSec, "s")}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[12px] font-medium text-[#B45309] tabular-nums">
                      {signed(goldSwing, "g")}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-[12px] text-[#1D4ED8] tabular-nums">
                      {signed(xpSwing, " XP")}
                    </td>
                    <td
                      className="py-2.5 pl-3 text-right font-mono text-[12px] font-medium tabular-nums"
                      style={{ color: bpsSwing >= 0 ? "#047857" : "#BE123C" }}
                    >
                      {signed(bpsSwing, " bps")}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[13px] font-medium text-[#0F172A]">
                Active GRID telemetry payload (grid.lol.laning.v2)
              </span>
              <span className="font-mono text-[11px] text-[#64748B]">
                {gridFeed.seriesId}
              </span>
            </div>
            <pre className="max-h-56 overflow-auto rounded-[10px] border border-[#E4E2DA] bg-[#FAF9F6] p-3 font-mono text-[11px] leading-relaxed text-[#334155]">
              {gridFeedFormatted}
            </pre>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[13px] font-medium text-[#0F172A]">
                Validate &amp; replay custom GRID JSON
              </span>
              <button
                type="button"
                onClick={handleLoadTemplateIntoEditor}
                className="text-[12px] font-medium text-[#1D4ED8] hover:underline"
              >
                Load active feed
              </button>
            </div>
            <textarea
              value={jsonDraft}
              onChange={(e) => setJsonDraft(e.target.value)}
              placeholder="Paste a grid.lol.laning.v2 JSON payload or click Load active feed to edit and replay"
              className="h-44 w-full resize-none rounded-[10px] border border-[#E4E2DA] bg-[#FFFFFF] p-3 font-mono text-[11px] text-[#0F172A] focus:border-[#1D4ED8] focus:outline-none"
            />
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                onClick={handleValidateAndApply}
                className="inline-flex items-center gap-1.5 rounded-[8px] bg-[#0F172A] px-3 py-1.5 text-[12px] font-medium text-[#FFFFFF] transition-colors hover:bg-[#1E293B]"
              >
                <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
                Validate &amp; simulate feed
              </button>
              {importSuccess && (
                <span className="font-mono text-[12px] text-[#047857]">
                  {importSuccess}
                </span>
              )}
            </div>
            {importErrors.length > 0 && (
              <ul className="space-y-1 rounded-[8px] border border-[#FECDD3] bg-[#FFF1F2] p-2.5 text-[12px] text-[#9F1239]">
                {importErrors.slice(0, 4).map((err) => (
                  <li key={err}>{err}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
