import type {
  CompareViewMode,
  LaningScenarioData,
  MinionComposition,
  WaveTickSnapshot,
} from "../engine/types";
import {
  BLUE_FREEZE_MAX,
  BLUE_FREEZE_MIN,
  BLUE_TURRET_X,
  BLUE_TURRET_ZONE_MAX,
  RED_FREEZE_MAX,
  RED_FREEZE_MIN,
  RED_TURRET_X,
  RED_TURRET_ZONE_MIN,
} from "../engine/waveTempoEngine";

interface LaneWaveCanvasProps {
  scenario: LaningScenarioData;
  actualSnap: WaveTickSnapshot;
  optimalSnap: WaveTickSnapshot;
  viewMode: CompareViewMode;
}

const LANE_LEFT = 74;
const LANE_WIDTH = 772;

function mapX(lanePos: number): number {
  const clamped = Math.max(0, Math.min(100, lanePos));
  return Number((LANE_LEFT + (clamped / 100) * LANE_WIDTH).toFixed(1));
}

function shortChampName(fullLabel: string): string {
  const first = fullLabel.split("(")[0].trim();
  return first.length > 14 ? first.slice(0, 14) : first;
}

function renderMinionGroup(
  minions: MinionComposition,
  anchorX: number,
  side: "blue" | "red"
) {
  const dir = side === "blue" ? -1 : 1;
  const fillPrimary = side === "blue" ? "#1D4ED8" : "#BE123C";
  const fillCaster = side === "blue" ? "#3B82F6" : "#E11D48";
  const nodes: React.ReactElement[] = [];

  // Melee rank (diamonds closest to wave clash line)
  const meleeCount = Math.min(minions.melee, 6);
  for (let i = 0; i < meleeCount; i += 1) {
    const col = Math.floor(i / 3);
    const row = i % 3;
    const cx = anchorX + dir * (16 + col * 14);
    const cy = 176 + (row - 1) * 16;
    nodes.push(
      <polygon
        key={`${side}-m-${i}`}
        points={`${cx},${cy - 5.5} ${cx + 5.5},${cy} ${cx},${cy + 5.5} ${cx - 5.5},${cy}`}
        fill={fillPrimary}
        stroke="#FFFFFF"
        strokeWidth="1.2"
      />
    );
  }

  // Cannon minion (larger amber-ringed hexagon between melee and caster ranks)
  if (minions.cannon > 0) {
    const cx = anchorX + dir * 42;
    const cy = 176;
    nodes.push(
      <polygon
        key={`${side}-cn`}
        points={`${cx - 8},${cy} ${cx - 4},${cy - 7} ${cx + 4},${cy - 7} ${cx + 8},${cy} ${cx + 4},${cy + 7} ${cx - 4},${cy + 7}`}
        fill={fillPrimary}
        stroke="#B45309"
        strokeWidth="2"
      />
    );
  }

  // Caster rank (circles behind melee/cannon)
  const casterCount = Math.min(minions.caster, 8);
  for (let i = 0; i < casterCount; i += 1) {
    const col = Math.floor(i / 4);
    const row = i % 4;
    const cx = anchorX + dir * (58 + col * 13);
    const cy = 160 + row * 11;
    nodes.push(
      <circle
        key={`${side}-c-${i}`}
        cx={cx}
        cy={cy}
        r={4.2}
        fill={fillCaster}
        stroke="#FFFFFF"
        strokeWidth="1.1"
      />
    );
  }

  return nodes;
}

export function LaneWaveCanvas({
  scenario,
  actualSnap,
  optimalSnap,
  viewMode,
}: LaneWaveCanvasProps) {
  const primary = viewMode === "actual" ? actualSnap : optimalSnap;
  const ghost = viewMode === "actual" ? optimalSnap : actualSnap;
  const showGhost = viewMode === "split" || Math.abs(actualSnap.wavePosX - optimalSnap.wavePosX) >= 4;

  const waveX = mapX(primary.wavePosX);
  const ghostWaveX = mapX(ghost.wavePosX);
  const blueChampSvgX = primary.blueChampX < 0 ? 44 : mapX(primary.blueChampX);
  const redChampSvgX = mapX(primary.redChampX);

  const alliedJx = mapX(primary.alliedJunglerPos.x);
  const enemyJx = mapX(primary.enemyJunglerPos.x);
  const alliedJy = 50;
  const enemyJy = Math.abs(alliedJx - enemyJx) < 220 ? 78 : 50;

  const isFreezeLocked = primary.freezeStatus === "locked";
  const isRedFreezeDanger = primary.waveState === "red-freeze-lock";

  // Recall round-trip visual bar scaling (0..46s spans 430px)
  const rulerLeft = 228;
  const rulerMaxSec = 46;
  const rulerWidth = 440;
  const pxPerSec = rulerWidth / rulerMaxSec;
  const recallW = primary.recallChannelSec * pxPerSec;
  const walkW = primary.laneWalkSec * pxPerSec;
  const spawnW = primary.waveSpawnIntervalSec * pxPerSec;
  const totalBudgetSec = Math.max(
    10,
    Math.min(rulerMaxSec, primary.roundTripSec + primary.tempoMarginSec)
  );
  const budgetW = totalBudgetSec * pxPerSec;

  const tempoMarginPositive = primary.tempoMarginSec >= 0;

  return (
    <div className="rounded-[14px] border border-[#E4E2DA] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
      {/* Canvas header bar */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-full"
            style={{
              backgroundColor: viewMode === "actual" ? "#BE123C" : "#047857",
            }}
          />
          <h2 className="text-[15px] font-medium text-[#0F172A]">
            Lane wave axis &amp; jungle clear synchronization
          </h2>
          <span className="rounded-[6px] border border-[#E4E2DA] bg-[#FAF9F6] px-2 py-0.5 font-mono text-[12px] text-[#475569] tabular-nums">
            {primary.clockLabel} · {scenario.lane} lane
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[12px] text-[#475569]">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rotate-45 bg-[#1D4ED8]" />
            Melee
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#3B82F6]" />
            Caster
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-[2px] border border-[#B45309] bg-[#1D4ED8]" />
            Cannon
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-[#047857]" />
            4-caster freeze
          </span>
        </div>
      </div>

      {/* Main precision SVG schematic */}
      <div className="w-full overflow-hidden rounded-[10px] border border-[#ECEAE3] bg-[#FCFBF8]">
        <svg
          viewBox="0 0 920 356"
          className="block h-auto w-full select-none"
          role="img"
          aria-label={`Lane wave physics diagram at ${primary.clockLabel} showing wave at axis ${primary.wavePosX}, ${primary.waveStateLabel}`}
        >
          <defs>
            <marker
              id="wt-arrow-emerald"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#047857" />
            </marker>
            <marker
              id="wt-arrow-gold"
              viewBox="0 0 10 10"
              refX="8"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto-start-reverse"
            >
              <path d="M 0 1 L 10 5 L 0 9 z" fill="#B45309" />
            </marker>
          </defs>

          {/* === BAND 1: RIVER & JUNGLE SYNC RAIL === */}
          <rect
            x="24"
            y="14"
            width="872"
            height="84"
            rx="9"
            fill="#F6F5F1"
            stroke="#E4E2DA"
            strokeWidth="1"
          />
          <text
            x="38"
            y="32"
            fill="#475569"
            fontSize="11.5"
            fontWeight="500"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            Jungle clear &amp; river sync · {scenario.objectiveFocus}
          </text>
          <text
            x="882"
            y="32"
            textAnchor="end"
            fill={
              primary.jungleThreat === "gank-window"
                ? "#BE123C"
                : primary.jungleThreat === "dive-synced"
                  ? "#047857"
                  : "#64748B"
            }
            fontSize="11.5"
            fontWeight="500"
            fontFamily="IBM Plex Mono, monospace"
          >
            {primary.jungleThreat === "gank-window"
              ? `Gank alert · exposure ${primary.gankVulnerabilityScore}/100`
              : primary.jungleThreat === "dive-synced"
                ? "Dive synced · 0s delta"
                : `Exposure ${primary.gankVulnerabilityScore}/100`}
          </text>

          {/* Enemy gank vector line into lane corridor when threat is active */}
          {primary.enemyGankEtaSec >= -2 && primary.enemyGankEtaSec <= 18 && (
            <line
              x1={enemyJx}
              y1={enemyJy + 12}
              x2={enemyJx}
              y2={132}
              stroke="#BE123C"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              opacity={primary.enemyGankEtaSec <= 5 ? 0.85 : 0.45}
            />
          )}

          {/* Allied dive/cover vector line when synced */}
          {primary.alliedSyncEtaSec <= 10 && (
            <line
              x1={alliedJx}
              y1={alliedJy + 12}
              x2={alliedJx}
              y2={132}
              stroke="#1D4ED8"
              strokeWidth="1.5"
              strokeDasharray="4 4"
              opacity="0.7"
            />
          )}

          {/* Allied Jungler pill */}
          <g transform={`translate(${Math.max(110, Math.min(770, alliedJx))}, ${alliedJy})`}>
            <rect
              x="-92"
              y="-12"
              width="184"
              height="24"
              rx="6"
              fill="#EFF6FF"
              stroke="#BFDBFE"
              strokeWidth="1"
            />
            <circle cx="-79" cy="0" r="4" fill="#1D4ED8" />
            <text
              x="-69"
              y="4"
              fill="#1E3A8A"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              {primary.alliedJunglerPos.label}
            </text>
          </g>

          {/* Enemy Jungler pill */}
          <g transform={`translate(${Math.max(110, Math.min(770, enemyJx))}, ${enemyJy})`}>
            <rect
              x="-102"
              y="-12"
              width="204"
              height="24"
              rx="6"
              fill="#FFF1F2"
              stroke="#FECDD3"
              strokeWidth="1"
            />
            <circle cx="-89" cy="0" r="4" fill="#BE123C" />
            <text
              x="-79"
              y="4"
              fill="#881337"
              fontSize="11"
              fontWeight="500"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              {primary.enemyJunglerPos.label}
              {primary.enemyGankEtaSec >= 0 && primary.enemyGankEtaSec <= 30
                ? ` · ${primary.enemyGankEtaSec}s`
                : ""}
            </text>
          </g>

          {/* === BAND 2: LANE WAVE AXIS CORRIDOR === */}
          <rect
            x="24"
            y="108"
            width="872"
            height="146"
            rx="9"
            fill="#FFFFFF"
            stroke="#E4E2DA"
            strokeWidth="1"
          />

          {/* Normalized lane axis vertical grid hairlines (0..100) */}
          {[0, 20, 40, 50, 60, 80, 100].map((axisTick) => {
            const gx = mapX(axisTick);
            return (
              <g key={`grid-${axisTick}`}>
                <line
                  x1={gx}
                  y1={116}
                  x2={gx}
                  y2={236}
                  stroke={axisTick === 50 ? "#D6D3C8" : "#F1EFE8"}
                  strokeWidth={axisTick === 50 ? 1.2 : 1}
                  strokeDasharray={axisTick === 50 ? "3 3" : undefined}
                />
                <text
                  x={gx}
                  y={248}
                  textAnchor="middle"
                  fill="#64748B"
                  fontSize="10.5"
                  fontFamily="IBM Plex Mono, monospace"
                >
                  {axisTick}
                </text>
              </g>
            );
          })}

          {/* Blue Tier-1 Turret Zone (0..18) */}
          <rect
            x={mapX(0)}
            y="116"
            width={mapX(BLUE_TURRET_ZONE_MAX) - mapX(0)}
            height="120"
            fill="#1D4ED8"
            fillOpacity="0.05"
          />
          <line
            x1={mapX(BLUE_TURRET_ZONE_MAX)}
            y1="116"
            x2={mapX(BLUE_TURRET_ZONE_MAX)}
            y2="236"
            stroke="#93C5FD"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Red Tier-1 Turret Zone (82..100) */}
          <rect
            x={mapX(RED_TURRET_ZONE_MIN)}
            y="116"
            width={mapX(100) - mapX(RED_TURRET_ZONE_MIN)}
            height="120"
            fill="#BE123C"
            fillOpacity="0.05"
          />
          <line
            x1={mapX(RED_TURRET_ZONE_MIN)}
            y1="116"
            x2={mapX(RED_TURRET_ZONE_MIN)}
            y2="236"
            stroke="#FDA4AF"
            strokeWidth="1"
            strokeDasharray="3 3"
          />

          {/* Blue 4-Caster Freeze Pocket Bracket (18..36) */}
          <rect
            x={mapX(BLUE_FREEZE_MIN)}
            y="116"
            width={mapX(BLUE_FREEZE_MAX) - mapX(BLUE_FREEZE_MIN)}
            height="120"
            fill="#047857"
            fillOpacity={isFreezeLocked ? "0.1" : "0.03"}
            stroke="#047857"
            strokeOpacity={isFreezeLocked ? "0.7" : "0.3"}
            strokeWidth={isFreezeLocked ? "1.5" : "1"}
            strokeDasharray="4 3"
          />
          <text
            x={(mapX(BLUE_FREEZE_MIN) + mapX(BLUE_FREEZE_MAX)) / 2}
            y="231"
            textAnchor="middle"
            fill="#047857"
            fontSize="10"
            fontWeight="500"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            {isFreezeLocked
              ? `4-caster freeze (${primary.casterMargin}C)`
              : "Blue freeze zone (4C)"}
          </text>

          {/* Red Freeze Danger Pocket (64..82) */}
          <rect
            x={mapX(RED_FREEZE_MIN)}
            y="116"
            width={mapX(RED_FREEZE_MAX) - mapX(RED_FREEZE_MIN)}
            height="120"
            fill="#BE123C"
            fillOpacity={isRedFreezeDanger ? "0.09" : "0.02"}
            stroke="#BE123C"
            strokeOpacity={isRedFreezeDanger ? "0.65" : "0.2"}
            strokeWidth="1"
            strokeDasharray="4 3"
          />
          <text
            x={(mapX(RED_FREEZE_MIN) + mapX(RED_FREEZE_MAX)) / 2}
            y="231"
            textAnchor="middle"
            fill={isRedFreezeDanger ? "#BE123C" : "#94A3B8"}
            fontSize="10"
            fontWeight="500"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            {isRedFreezeDanger ? "Red freeze trap" : "Red freeze zone"}
          </text>

          {/* Blue Tier-1 Turret Marker + Plate Pips */}
          <g transform={`translate(${mapX(BLUE_TURRET_X)}, 176)`}>
            <polygon
              points="0,-15 11,-11 15,0 11,11 0,15 -11,11 -15,0 -11,-11"
              fill="#EFF6FF"
              stroke="#1D4ED8"
              strokeWidth="2"
            />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill="#1D4ED8"
              fontSize="10"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              T1
            </text>
            <text
              x="0"
              y="30"
              textAnchor="middle"
              fill="#1D4ED8"
              fontSize="10"
              fontWeight="500"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              Blue T1
            </text>
            {/* 5 turret plate segments */}
            {[0, 1, 2, 3, 4].map((p) => (
              <rect
                key={`bp-${p}`}
                x={-19 + p * 8}
                y={36}
                width="6"
                height="4"
                rx="1"
                fill={p < 5 - primary.turretPlatesLostBlue ? "#1D4ED8" : "#CBD5E1"}
              />
            ))}
          </g>

          {/* Red Tier-1 Turret Marker + Plate Pips (125g each) */}
          <g transform={`translate(${mapX(RED_TURRET_X)}, 176)`}>
            <polygon
              points="0,-15 11,-11 15,0 11,11 0,15 -11,11 -15,0 -11,-11"
              fill="#FFF1F2"
              stroke="#BE123C"
              strokeWidth="2"
            />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill="#BE123C"
              fontSize="10"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              T1
            </text>
            <text
              x="0"
              y="30"
              textAnchor="middle"
              fill="#BE123C"
              fontSize="10"
              fontWeight="500"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              Red T1
            </text>
            {[0, 1, 2, 3, 4].map((p) => (
              <rect
                key={`rp-${p}`}
                x={-19 + p * 8}
                y={36}
                width="6"
                height="4"
                rx="1"
                fill={p < primary.turretPlatesTakenBlue ? "#B45309" : "#BE123C"}
                fillOpacity={p < primary.turretPlatesTakenBlue ? 1 : 0.35}
              />
            ))}
            {primary.turretPlatesTakenBlue > 0 && (
              <text
                x="0"
                y="53"
                textAnchor="middle"
                fill="#B45309"
                fontSize="10"
                fontWeight="500"
                fontFamily="IBM Plex Mono, monospace"
              >
                +{primary.turretPlatesTakenBlue * 125}g plates
              </text>
            )}
          </g>

          {/* Counterfactual Ghost Wave Comparison Vector */}
          {showGhost && (
            <g opacity="0.88">
              <line
                x1={ghostWaveX}
                y1="142"
                x2={ghostWaveX}
                y2="224"
                stroke={viewMode === "actual" ? "#047857" : "#94A3B8"}
                strokeWidth="1.5"
                strokeDasharray="3 3"
              />
              {Math.abs(waveX - ghostWaveX) >= 34 && (
                <line
                  x1={ghostWaveX}
                  y1="216"
                  x2={waveX}
                  y2="216"
                  stroke={viewMode === "actual" ? "#047857" : "#047857"}
                  strokeWidth="1.5"
                  markerEnd="url(#wt-arrow-emerald)"
                />
              )}
              <rect
                x={Math.max(40, Math.min(780, ghostWaveX - 44))}
                y="119"
                width="88"
                height="16"
                rx="4"
                fill="#FAF9F6"
                stroke="#D3D0C5"
                strokeWidth="1"
              />
              <text
                x={Math.max(84, Math.min(824, ghostWaveX))}
                y="130"
                textAnchor="middle"
                fill="#475569"
                fontSize="10"
                fontFamily="IBM Plex Mono, monospace"
              >
                {viewMode === "actual" ? "Opt" : "Act"} x={ghost.wavePosX}
              </text>
            </g>
          )}

          {/* Recall Round-Trip Tempo Arc when Blue recalls / walks back */}
          {(primary.recallStatus === "channeling" ||
            primary.recallStatus === "walking-back") && (
            <g>
              <path
                d={`M ${Math.max(70, waveX - 24)} 148 Q ${(blueChampSvgX + waveX) / 2} 112 ${Math.max(44, blueChampSvgX)} 148`}
                fill="none"
                stroke="#B45309"
                strokeWidth="1.8"
                strokeDasharray="5 3"
                markerEnd="url(#wt-arrow-gold)"
              />
              <rect
                x={Math.max(70, Math.min(730, (blueChampSvgX + waveX) / 2 - 58))}
                y="112"
                width="116"
                height="18"
                rx="4"
                fill="#FFFBEB"
                stroke="#FDE68A"
                strokeWidth="1"
              />
              <text
                x={Math.max(128, Math.min(788, (blueChampSvgX + waveX) / 2))}
                y="124"
                textAnchor="middle"
                fill="#B45309"
                fontSize="10.5"
                fontWeight="500"
                fontFamily="IBM Plex Mono, monospace"
              >
                {primary.recallStatus === "channeling"
                  ? `Recall ${primary.recallChannelSec}s channel`
                  : `Walk ${primary.laneWalkSec}s (${primary.roundTripSec}s)`}
              </text>
            </g>
          )}

          {/* Primary Wave Collision Axis & Live Minion Formations */}
          <line
            x1={waveX}
            y1="138"
            x2={waveX}
            y2="212"
            stroke="#0F172A"
            strokeWidth="1.5"
            strokeOpacity="0.3"
          />
          {renderMinionGroup(primary.blueMinions, waveX, "blue")}
          {renderMinionGroup(primary.redMinions, waveX, "red")}

          {/* Wave Clash Axis Pill */}
          <rect
            x={Math.max(40, Math.min(748, waveX - 72))}
            y="196"
            width="144"
            height="19"
            rx="5"
            fill="#0F172A"
          />
          <text
            x={Math.max(112, Math.min(820, waveX))}
            y="209"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10.5"
            fontWeight="500"
            fontFamily="IBM Plex Mono, monospace"
          >
            x={primary.wavePosX} · B{primary.blueWaveSize} vs R{primary.redWaveSize}
          </text>

          {/* Blue Champion Token */}
          <g transform={`translate(${Math.max(46, Math.min(856, blueChampSvgX))}, 148)`}>
            <circle
              cx="0"
              cy="0"
              r="11"
              fill="#1D4ED8"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              B
            </text>
            <text
              x="0"
              y="-15"
              textAnchor="middle"
              fill="#1E3A8A"
              fontSize="10"
              fontWeight="500"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              {shortChampName(scenario.blueMatchup)}
            </text>
          </g>

          {/* Red Champion Token */}
          <g transform={`translate(${Math.max(46, Math.min(856, redChampSvgX))}, 148)`}>
            <circle
              cx="0"
              cy="0"
              r="11"
              fill="#BE123C"
              stroke="#FFFFFF"
              strokeWidth="2"
            />
            <text
              x="0"
              y="3.5"
              textAnchor="middle"
              fill="#FFFFFF"
              fontSize="9.5"
              fontWeight="600"
              fontFamily="IBM Plex Mono, monospace"
            >
              R
            </text>
            <text
              x="0"
              y="-15"
              textAnchor="middle"
              fill="#881337"
              fontSize="10"
              fontWeight="500"
              fontFamily="IBM Plex Sans, sans-serif"
            >
              {shortChampName(scenario.redMatchup)}
            </text>
          </g>

          {/* === BAND 3: RECALL ROUND-TRIP TEMPO CLOCK RULER === */}
          <rect
            x="24"
            y="264"
            width="872"
            height="80"
            rx="9"
            fill="#F6F5F1"
            stroke="#E4E2DA"
            strokeWidth="1"
          />

          <text
            x="38"
            y="286"
            fill="#0F172A"
            fontSize="12"
            fontWeight="500"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            Recall round-trip clock
          </text>
          <text
            x="38"
            y="304"
            fill="#475569"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            {primary.recallChannelSec}s recall + {primary.laneWalkSec}s walk = {primary.roundTripSec}s
          </text>
          <text
            x="38"
            y="327"
            fill="#475569"
            fontSize="11"
            fontFamily="IBM Plex Mono, monospace"
          >
            Wave spawn cadence: {primary.waveSpawnIntervalSec}s
          </text>

          {/* Bar 1: Recall (8s) + Lane Walk (24s or 18s) */}
          <rect
            x={rulerLeft}
            y="278"
            width={rulerWidth}
            height="18"
            rx="4"
            fill="#E7E5DD"
          />
          <rect
            x={rulerLeft}
            y="278"
            width={recallW}
            height="18"
            rx="4"
            fill="#B45309"
          />
          <rect
            x={rulerLeft + recallW + 2}
            y="278"
            width={Math.max(4, walkW - 2)}
            height="18"
            rx="4"
            fill="#1D4ED8"
          />
          <text
            x={rulerLeft + recallW / 2}
            y="291"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="500"
            fontFamily="IBM Plex Mono, monospace"
          >
            {primary.recallChannelSec}s
          </text>
          <text
            x={rulerLeft + recallW + walkW / 2}
            y="291"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="500"
            fontFamily="IBM Plex Mono, monospace"
          >
            {primary.laneWalkSec}s walk ({primary.roundTripSec}s total)
          </text>

          {/* Bar 2: Wave spawn cadence (30s) + bounce budget */}
          <rect
            x={rulerLeft}
            y="310"
            width={rulerWidth}
            height="18"
            rx="4"
            fill="#E7E5DD"
          />
          <rect
            x={rulerLeft}
            y="310"
            width={Math.min(spawnW, budgetW)}
            height="18"
            rx="4"
            fill="#475569"
          />
          {budgetW > spawnW && (
            <rect
              x={rulerLeft + spawnW + 2}
              y="310"
              width={Math.max(4, budgetW - spawnW - 2)}
              height="18"
              rx="4"
              fill="#047857"
            />
          )}
          {!tempoMarginPositive && (
            <rect
              x={rulerLeft + budgetW}
              y="310"
              width={Math.max(6, recallW + walkW - budgetW)}
              height="18"
              rx="4"
              fill="#BE123C"
              fillOpacity="0.85"
            />
          )}
          <text
            x={rulerLeft + Math.min(spawnW, budgetW) / 2}
            y="323"
            textAnchor="middle"
            fill="#FFFFFF"
            fontSize="10"
            fontWeight="500"
            fontFamily="IBM Plex Mono, monospace"
          >
            {tempoMarginPositive ? `${primary.waveSpawnIntervalSec}s spawn` : `Window lost`}
          </text>

          {/* 30s vertical cadence hairline */}
          <line
            x1={rulerLeft + spawnW}
            y1="274"
            x2={rulerLeft + spawnW}
            y2="334"
            stroke="#0F172A"
            strokeWidth="1.2"
            strokeDasharray="3 2"
          />

          {/* Right Tempo Margin Summary Card */}
          <rect
            x="682"
            y="273"
            width="202"
            height="62"
            rx="7"
            fill={tempoMarginPositive ? "#ECFDF5" : "#FFF1F2"}
            stroke={tempoMarginPositive ? "#A7F3D0" : "#FECDD3"}
            strokeWidth="1"
          />
          <text
            x="694"
            y="290"
            fill={tempoMarginPositive ? "#047857" : "#BE123C"}
            fontSize="10.5"
            fontWeight="500"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            {tempoMarginPositive ? "Tempo return margin" : "Overstay tempo deficit"}
          </text>
          <text
            x="694"
            y="310"
            fill={tempoMarginPositive ? "#065F46" : "#9F1239"}
            fontSize="15"
            fontWeight="600"
            fontFamily="IBM Plex Mono, monospace"
          >
            {primary.tempoMarginSec >= 0 ? "+" : ""}
            {primary.tempoMarginSec}s{" "}
            <tspan fontSize="10.5" fontWeight="500">
              {tempoMarginPositive ? "safe return" : "wave lost"}
            </tspan>
          </text>
          <text
            x="694"
            y="326"
            fill={tempoMarginPositive ? "#047857" : "#9F1239"}
            fontSize="10"
            fontFamily="IBM Plex Sans, sans-serif"
          >
            {primary.waveStateLabel}
          </text>
        </svg>
      </div>

      {/* Live tick event caption bar */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#ECEAE3] bg-[#FAF9F6] px-3 py-2 text-[13px]">
        <div className="flex items-center gap-2 text-[#0F172A]">
          <span className="font-mono text-[12px] font-medium text-[#1D4ED8] tabular-nums">
            {primary.clockLabel}
          </span>
          <span className="text-[#475569]">
            {primary.eventNote.replace(/^\d{2}:\d{2}\s+/, "")}
          </span>
        </div>
        <span className="font-mono text-[12px] text-[#64748B] tabular-nums">
          Blue {primary.blueMinions.melee}M/{primary.blueMinions.caster}C/{primary.blueMinions.cannon}Cn · Red {primary.redMinions.melee}M/{primary.redMinions.caster}C/{primary.redMinions.cannon}Cn
        </span>
      </div>
    </div>
  );
}
