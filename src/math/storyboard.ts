import {
  AestheticDirectorConfig,
  AestheticPresetId,
  CuriosityTip,
  DirectorToneId,
  ManifoldParams,
  NexusContextState,
  StoryboardAct,
} from './types';

export interface AestheticPalette {
  id: AestheticPresetId;
  label: string;
  description: string;
  isDark: boolean;
  canvasBg: string;
  canvasGrid: string;
  m0Stroke: string;
  m0Fill: string;
  m1Stroke: string;
  m1Fill: string;
  homotopyStroke: string;
  homotopyFill: string;
  originColor: string;
  tangentPlaneFill: string;
  tangentPlaneStroke: string;
  hyperplaneFill: string;
  hyperplaneStroke: string;
  normalVecColor: string;
  sparseColor: string;
  hamiltonianColor: string;
  labelColor: string;
}

export const AESTHETIC_PALETTES: Record<AestheticPresetId, AestheticPalette> = {
  manim: {
    id: 'manim',
    label: 'Manim Clássico',
    description: 'Quadro escuro profundo com traços vetoriais em ciano, dourado e coral.',
    isDark: true,
    canvasBg: '#0B0F17',
    canvasGrid: 'rgba(148, 163, 184, 0.14)',
    m0Stroke: '#58C4DD',
    m0Fill: 'rgba(88, 196, 221, 0.16)',
    m1Stroke: '#83C167',
    m1Fill: 'rgba(131, 193, 103, 0.15)',
    homotopyStroke: '#F4D03F',
    homotopyFill: 'rgba(244, 208, 63, 0.24)',
    originColor: '#FFFFFF',
    tangentPlaneFill: 'rgba(244, 208, 63, 0.14)',
    tangentPlaneStroke: '#F4D03F',
    hyperplaneFill: 'rgba(252, 98, 85, 0.13)',
    hyperplaneStroke: '#FC6255',
    normalVecColor: '#FF8A65',
    sparseColor: '#9A72AC',
    hamiltonianColor: '#5CD0B3',
    labelColor: '#E2E8F0',
  },
  editorial: {
    id: 'editorial',
    label: 'Papel Milimetrado',
    description: 'Prancha clara de papel milimetrado de alto contraste com tinta nanquim, cobalto e vermelhão.',
    isDark: false,
    canvasBg: '#FAF8F2',
    canvasGrid: 'rgba(29, 78, 216, 0.20)',
    m0Stroke: '#1D4ED8',
    m0Fill: 'rgba(29, 78, 216, 0.16)',
    m1Stroke: '#047857',
    m1Fill: 'rgba(4, 120, 87, 0.15)',
    homotopyStroke: '#C2410C',
    homotopyFill: 'rgba(194, 65, 12, 0.20)',
    originColor: '#09090B',
    tangentPlaneFill: 'rgba(161, 98, 7, 0.14)',
    tangentPlaneStroke: '#A16207',
    hyperplaneFill: 'rgba(220, 38, 38, 0.12)',
    hyperplaneStroke: '#DC2626',
    normalVecColor: '#B91C1C',
    sparseColor: '#7C3AED',
    hamiltonianColor: '#0E7490',
    labelColor: '#09090B',
  },
  blueprint: {
    id: 'blueprint',
    label: 'Blueprint Técnico',
    description: 'Prancha azul prussiano de engenharia com linhas ortográficas de precisão.',
    isDark: true,
    canvasBg: '#08182E',
    canvasGrid: 'rgba(125, 211, 252, 0.14)',
    m0Stroke: '#7DD3FC',
    m0Fill: 'rgba(125, 211, 252, 0.12)',
    m1Stroke: '#BAE6FD',
    m1Fill: 'rgba(186, 230, 253, 0.10)',
    homotopyStroke: '#FDE047',
    homotopyFill: 'rgba(253, 224, 71, 0.18)',
    originColor: '#FFFFFF',
    tangentPlaneFill: 'rgba(253, 224, 71, 0.12)',
    tangentPlaneStroke: '#FDE047',
    hyperplaneFill: 'rgba(251, 146, 60, 0.14)',
    hyperplaneStroke: '#FB923C',
    normalVecColor: '#FDBA74',
    sparseColor: '#E0F2FE',
    hamiltonianColor: '#34D399',
    labelColor: '#E0F2FE',
  },
  realistic: {
    id: 'realistic',
    label: 'Estúdio Realista',
    description: 'Superfícies sombreadas com iluminação física direcional e contraste metálico.',
    isDark: true,
    canvasBg: '#101319',
    canvasGrid: 'rgba(203, 213, 225, 0.10)',
    m0Stroke: '#38BDF8',
    m0Fill: 'rgba(56, 189, 248, 0.34)',
    m1Stroke: '#34D399',
    m1Fill: 'rgba(52, 211, 153, 0.30)',
    homotopyStroke: '#FBBF24',
    homotopyFill: 'rgba(251, 191, 36, 0.42)',
    originColor: '#F8FAFC',
    tangentPlaneFill: 'rgba(251, 191, 36, 0.18)',
    tangentPlaneStroke: '#FBBF24',
    hyperplaneFill: 'rgba(244, 63, 94, 0.16)',
    hyperplaneStroke: '#F43F5E',
    normalVecColor: '#FB7185',
    sparseColor: '#A78BFA',
    hamiltonianColor: '#2DD4BF',
    labelColor: '#F1F5F9',
  },
};

export const DEFAULT_NEXUS_CONTEXT: NexusContextState = {
  contextTitle: 'NEXUS · Sinais & Estados Contextuais',
  contextSummary:
    'Campo de estados onde o ponto comum p₀ ancora sinais percebidos e seus ramos de atributos na transição de contexto.',
  userRawInput:
    'Explorar o estado atual do NEXUS sob sinais de coerência semântica, deriva topológica e corte de decisão entre ramos.',
  enrichedIntent:
    'Mapear 3 sinais primários e 4 sub-ramos de atributos em T_p₀, separando estados convergentes e críticos via ∂H.',
  activeStateLabel: 'Transição Coerente · Ramificação Ativa',
  signals: [
    {
      id: 'sig_coerencia',
      label: 'Coerência Semântica',
      kind: 'signal',
      azimuthDeg: 28,
      weight: 0.74,
      radius: 0.68,
      status: 'ativo',
      attributeNote: 'Alinha vizinhança local em T_p₀',
    },
    {
      id: 'attr_atrator',
      label: 'Atrator de Contexto',
      kind: 'attribute',
      parentId: 'sig_coerencia',
      azimuthDeg: 52,
      weight: 0.52,
      radius: 1.06,
      status: 'ramificando',
      attributeNote: 'Converge para bacia estável de M₁',
    },
    {
      id: 'sig_gradiente',
      label: 'Gradiente de Atenção',
      kind: 'signal',
      azimuthDeg: 142,
      weight: 0.62,
      radius: 0.64,
      status: 'ramificando',
      attributeNote: 'Direciona acoplamento entre clusters',
    },
    {
      id: 'state_bifurcacao',
      label: 'Bifurcação Crítica',
      kind: 'state',
      parentId: 'sig_gradiente',
      azimuthDeg: 168,
      weight: -0.48,
      radius: 1.12,
      status: 'critico',
      attributeNote: 'Cruza plano ∂H sob vetor normal n',
    },
    {
      id: 'sig_deriva',
      label: 'Deriva Topológica',
      kind: 'signal',
      azimuthDeg: 256,
      weight: -0.36,
      radius: 0.58,
      status: 'ativo',
      attributeNote: 'Mede curvatura residual entre M₀ e M₁',
    },
    {
      id: 'attr_esparso',
      label: 'Entrada Esparsa CSR',
      kind: 'attribute',
      parentId: 'sig_deriva',
      azimuthDeg: 288,
      weight: 0.41,
      radius: 1.02,
      status: 'latente',
      attributeNote: 'Peso não nulo ativo na série de Mercator S_N',
    },
  ],
};

export const DEFAULT_MANIFOLD_PARAMS: ManifoldParams = {
  pairId: 'three_body_chaotic',
  homotopyT: 0.65,
  nonlinearity: 0.55,
  curvatureM0: 1.0,
  curvatureM1: 1.0,
  originU: 0.15,
  originV: -0.1,
  hyperplaneAngle: 35,
  hyperplaneTilt: 62,
  hyperplaneOffset: 0.1,
  seriesOrder: 3,
  corpusDim: 512,
  sparsity: 0.94,
  hamiltonianCoupling: 0.95,
  hamiltonianQuartic: 0.14,
  hamiltonianBarrier: 0.22,
  hamiltonianStep: 0.08,
  simulationDurationSec: 12.8,
  pFactorPercent: 100,
  threeBody: {
    initMode: 'indefinido',
    initialPositions: undefined,
    initialVelocities: undefined,
    masses: [1.0, 0.92, 1.14],
    uncertaintySigma: 0.34,
    softening: 0.14,
    seed: 7,
  },
  waveAmplitude: 0.46,
  waveFrequencyX: 2.1,
  waveFrequencyY: 1.15,
  wavePhaseSpeed: 1.35,
  canoeLength: 0.96,
  canoeRadius: 0.14,
  customSparseSamples: [0.74, 0.52, 0.62, -0.48, -0.36, 0.41],
};

export interface SuggestedDurationPreset {
  id: string;
  label: string;
  durationSec: number;
  recommendedStep: number;
  hint: string;
}

export const SUGGESTED_DURATION_PRESETS: SuggestedDurationPreset[] = [
  {
    id: 'fig8_period',
    label: '6.33s · 1 ciclo Figura-8',
    durationSec: 6.33,
    recommendedStep: 0.025,
    hint: 'Período exato de Chenciner-Montgomery (T ≈ 6.326s)',
  },
  {
    id: 'standard_symplectic',
    label: '12.8s · Padrão simplético',
    durationSec: 12.8,
    recommendedStep: 0.04,
    hint: 'Horizonte padrão equilibrado com deriva Verlet limitada',
  },
  {
    id: 'long_drift_check',
    label: '20.0s · Horizonte longo',
    durationSec: 20.0,
    recommendedStep: 0.03,
    hint: 'Ideal para comparar conservação Verlet vs. Euler explícito',
  },
  {
    id: 'full_storyboard',
    label: '26.0s · Ciclo 5 atos',
    durationSec: 26.0,
    recommendedStep: 0.025,
    hint: 'Sincronizado com a duração total do roteiro de 5 atos',
  },
];

export const DEFAULT_AESTHETIC_CONFIG: AestheticDirectorConfig = {
  preset: 'editorial',
  realism: 0.38,
  drawStyle: 'vector',
  strokeWidth: 1.35,
  meshDensity: 18,
  tone: 'didatico',
  showGrid: true,
  showLabels: true,
  layers: {
    showM0: false,
    showM1: false,
    showHomotopy: false,
    showTangentPlane: false,
    showHyperplane: false,
    showSparseFibers: false,
    showHamiltonianOrbit: false,
    showCanoe: false,
    showNexusBranches: false,
    showThreeBodies: true,
    showVirtualParticle: false,
    showPaperMap: false,
  },
};

export const DEFAULT_STORYBOARD_ACTS: StoryboardAct[] = [
  {
    id: 'homotopy',
    index: 1,
    title: 'Homotopia entre Superfícies',
    subtitle: 'Variedades M₀ → H(u,v;t) → M₁',
    caption:
      'A superfície base M₀ interpola continuamente até M₁ sob parâmetro t e termo de ponte não linear λ.',
    durationSec: 5,
    enabled: true,
    targetHomotopyT: 0.35,
  },
  {
    id: 'inverse_tensor',
    index: 2,
    title: 'Jacobiano Local J⁻¹(p₀) & Métrica g',
    subtitle: 'J(p₀) = [e_u e_v n_M] ⇒ J · J⁻¹ = I₃',
    caption:
      'Em p₀, o Jacobiano invertido e a primeira forma fundamental g_{ij} mapeiam deslocamentos 3D para o plano tangente.',
    durationSec: 5,
    enabled: true,
    targetHomotopyT: 0.65,
  },
  {
    id: 'product_to_sum',
    index: 3,
    title: 'Série ln(1+u) & Produto → Soma',
    subtitle: '∏(1+uᵢ) = exp(∑ ln(1+uᵢ)) ≈ exp(∑ S_N)',
    caption:
      'Produtos de fatores positivos viram somas da série de Mercator truncada na ordem N sobre entradas não nulas.',
    durationSec: 5,
    enabled: true,
    targetHomotopyT: 0.72,
  },
  {
    id: 'hyperplane_sparse',
    index: 4,
    title: 'Plano de Corte ∂H & Matriz CSR',
    subtitle: '⟨n, x⟩ + b = 0  ⊕  CSR(D, σ)',
    caption:
      'O plano afim ∂H de normal unitária n particiona os pontos enquanto o formato CSR retém apenas entradas ativas.',
    durationSec: 5,
    enabled: true,
    targetHomotopyT: 0.85,
  },
  {
    id: 'hamiltonian',
    index: 5,
    title: 'Integrador Simplético Störmer-Verlet',
    subtitle: 'H(q,p) = ½ pᵀ g⁻¹ p + V(q)',
    caption:
      'O passo simplético Störmer-Verlet preserva H(q,p) com deriva limitada frente ao método explícito de Euler.',
    durationSec: 6,
    enabled: true,
    targetHomotopyT: 0.65,
  },
];

export const DEFAULT_CURIOSITIES: CuriosityTip[] = [
  {
    id: 'curiosity-homotopy',
    title: 'Interpolação diferenciável entre superfícies',
    body: 'A homotopia H(u,v;t) combina M₀ e M₁ com transição C^∞ e termo de ponte parametrizado por λ.',
    variableTag: 'homotopyT',
  },
  {
    id: 'curiosity-inverse-tensor',
    title: 'Jacobiano J⁻¹(p₀) e métrica induzida g',
    body: 'No ponto p₀, g_{ij} = ⟨eᵢ, eⱼ⟩ mede comprimentos locais e J⁻¹(p₀) projeta vetores do ℝ³ na carta (u,v,n).',
    variableTag: 'originU',
  },
  {
    id: 'curiosity-product-sum',
    title: 'Conversão produto → soma pela série de Mercator',
    body: 'Para |uᵢ| < 1, ln(1+uᵢ) = ∑ (-1)^{k-1} uᵢ^k / k transforma produtórios em somas esparsas com cota de erro analítica.',
    variableTag: 'seriesOrder',
  },
  {
    id: 'curiosity-hyperplane',
    title: 'Plano afim ∂H e esparsidade CSR',
    body: 'A distância assinada ϕ(p₀) = ⟨n, p₀⟩ + b e a esparsidade σ determinam separação geométrica e redução de FLOPs.',
    variableTag: 'hyperplaneAngle',
  },
  {
    id: 'curiosity-hamiltonian',
    title: 'Conservação de energia em Störmer-Verlet',
    body: 'Ao contrário de Euler explícito, o integrador simplético preserva o hamiltoniano modificado ao longo dos passos Δτ.',
    variableTag: 'hamiltonianCoupling',
  },
];

export function applyDirectorEasing(u: number, tone: DirectorToneId): number {
  const x = Math.max(0, Math.min(1, u));
  switch (tone) {
    case 'contemplativo':
      // Smooth Manim double-ease cubic/quintic
      return x * x * x * (x * (x * 6 - 15) + 10);
    case 'didatico':
      // Balanced ease-in-out
      return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
    case 'rigoroso':
      // Crisp, rapid settle
      return 1 - Math.pow(1 - x, 3);
  }
}

export interface ResolvedPlaybackFrame {
  act: StoryboardAct;
  actLocalProgress: number; // 0..1
  easedProgress: number; // 0..1
  interpolatedHomotopyT: number;
  totalDurationSec: number;
}

export function resolveStoryboardAtTime(
  acts: StoryboardAct[],
  elapsedSec: number,
  tone: DirectorToneId,
): ResolvedPlaybackFrame {
  const activeActs = acts.filter((a) => a.enabled);
  const list = activeActs.length > 0 ? activeActs : acts;
  const totalDurationSec = list.reduce((acc, a) => acc + Math.max(1, a.durationSec), 0);

  const wrapped = ((elapsedSec % totalDurationSec) + totalDurationSec) % totalDurationSec;
  let cursor = 0;

  for (let i = 0; i < list.length; i++) {
    const act = list[i];
    const dur = Math.max(1, act.durationSec);
    if (wrapped <= cursor + dur || i === list.length - 1) {
      const local = Math.max(0, Math.min(1, (wrapped - cursor) / dur));
      const eased = applyDirectorEasing(local, tone);
      const prevAct = list[(i - 1 + list.length) % list.length];
      const interpT = prevAct.targetHomotopyT + (act.targetHomotopyT - prevAct.targetHomotopyT) * eased;
      return {
        act,
        actLocalProgress: local,
        easedProgress: eased,
        interpolatedHomotopyT: interpT,
        totalDurationSec,
      };
    }
    cursor += dur;
  }

  return {
    act: list[0],
    actLocalProgress: 0,
    easedProgress: 0,
    interpolatedHomotopyT: list[0].targetHomotopyT,
    totalDurationSec,
  };
}

export interface ActTimeWindow {
  act: StoryboardAct;
  index: number;
  startSec: number;
  endSec: number;
  durationSec: number;
}

export function getActTimeWindows(acts: StoryboardAct[]): {
  windows: ActTimeWindow[];
  totalDurationSec: number;
} {
  let cursor = 0;
  const windows: ActTimeWindow[] = [];

  for (let i = 0; i < acts.length; i++) {
    const act = acts[i];
    const dur = act.enabled ? Math.max(1, act.durationSec) : 0;
    const startSec = cursor;
    const endSec = cursor + dur;
    windows.push({
      act,
      index: i,
      startSec,
      endSec,
      durationSec: dur,
    });
    cursor = endSec;
  }

  return {
    windows,
    totalDurationSec: Math.max(1, cursor),
  };
}

export function stepWrappedTime(
  currentSec: number,
  deltaSec: number,
  totalDurationSec: number,
): number {
  const safeTotal = Math.max(1, totalDurationSec);
  const raw = currentSec + deltaSec;
  return ((raw % safeTotal) + safeTotal) % safeTotal;
}

