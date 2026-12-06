import { ReactNode, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Clock,
  Crosshair,
  Download,
  Grid3x3,
  Layers,
  Shuffle,
} from 'lucide-react';
import {
  CausalGraphResult,
  MetricSpotlightId,
  PublishedBenchmarkItem,
  SpotlightMetricItem,
  VirtualParticleResult,
} from '../math/causalValidation';
import { NotebookSegmentCell } from '../math/notebookExport';
import {
  NexusSyncGoal,
  SpectralDistributionResult,
} from '../math/spectralAnalysis';
import {
  AESTHETIC_PALETTES,
  SUGGESTED_DURATION_PRESETS,
} from '../math/storyboard';
import {
  AestheticDirectorConfig,
  HamiltonianResult,
  ManifoldPairId,
  ManifoldParams,
  SimulationIntegrityStatus,
  SparseCorpusResult,
  TensorAnalysisResult,
  ThreeBodyInitMode,
  ThreeBodyResult,
} from '../math/types';
import { EigenvalueScatterPlot } from './EigenvalueScatterPlot';
import { FeynmanCausalDiagram } from './FeynmanCausalDiagram';
import { ParamSlider } from './ParamSlider';

export type AnalyticalTabId =
  | 'visao_geral'
  | 'espectro'
  | 'tensor_csr'
  | 'dinamica'
  | 'causalidade'
  | 'nexus_sync';

type CardSubView = 'resumo' | 'detalhes';

interface AnalyticalChartsProps {
  params: ManifoldParams;
  onChangeParams: (next: ManifoldParams) => void;
  aesthetic: AestheticDirectorConfig;
  onChangeAesthetic: (next: AestheticDirectorConfig) => void;
  onResampleThreeBody: () => void;
  onRestoreStability: () => void;
  onResetDefaults: () => void;
  tensor: TensorAnalysisResult;
  sparse: SparseCorpusResult;
  hamiltonian: HamiltonianResult;
  threeBody: ThreeBodyResult;
  integrity: SimulationIntegrityStatus;
  spectrum: SpectralDistributionResult;
  nexusGoals: NexusSyncGoal[];
  causalGraph: CausalGraphResult;
  virtualParticle: VirtualParticleResult;
  benchmarks: PublishedBenchmarkItem[];
  spotlightMetrics: SpotlightMetricItem[];
  activeMetricId: MetricSpotlightId | null;
  onActivateMetric: (metric: SpotlightMetricItem) => void;
  notebookCells: NotebookSegmentCell[];
  onDownloadNotebook: () => void;
  activeTab?: AnalyticalTabId;
  onChangeTab?: (tab: AnalyticalTabId) => void;
  onSyncGoalsToNexus?: () => void;
  isDark: boolean;
}

function formatCompact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(n);
}

interface CardHeaderProps {
  id: string;
  title: string;
  badgeText: string;
  icon: ReactNode;
  accentColor: string;
  subView: CardSubView;
  onChangeSubView: (v: CardSubView) => void;
  isDark: boolean;
}

function CardHeader({
  id,
  title,
  badgeText,
  icon,
  accentColor,
  subView,
  onChangeSubView,
  isDark,
}: CardHeaderProps) {
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-inherit">
      <div className="flex items-center gap-2 min-w-0">
        <span
          className="inline-flex items-center justify-center w-6 h-6 rounded-md shrink-0"
          style={{
            backgroundColor: isDark ? `${accentColor}22` : `${accentColor}16`,
            color: accentColor,
          }}
          aria-hidden="true"
        >
          {icon}
        </span>
        <div className="min-w-0">
          <h3 className={`text-sm font-semibold truncate ${titleCol}`}>{title}</h3>
          <div className={`text-[11px] font-mono-tabular truncate ${mutedCol}`}>{badgeText}</div>
        </div>
      </div>

      <div
        role="tablist"
        aria-label={`Modo do card ${title}`}
        className={`inline-flex items-center rounded-md border p-0.5 shrink-0 ${
          isDark ? 'border-slate-700 bg-slate-950' : 'border-stone-300 bg-[#ECE8DE]'
        }`}
      >
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'resumo'}
          onClick={() => onChangeSubView('resumo')}
          className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
            subView === 'resumo'
              ? isDark
                ? 'bg-slate-800 text-slate-100'
                : 'bg-white text-stone-950 shadow-xs'
              : mutedCol
          }`}
        >
          Visual &amp; Parâmetros
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={subView === 'detalhes'}
          data-testid={`${id}-detalhes-tab`}
          onClick={() => onChangeSubView('detalhes')}
          className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
            subView === 'detalhes'
              ? isDark
                ? 'bg-slate-800 text-slate-100'
                : 'bg-white text-stone-950 shadow-xs'
              : mutedCol
          }`}
        >
          Detalhes
        </button>
      </div>
    </div>
  );
}

export function AnalyticalCharts({
  params,
  onChangeParams,
  aesthetic,
  onChangeAesthetic,
  onResampleThreeBody,
  onRestoreStability,
  onResetDefaults,
  tensor,
  sparse,
  hamiltonian,
  threeBody,
  integrity,
  spectrum,
  nexusGoals,
  causalGraph,
  virtualParticle,
  benchmarks,
  spotlightMetrics,
  activeMetricId,
  onActivateMetric,
  notebookCells,
  onDownloadNotebook,
  activeTab: controlledTab,
  onChangeTab,
  onSyncGoalsToNexus,
  isDark,
}: AnalyticalChartsProps) {
  const [internalTab, setInternalTab] = useState<AnalyticalTabId>('visao_geral');
  const [spotlightExpanded, setSpotlightExpanded] = useState<boolean>(false);
  const [hoverMetricIdx, setHoverMetricIdx] = useState<number>(0);
  const [notebookSegment, setNotebookSegment] = useState<'manuscrito' | 'algoritmo' | 'computacao'>(
    'manuscrito',
  );

  // Per-card Visual & Parâmetros vs Detalhes tab state
  const [cardViews, setCardViews] = useState<{
    variedade: CardSubView;
    jacobiano: CardSubView;
    espectro: CardSubView;
    dinamica: CardSubView;
  }>({
    variedade: 'resumo',
    jacobiano: 'resumo',
    espectro: 'resumo',
    dinamica: 'resumo',
  });

  const setCardView = (card: keyof typeof cardViews, view: CardSubView) =>
    setCardViews((prev) => ({ ...prev, [card]: view }));

  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (next: AnalyticalTabId) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };

  const updateParam = <K extends keyof ManifoldParams>(key: K, val: ManifoldParams[K]) => {
    onChangeParams({ ...params, [key]: val });
  };

  const palette = AESTHETIC_PALETTES[aesthetic.preset];
  const colorManifold = isDark ? '#38BDF8' : '#1D4ED8';
  const colorJacobian = isDark ? '#FB7185' : '#DC2626';
  const colorHomotopy = isDark ? '#FBBF24' : '#C2410C';
  const colorSparse = isDark ? '#A78BFA' : '#7C3AED';
  const colorDynamics = integrity.broken
    ? '#E11D48'
    : isDark
      ? '#34D399'
      : '#047857';

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const cardBg = isDark ? 'bg-slate-900/65' : 'bg-white';
  const insetBg = isDark ? 'border-slate-800 bg-slate-950/75' : 'border-stone-300 bg-[#FAF8F2]';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';
  const monoCol = isDark ? 'text-slate-200' : 'text-stone-900';

  // Build SVG path for Mercator Series Truncation Error log10 curve
  const errW = 280;
  const errH = 112;
  const padL = 32;
  const padR = 12;
  const padT = 12;
  const padB = 20;

  const logErrors = sparse.ordersCurve.map((pt) =>
    Math.max(-8, Math.min(0, Math.log10(Math.max(1e-8, pt.logError)))),
  );
  const minLog = -7.5;
  const maxLog = 0;

  const errPoints = sparse.ordersCurve.map((pt, idx) => {
    const x = padL + (idx / 5) * (errW - padL - padR);
    const y = padT + ((maxLog - logErrors[idx]) / (maxLog - minLog)) * (errH - padT - padB);
    return { x, y, order: pt.order, err: pt.logError };
  });

  const errPath = errPoints
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  // Phase Portrait (q1, p1): Verlet vs Euler
  const phaseW = 240;
  const phaseH = 132;
  const cx = phaseW * 0.5;
  const cy = phaseH * 0.5;
  const maxAbs = Math.max(
    1.2,
    ...hamiltonian.trajectory.map((pt) =>
      Math.max(Math.abs(pt.q1), Math.abs(pt.p1), Math.min(2.6, Math.abs(pt.eulerQ1))),
    ),
  );
  const scalePhase = 48 / maxAbs;

  const verletPath = hamiltonian.trajectory
    .map((pt, i) => {
      const x = cx + pt.q1 * scalePhase;
      const y = cy - pt.p1 * scalePhase;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const eulerPath = hamiltonian.trajectory
    .filter((_, i) => i % 2 === 0)
    .map((pt, i) => {
      const x = cx + Math.max(-2.5, Math.min(2.5, pt.eulerQ1)) * scalePhase;
      const y = cy - Math.max(-2.5, Math.min(2.5, pt.eulerP1)) * scalePhase;
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  // Energy Drift SVG strip
  const driftW = 240;
  const driftH = 54;
  const e0 = Math.max(1e-6, hamiltonian.initialEnergy);
  const maxDriftScale = Math.max(0.05, Math.min(1.5, hamiltonian.maxEulerRelDrift));

  const verletDriftPath = hamiltonian.trajectory
    .filter((_, i) => i % 2 === 0)
    .map((pt, i, arr) => {
      const x = 8 + (i / Math.max(1, arr.length - 1)) * (driftW - 16);
      const rel = Math.abs(pt.energy - e0) / e0;
      const y = driftH - 10 - Math.min(1, rel / maxDriftScale) * (driftH - 20);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const eulerDriftPath = hamiltonian.trajectory
    .filter((_, i) => i % 2 === 0)
    .map((pt, i, arr) => {
      const x = 8 + (i / Math.max(1, arr.length - 1)) * (driftW - 16);
      const rel = Math.abs(pt.eulerEnergy - e0) / e0;
      const y = driftH - 10 - Math.min(1, rel / maxDriftScale) * (driftH - 20);
      return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
    })
    .join(' ');

  const gridDim = Math.max(8, Math.min(32, Math.round(Math.sqrt(sparse.dimension))));

  // 3-Body XY planar orbits + p(%) threshold curve
  const isThreeBody = params.pairId === 'three_body_chaotic';
  const tbMaxAbs = isThreeBody
    ? Math.max(
        1.1,
        ...threeBody.bodies.flatMap((b) =>
          b.trail.map((pt) => Math.max(Math.abs(pt.x), Math.abs(pt.y))),
        ),
      )
    : 1.2;
  const tbScale = 48 / tbMaxAbs;
  const tbPaths = isThreeBody
    ? threeBody.bodies.map((b) => ({
        id: b.id,
        label: b.label,
        color: b.color,
        endX: cx + b.pos.x * tbScale,
        endY: cy - b.pos.y * tbScale,
        d: b.trail
          .map((pt, idx) => {
            const x = cx + pt.x * tbScale;
            const y = cy - pt.y * tbScale;
            return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join(' '),
      }))
    : [];

  const pSeries = threeBody.energySeries;
  const pCurvePath =
    pSeries.length > 0
      ? pSeries
          .map((pt, idx) => {
            const x = 8 + (idx / Math.max(1, pSeries.length - 1)) * (driftW - 16);
            const y = driftH - 6 - (Math.max(0, Math.min(100, pt.pPercent)) / 100) * (driftH - 12);
            return `${idx === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y.toFixed(1)}`;
          })
          .join(' ')
      : '';
  const pThresholdY = driftH - 6 - (5 / 100) * (driftH - 12);

  // =========================================================================
  // CARD 01 · Variedades & Homotopia (M₀ → M₁) + Parâmetros agrupados
  // =========================================================================
  const varietyCard = (
    <div
      id="secao-variedade"
      className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}
    >
      <CardHeader
        id="variedade"
        title="01. Variedades & Homotopia"
        badgeText={`t=${params.homotopyT.toFixed(2)} · λ=${params.nonlinearity.toFixed(2)} · p₀=(${tensor.originPoint.x.toFixed(2)}, ${tensor.originPoint.y.toFixed(2)}, ${tensor.originPoint.z.toFixed(2)})`}
        icon={<Layers className="w-3.5 h-3.5" />}
        accentColor={colorManifold}
        subView={cardViews.variedade}
        onChangeSubView={(v) => setCardView('variedade', v)}
        isDark={isDark}
      />

      {cardViews.variedade === 'resumo' ? (
        <div className="space-y-3">
          {/* Scenario selector grouped right with its domain */}
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="manifold-pair-select"
              className={`text-[11px] font-medium shrink-0 ${mutedCol}`}
            >
              Domínio:
            </label>
            <select
              id="manifold-pair-select"
              value={params.pairId}
              onChange={(e) => updateParam('pairId', e.target.value as ManifoldPairId)}
              className={`flex-1 min-w-[180px] rounded-md border px-2.5 py-1.5 text-xs font-medium outline-none ${
                isDark
                  ? 'bg-slate-950 border-slate-700 text-slate-100 focus:border-sky-500'
                  : 'bg-[#FAF8F2] border-stone-300 text-stone-950 focus:border-blue-800'
              }`}
            >
              <option value="three_body_chaotic">3 Corpos Gravitacionais (Velocity-Verlet)</option>
              <option value="nexus_state_field">NEXUS · Superfície + Nós Contextuais</option>
              <option value="gaussian_hyperbolic">Sino Gaussiano → Sela Hiperbólica</option>
              <option value="torus_paraboloid">Cúpula Toroidal → Folha Logarítmica</option>
              <option value="wave_saddle">Onda Harmônica → Paraboloide Convexo</option>
              <option value="transverse_wave_canoe">Canoa na Onda Transversal</option>
            </select>

            {isThreeBody && !aesthetic.layers.showHomotopy && (
              <button
                type="button"
                data-testid="reveal-surface-controls-btn"
                onClick={() =>
                  onChangeAesthetic({
                    ...aesthetic,
                    layers: { ...aesthetic.layers, showHomotopy: true, showPaperMap: true },
                  })
                }
                className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer whitespace-nowrap ${
                  isDark
                    ? 'border-sky-500/50 bg-sky-500/10 text-sky-300 hover:bg-sky-500/20'
                    : 'border-blue-800/40 bg-blue-50 text-blue-900 hover:bg-blue-100'
                }`}
              >
                + Carta H(t) no 3D
              </button>
            )}
          </div>

          {/* Visual Homotopy Bridge Strip */}
          <div className={`rounded-md border p-2.5 space-y-1.5 ${insetBg}`}>
            <div className="flex items-center justify-between text-[11px] font-mono-tabular">
              <span style={{ color: palette.m0Stroke }}>M₀ (κ={params.curvatureM0.toFixed(2)})</span>
              <span className={`font-semibold ${titleCol}`}>
                H(t={params.homotopyT.toFixed(2)})
              </span>
              <span style={{ color: palette.m1Stroke }}>M₁ (κ={params.curvatureM1.toFixed(2)})</span>
            </div>
            <div className={`h-2 w-full rounded-sm overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-stone-300'}`}>
              <div
                className="h-full transition-all duration-150"
                style={{
                  width: `${Math.round(params.homotopyT * 100)}%`,
                  background: `linear-gradient(90deg, ${palette.m0Stroke}, ${palette.homotopyStroke}, ${palette.m1Stroke})`,
                }}
              />
            </div>
          </div>

          {/* Grouped Manifold & Homotopy Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <ParamSlider
              id="slider-homotopy-t"
              label="Homotopia (t)"
              value={params.homotopyT}
              min={0}
              max={1}
              step={0.01}
              accentColor={colorHomotopy}
              onChange={(v) => updateParam('homotopyT', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-nonlinearity"
              label="Desvio Não Linear (λ)"
              value={params.nonlinearity}
              min={-1.2}
              max={1.2}
              step={0.05}
              accentColor={colorHomotopy}
              onChange={(v) => updateParam('nonlinearity', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-curv-m0"
              label="Curvatura M₀"
              value={params.curvatureM0}
              min={0.3}
              max={1.8}
              step={0.05}
              accentColor={palette.m0Stroke}
              onChange={(v) => updateParam('curvatureM0', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-curv-m1"
              label="Curvatura M₁"
              value={params.curvatureM1}
              min={0.3}
              max={1.8}
              step={0.05}
              accentColor={palette.m1Stroke}
              onChange={(v) => updateParam('curvatureM1', v)}
              isDark={isDark}
            />
          </div>

          {params.pairId === 'transverse_wave_canoe' && (
            <div className={`rounded-md border p-2.5 grid grid-cols-1 sm:grid-cols-3 gap-2.5 ${insetBg}`}>
              <ParamSlider
                id="slider-wave-amp"
                label="Amplitude Onda"
                value={params.waveAmplitude}
                min={0.12}
                max={0.8}
                step={0.02}
                accentColor={colorManifold}
                onChange={(v) => updateParam('waveAmplitude', v)}
                isDark={isDark}
              />
              <ParamSlider
                id="slider-wave-kx"
                label="Freq. Onda (k_x)"
                value={params.waveFrequencyX}
                min={1.0}
                max={3.8}
                step={0.1}
                accentColor={colorManifold}
                onChange={(v) => updateParam('waveFrequencyX', v)}
                isDark={isDark}
              />
              <ParamSlider
                id="slider-canoe-length"
                label="Comp. Canoa"
                value={params.canoeLength}
                min={0.5}
                max={1.35}
                step={0.04}
                accentColor={colorHomotopy}
                onChange={(v) => updateParam('canoeLength', v)}
                isDark={isDark}
              />
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 text-xs">
          <div className={`rounded-md border p-3 space-y-1.5 font-mono-tabular ${insetBg}`}>
            <div className="flex justify-between">
              <span className={mutedCol}>Ponto de origem p₀</span>
              <span className={titleCol}>
                ({tensor.originPoint.x.toFixed(4)}, {tensor.originPoint.y.toFixed(4)},{' '}
                {tensor.originPoint.z.toFixed(4)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className={mutedCol}>Normal à superfície n_M</span>
              <span className={monoCol}>
                ({tensor.normalM.x.toFixed(3)}, {tensor.normalM.y.toFixed(3)},{' '}
                {tensor.normalM.z.toFixed(3)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className={mutedCol}>Base tangente e_u</span>
              <span className={monoCol}>
                ({tensor.tangentU.x.toFixed(3)}, {tensor.tangentU.y.toFixed(3)},{' '}
                {tensor.tangentU.z.toFixed(3)})
              </span>
            </div>
            <div className="flex justify-between">
              <span className={mutedCol}>Base tangente e_v</span>
              <span className={monoCol}>
                ({tensor.tangentV.x.toFixed(3)}, {tensor.tangentV.y.toFixed(3)},{' '}
                {tensor.tangentV.z.toFixed(3)})
              </span>
            </div>
          </div>
          <p className={`text-[11px] leading-relaxed ${mutedCol}`}>
            Homotopia C^∞: H(u,v;t) = (1 − α)M₀ + αM₁ + β(t,λ)·Φ_ponte. Os vetores (e_u, e_v, n_M) são calculados por diferenças finitas centradas em (u₀, v₀).
          </p>
          <button
            type="button"
            onClick={onResetDefaults}
            className={`text-[11px] font-medium underline underline-offset-2 cursor-pointer ${mutedCol}`}
          >
            Restaurar parâmetros padrão
          </button>
        </div>
      )}
    </div>
  );

  // =========================================================================
  // CARD 02 · Jacobiano Local J⁻¹(p₀) & Plano Afim ∂H + Parâmetros agrupados
  // =========================================================================
  const transversalityPct = Math.round(Math.abs(tensor.transversalityCos) * 100);
  const tensorCard = (
    <div
      id="secao-tensor-inverso"
      className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}
    >
      <CardHeader
        id="jacobiano"
        title="02. Jacobiano Local J⁻¹(p₀) & Plano ∂H"
        badgeText={`det(g)=${tensor.metricDet.toFixed(3)} · κ(g)=${tensor.conditionNumber.toFixed(2)} · ϕ=${tensor.hyperplaneSignedDist >= 0 ? '+' : ''}${tensor.hyperplaneSignedDist.toFixed(2)}`}
        icon={<Crosshair className="w-3.5 h-3.5" />}
        accentColor={colorJacobian}
        subView={cardViews.jacobiano}
        onChangeSubView={(v) => setCardView('jacobiano', v)}
        isDark={isDark}
      />

      {cardViews.jacobiano === 'resumo' ? (
        <div className="space-y-3">
          {/* Compact Visual KPIs + Transversality Gauge */}
          <div className={`rounded-md border p-2.5 space-y-2 ${insetBg}`}>
            <div className="grid grid-cols-3 gap-2 text-xs font-mono-tabular">
              <div>
                <div className={`text-[10px] ${mutedCol}`}>det(g)</div>
                <div className={`font-semibold ${titleCol}`}>{tensor.metricDet.toFixed(4)}</div>
              </div>
              <div>
                <div className={`text-[10px] ${mutedCol}`}>Cond. κ(g)</div>
                <div className={`font-semibold ${titleCol}`}>{tensor.conditionNumber.toFixed(3)}</div>
              </div>
              <div>
                <div className={`text-[10px] ${mutedCol}`}>Dist. ∂H ϕ(p₀)</div>
                <div className={`font-semibold ${titleCol}`}>
                  {tensor.hyperplaneSignedDist >= 0 ? '+' : ''}
                  {tensor.hyperplaneSignedDist.toFixed(3)}
                </div>
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10px] font-mono-tabular">
                <span className={mutedCol}>Transversalidade |⟨n_M, n⟩|</span>
                <span className={`font-semibold ${titleCol}`}>
                  {tensor.transversalityCos.toFixed(3)} ({transversalityPct}%)
                </span>
              </div>
              <div className={`h-1.5 w-full rounded-sm overflow-hidden ${isDark ? 'bg-slate-800' : 'bg-stone-300'}`}>
                <div
                  className="h-full transition-all duration-150"
                  style={{ width: `${transversalityPct}%`, backgroundColor: colorJacobian }}
                />
              </div>
            </div>
          </div>

          {/* Grouped Origin & Hyperplane Sliders */}
          <div className="grid grid-cols-2 gap-3">
            <ParamSlider
              id="slider-origin-u"
              label="Coord. u₀"
              value={params.originU}
              min={-1.1}
              max={1.1}
              step={0.05}
              accentColor={colorHomotopy}
              onChange={(v) => updateParam('originU', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-origin-v"
              label="Coord. v₀"
              value={params.originV}
              min={-1.1}
              max={1.1}
              step={0.05}
              accentColor={colorHomotopy}
              onChange={(v) => updateParam('originV', v)}
              isDark={isDark}
            />
          </div>

          <ParamSlider
            id="slider-hp-angle"
            label="Azimute Normal n (∂H)"
            value={params.hyperplaneAngle}
            min={0}
            max={360}
            step={2}
            unit="°"
            precision={0}
            accentColor={colorJacobian}
            onChange={(v) => updateParam('hyperplaneAngle', v)}
            isDark={isDark}
          />

          <div className="grid grid-cols-2 gap-3">
            <ParamSlider
              id="slider-hp-tilt"
              label="Inclinação θ (∂H)"
              value={params.hyperplaneTilt}
              min={15}
              max={85}
              step={1}
              unit="°"
              precision={0}
              accentColor={colorJacobian}
              onChange={(v) => updateParam('hyperplaneTilt', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-hp-offset"
              label="Viés b (⟨n,x⟩+b=0)"
              value={params.hyperplaneOffset}
              min={-1.0}
              max={1.0}
              step={0.04}
              accentColor={colorJacobian}
              onChange={(v) => updateParam('hyperplaneOffset', v)}
              isDark={isDark}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <div className="space-y-1">
            <div className={mutedCol}>Matriz Jacobiana Inversa J⁻¹(p₀) (verificada J·J⁻¹ = I₃)</div>
            <div className={`rounded border p-2.5 font-mono-tabular ${insetBg}`}>
              {tensor.inverseTensor3x3.map((row, rIdx) => (
                <div key={rIdx} className="grid grid-cols-3 gap-2 text-right py-0.5">
                  {row.map((val, cIdx) => (
                    <span key={cIdx} className={monoCol}>
                      {val >= 0 ? ' ' : ''}
                      {val.toFixed(4)}
                    </span>
                  ))}
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            <div className={`rounded border p-2 font-mono-tabular ${insetBg}`}>
              <div className={`text-[10px] ${mutedCol}`}>Métrica Induzida g_ij</div>
              <div>
                [{tensor.metricG[0][0].toFixed(3)}, {tensor.metricG[0][1].toFixed(3)}]
              </div>
              <div>
                [{tensor.metricG[1][0].toFixed(3)}, {tensor.metricG[1][1].toFixed(3)}]
              </div>
            </div>
            <div className={`rounded border p-2 font-mono-tabular ${insetBg}`}>
              <div className={`text-[10px] ${mutedCol}`}>Normal Unitária n (∂H)</div>
              <div>
                ({tensor.hyperplaneNormal.x.toFixed(2)}, {tensor.hyperplaneNormal.y.toFixed(2)},{' '}
                {tensor.hyperplaneNormal.z.toFixed(2)})
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  // =========================================================================
  // CARD 03 · Série ln(1+u), Matriz CSR & Espectro + Parâmetros agrupados
  // =========================================================================
  const sparseCard = (
    <div
      id="secao-corpus-esparso"
      className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}
    >
      <CardHeader
        id="espectro"
        title="03. Série ln(1+u), CSR & Espectro"
        badgeText={`${sparse.speedupFactor.toFixed(1)}× menos ops · ε_${params.seriesOrder}=${sparse.truncationError.toExponential(1)} · max|λ|=${spectrum.spectralRadius.toFixed(2)}`}
        icon={<Grid3x3 className="w-3.5 h-3.5" />}
        accentColor={colorSparse}
        subView={cardViews.espectro}
        onChangeSubView={(v) => setCardView('espectro', v)}
        isDark={isDark}
      />

      {cardViews.espectro === 'resumo' ? (
        <div className="space-y-3">
          {/* Visual 1: Mercator convergence + CSR Spy Matrix */}
          <div className="grid grid-cols-[1fr_76px] gap-3 items-center">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[11px]">
                <span className={mutedCol}>Erro Mercator log₁₀|ε_N|</span>
                <span className={`font-mono-tabular ${monoCol}`}>
                  ρ = {sparse.convergenceRadius.toFixed(2)}
                </span>
              </div>
              <svg
                viewBox={`0 0 ${errW} ${errH}`}
                className="w-full h-24 overflow-visible"
                role="img"
                aria-label="Gráfico de convergência da série de Mercator"
              >
                <line
                  x1={padL}
                  y1={padT}
                  x2={padL}
                  y2={errH - padB}
                  stroke={isDark ? '#334155' : '#cbd5e1'}
                  strokeWidth="1"
                />
                <line
                  x1={padL}
                  y1={errH - padB}
                  x2={errW - padR}
                  y2={errH - padB}
                  stroke={isDark ? '#334155' : '#cbd5e1'}
                  strokeWidth="1"
                />
                <path d={errPath} fill="none" stroke={colorSparse} strokeWidth="2" />
                {errPoints.map((pt) => {
                  const active = pt.order === params.seriesOrder;
                  return (
                    <g key={pt.order}>
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={active ? 4.5 : 2.8}
                        fill={active ? colorHomotopy : colorSparse}
                      />
                      <text
                        x={pt.x}
                        y={errH - 5}
                        textAnchor="middle"
                        fontSize="9"
                        fill={isDark ? '#94a3b8' : '#44403c'}
                        fontFamily="IBM Plex Mono, monospace"
                      >
                        N={pt.order}
                      </text>
                    </g>
                  );
                })}
                <text
                  x={padL - 4}
                  y={padT + 6}
                  textAnchor="end"
                  fontSize="8"
                  fill={isDark ? '#94a3b8' : '#44403c'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  10⁰
                </text>
                <text
                  x={padL - 4}
                  y={errH - padB}
                  textAnchor="end"
                  fontSize="8"
                  fill={isDark ? '#94a3b8' : '#44403c'}
                  fontFamily="IBM Plex Mono, monospace"
                >
                  10⁻⁷
                </text>
              </svg>
            </div>

            <svg
              viewBox={`0 0 ${gridDim} ${gridDim}`}
              className={`w-[72px] h-[72px] rounded border ${insetBg}`}
              aria-label="Padrão de esparsidade CSR"
            >
              {sparse.spyEntries.map((e, i) => (
                <rect
                  key={i}
                  x={e.col}
                  y={e.row}
                  width={1}
                  height={1}
                  fill={e.value >= 0 ? colorManifold : colorSparse}
                />
              ))}
            </svg>
          </div>

          {/* Grouped Sparse & Series Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <ParamSlider
              id="slider-series-order"
              label="Ordem (N)"
              value={params.seriesOrder}
              min={1}
              max={6}
              step={1}
              precision={0}
              accentColor={colorSparse}
              onChange={(v) => updateParam('seriesOrder', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-corpus-dim"
              label="Dimensão (D)"
              value={params.corpusDim}
              min={64}
              max={4096}
              step={64}
              precision={0}
              accentColor={colorSparse}
              onChange={(v) => updateParam('corpusDim', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-sparsity"
              label="Esparsidade (σ)"
              value={params.sparsity * 100}
              min={75}
              max={99}
              step={1}
              unit="%"
              precision={0}
              accentColor={colorSparse}
              onChange={(v) => updateParam('sparsity', v / 100)}
              isDark={isDark}
            />
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          <div className={`rounded border p-2.5 space-y-1.5 font-mono-tabular ${insetBg}`}>
            <div className="flex justify-between">
              <span className={mutedCol}>Custo Denso O(D²)</span>
              <span className={monoCol}>{formatCompact(sparse.denseFlops)} ops</span>
            </div>
            <div className="flex justify-between">
              <span className={mutedCol}>Série Esparsa O(nnz·N)</span>
              <span className={`font-semibold ${titleCol}`}>
                {formatCompact(sparse.sparseFlops)} ops (nnz={sparse.nnz})
              </span>
            </div>
            <div className="flex justify-between">
              <span className={mutedCol}>Autovalores exatos sym(J⁻¹)</span>
              <span className={titleCol}>
                [{spectrum.principalEigenvalues.map((v) => v.toFixed(3)).join(', ')}]
              </span>
            </div>
            <div className="flex justify-between">
              <span className={mutedCol}>Autovalores exatos g (2×2)</span>
              <span className={monoCol}>
                [{spectrum.metricEigenvalues.map((v) => v.toFixed(3)).join(', ')}]
              </span>
            </div>
          </div>

          <EigenvalueScatterPlot spectrum={spectrum} isDark={isDark} compact />

          <p className={`text-[11px] leading-relaxed ${mutedCol}`}>
            Nota de rigor: λ₁, λ₂, λ₃ são autovalores exatos de sym(J⁻¹) (Cardano 3×3) e os 2×2 de g; os pontos μᵢ representam modos esparsos CSR com perturbação paramétrica.
          </p>
        </div>
      )}
    </div>
  );

  // =========================================================================
  // CARD 04 · Dinâmica Simplética / 3 Corpos & Limiar p ≥ 5% + Parâmetros
  // =========================================================================
  const dynamicsCard = (
    <div
      id="secao-hamiltoniana"
      className={`rounded-lg border p-4 space-y-3 ${
        integrity.broken
          ? isDark
            ? 'border-rose-500/80 bg-rose-950/25'
            : 'border-rose-500 bg-rose-50/70'
          : `${borderCol} ${cardBg}`
      }`}
    >
      <CardHeader
        id="dinamica"
        title={isThreeBody ? '04. 3 Corpos & Limiar p ≥ 5%' : '04. Hamiltoniana & Limiar p ≥ 5%'}
        badgeText={
          integrity.broken
            ? `✕ RUPTURA · p=${integrity.pPercent.toFixed(1)}% < 5%`
            : isThreeBody
              ? `r_min=${threeBody.minPairDistance.toFixed(3)} · |ΔE|/E₀=${(threeBody.energyDriftRel * 100).toExponential(1)}% · p=${integrity.pPercent.toFixed(1)}%`
              : `Verlet ${(hamiltonian.maxVerletRelDrift * 100).toExponential(1)}% vs Euler ${(hamiltonian.maxEulerRelDrift * 100).toFixed(1)}% · p=${integrity.pPercent.toFixed(1)}%`
        }
        icon={<Activity className="w-3.5 h-3.5" />}
        accentColor={colorDynamics}
        subView={cardViews.dinamica}
        onChangeSubView={(v) => setCardView('dinamica', v)}
        isDark={isDark}
      />

      {integrity.broken && integrity.breakReason && (
        <div
          className={`flex flex-wrap items-center justify-between gap-2 rounded border px-2.5 py-2 text-[11px] font-mono-tabular ${
            isDark
              ? 'border-rose-500/60 bg-rose-950/60 text-rose-200'
              : 'border-rose-400 bg-rose-100 text-rose-950'
          }`}
        >
          <span>{integrity.breakReason}</span>
          <button
            type="button"
            onClick={onRestoreStability}
            className="px-2 py-1 text-[11px] font-semibold rounded bg-rose-600 text-white hover:bg-rose-500 cursor-pointer shrink-0"
          >
            Restaurar p ≥ 5%
          </button>
        </div>
      )}

      {cardViews.dinamica === 'resumo' ? (
        <div className="space-y-3">
          {/* Visual Plot: 3-Body XY Orbits OR Symplectic Phase Portrait */}
          {isThreeBody ? (
            <div className="grid grid-cols-2 gap-3 items-center">
              <svg
                viewBox={`0 0 ${phaseW} ${phaseH}`}
                className={`w-full h-28 rounded border ${insetBg}`}
                role="img"
                aria-label="Trajetórias planares do problema dos 3 corpos"
              >
                <line x1={0} y1={cy} x2={phaseW} y2={cy} stroke={isDark ? '#1e293b' : '#cbd5e1'} strokeWidth="1" />
                <line x1={cx} y1={0} x2={cx} y2={phaseH} stroke={isDark ? '#1e293b' : '#cbd5e1'} strokeWidth="1" />
                {tbPaths.map((bp) => (
                  <g key={bp.id}>
                    <path d={bp.d} fill="none" stroke={bp.color} strokeWidth="1.7" opacity="0.9" />
                    <circle cx={bp.endX} cy={bp.endY} r="3.6" fill={bp.color} />
                  </g>
                ))}
                {threeBody.broken && threeBody.breakPoint && (
                  <g
                    transform={`translate(${(cx + threeBody.breakPoint.x * tbScale).toFixed(1)}, ${(cy - threeBody.breakPoint.y * tbScale).toFixed(1)})`}
                  >
                    <circle r="6" fill="none" stroke="#E11D48" strokeWidth="1.6" />
                    <line x1="-4" y1="-4" x2="4" y2="4" stroke="#E11D48" strokeWidth="1.8" />
                    <line x1="4" y1="-4" x2="-4" y2="4" stroke="#E11D48" strokeWidth="1.8" />
                  </g>
                )}
              </svg>

              <div className="space-y-2">
                <div className={`text-[11px] ${mutedCol}`}>Estabilidade p (%) vs Limiar 5%</div>
                <svg
                  viewBox={`0 0 ${driftW} ${driftH}`}
                  className={`w-full h-14 rounded border ${insetBg}`}
                  role="img"
                  aria-label="Curva de estabilidade p porcento com limiar de ruptura 5%"
                >
                  <line
                    x1={6}
                    y1={pThresholdY}
                    x2={driftW - 6}
                    y2={pThresholdY}
                    stroke="#E11D48"
                    strokeWidth="1.1"
                    strokeDasharray="3 2"
                  />
                  <path
                    d={pCurvePath}
                    fill="none"
                    stroke={integrity.broken ? '#E11D48' : colorDynamics}
                    strokeWidth="2"
                  />
                </svg>
                <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
                  <span className={mutedCol}>Índice div. (est.)</span>
                  <span className={`font-semibold ${titleCol}`}>
                    {threeBody.lyapunovExponent.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 items-center">
              <svg
                viewBox={`0 0 ${phaseW} ${phaseH}`}
                className={`w-full h-28 rounded border ${insetBg}`}
                role="img"
                aria-label="Retrato de fase simplético fechado versus Euler"
              >
                <line x1={0} y1={cy} x2={phaseW} y2={cy} stroke={isDark ? '#1e293b' : '#cbd5e1'} strokeWidth="1" />
                <line x1={cx} y1={0} x2={cx} y2={phaseH} stroke={isDark ? '#1e293b' : '#cbd5e1'} strokeWidth="1" />
                <path
                  d={eulerPath}
                  fill="none"
                  stroke={isDark ? '#FC6255' : '#B91C1C'}
                  strokeWidth="1.2"
                  strokeDasharray="3 3"
                  opacity="0.75"
                />
                <path
                  d={verletPath}
                  fill="none"
                  stroke={colorDynamics}
                  strokeWidth="2"
                  strokeDasharray={integrity.broken ? '4 3' : undefined}
                />
              </svg>

              <div className="space-y-1.5">
                <div className={`text-[11px] ${mutedCol}`}>Deriva |ΔH|/H₀ (Verlet vs Euler)</div>
                <svg
                  viewBox={`0 0 ${driftW} ${driftH}`}
                  className={`w-full h-14 rounded border ${insetBg}`}
                  role="img"
                  aria-label="Comparação de conservação de energia Verlet vs Euler"
                >
                  <path
                    d={eulerDriftPath}
                    fill="none"
                    stroke={isDark ? '#FC6255' : '#B91C1C'}
                    strokeWidth="1.3"
                    strokeDasharray="3 2"
                  />
                  <path d={verletDriftPath} fill="none" stroke={colorDynamics} strokeWidth="2" />
                </svg>
                <div className="flex justify-between text-[11px] font-mono-tabular">
                  <span style={{ color: colorDynamics }}>
                    Verlet {(hamiltonian.maxVerletRelDrift * 100).toExponential(1)}%
                  </span>
                  <span style={{ color: isDark ? '#FC6255' : '#B91C1C' }}>
                    Euler {(hamiltonian.maxEulerRelDrift * 100).toFixed(1)}%
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* 3-Body specific parameters grouped right here */}
          {isThreeBody && (
            <div
              data-testid="three-body-controls"
              className={`rounded-md border p-2.5 space-y-2.5 ${insetBg}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  id="three-body-init-select"
                  aria-label="Condição Inicial dos 3 Corpos"
                  value={params.threeBody.initMode}
                  onChange={(e) => {
                    const nextMode = e.target.value as ThreeBodyInitMode;
                    updateParam('threeBody', {
                      ...params.threeBody,
                      initMode: nextMode,
                      initialPositions: undefined,
                      initialVelocities: undefined,
                    });
                  }}
                  className={`flex-1 min-w-[170px] rounded border px-2 py-1 text-xs font-medium outline-none ${
                    isDark
                      ? 'bg-slate-900 border-slate-700 text-slate-100'
                      : 'bg-white border-stone-300 text-stone-950'
                  }`}
                >
                  <option value="indefinido">Inicial Indefinido (Amostra σ₀)</option>
                  <option value="figura8">Chenciner–Montgomery Figura-8</option>
                  <option value="lagrange">Equilíbrio de Lagrange (1772)</option>
                  <option value="colisao_critica">Encontro Próximo (Limiar p &lt; 5%)</option>
                </select>
                <button
                  type="button"
                  onClick={onResampleThreeBody}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer whitespace-nowrap ${
                    isDark
                      ? 'border-slate-700 text-sky-300 hover:bg-slate-800'
                      : 'border-stone-300 bg-white text-blue-900 hover:bg-stone-100'
                  }`}
                >
                  <Shuffle className="w-3 h-3" />
                  <span>Sortear</span>
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <ParamSlider
                  id="slider-tb-sigma"
                  label="Incerteza Inicial (σ₀)"
                  value={params.threeBody.uncertaintySigma}
                  min={0.05}
                  max={1.45}
                  step={0.05}
                  accentColor={colorHomotopy}
                  onChange={(v) =>
                    updateParam('threeBody', { ...params.threeBody, uncertaintySigma: v })
                  }
                  isDark={isDark}
                />
                <ParamSlider
                  id="slider-tb-softening"
                  label="Suavização (ε)"
                  value={params.threeBody.softening}
                  min={0.04}
                  max={0.32}
                  step={0.02}
                  accentColor={colorDynamics}
                  onChange={(v) =>
                    updateParam('threeBody', { ...params.threeBody, softening: v })
                  }
                  isDark={isDark}
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <ParamSlider
                  id="slider-tb-m1"
                  label="m₁"
                  value={params.threeBody.masses[0]}
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  accentColor={isDark ? '#38BDF8' : '#1D4ED8'}
                  onChange={(v) =>
                    updateParam('threeBody', {
                      ...params.threeBody,
                      masses: [v, params.threeBody.masses[1], params.threeBody.masses[2]],
                    })
                  }
                  isDark={isDark}
                />
                <ParamSlider
                  id="slider-tb-m2"
                  label="m₂"
                  value={params.threeBody.masses[1]}
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  accentColor={isDark ? '#FBBF24' : '#C2410C'}
                  onChange={(v) =>
                    updateParam('threeBody', {
                      ...params.threeBody,
                      masses: [params.threeBody.masses[0], v, params.threeBody.masses[2]],
                    })
                  }
                  isDark={isDark}
                />
                <ParamSlider
                  id="slider-tb-m3"
                  label="m₃"
                  value={params.threeBody.masses[2]}
                  min={0.4}
                  max={2.2}
                  step={0.05}
                  accentColor={isDark ? '#34D399' : '#047857'}
                  onChange={(v) =>
                    updateParam('threeBody', {
                      ...params.threeBody,
                      masses: [params.threeBody.masses[0], params.threeBody.masses[1], v],
                    })
                  }
                  isDark={isDark}
                />
              </div>
            </div>
          )}

          {/* Grouped Hamiltonian, Step Precision & Total Horizon Sliders */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
            <ParamSlider
              id="slider-p-factor"
              label="Confiança p (%)"
              value={params.pFactorPercent}
              min={0}
              max={100}
              step={0.5}
              unit="%"
              precision={1}
              accentColor={colorDynamics}
              onChange={(v) => updateParam('pFactorPercent', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-ham-coupling"
              label="Acoplamento (k)"
              value={params.hamiltonianCoupling}
              min={0.25}
              max={2.0}
              step={0.05}
              accentColor={colorDynamics}
              onChange={(v) => updateParam('hamiltonianCoupling', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-ham-step"
              label="Passo (Δτ)"
              value={params.hamiltonianStep}
              min={0.005}
              max={0.16}
              step={0.005}
              precision={3}
              accentColor={params.hamiltonianStep > 0.05 ? '#D97706' : colorDynamics}
              onChange={(v) => updateParam('hamiltonianStep', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-total-time"
              label="Tempo Total (T)"
              value={params.simulationDurationSec ?? 12.8}
              min={3.0}
              max={30.0}
              step={0.25}
              unit="s"
              precision={2}
              accentColor={colorManifold}
              onChange={(v) => updateParam('simulationDurationSec', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-ham-quartic"
              label="Quártico (λ₄)"
              value={params.hamiltonianQuartic}
              min={0}
              max={0.6}
              step={0.02}
              accentColor={colorDynamics}
              onChange={(v) => updateParam('hamiltonianQuartic', v)}
              isDark={isDark}
            />
            <ParamSlider
              id="slider-ham-barrier"
              label="Barreira ∂H"
              value={params.hamiltonianBarrier}
              min={0}
              max={0.8}
              step={0.02}
              accentColor={colorJacobian}
              onChange={(v) => updateParam('hamiltonianBarrier', v)}
              isDark={isDark}
            />
          </div>

          {/* Step Size Imprecision Alert */}
          {(params.hamiltonianStep > 0.05 ||
            hamiltonian.maxVerletRelDrift > 0.015 ||
            (isThreeBody && threeBody.energyDriftRel > 0.02)) && (
            <div
              role="alert"
              data-testid="step-imprecision-alert"
              className={`rounded-md border px-2.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 ${
                params.hamiltonianStep > 0.1
                  ? isDark
                    ? 'border-rose-500/70 bg-rose-950/35 text-rose-200'
                    : 'border-rose-500 bg-rose-50 text-rose-950'
                  : isDark
                    ? 'border-amber-500/60 bg-amber-950/30 text-amber-200'
                    : 'border-amber-600 bg-amber-50 text-amber-950'
              }`}
            >
              <div className="flex items-start gap-2 min-w-0 flex-1">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <div className="leading-snug">
                  <span className="font-semibold">
                    {params.hamiltonianStep > 0.1
                      ? 'Alerta de imprecisão alta'
                      : 'Aviso de imprecisão numérica'}
                  </span>{' '}
                  (Δτ={params.hamiltonianStep.toFixed(3)} · deriva Verlet{' '}
                  {(hamiltonian.maxVerletRelDrift * 100).toFixed(2)}%): passos grandes ampliam o erro
                  de truncamento O(Δτ²) e a deriva em Euler explícito.
                </div>
              </div>
              <button
                type="button"
                data-testid="tighten-step-btn"
                onClick={() => updateParam('hamiltonianStep', 0.03)}
                className={`px-2 py-1 rounded border font-mono-tabular font-semibold cursor-pointer whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'border-amber-400/70 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30'
                    : 'border-amber-800 bg-white text-amber-950 hover:bg-amber-100'
                }`}
              >
                Ajustar Δτ = 0.030
              </button>
            </div>
          )}

          {/* Suggested Initial Values for Total Time & Step */}
          <div className={`rounded-md border p-2 space-y-1.5 ${insetBg}`}>
            <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${titleCol}`}>
              <Clock className="w-3.5 h-3.5 shrink-0" style={{ color: colorManifold }} />
              <span>Valores iniciais sugeridos (Tempo Total &amp; Passo)</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {SUGGESTED_DURATION_PRESETS.map((preset) => {
                const isSelected =
                  Math.abs((params.simulationDurationSec ?? 12.8) - preset.durationSec) < 0.08;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    data-testid={`duration-preset-${preset.id}`}
                    title={preset.hint}
                    onClick={() =>
                      onChangeParams({
                        ...params,
                        simulationDurationSec: preset.durationSec,
                        hamiltonianStep: preset.recommendedStep,
                      })
                    }
                    className={`px-2 py-1 rounded border text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                      isSelected
                        ? isDark
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-blue-800 bg-blue-50 text-blue-950 font-semibold'
                        : isDark
                          ? 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600'
                          : 'border-stone-300 bg-white text-stone-900 hover:border-stone-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3 text-xs">
          {isThreeBody && (
            <div className={`rounded border p-2.5 font-mono-tabular text-[11px] space-y-1 ${insetBg}`}>
              <div>{threeBody.initialVectorSummary}</div>
              <div className={mutedCol}>
                estado = {threeBody.isInitialUndefined ? 'indefinido (amostra σ₀)' : threeBody.initMode} · r_min = {threeBody.minPairDistance.toFixed(4)}
              </div>
            </div>
          )}

          {/* Published Benchmarks right inside Dynamics Details */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {benchmarks.map((b) => (
              <div
                key={b.id}
                data-testid={`benchmark-card-${b.id}`}
                className={`rounded border p-2 space-y-1 text-[11px] ${
                  !b.applicableNow
                    ? `${insetBg} opacity-80`
                    : b.passed
                      ? isDark
                        ? 'border-emerald-500/45 bg-emerald-950/15'
                        : 'border-emerald-600/40 bg-emerald-50/70'
                      : isDark
                        ? 'border-rose-500/60 bg-rose-950/25'
                        : 'border-rose-400 bg-rose-50'
                }`}
              >
                <div className="flex items-center justify-between gap-1 font-semibold">
                  <span className={titleCol}>{b.domain}</span>
                  <span
                    className={`font-mono-tabular ${
                      !b.applicableNow
                        ? mutedCol
                        : b.passed
                          ? isDark
                            ? 'text-emerald-400'
                            : 'text-emerald-800'
                          : 'text-rose-600'
                    }`}
                  >
                    {!b.applicableNow ? 'INATIVO' : b.passed ? 'PASS' : 'ALERTA'}
                  </span>
                </div>
                <div className={mutedCol}>{b.reference}</div>
                <div className={`font-mono-tabular ${titleCol}`}>
                  {b.observedValue} ({b.residualText})
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => setActiveTab('causalidade')}
            className={`text-[11px] font-semibold underline underline-offset-2 cursor-pointer ${
              isDark ? 'text-sky-300' : 'text-blue-900'
            }`}
          >
            Abrir Cadeia de Restrições C1–C4 &amp; Notebook (.ipynb) →
          </button>
        </div>
      )}
    </div>
  );

  const tabs: Array<{ id: AnalyticalTabId; label: string }> = [
    { id: 'visao_geral', label: 'Painéis & Parâmetros (4)' },
    { id: 'causalidade', label: 'Restrições C1–C4 & Benchmarks' },
    { id: 'espectro', label: 'Espectro & Autovalores' },
    { id: 'nexus_sync', label: 'NEXUS · Governança M1–M6' },
  ];

  const handleSpotlightWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!spotlightExpanded) setSpotlightExpanded(true);
    if (spotlightMetrics.length > 0 && Math.abs(e.deltaY) >= 4) {
      const dir = e.deltaY > 0 ? 1 : -1;
      setHoverMetricIdx((prev) => (prev + dir + spotlightMetrics.length) % spotlightMetrics.length);
    }
  };

  const activeSpotlight =
    spotlightMetrics.find((m) => m.id === activeMetricId) ??
    spotlightMetrics[hoverMetricIdx] ??
    spotlightMetrics[0];

  const currentNotebookCell =
    notebookCells.find((c) => c.segment === notebookSegment) ?? notebookCells[0];

  return (
    <section aria-label="Painéis analíticos e controles agrupados" className="p-4 space-y-4">
      {/* Compact Metric Spotlight Strip */}
      <div
        data-testid="metric-spotlight-strip"
        onWheel={handleSpotlightWheel}
        className={`rounded-lg border transition-colors ${
          spotlightExpanded
            ? isDark
              ? 'border-sky-500/60 bg-slate-900/90'
              : 'border-blue-800/60 bg-white'
            : `${borderCol} ${cardBg}`
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
          <button
            type="button"
            data-testid="spotlight-toggle-btn"
            onClick={() => setSpotlightExpanded((v) => !v)}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            <span className={`text-xs font-semibold ${titleCol}`}>Observáveis em Tempo Real</span>
            <span className={`text-[11px] font-mono-tabular ${mutedCol}`}>
              {spotlightExpanded ? 'clique para focar vista 3D' : `${spotlightMetrics.length} métricas`}
            </span>
            {spotlightExpanded ? (
              <ChevronUp className={`w-3.5 h-3.5 ${mutedCol}`} />
            ) : (
              <ChevronDown className={`w-3.5 h-3.5 ${mutedCol}`} />
            )}
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {spotlightMetrics.map((m, idx) => {
              const isSelected = activeMetricId === m.id;
              const statusCol =
                m.status === 'bloqueado'
                  ? 'text-rose-600 dark:text-rose-400'
                  : m.status === 'alerta'
                    ? isDark
                      ? 'text-amber-300'
                      : 'text-amber-900'
                    : isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-800';

              return (
                <button
                  key={m.id}
                  type="button"
                  data-testid={`spotlight-chip-${m.id}`}
                  onClick={() => {
                    setHoverMetricIdx(idx);
                    setSpotlightExpanded(true);
                    onActivateMetric(m);
                  }}
                  className={`px-2 py-1 text-[11px] font-mono-tabular rounded border transition-colors cursor-pointer whitespace-nowrap ${
                    isSelected
                      ? isDark
                        ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                        : 'bg-blue-50 border-blue-800 text-blue-950'
                      : isDark
                        ? 'bg-slate-950/60 border-slate-800 text-slate-300 hover:border-slate-600'
                        : 'bg-[#FAF8F2] border-stone-300 text-stone-800 hover:border-stone-500'
                  }`}
                >
                  <span>{m.shortLabel}: </span>
                  <span className={`font-semibold ${statusCol}`}>{m.valueText}</span>
                </button>
              );
            })}
          </div>
        </div>

        {spotlightExpanded && activeSpotlight && (
          <div
            data-testid="metric-spotlight-expanded"
            className={`border-t px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${borderCol}`}
          >
            <span>
              <strong className={titleCol}>{activeSpotlight.title}:</strong>{' '}
              <span className={mutedCol}>{activeSpotlight.intuitionNote}</span>
            </span>
            <button
              type="button"
              onClick={() => onActivateMetric(activeSpotlight)}
              className={`px-2.5 py-1 rounded border font-mono-tabular text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'border-sky-500/60 bg-sky-500/15 text-sky-300'
                  : 'border-blue-800/60 bg-blue-50 text-blue-900'
              }`}
            >
              Focar vista 3D ({activeSpotlight.cameraPreset})
            </button>
          </div>
        )}
      </div>

      {/* Sub-Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Visualizações analíticas"
        className={`flex flex-wrap items-center gap-1.5 border-b pb-2.5 ${borderCol}`}
      >
        {tabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`analytical-tab-${t.id}`}
              onClick={() => setActiveTab(t.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                active
                  ? isDark
                    ? 'bg-slate-800 border-sky-500/70 text-slate-100'
                    : 'bg-stone-950 border-stone-950 text-white'
                  : isDark
                    ? 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                    : 'bg-white border-stone-300 text-stone-800 hover:border-stone-500'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {(activeTab === 'visao_geral' || activeTab === 'tensor_csr' || activeTab === 'dinamica') && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
          {varietyCard}
          {tensorCard}
          {sparseCard}
          {dynamicsCard}
        </div>
      )}

      {activeTab === 'causalidade' && (
        <div data-testid="causalidade-panel" className="space-y-4">
          <div className="grid grid-cols-1 xl:grid-cols-[1.35fr_1fr] gap-4">
            <div className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}>
              <FeynmanCausalDiagram
                causalGraph={causalGraph}
                virtualParticle={virtualParticle}
                onFocusMetric={(id) => {
                  const found = spotlightMetrics.find((m) => m.id === id);
                  if (found) onActivateMetric(found);
                }}
                isDark={isDark}
              />
            </div>

            <div className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}>
              <div className="flex items-baseline justify-between gap-2">
                <h3 className={`text-sm font-semibold ${titleCol}`}>
                  Sonda Geométrica de Fronteira (γ_∂H)
                </h3>
                <span className="text-[11px] font-mono-tabular font-medium" style={{ color: colorSparse }}>
                  tangente T_p₀ ↔ ∂H
                </span>
              </div>

              <p className={`text-xs leading-relaxed ${mutedCol}`}>
                Curva auxiliar entre a origem <span className="font-mono-tabular">p₀</span> e o plano afim{' '}
                <span className="font-mono-tabular">∂H</span> com atenuação exponencial pela distância assinada.
              </p>

              <div className={`grid grid-cols-2 gap-2.5 rounded border p-2.5 text-xs ${insetBg}`}>
                <div>
                  <div className={mutedCol}>Custo de desvio ΔE</div>
                  <div className={`font-mono-tabular text-sm font-semibold ${titleCol}`}>
                    {virtualParticle.offShellDeltaE.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className={mutedCol}>Escala τ</div>
                  <div className={`font-mono-tabular text-sm font-semibold ${titleCol}`}>
                    {virtualParticle.lifetimeTau.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className={mutedCol}>Atenuação exp(−d)</div>
                  <div className={`font-mono-tabular text-sm font-semibold ${titleCol}`}>
                    {virtualParticle.evanescentFactor.toFixed(3)}
                  </div>
                </div>
                <div>
                  <div className={mutedCol}>Ação ΔE·τ</div>
                  <div className={`font-mono-tabular text-sm font-semibold ${titleCol}`}>
                    {virtualParticle.couplingAction.toFixed(3)}
                  </div>
                </div>
              </div>

              <div className={`rounded border px-2.5 py-2 text-[11px] font-mono-tabular ${insetBg}`}>
                {virtualParticle.summary}
              </div>

              <button
                type="button"
                data-testid="focus-virtual-3d-btn"
                onClick={() => {
                  const found = spotlightMetrics.find((m) => m.id === 'virtual_latent');
                  if (found) onActivateMetric(found);
                }}
                className={`w-full py-1.5 px-3 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                  isDark
                    ? 'border-violet-500/60 bg-violet-500/15 text-violet-200 hover:bg-violet-500/25'
                    : 'border-violet-800/50 bg-violet-50 text-violet-950 hover:bg-violet-100'
                }`}
              >
                Destacar Sonda γ_∂H no Palco 3D
              </button>
            </div>
          </div>

          {/* Published Mathematical & Orbital Literature Benchmarks */}
          <div
            data-testid="published-benchmarks-panel"
            className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <div className="space-y-0.5">
                <h3 className={`text-sm font-semibold ${titleCol}`}>
                  Validação com Benchmarks Publicados
                </h3>
                <p className={`text-xs ${mutedCol}`}>
                  Moore 1993 / Chenciner–Montgomery 2000, Lagrange 1772, Hairer et al. 2006, Higham 2008.
                </p>
              </div>
              <span className={`text-xs font-mono-tabular font-semibold ${mutedCol}`}>
                {benchmarks.filter((b) => b.applicableNow && b.passed).length}/
                {benchmarks.filter((b) => b.applicableNow).length} ativos aprovados
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {benchmarks.map((b) => (
                <div
                  key={b.id}
                  data-testid={`benchmark-card-${b.id}`}
                  className={`rounded-md border p-3 space-y-1.5 text-xs ${
                    !b.applicableNow
                      ? `${insetBg} opacity-80`
                      : b.passed
                        ? isDark
                          ? 'border-emerald-500/45 bg-emerald-950/15'
                          : 'border-emerald-600/50 bg-emerald-50/70'
                        : isDark
                          ? 'border-rose-500/60 bg-rose-950/25'
                          : 'border-rose-400 bg-rose-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`font-semibold ${titleCol}`}>{b.domain}</span>
                    <span
                      className={`font-mono-tabular text-[11px] font-semibold ${
                        !b.applicableNow
                          ? mutedCol
                          : b.passed
                            ? isDark
                              ? 'text-emerald-400'
                              : 'text-emerald-800'
                            : 'text-rose-600'
                      }`}
                    >
                      {!b.applicableNow ? 'OUTRO MODO' : b.passed ? 'PASS' : 'ALERTA'}
                    </span>
                  </div>
                  <div className={`text-[11px] font-medium ${monoCol}`}>{b.reference}</div>
                  <div className="grid grid-cols-2 gap-2 font-mono-tabular text-[11px] pt-0.5">
                    <div>
                      <span className={mutedCol}>Esperado: </span>
                      <span className={monoCol}>{b.expectedInvariant}</span>
                    </div>
                    <div>
                      <span className={mutedCol}>Observado: </span>
                      <span className={titleCol}>{b.observedValue}</span>
                    </div>
                  </div>
                  <p className={`text-[11px] leading-snug ${mutedCol}`}>
                    {b.note} <span className="font-mono-tabular">({b.residualText})</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Segmented Jupyter Notebook */}
          <div
            data-testid="jupyter-segmented-panel"
            className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h3 className={`text-sm font-semibold ${titleCol}`}>
                  Notebook Jupyter Segmentado (.ipynb)
                </h3>
                <p className={`text-xs ${mutedCol}`}>
                  Manuscrito (Markdown/LaTeX), Algoritmo (Python/NumPy) e Computação reproduzível.
                </p>
              </div>
              <button
                type="button"
                data-testid="download-ipynb-btn"
                onClick={onDownloadNotebook}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  isDark
                    ? 'bg-sky-500/15 border-sky-400/60 text-sky-300 hover:bg-sky-500/25'
                    : 'bg-blue-50 border-blue-800/60 text-blue-950 hover:bg-blue-100'
                }`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>Baixar Jupyter (.ipynb)</span>
              </button>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'manuscrito', label: '1. Manuscrito' },
                  { id: 'algoritmo', label: '2. Algoritmo (Python)' },
                  { id: 'computacao', label: '3. Computação & Validação' },
                ] as const
              ).map((seg) => {
                const active = notebookSegment === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    data-testid={`ipynb-segment-${seg.id}`}
                    onClick={() => setNotebookSegment(seg.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors cursor-pointer ${
                      active
                        ? isDark
                          ? 'bg-slate-800 border-sky-500/70 text-slate-100'
                          : 'bg-stone-950 border-stone-950 text-white'
                        : isDark
                          ? 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200'
                          : 'bg-[#FAF8F2] border-stone-300 text-stone-800 hover:text-stone-950'
                    }`}
                  >
                    {seg.label}
                  </button>
                );
              })}
            </div>

            {currentNotebookCell && (
              <pre
                data-testid="ipynb-cell-preview"
                className={`max-h-56 overflow-auto rounded-md border p-3 text-[11px] font-mono-tabular leading-relaxed whitespace-pre-wrap ${insetBg} ${monoCol}`}
              >
                {currentNotebookCell.source}
              </pre>
            )}
          </div>
        </div>
      )}

      {activeTab === 'espectro' && (
        <div className="grid grid-cols-1 xl:grid-cols-[1.45fr_1fr] gap-4">
          <div className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={`text-sm font-semibold ${titleCol}`}>
                Plano Espectral (Autovalores sym J⁻¹ &amp; Modos CSR)
              </h3>
              <span className={`text-xs font-mono-tabular ${mutedCol}`}>
                margem = {spectrum.stabilityMargin >= 0 ? '+' : ''}
                {spectrum.stabilityMargin.toFixed(3)}
              </span>
            </div>
            <EigenvalueScatterPlot spectrum={spectrum} isDark={isDark} compact={false} />
          </div>

          <div className={`rounded-lg border p-4 space-y-3 ${borderCol} ${cardBg}`}>
            <div className="flex items-baseline justify-between gap-2">
              <h3 className={`text-sm font-semibold ${titleCol}`}>Decomposição Espectral</h3>
              <span className={`text-xs font-mono-tabular ${mutedCol}`}>
                D={sparse.dimension} · nnz={sparse.nnz}
              </span>
            </div>

            <div className={`rounded border p-2.5 space-y-1.5 text-xs font-mono-tabular ${insetBg}`}>
              <div className="flex justify-between">
                <span className={mutedCol}>Exatos sym(J⁻¹)</span>
                <span className={titleCol}>
                  [{spectrum.principalEigenvalues.map((v) => v.toFixed(4)).join(', ')}]
                </span>
              </div>
              <div className="flex justify-between">
                <span className={mutedCol}>Exatos g (2×2)</span>
                <span className={monoCol}>
                  [{spectrum.metricEigenvalues.map((v) => v.toFixed(4)).join(', ')}]
                </span>
              </div>
              <div className="flex justify-between">
                <span className={mutedCol}>Margem (ρ − max|λ|)</span>
                <span
                  className={
                    spectrum.stabilityMargin >= 0
                      ? isDark
                        ? 'text-emerald-400'
                        : 'text-emerald-800'
                      : 'text-rose-600'
                  }
                >
                  {spectrum.stabilityMargin.toFixed(4)}
                </span>
              </div>
            </div>

            <div className={`max-h-48 overflow-y-auto rounded border divide-y text-[11px] font-mono-tabular ${borderCol}`}>
              {spectrum.points.slice(0, 10).map((pt) => (
                <div key={pt.id} className={`flex items-center justify-between px-2.5 py-1.5 ${borderCol}`}>
                  <span className={titleCol}>{pt.label}</span>
                  <span className={monoCol}>
                    {pt.re.toFixed(3)} {pt.im >= 0 ? '+' : '−'} {Math.abs(pt.im).toFixed(3)}i
                  </span>
                  <span
                    className={
                      pt.insideRadius
                        ? isDark
                          ? 'text-emerald-400'
                          : 'text-emerald-800'
                        : 'text-rose-600'
                    }
                  >
                    |λ|={pt.magnitude.toFixed(3)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === 'nexus_sync' && (
        <div
          data-testid="nexus-sync-panel"
          className={`rounded-lg border p-4 space-y-4 ${borderCol} ${cardBg}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <h3 className={`text-sm font-semibold ${titleCol}`}>
                Snapshot Local NEXUS (Metas M1–M6 · Ondas W0–W3)
              </h3>
              <p className={`text-xs ${mutedCol}`}>
                Estado estático derivado do catálogo local e vinculado ao limiar p ≥ 5% (sem servidor MCP conectado).
              </p>
            </div>
            {onSyncGoalsToNexus && (
              <button
                type="button"
                data-testid="sync-goals-to-3d-btn"
                onClick={onSyncGoalsToNexus}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                  isDark
                    ? 'bg-sky-500/15 border-sky-400/60 text-sky-300 hover:bg-sky-500/25'
                    : 'bg-blue-50 border-blue-800/60 text-blue-950 hover:bg-blue-100'
                }`}
              >
                Projetar Metas M1–M6 no Palco 3D
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {nexusGoals.map((goal) => {
              const statusCol =
                goal.status === 'feito'
                  ? isDark
                    ? 'text-emerald-400'
                    : 'text-emerald-800'
                  : goal.status === 'bloqueado'
                    ? 'text-rose-600'
                    : isDark
                      ? 'text-amber-300'
                      : 'text-amber-900';
              return (
                <div key={goal.id} className={`rounded-md border p-3 space-y-1.5 text-xs ${insetBg}`}>
                  <div className="flex items-center justify-between gap-2 font-mono-tabular">
                    <span className={`font-semibold ${titleCol}`}>
                      {goal.id} · {goal.wave} · {goal.owner}
                    </span>
                    <span className={`font-semibold ${statusCol}`}>
                      {goal.status.toUpperCase()}
                    </span>
                  </div>
                  <div className={`font-medium ${titleCol}`}>{goal.title}</div>
                  <p className={`text-[11px] leading-snug ${mutedCol}`}>{goal.impactNote}</p>
                  <div className="flex items-center justify-between pt-1 font-mono-tabular text-[11px]">
                    <span className={mutedCol}>Catálogo: {goal.stage}</span>
                    <span
                      className={
                        goal.envelope === 'ALLOW'
                          ? isDark
                            ? 'text-emerald-400'
                            : 'text-emerald-800'
                          : goal.envelope === 'DENY'
                            ? 'text-rose-600'
                            : isDark
                              ? 'text-amber-400'
                              : 'text-amber-900'
                      }
                    >
                      Envelope: {goal.envelope}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
