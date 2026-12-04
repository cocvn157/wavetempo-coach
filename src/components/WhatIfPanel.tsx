import { RotateCcw } from "lucide-react";
import type { WhatIfParams } from "../engine/types";
import { DEFAULT_WHAT_IF } from "../engine/waveTempoEngine";

interface WhatIfPanelProps {
  whatIf: WhatIfParams;
  onChange: (next: WhatIfParams) => void;
  onReset: () => void;
}

export function WhatIfPanel({ whatIf, onChange, onReset }: WhatIfPanelProps) {
  const isModified =
    whatIf.crashTimingOffsetSec !== DEFAULT_WHAT_IF.crashTimingOffsetSec ||
    whatIf.trimmedCasterCount !== DEFAULT_WHAT_IF.trimmedCasterCount ||
    whatIf.jungleSyncDeltaSec !== DEFAULT_WHAT_IF.jungleSyncDeltaSec;

  const casterStatusText =
    whatIf.trimmedCasterCount >= 4 && whatIf.trimmedCasterCount <= 5
      ? "Optimal 4-caster freeze lock"
      : whatIf.trimmedCasterCount < 4
        ? "Too few casters · wave pushes out"
        : "Over-stacked · breaks into turret";

  return (
    <section className="rounded-[14px] border border-[#E4E2DA] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-medium text-[#0F172A]">
            What-if wave tempo controls
          </h2>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            Perturb crash clock, freeze trim, and jungle sync deterministically
          </p>
        </div>

        <button
          type="button"
          onClick={onReset}
          disabled={!isModified}
          className="inline-flex items-center gap-1.5 rounded-[8px] border border-[#E4E2DA] bg-[#FAF9F6] px-2.5 py-1.5 text-[12px] font-medium text-[#475569] transition-colors hover:border-[#D3D0C5] hover:text-[#0F172A] disabled:cursor-not-allowed disabled:opacity-45"
        >
          <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
          Reset
        </button>
      </div>

      <div className="space-y-4">
        {/* Slider 1: Crash Timing Offset */}
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label
              htmlFor="wt-slider-crash"
              className="text-[13px] font-medium text-[#0F172A]"
            >
              Crash timing offset
            </label>
            <span
              className="font-mono text-[12px] font-medium tabular-nums"
              style={{
                color:
                  whatIf.crashTimingOffsetSec === 0
                    ? "#047857"
                    : whatIf.crashTimingOffsetSec > 0
                      ? "#BE123C"
                      : "#B45309",
              }}
            >
              {whatIf.crashTimingOffsetSec > 0 ? "+" : ""}
              {whatIf.crashTimingOffsetSec}s{" "}
              {whatIf.crashTimingOffsetSec === 0
                ? "(synced)"
                : whatIf.crashTimingOffsetSec > 0
                  ? "(late stay)"
                  : "(rushed)"}
            </span>
          </div>
          <input
            id="wt-slider-crash"
            type="range"
            min={-12}
            max={12}
            step={1}
            value={whatIf.crashTimingOffsetSec}
            onChange={(e) =>
              onChange({
                ...whatIf,
                crashTimingOffsetSec: Number(e.target.value),
              })
            }
            className="wt-slider"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-[#64748B] tabular-nums">
            <span>-12s early</span>
            <span>0s optimal</span>
            <span>+12s late overstay</span>
          </div>
        </div>

        {/* Slider 2: Trimmed Caster Count */}
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label
              htmlFor="wt-slider-casters"
              className="text-[13px] font-medium text-[#0F172A]"
            >
              Trimmed caster count
            </label>
            <span
              className="font-mono text-[12px] font-medium tabular-nums"
              style={{
                color:
                  whatIf.trimmedCasterCount >= 4 && whatIf.trimmedCasterCount <= 5
                    ? "#047857"
                    : "#B45309",
              }}
            >
              {whatIf.trimmedCasterCount} casters
            </span>
          </div>
          <input
            id="wt-slider-casters"
            type="range"
            min={0}
            max={8}
            step={1}
            value={whatIf.trimmedCasterCount}
            onChange={(e) =>
              onChange({
                ...whatIf,
                trimmedCasterCount: Number(e.target.value),
              })
            }
            className="wt-slider"
          />
          <div className="mt-1 flex items-center justify-between text-[11px] text-[#64748B]">
            <span className="font-mono tabular-nums">0 (shove)</span>
            <span className="text-[#475569]">{casterStatusText}</span>
            <span className="font-mono tabular-nums">8 (break)</span>
          </div>
        </div>

        {/* Slider 3: Jungle Sync Delta */}
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-2">
            <label
              htmlFor="wt-slider-jungle"
              className="text-[13px] font-medium text-[#0F172A]"
            >
              Jungle sync delta
            </label>
            <span
              className="font-mono text-[12px] font-medium tabular-nums"
              style={{
                color: whatIf.jungleSyncDeltaSec === 0 ? "#047857" : "#BE123C",
              }}
            >
              {whatIf.jungleSyncDeltaSec > 0 ? "+" : ""}
              {whatIf.jungleSyncDeltaSec}s{" "}
              {whatIf.jungleSyncDeltaSec === 0 ? "(aligned)" : "(desync)"}
            </span>
          </div>
          <input
            id="wt-slider-jungle"
            type="range"
            min={-12}
            max={12}
            step={1}
            value={whatIf.jungleSyncDeltaSec}
            onChange={(e) =>
              onChange({
                ...whatIf,
                jungleSyncDeltaSec: Number(e.target.value),
              })
            }
            className="wt-slider"
          />
          <div className="mt-1 flex justify-between font-mono text-[11px] text-[#64748B] tabular-nums">
            <span>-12s early</span>
            <span>0s synced</span>
            <span>+12s late</span>
          </div>
        </div>
      </div>
    </section>
  );
}
