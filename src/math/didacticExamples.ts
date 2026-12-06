import { MetricSpotlightId } from './causalValidation';
import {
  AestheticDirectorConfig,
  LayerVisibility,
  ManifoldParams,
  ThreeBodyInitMode,
} from './types';

export type DidacticExampleId =
  | 'three_body_motion'
  | 'figura8_periodic'
  | 'three_body_surface_paper'
  | 'three_body_rupture';

export interface DidacticExamplePreset {
  id: DidacticExampleId;
  shortTitle: string;
  description: string;
  didacticPrompt: string;
  paramsPatch: Partial<ManifoldParams>;
  threeBodyMode?: ThreeBodyInitMode;
  threeBodyMasses?: [number, number, number];
  threeBodySigma?: number;
  threeBodySoftening?: number;
  layersPatch: Partial<LayerVisibility>;
  recommendedMetricId?: MetricSpotlightId;
}

export interface MetricLayerSuggestion {
  id: string;
  label: string;
  hint: string;
  layerKeys: Array<keyof LayerVisibility>;
  spotlightId?: MetricSpotlightId;
}

export const MINIMAL_THREE_BODY_LAYERS: LayerVisibility = {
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
};

export const DIDACTIC_EXAMPLES: DidacticExamplePreset[] = [
  {
    id: 'three_body_motion',
    shortTitle: 'Poincaré (1890) · Caos nos 3 Corpos',
    description:
      'Sensibilidade às condições iniciais sob Velocity-Verlet: demonstra deriva energética |ΔE|/E₀ sob perturbação σ₀.',
    didacticPrompt:
      'Ajuste σ₀ ou as massas m₁/m₂/m₃ no card de Dinâmica para medir a divergência das trajetórias e a conservação de energia.',
    paramsPatch: {
      pairId: 'three_body_chaotic',
      pFactorPercent: 100,
    },
    threeBodyMode: 'indefinido',
    threeBodyMasses: [1.0, 0.92, 1.14],
    threeBodySigma: 0.34,
    threeBodySoftening: 0.14,
    layersPatch: { ...MINIMAL_THREE_BODY_LAYERS },
  },
  {
    id: 'figura8_periodic',
    shortTitle: 'Chenciner–Montgomery (2000) · Figura-8',
    description:
      'Solução periódica exata (Moore 1993 / Chenciner–Montgomery 2000) com fechamento orbital |Δr| < 0.08 e momento angular L_z ≈ 0.',
    didacticPrompt:
      'Confira nos detalhes do card de Dinâmica o resíduo de fechamento e o benchmark publicado (G=1.0, T=6.3259).',
    paramsPatch: {
      pairId: 'three_body_chaotic',
      pFactorPercent: 100,
    },
    threeBodyMode: 'figura8',
    threeBodyMasses: [1.0, 1.0, 1.0],
    threeBodySigma: 0.12,
    threeBodySoftening: 0.06,
    layersPatch: { ...MINIMAL_THREE_BODY_LAYERS },
    recommendedMetricId: 'benchmark_residual',
  },
  {
    id: 'three_body_surface_paper',
    shortTitle: 'Gauss / Lagrange · Métrica g(p₀) & Potencial',
    description:
      'Métrica induzida g_{ij} de Gauss sobre a superfície deformada e inversão exata J·J⁻¹ = I₃ sob os 3 corpos.',
    didacticPrompt:
      'Observe a carta coordenada deformada e verifique no card do Jacobiano o condicionamento κ(g) e det(g).',
    paramsPatch: {
      pairId: 'three_body_chaotic',
      homotopyT: 0.78,
      pFactorPercent: 100,
    },
    threeBodyMode: 'indefinido',
    threeBodyMasses: [1.0, 0.92, 1.14],
    threeBodySigma: 0.34,
    threeBodySoftening: 0.14,
    layersPatch: {
      ...MINIMAL_THREE_BODY_LAYERS,
      showHomotopy: true,
      showPaperMap: true,
      showTangentPlane: true,
    },
    recommendedMetricId: 'hamiltonian_drift',
  },
  {
    id: 'three_body_rupture',
    shortTitle: 'Sundman · Encontro Próximo & Limite p < 5%',
    description:
      'Aproximação crítica r_min → 0 até atingir o critério de parada p < 5%, evitando erro numérico explosivo.',
    didacticPrompt:
      'O integrador suspende a propagação no instante da violação p < 5% e marca o ponto crítico no palco 3D.',
    paramsPatch: {
      pairId: 'three_body_chaotic',
      pFactorPercent: 100,
    },
    threeBodyMode: 'colisao_critica',
    threeBodyMasses: [1.15, 1.05, 0.95],
    threeBodySigma: 0.45,
    threeBodySoftening: 0.05,
    layersPatch: {
      ...MINIMAL_THREE_BODY_LAYERS,
      showHyperplane: true,
    },
    recommendedMetricId: 'causality_p',
  },
];

export const METRIC_LAYER_SUGGESTIONS: MetricLayerSuggestion[] = [
  {
    id: 'sug_tangent',
    label: 'Plano Tangente p₀',
    hint: 'Mostra a origem p₀, vetores da base tangente e métrica induzida g.',
    layerKeys: ['showTangentPlane'],
    spotlightId: 'sparse_error',
  },
  {
    id: 'sug_surface_paper',
    label: 'Superfície & Carta',
    hint: 'Liga a malha deformável H(t) com a carta coordenada parametrizada.',
    layerKeys: ['showHomotopy', 'showPaperMap'],
  },
  {
    id: 'sug_hyperplane',
    label: 'Plano de Corte ∂H',
    hint: 'Exibe o plano afim ∂H e o vetor normal unitário n.',
    layerKeys: ['showHyperplane'],
    spotlightId: 'causality_p',
  },
  {
    id: 'sug_hamiltonian',
    label: 'Órbita Simplética',
    hint: 'Sobrepõe a trajetória conservativa H(q,p) integrada por Störmer-Verlet.',
    layerKeys: ['showHamiltonianOrbit'],
    spotlightId: 'hamiltonian_drift',
  },
  {
    id: 'sug_virtual',
    label: 'Sonda de Fronteira γ',
    hint: 'Visualiza o arco geométrico de perturbação entre p₀ e o plano ∂H.',
    layerKeys: ['showVirtualParticle'],
    spotlightId: 'virtual_latent',
  },
];

export function applyDidacticExample(
  currentParams: ManifoldParams,
  currentAesthetic: AestheticDirectorConfig,
  exampleId: DidacticExampleId,
): {
  example: DidacticExamplePreset;
  params: ManifoldParams;
  aesthetic: AestheticDirectorConfig;
} {
  const example =
    DIDACTIC_EXAMPLES.find((e) => e.id === exampleId) ?? DIDACTIC_EXAMPLES[0];

  const nextParams: ManifoldParams = {
    ...currentParams,
    ...example.paramsPatch,
    threeBody: {
      ...currentParams.threeBody,
      initMode: example.threeBodyMode ?? currentParams.threeBody.initMode,
      initialPositions: undefined,
      initialVelocities: undefined,
      masses: example.threeBodyMasses ?? currentParams.threeBody.masses,
      uncertaintySigma: example.threeBodySigma ?? currentParams.threeBody.uncertaintySigma,
      softening: example.threeBodySoftening ?? currentParams.threeBody.softening,
    },
  };

  const nextAesthetic: AestheticDirectorConfig = {
    ...currentAesthetic,
    layers: {
      ...currentAesthetic.layers,
      ...example.layersPatch,
    },
  };

  return { example, params: nextParams, aesthetic: nextAesthetic };
}

export function layersForManifoldPair(
  current: LayerVisibility,
  pairId: ManifoldParams['pairId'],
): LayerVisibility {
  if (pairId === 'three_body_chaotic') {
    return {
      ...MINIMAL_THREE_BODY_LAYERS,
    };
  }
  if (pairId === 'nexus_state_field') {
    return {
      ...current,
      showM0: false,
      showM1: true,
      showHomotopy: true,
      showPaperMap: true,
      showTangentPlane: true,
      showHyperplane: true,
      showSparseFibers: true,
      showHamiltonianOrbit: true,
      showNexusBranches: true,
      showThreeBodies: false,
      showVirtualParticle: true,
      showCanoe: false,
    };
  }
  if (pairId === 'transverse_wave_canoe') {
    return {
      ...current,
      showM0: false,
      showM1: true,
      showHomotopy: true,
      showPaperMap: true,
      showTangentPlane: true,
      showHyperplane: false,
      showSparseFibers: false,
      showHamiltonianOrbit: false,
      showNexusBranches: false,
      showThreeBodies: false,
      showVirtualParticle: false,
      showCanoe: true,
    };
  }
  return {
    ...current,
    showM0: true,
    showM1: true,
    showHomotopy: true,
    showPaperMap: true,
    showTangentPlane: true,
    showHyperplane: true,
    showNexusBranches: false,
    showThreeBodies: false,
    showCanoe: false,
  };
}
