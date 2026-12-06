import { ManifoldParams, SparseCorpusResult, TensorAnalysisResult } from '../math/types';

interface ProductToSumVisualProps {
  params: ManifoldParams;
  tensor: TensorAnalysisResult;
  sparse: SparseCorpusResult;
  isDark: boolean;
}

export function ProductToSumVisual({
  params,
  tensor,
  sparse,
  isDark,
}: ProductToSumVisualProps) {
  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const cardBg = isDark ? 'bg-slate-900/50' : 'bg-white';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';

  const factors = sparse.productFactors;
  const maxAbsSum = Math.max(
    0.45,
    factors.reduce((acc, f) => acc + Math.abs(f.additiveLogTerm), 0),
  );

  // Build head-to-tail segments on the right-side tangent rail
  let cursorX = 0;
  const segments = factors.map((f) => {
    const start = cursorX;
    cursorX += f.additiveLogTerm;
    return {
      ...f,
      start,
      end: cursorX,
    };
  });

  const railCenterX = 490;
  const railHalfW = 92;
  const scaleSum = railHalfW / maxAbsSum;

  const denseLog = Math.log10(Math.max(10, sparse.denseFlops));
  const sparseLog = Math.log10(Math.max(10, sparse.sparseFlops));
  const sparseFrac = Math.max(0.08, Math.min(0.95, sparseLog / denseLog));

  return (
    <section
      aria-label="Morfismo geométrico Produto para Soma"
      className={`border-b px-4 py-3 ${borderCol} ${cardBg} transition-colors duration-200`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
        <div className="flex items-baseline gap-2">
          <h3 className={`text-xs font-semibold ${titleCol}`}>
            Conversão Produto → Soma · Série de Mercator ln(1+u)
          </h3>
          <span className={`text-xs ${mutedCol}`}>
            · κ(g)={tensor.conditionNumber.toFixed(2)} · Ordem N={params.seriesOrder}
          </span>
        </div>
        <div className={`text-xs font-mono-tabular font-semibold ${isDark ? 'text-sky-300' : 'text-blue-900'}`}>
          ∏(1+uᵢ) = {sparse.exactProduct.toFixed(3)} · exp(∑S_N) = {sparse.seriesApproxProduct.toFixed(3)}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_270px] gap-3 items-center">
        {/* Animated Geometric Intuition Diagram */}
        <svg
          viewBox="0 0 640 78"
          className={`w-full h-[76px] rounded border ${
            isDark ? 'border-slate-800 bg-slate-950/70' : 'border-stone-300 bg-[#FAF8F2]'
          }`}
          role="img"
          aria-label="Diagrama animado convertendo fatores multiplicativos curvos em soma vetorial no plano tangente"
        >
          {/* Left: Curved Multiplicative Factors */}
          <text
            x="14"
            y="14"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fill={isDark ? '#94a3b8' : '#64748b'}
          >
            Fatores Curvos ∏(1+δᵢ)
          </text>
          {factors.map((f, idx) => {
            const cx = 28 + idx * 32;
            const cy = 46;
            const r = Math.max(6, Math.min(14, 10 * f.multiplicativeScale));
            const col =
              f.delta >= 0
                ? isDark
                  ? '#58C4DD'
                  : '#1D4ED8'
                : isDark
                  ? '#FB923C'
                  : '#DC2626';
            return (
              <g key={f.index}>
                <circle
                  cx={cx}
                  cy={cy}
                  r={r}
                  fill="none"
                  stroke={col}
                  strokeWidth="1.8"
                  opacity="0.9"
                />
                <text
                  x={cx}
                  y={cy + 3}
                  textAnchor="middle"
                  fontSize="8"
                  fontFamily="IBM Plex Mono, monospace"
                  fill={isDark ? '#e2e8f0' : '#18181b'}
                >
                  {f.multiplicativeScale.toFixed(1)}×
                </text>
              </g>
            );
          })}

          {/* Center: Inverse Construction Tensor Pullback Gate */}
          <path
            d="M 226 39 L 278 39"
            stroke={isDark ? '#F4D03F' : '#B45309'}
            strokeWidth="1.8"
            strokeDasharray="3 3"
          />
          <rect
            x="278"
            y="20"
            width="86"
            height="38"
            rx="6"
            fill={isDark ? '#0f172a' : '#ffffff'}
            stroke={isDark ? '#F4D03F' : '#B45309'}
            strokeWidth="1.3"
          />
          <text
            x="321"
            y="36"
            textAnchor="middle"
            fontSize="10"
            fontWeight="600"
            fontFamily="IBM Plex Mono, monospace"
            fill={isDark ? '#F4D03F' : '#9A3412'}
          >
            J⁻¹(p₀)
          </text>
          <text
            x="321"
            y="50"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fill={isDark ? '#cbd5e1' : '#292524'}
          >
            ln(1+u) → ∑S_N
          </text>
          <path
            d="M 364 39 L 392 39"
            stroke={isDark ? '#5CD0B3' : '#0F766E'}
            strokeWidth="1.8"
          />

          {/* Right: Head-to-Tail Additive Tangent Vectors */}
          <text
            x="398"
            y="14"
            fontSize="9"
            fontFamily="IBM Plex Mono, monospace"
            fill={isDark ? '#94a3b8' : '#64748b'}
          >
            Soma Aditiva no Plano Tangente ∑uᵢ
          </text>
          <line
            x1={railCenterX - railHalfW - 8}
            y1="44"
            x2={railCenterX + railHalfW + 8}
            y2="44"
            stroke={isDark ? '#334155' : '#cbd5e1'}
            strokeWidth="1"
          />
          <circle
            cx={railCenterX}
            cy="44"
            r="3"
            fill={isDark ? '#ffffff' : '#18181b'}
          />
          {segments.map((seg, i) => {
            const x1 = railCenterX + seg.start * scaleSum;
            const x2 = railCenterX + seg.end * scaleSum;
            const y = 34 + (i % 2) * 20;
            const col =
              seg.additiveLogTerm >= 0
                ? isDark
                  ? '#5CD0B3'
                  : '#0F766E'
                : isDark
                  ? '#A78BFA'
                  : '#6D28D9';
            return (
              <g key={seg.index}>
                <line
                  x1={x1}
                  y1={y}
                  x2={x2}
                  y2={y}
                  stroke={col}
                  strokeWidth="3"
                  strokeLinecap="round"
                />
                <circle cx={x2} cy={y} r="2.2" fill={col} />
              </g>
            );
          })}
          <text
            x={railCenterX}
            y="70"
            textAnchor="middle"
            fontSize="8.5"
            fontFamily="IBM Plex Mono, monospace"
            fill={isDark ? '#5CD0B3' : '#0F766E'}
          >
            ∑ S_{params.seriesOrder} = {cursorX >= 0 ? '+' : ''}
            {cursorX.toFixed(3)}
          </text>
        </svg>

        {/* Computational Efficiency Bar */}
        <div className="space-y-1.5 text-xs">
          <div className="flex items-center justify-between gap-2">
            <span className={`${mutedCol} whitespace-nowrap`}>Custo Denso vs Esparso</span>
            <span className={`font-mono-tabular font-semibold whitespace-nowrap shrink-0 ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
              {sparse.speedupFactor.toFixed(1)}× mais rápido
            </span>
          </div>
          <div className="space-y-1">
            <div className={`h-2 w-full rounded overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-stone-200'}`}>
              <div
                className="h-full rounded bg-slate-500"
                style={{ width: '100%' }}
                title={`Denso: ${sparse.denseFlops} FLOPs`}
              />
            </div>
            <div className={`h-2 w-full rounded overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-stone-200'}`}>
              <div
                className={`h-full rounded transition-all duration-200 ${
                  isDark ? 'bg-emerald-400' : 'bg-emerald-600'
                }`}
                style={{ width: `${Math.round(sparseFrac * 100)}%` }}
                title={`Esparso: ${sparse.sparseFlops} FLOPs`}
              />
            </div>
          </div>
          <div className={`flex justify-between font-mono-tabular text-[11px] ${mutedCol}`}>
            <span>O(D²): {sparse.denseFlops.toLocaleString('pt-BR')}</span>
            <span>O(nnz·N): {sparse.sparseFlops.toLocaleString('pt-BR')}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
