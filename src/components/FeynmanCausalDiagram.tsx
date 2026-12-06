import { useState } from 'react';
import {
  CausalGraphResult,
  MetricSpotlightId,
  VirtualParticleResult,
} from '../math/causalValidation';
import { ElementVisibilityMode } from '../math/types';

interface FeynmanCausalDiagramProps {
  causalGraph: CausalGraphResult;
  virtualParticle: VirtualParticleResult;
  onFocusMetric?: (metricId: MetricSpotlightId) => void;
  elementVisibility?: {
    virtualProbe: ElementVisibilityMode;
    channels: ElementVisibilityMode;
    audit: ElementVisibilityMode;
  };
  isDark: boolean;
}

export function FeynmanCausalDiagram({
  causalGraph,
  virtualParticle,
  onFocusMetric,
  elementVisibility,
  isDark,
}: FeynmanCausalDiagramProps) {
  const [showBreakdown, setShowBreakdown] = useState<boolean>(false);

  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';

  const visProbe = elementVisibility?.virtualProbe ?? 'exibir';
  const visChannels = elementVisibility?.channels ?? 'exibir';
  const highlightProbe = visProbe === 'destacar';
  const highlightChannels = visChannels === 'destacar';

  const w = 660;
  const h = 238;
  const sourceX = 68;
  const sourceY = 112;
  const branchX = 292;
  const collectX = 562;
  const laneYs = [42, 88, 134, 180];

  const channels = causalGraph.channels;
  const parallelBlockers = causalGraph.parallelBlockers;

  const strokePrimary = isDark ? '#38BDF8' : '#1D4ED8';
  const strokeVirtual = isDark ? '#C084FC' : '#7C3AED';
  const strokeBlocked = isDark ? '#FB7185' : '#DC2626';
  const strokeAtten = isDark ? '#FBBF24' : '#B45309';
  const strokeOk = isDark ? '#34D399' : '#047857';

  const statusColor = (status: 'livre' | 'atenuado' | 'bloqueado') =>
    status === 'bloqueado' ? strokeBlocked : status === 'atenuado' ? strokeAtten : strokeOk;

  const buildWavyArc = (x1: number, x2: number, yBase: number, ampY: number): string => {
    const segs = 48;
    const pts: string[] = [];
    for (let i = 0; i <= segs; i++) {
      const s = i / segs;
      const x = x1 + (x2 - x1) * s;
      const arch = Math.sin(Math.PI * s) * ampY;
      const ripple = Math.sin(11 * Math.PI * s) * (virtualParticle.blockedByChannel ? 3.5 : 6.2);
      const y = yBase - arch + ripple;
      pts.push(`${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`);
    }
    return pts.join(' ');
  };

  const virtualArcPath = buildWavyArc(sourceX + 12, collectX - 18, sourceY, 82);

  return (
    <div data-testid="feynman-causal-diagram" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className={`font-semibold font-mono-tabular ${titleCol}`}>
          ∥ Canais Causais Independentes (C1 ∥ C2 ∥ C3 ∥ C4) &amp; Sonda ◇ γ_∂H
        </span>
        <div className="flex items-center gap-3">
          <span
            className={`font-mono-tabular text-[11px] font-semibold ${
              parallelBlockers.length > 0
                ? isDark
                  ? 'text-rose-400'
                  : 'text-rose-700'
                : isDark
                  ? 'text-emerald-400'
                  : 'text-emerald-800'
            }`}
          >
            {parallelBlockers.length > 0
              ? `✕ ${parallelBlockers.length} bloqueio(s) paralelo(s)`
              : '✓ Canais paralelos livres'}
          </span>
          <button
            type="button"
            onClick={() => setShowBreakdown((v) => !v)}
            className={`text-[11px] font-mono-tabular underline cursor-pointer ${mutedCol}`}
          >
            {showBreakdown ? 'Ocultar' : 'Ver mais'}
          </button>
        </div>
      </div>

      {/* Borderless Fading Parallel Diagram */}
      <div
        style={{
          maskImage: 'radial-gradient(ellipse 96% 94% at 50% 50%, black 74%, transparent 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 96% 94% at 50% 50%, black 74%, transparent 100%)',
        }}
      >
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="w-full h-56 block border-0"
          role="img"
          aria-label="Diagrama causal paralelo de Feynman para os canais C1 a C4 e sonda virtual"
        >
          <defs>
            <marker
              id="arrow-causal-par"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill={strokePrimary} />
            </marker>
            <marker
              id="arrow-blocked-par"
              viewBox="0 0 10 10"
              refX="7"
              refY="5"
              markerWidth="5"
              markerHeight="5"
              orient="auto-start-reverse"
            >
              <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill={strokeBlocked} />
            </marker>
          </defs>

          {/* Source M0(p0) vertex */}
          <circle
            cx={sourceX}
            cy={sourceY}
            r={16}
            fill={isDark ? '#0f172a' : '#ffffff'}
            stroke={strokePrimary}
            strokeWidth="1.8"
          />
          <text
            x={sourceX}
            y={sourceY + 3.5}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill={strokePrimary}
            fontFamily="IBM Plex Mono, monospace"
          >
            M₀
          </text>

          {/* Parallel Channels C1 || C2 || C3 || C4 */}
          {visChannels !== 'ocultar' &&
            channels.map((ch, idx) => {
              const cy = laneYs[idx] ?? 110;
              const col = statusColor(ch.status);
              const isBlk = ch.status === 'bloqueado';
              const op = highlightProbe && !highlightChannels ? 0.28 : 1;

              const shortName =
                ch.id === 'C1_hyperplane'
                  ? 'C1 · ∂H / Transv.'
                  : ch.id === 'C2_spectral'
                    ? 'C2 · Espectro ρ'
                    : ch.id === 'C3_hamiltonian'
                      ? 'C3 · H(q,p)'
                      : 'C4 · Gate p≥5%';

              return (
                <g
                  key={ch.id}
                  className="cursor-pointer"
                  opacity={op}
                  onClick={() => onFocusMetric?.(ch.targetFocusId)}
                >
                  {/* Parallel Fan-out Leg from M0 to C_i */}
                  <path
                    d={`M ${sourceX + 16} ${sourceY} C ${sourceX + 75} ${sourceY}, ${branchX - 110} ${cy}, ${branchX - 16} ${cy}`}
                    fill="none"
                    stroke={isBlk ? strokeBlocked : strokePrimary}
                    strokeWidth={isBlk ? 1.8 : 1.5}
                    strokeDasharray={isBlk ? '4 3' : undefined}
                    opacity={0.78}
                    markerEnd={isBlk ? 'url(#arrow-blocked-par)' : 'url(#arrow-causal-par)'}
                  />

                  {/* Parallel Collector Leg from C_i to Outcome Vertex */}
                  <path
                    d={`M ${branchX + 16} ${cy} C ${branchX + 120} ${cy}, ${collectX - 75} ${sourceY}, ${collectX - 18} ${sourceY}`}
                    fill="none"
                    stroke={isBlk ? strokeBlocked : col}
                    strokeWidth={isBlk ? 1.7 : 1.5}
                    strokeDasharray={isBlk ? '4 3' : undefined}
                    opacity={isBlk ? 0.65 : 0.86}
                  />

                  {/* Independent Channel Node */}
                  <circle
                    cx={branchX}
                    cy={cy}
                    r={13}
                    fill={isDark ? '#0f172a' : '#ffffff'}
                    stroke={col}
                    strokeWidth={isBlk ? 2.3 : 1.6}
                  />
                  <text
                    x={branchX}
                    y={cy + 3.5}
                    textAnchor="middle"
                    fontSize="10"
                    fontWeight="700"
                    fill={col}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {isBlk ? '✕' : `C${ch.order}`}
                  </text>

                  {/* Right-aligned inline channel metrics */}
                  <text
                    x={branchX + 24}
                    y={cy - 2}
                    fontSize="9.5"
                    fontWeight="600"
                    fill={isDark ? '#e2e8f0' : '#1c1917'}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {shortName}
                  </text>
                  <text
                    x={branchX + 24}
                    y={cy + 10}
                    fontSize="8.6"
                    fill={col}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {ch.observedMetric}
                  </text>
                </g>
              );
            })}

          {/* Virtual / Latent Off-Shell Probe Arc */}
          {visProbe !== 'ocultar' && (
            <g
              className="cursor-pointer"
              opacity={highlightChannels && !highlightProbe ? 0.25 : 0.95}
              onClick={() => onFocusMetric?.('virtual_latent')}
            >
              <path
                d={virtualArcPath}
                fill="none"
                stroke={strokeVirtual}
                strokeWidth={highlightProbe ? 2.4 : 1.7}
                strokeDasharray="5 3"
              />
              <circle
                cx={(sourceX + collectX) / 2}
                cy={sourceY - 82}
                r={4.8}
                fill={isDark ? '#0B111C' : '#F8F6F0'}
                stroke={strokeVirtual}
                strokeWidth="1.9"
              />
              <text
                x={(sourceX + collectX) / 2}
                y={sourceY - 92}
                textAnchor="middle"
                fontSize="9.5"
                fontWeight="600"
                fill={strokeVirtual}
                fontFamily="IBM Plex Mono, monospace"
              >
                ◇ γ_∂H (τ={virtualParticle.lifetimeTau.toFixed(2)} · ΔE={virtualParticle.offShellDeltaE.toFixed(2)})
              </text>
            </g>
          )}

          {/* Outcome Collector Vertex */}
          <circle
            cx={collectX}
            cy={sourceY}
            r={16}
            fill={isDark ? '#0f172a' : '#ffffff'}
            stroke={parallelBlockers.length > 0 ? strokeBlocked : strokeOk}
            strokeWidth="2"
          />
          <text
            x={collectX}
            y={sourceY + 3.5}
            textAnchor="middle"
            fontSize="10"
            fontWeight="700"
            fill={parallelBlockers.length > 0 ? strokeBlocked : strokeOk}
            fontFamily="IBM Plex Mono, monospace"
          >
            {parallelBlockers.length > 0 ? '✕' : 'M₁'}
          </text>
          <text
            x={collectX + 24}
            y={sourceY + 3.5}
            fontSize="9.5"
            fontWeight="600"
            fill={parallelBlockers.length > 0 ? strokeBlocked : strokeOk}
            fontFamily="IBM Plex Mono, monospace"
          >
            {parallelBlockers.length > 0
              ? `Bloqueio (${parallelBlockers.map((b) => `C${b.order}`).join('∥')})`
              : 'Válido'}
          </text>

          <text
            x={16}
            y={h - 10}
            fontSize="9.2"
            fill={isDark ? '#94a3b8' : '#57534e'}
            fontFamily="IBM Plex Mono, monospace"
          >
            {causalGraph.causeEffectAudit.slice(0, 96)}
          </text>
        </svg>
      </div>

      {/* Expandable Parallel Channels Detail Matrix */}
      {showBreakdown && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {channels.map((ch) => (
            <button
              key={ch.id}
              type="button"
              onClick={() => onFocusMetric?.(ch.targetFocusId)}
              className={`text-left rounded-md border px-2.5 py-2 transition-colors cursor-pointer ${
                ch.status === 'bloqueado'
                  ? isDark
                    ? 'border-rose-500/60 bg-rose-950/30'
                    : 'border-rose-300 bg-rose-50'
                  : ch.status === 'atenuado'
                    ? isDark
                      ? 'border-amber-500/45 bg-amber-950/20'
                      : 'border-amber-300 bg-amber-50/70'
                    : isDark
                      ? 'border-slate-800 bg-slate-950/60 hover:border-slate-700'
                      : 'border-stone-200 bg-white hover:border-stone-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className={`font-semibold ${titleCol}`}>{ch.label}</span>
                <span
                  className={`font-mono-tabular font-semibold ${
                    ch.status === 'bloqueado'
                      ? isDark
                        ? 'text-rose-400'
                        : 'text-rose-700'
                      : ch.status === 'atenuado'
                        ? isDark
                          ? 'text-amber-300'
                          : 'text-amber-700'
                        : isDark
                          ? 'text-emerald-400'
                          : 'text-emerald-700'
                  }`}
                >
                  {ch.status === 'bloqueado' ? '✕ ' : ch.status === 'atenuado' ? '◇ ' : '✓ '}
                  {ch.status.toUpperCase()}
                </span>
              </div>
              <div className={`font-mono-tabular text-[10px] mt-0.5 ${mutedCol}`}>
                {ch.observedMetric} · limiar: {ch.thresholdMetric}
              </div>
              <div className={`text-[10px] mt-0.5 leading-snug ${mutedCol}`}>{ch.causalRole}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
