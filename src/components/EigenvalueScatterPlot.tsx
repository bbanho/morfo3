import { useState } from 'react';
import {
  SpectralDistributionResult,
  SpectrumPoint,
} from '../math/spectralAnalysis';

interface EigenvalueScatterPlotProps {
  spectrum: SpectralDistributionResult;
  isDark: boolean;
  compact?: boolean;
}

export function EigenvalueScatterPlot({
  spectrum,
  isDark,
  compact = false,
}: EigenvalueScatterPlotProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const w = compact ? 280 : 560;
  const h = compact ? 156 : 250;
  const cx = w * 0.5;
  const cy = h * 0.5;

  const maxDataAbs = Math.max(
    spectrum.convergenceRadius * 1.15,
    1.1,
    ...spectrum.points.map((pt) => Math.max(Math.abs(pt.re), Math.abs(pt.im))),
  );
  const plotRadiusPx = Math.min(w, h) * 0.4;
  const scale = plotRadiusPx / maxDataAbs;
  const rhoPx = spectrum.convergenceRadius * scale;

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';
  const monoCol = isDark ? 'text-slate-200' : 'text-stone-900';
  const axisStroke = isDark ? '#1e293b' : '#cbd5e1';
  const ringStroke = isDark ? '#38bdf8' : '#1D4ED8';
  const principalCol = isDark ? '#F4D03F' : '#C2410C';
  const stableCol = isDark ? '#5CD0B3' : '#047857';
  const unstableCol = isDark ? '#FB7185' : '#DC2626';

  const inspected: SpectrumPoint | null =
    (selectedId ? spectrum.points.find((p) => p.id === selectedId) : null) ??
    spectrum.points[0] ??
    null;

  return (
    <div data-testid="eigenvalue-scatter-plot" className="space-y-2.5">
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
        <span className={mutedCol}>
          Plano Espectral (Re λ, Im λ) · Raio ρ = {spectrum.convergenceRadius.toFixed(2)}
        </span>
        <span
          className={`font-mono-tabular font-semibold ${
            spectrum.stabilityMargin >= 0
              ? isDark
                ? 'text-emerald-400'
                : 'text-emerald-700'
              : 'text-rose-500'
          }`}
        >
          {spectrum.insideCount}/{spectrum.totalCount} modos ≤ ρ
        </span>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className={`w-full ${compact ? 'h-36' : 'h-60'} rounded border ${
          isDark ? 'border-slate-800 bg-slate-950/75' : 'border-stone-300 bg-[#FAF8F2]'
        }`}
        role="img"
        aria-label="Plano complexo de autovalores exatos de J⁻¹ e modos esparsos CSR"
      >
        {/* Reference Axes */}
        <line x1={8} y1={cy} x2={w - 8} y2={cy} stroke={axisStroke} strokeWidth="1" />
        <line x1={cx} y1={8} x2={cx} y2={h - 8} stroke={axisStroke} strokeWidth="1" />

        {/* Convergence Circle |lambda| = rho */}
        <circle
          cx={cx}
          cy={cy}
          r={rhoPx}
          fill="none"
          stroke={ringStroke}
          strokeWidth="1.2"
          strokeDasharray="4 3"
          opacity="0.7"
        />
        <text
          x={cx + rhoPx * 0.72 + 4}
          y={cy - rhoPx * 0.72 - 3}
          fontSize="9"
          fill={ringStroke}
          fontFamily="IBM Plex Mono, monospace"
        >
          |λ|=ρ
        </text>

        {/* Axis labels */}
        <text
          x={w - 12}
          y={cy - 5}
          textAnchor="end"
          fontSize="9"
          fill={isDark ? '#94a3b8' : '#64748b'}
          fontFamily="IBM Plex Mono, monospace"
        >
          Re(λ)
        </text>
        <text
          x={cx + 5}
          y={16}
          fontSize="9"
          fill={isDark ? '#94a3b8' : '#64748b'}
          fontFamily="IBM Plex Mono, monospace"
        >
          Im(λ)
        </text>

        {/* Scatter Points */}
        {spectrum.points.map((pt, idx) => {
          const sx = cx + pt.re * scale;
          const sy = cy - pt.im * scale;
          const isPrincipal = pt.kind === 'tensor_principal';
          const isSelected = inspected?.id === pt.id;
          const fillCol = isPrincipal
            ? principalCol
            : pt.insideRadius
              ? stableCol
              : unstableCol;

          if (isPrincipal) {
            const d = isSelected ? 6.5 : 5;
            const labelOffsetY = idx % 2 === 0 ? -9 : 15;
            const shortTag = idx === 0 ? 'λ₁' : idx === 1 ? 'λ₂' : 'λ₃';
            return (
              <g
                key={pt.id}
                className="cursor-pointer"
                onMouseEnter={() => setSelectedId(pt.id)}
                onClick={() => setSelectedId(pt.id)}
              >
                <polygon
                  points={`${sx},${sy - d} ${sx + d},${sy} ${sx},${sy + d} ${sx - d},${sy}`}
                  fill={fillCol}
                  stroke={isDark ? '#0b0f17' : '#ffffff'}
                  strokeWidth="1.2"
                />
                {!compact && (
                  <text
                    x={sx}
                    y={sy + labelOffsetY}
                    textAnchor="middle"
                    fontSize="9.5"
                    fontWeight="600"
                    fill={fillCol}
                    fontFamily="IBM Plex Mono, monospace"
                  >
                    {shortTag}
                  </text>
                )}
              </g>
            );
          }

          return (
            <circle
              key={pt.id}
              cx={sx}
              cy={sy}
              r={isSelected ? 5 : compact ? 2.8 : 3.5}
              fill={fillCol}
              opacity={isSelected ? 1 : 0.85}
              stroke={isSelected ? '#ffffff' : 'none'}
              strokeWidth={isSelected ? 1.2 : 0}
              className="cursor-pointer"
              onMouseEnter={() => setSelectedId(pt.id)}
              onClick={() => setSelectedId(pt.id)}
            />
          );
        })}
      </svg>

      {/* Principal Eigenvalues & Selected Mode Readout */}
      <div className={`grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t ${borderCol} text-xs`}>
        <div>
          <div className={mutedCol}>λ₁, λ₂, λ₃ (sym J⁻¹)</div>
          <div className={`font-mono-tabular font-semibold ${titleCol}`}>
            {spectrum.principalEigenvalues.map((v) => v.toFixed(2)).join(', ')}
          </div>
        </div>
        <div>
          <div className={mutedCol}>Raio Espectral</div>
          <div className={`font-mono-tabular font-semibold ${titleCol}`}>
            {spectrum.spectralRadius.toFixed(3)}
          </div>
        </div>
        <div>
          <div className={mutedCol}>Traço / Cond. κ</div>
          <div className={`font-mono-tabular ${monoCol}`}>
            {spectrum.trace.toFixed(2)} / {spectrum.conditionNumber.toFixed(2)}
          </div>
        </div>
        <div>
          <div className={mutedCol}>
            {inspected ? `Modo: ${inspected.label}` : 'Modo selecionado'}
          </div>
          <div className={`font-mono-tabular ${monoCol}`}>
            {inspected
              ? `${inspected.re.toFixed(2)}${inspected.im >= 0 ? '+' : ''}${inspected.im.toFixed(2)}i`
              : '—'}
          </div>
        </div>
      </div>
    </div>
  );
}
