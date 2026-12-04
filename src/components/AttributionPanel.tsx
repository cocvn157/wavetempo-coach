import type { CompareViewMode, WaveTickSnapshot } from "../engine/types";

interface AttributionPanelProps {
  actualSnap: WaveTickSnapshot;
  optimalSnap: WaveTickSnapshot;
  viewMode: CompareViewMode;
}

function signedBps(val: number): string {
  return `${val >= 0 ? "+" : ""}${val} bps`;
}

export function AttributionPanel({
  actualSnap,
  optimalSnap,
  viewMode,
}: AttributionPanelProps) {
  const activeSnap = viewMode === "actual" ? actualSnap : optimalSnap;
  const maxAbs = Math.max(
    180,
    ...activeSnap.attribution.map((f) => Math.abs(f.deltaBps))
  );

  const deltaVsActualBps = optimalSnap.winProbBps - actualSnap.winProbBps;

  return (
    <section className="rounded-[14px] border border-[#E4E2DA] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      <div className="mb-3 flex items-baseline justify-between gap-2">
        <div>
          <h2 className="text-[15px] font-medium text-[#0F172A]">
            5-factor win-probability attribution
          </h2>
          <p className="mt-0.5 text-[12px] text-[#64748B]">
            {viewMode === "actual"
              ? `Actual play at ${activeSnap.clockLabel}`
              : `Coach optimal at ${activeSnap.clockLabel}`}{" "}
            · baseline {(activeSnap.baselineWinProbBps / 100).toFixed(1)}%
          </p>
        </div>

        <div className="text-right font-mono tabular-nums">
          <div className="text-[15px] font-medium text-[#0F172A]">
            {activeSnap.winProbPct.toFixed(2)}%
          </div>
          <div
            className="text-[12px]"
            style={{
              color: deltaVsActualBps >= 0 ? "#047857" : "#BE123C",
            }}
          >
            {signedBps(deltaVsActualBps)} vs actual
          </div>
        </div>
      </div>

      <div className="space-y-2.5">
        {activeSnap.attribution.map((factor, idx) => {
          const actualFactor = actualSnap.attribution[idx];
          const optimalFactor = optimalSnap.attribution[idx];
          const isPositive = factor.deltaBps >= 0;
          const barPct = Math.min(100, (Math.abs(factor.deltaBps) / maxAbs) * 100);
          const diffBetweenModes = optimalFactor.deltaBps - actualFactor.deltaBps;

          return (
            <div key={factor.key} className="space-y-1">
              <div className="flex items-baseline justify-between gap-2 text-[13px]">
                <span className="font-medium text-[#0F172A]">{factor.label}</span>
                <div className="flex items-baseline gap-2 font-mono text-[12px] tabular-nums">
                  {viewMode === "split" && (
                    <span className="text-[#64748B]">
                      ({signedBps(diffBetweenModes)} swing)
                    </span>
                  )}
                  <span
                    className="font-medium"
                    style={{
                      color: isPositive ? "#047857" : "#BE123C",
                    }}
                  >
                    {signedBps(factor.deltaBps)}
                  </span>
                </div>
              </div>

              {/* Mirrored center-zero attribution bar */}
              <div className="relative h-2 w-full overflow-hidden rounded-[4px] bg-[#F1EFE8]">
                <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#CBD5E1]" />
                {isPositive ? (
                  <div
                    className="absolute top-0 bottom-0 left-1/2 rounded-r-[4px] bg-[#047857] transition-[transform,opacity] duration-150"
                    style={{ width: `${barPct / 2}%` }}
                  />
                ) : (
                  <div
                    className="absolute top-0 bottom-0 right-1/2 rounded-l-[4px] bg-[#BE123C] transition-[transform,opacity] duration-150"
                    style={{ width: `${barPct / 2}%` }}
                  />
                )}
              </div>

              <div className="text-[12px] text-[#64748B]">{factor.detail}</div>
            </div>
          );
        })}
      </div>

      {/* Exact Conservation Audit Strip */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#ECEAE3] pt-2.5 font-mono text-[12px] tabular-nums">
        <span className="text-[#475569]">
          Sum = {signedBps(activeSnap.rawDeltaBps)}
        </span>
        <span className="rounded-[6px] border border-[#A7F3D0] bg-[#ECFDF5] px-2 py-0.5 text-[#047857]">
          {activeSnap.attributionDriftBps} bps drift
        </span>
      </div>
    </section>
  );
}
