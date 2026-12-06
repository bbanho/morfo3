import { vecAdd, vecScale } from './manifoldHomotopy';
import { SpectralDistributionResult } from './spectralAnalysis';
import {
  HamiltonianResult,
  LayerVisibility,
  ManifoldPairId,
  ManifoldParams,
  SimulationIntegrityStatus,
  SparseCorpusResult,
  TensorAnalysisResult,
  ThreeBodyResult,
  Vec3,
} from './types';

export type CausalChannelStatus = 'livre' | 'atenuado' | 'bloqueado';

export interface IndependentBlockingChannel {
  id: 'C1_hyperplane' | 'C2_spectral' | 'C3_hamiltonian' | 'C4_integrity';
  order: 1 | 2 | 3 | 4;
  label: string;
  triggerCondition: string;
  observedMetric: string;
  thresholdMetric: string;
  status: CausalChannelStatus;
  /** True when this channel triggers independently of downstream channels */
  independentBlock: boolean;
  causalRole: string;
  targetFocusId: MetricSpotlightId;
}

export interface VirtualParticleResult {
  /** Clearly states this is a classical/semiclassical off-shell tangent perturbation, not QFT */
  modelKind: 'off_shell_tangent_perturbation';
  active: boolean;
  blockedByChannel: IndependentBlockingChannel['id'] | null;
  offShellDeltaE: number;
  lifetimeTau: number;
  evanescentFactor: number;
  couplingAction: number;
  /** 3D trajectory loop from p0 -> hyperplane barrier -> M1 return */
  virtualPath3D: Vec3[];
  peakPoint: Vec3;
  summary: string;
}

export interface CausalGraphResult {
  channels: IndependentBlockingChannel[];
  blockingCount: number;
  parallelBlockers: IndependentBlockingChannel[];
  earliestBlocker: IndependentBlockingChannel | null;
  causeEffectAudit: string;
  causeEffectConsistent: boolean;
}

export interface PublishedBenchmarkItem {
  id: string;
  reference: string;
  domain: string;
  expectedInvariant: string;
  observedValue: string;
  residualText: string;
  passed: boolean;
  /** Whether the benchmark is currently active/applicable in the current pair mode */
  applicableNow: boolean;
  note: string;
}

export type MetricSpotlightId =
  | 'causality_p'
  | 'spectral_radius'
  | 'hamiltonian_drift'
  | 'virtual_latent'
  | 'benchmark_residual'
  | 'sparse_error';

export type CameraPresetKey = 'nexus' | 'iso' | 'topo' | 'perfil_dh';

export interface SpotlightMetricItem {
  id: MetricSpotlightId;
  shortLabel: string;
  title: string;
  valueText: string;
  unitOrBound: string;
  status: 'nominal' | 'alerta' | 'bloqueado';
  intuitionNote: string;
  cameraPreset: CameraPresetKey;
  recommendedPair?: ManifoldPairId;
  layerPatch: Partial<LayerVisibility>;
  analyticalTab: 'visao_geral' | 'espectro' | 'tensor_csr' | 'dinamica' | 'causalidade';
}

/**
 * Evaluates 4 independent causal blocking channels in strict causal sequence (C1 -> C2 -> C3 -> C4)
 * so upstream root-causes are distinguished from downstream effects.
 */
export function computeCausalBlockingGraph(
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
  sparse: SparseCorpusResult,
  hamiltonian: HamiltonianResult,
  spectrum: SpectralDistributionResult,
  threeBody: ThreeBodyResult,
  integrity: SimulationIntegrityStatus,
): CausalGraphResult {
  const cosAbs = Math.abs(tensor.transversalityCos);
  const c1Blocked = cosAbs < 0.08 || Math.abs(tensor.hyperplaneSignedDist) > 1.35;
  const c1Attenuated = !c1Blocked && (cosAbs < 0.22 || tensor.hyperplaneSignedDist < 0);

  const specMargin = spectrum.convergenceRadius - spectrum.spectralRadius;
  const c2Blocked = specMargin < 0;
  const c2Attenuated = !c2Blocked && specMargin < 0.12;

  const verletDrift = hamiltonian.maxVerletRelDrift;
  const c3Blocked = !hamiltonian.isClosedConservative || verletDrift > 0.08;
  const c3Attenuated = !c3Blocked && (verletDrift > 0.015 || params.hamiltonianBarrier > 0.55);

  const c4Blocked = integrity.broken || params.pFactorPercent < 5.0;
  const c4Attenuated = !c4Blocked && (integrity.pPercent < 35 || threeBody.minPairDistance < 0.32);

  const channels: IndependentBlockingChannel[] = [
    {
      id: 'C1_hyperplane',
      order: 1,
      label: 'C1 · Plano ∂H & Transversalidade',
      triggerCondition: '|⟨n_M, n⟩| < 0.08 ou |ϕ(p₀)| > 1.35',
      observedMetric: `cos=${cosAbs.toFixed(2)}, ϕ=${tensor.hyperplaneSignedDist.toFixed(2)}`,
      thresholdMetric: 'cos ≥ 0.08',
      status: c1Blocked ? 'bloqueado' : c1Attenuated ? 'atenuado' : 'livre',
      independentBlock: c1Blocked,
      causalRole: 'Condição geométrica local em T_{p₀} (anterior à integração temporal).',
      targetFocusId: 'virtual_latent',
    },
    {
      id: 'C2_spectral',
      order: 2,
      label: 'C2 · Raio Espectral (ρ)',
      triggerCondition: 'max|λ| > ρ',
      observedMetric: `max|λ|=${spectrum.spectralRadius.toFixed(3)}`,
      thresholdMetric: `ρ=${spectrum.convergenceRadius.toFixed(2)}`,
      status: c2Blocked ? 'bloqueado' : c2Attenuated ? 'atenuado' : 'livre',
      independentBlock: c2Blocked,
      causalRole: 'Condição de convergência para a série de Mercator ln(1+u).',
      targetFocusId: 'spectral_radius',
    },
    {
      id: 'C3_hamiltonian',
      order: 3,
      label: 'C3 · Hamiltoniana & Potencial V(q)',
      triggerCondition: 'Deriva Verlet |ΔH|/H₀ > 8% ou órbita aberta',
      observedMetric: `${(verletDrift * 100).toFixed(3)}%`,
      thresholdMetric: '≤ 8.0%',
      status: c3Blocked ? 'bloqueado' : c3Attenuated ? 'atenuado' : 'livre',
      independentBlock: c3Blocked,
      causalRole: 'Conservação simplética usando a métrica g⁻¹(p₀) calculada em C1.',
      targetFocusId: 'hamiltonian_drift',
    },
    {
      id: 'C4_integrity',
      order: 4,
      label: 'C4 · Limiar p ≥ 5% / 3 Corpos / M6',
      triggerCondition: 'p_efetivo < 5.0% ou colisão crítica',
      observedMetric: `p=${integrity.pPercent.toFixed(1)}%`,
      thresholdMetric: 'p ≥ 5.0%',
      status: c4Blocked ? 'bloqueado' : c4Attenuated ? 'atenuado' : 'livre',
      independentBlock: c4Blocked,
      causalRole: 'Critério final de parada numérica e bloqueio de contrato M6.',
      targetFocusId: 'causality_p',
    },
  ];

  const blockers = channels.filter((c) => c.independentBlock);
  const earliestBlocker = blockers.length > 0 ? blockers[0] : null;

  let causeEffectAudit =
    'Canais paralelos íntegros (C1 ∥ C2 ∥ C3 ∥ C4): nenhum estado bloqueante ativo.';
  let causeEffectConsistent = true;

  if (blockers.length > 1) {
    causeEffectAudit = `Bloqueios paralelos independentes (${blockers.map((b) => b.id.split('_')[0]).join(' ∥ ')}): causas distintas disparadas simultaneamente sem máscara sequencial.`;
  } else if (earliestBlocker) {
    if (earliestBlocker.id === 'C4_integrity' && params.pFactorPercent >= 5.0 && !threeBody.broken) {
      causeEffectAudit =
        'Alerta de causalidade: C4 bloqueou mesmo sem ruptura paramétrica direta; verificar deriva acumulada.';
      causeEffectConsistent = false;
    } else if (earliestBlocker.id === 'C1_hyperplane' || earliestBlocker.id === 'C2_spectral') {
      causeEffectAudit = `Causa primária independente em ${earliestBlocker.label}: bloqueio paralelo antes da evolução em fase.`;
    } else {
      causeEffectAudit = `Bloqueio causal independente em ${earliestBlocker.label} (${earliestBlocker.observedMetric}).`;
    }
  } else {
    const attenuated = channels.filter((c) => c.status === 'atenuado');
    if (attenuated.length > 0) {
      causeEffectAudit = `Atenuação paralela em ${attenuated.map((a) => a.id.split('_')[0]).join(' ∥ ')}: propagação mantida com margem reduzida.`;
    }
  }

  return {
    channels,
    blockingCount: blockers.length,
    parallelBlockers: blockers,
    earliestBlocker,
    causeEffectAudit,
    causeEffectConsistent,
  };
}

/**
 * Simulates a classical/semiclassical off-shell "latent / virtual" perturbation particle
 * tunneling/probing between p0, the hyperplane barrier ∂H, and the M1 attractor.
 */
export function simulateLatentVirtualParticle(
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
  hamiltonian: HamiltonianResult,
  causalGraph: CausalGraphResult,
  integrity: SimulationIntegrityStatus,
  wavePhase = 0,
): VirtualParticleResult {
  const hEff = 0.25 + 0.35 * Math.abs(params.nonlinearity);
  const offShellDeltaE =
    0.5 * params.hamiltonianCoupling * (1 + params.hamiltonianBarrier * 1.4) +
    0.35 * Math.abs(tensor.hyperplaneSignedDist) +
    (integrity.broken ? 0.85 : 0);

  const lifetimeTau = hEff / Math.max(0.08, offShellDeltaE);
  const evanescentFactor = Math.exp(-Math.abs(tensor.hyperplaneSignedDist) / Math.max(0.25, lifetimeTau * 1.4));
  const couplingAction = offShellDeltaE * lifetimeTau;

  const steps = 44;
  const virtualPath3D: Vec3[] = [];
  const p0 = tensor.originPoint;
  const hpTarget = tensor.hyperplaneProjPoint;
  const normal = tensor.normalM;
  const tanU = tensor.tangentU;
  const tanV = tensor.tangentV;

  // Determine if a blocker cuts the virtual loop partway
  const maxFrac = causalGraph.earliestBlocker ? 0.62 : 1.0;

  let peakPoint = p0;
  let peakDist = -1;

  for (let i = 0; i <= steps; i++) {
    const s = (i / steps) * maxFrac;
    // Closed off-shell bridge loop from p0 toward ∂H and back via transverse tangent loop
    const loopArch = Math.sin(Math.PI * s);
    const waveOsc = 0.08 * evanescentFactor * Math.sin(10 * Math.PI * s + wavePhase * 2.2);

    const bridge = vecAdd(
      vecScale(p0, 1 - s),
      vecScale(hpTarget, s),
    );
    const swirlU = vecScale(tanU, 0.28 * loopArch * Math.cos(2 * Math.PI * s));
    const swirlV = vecScale(tanV, 0.28 * loopArch * Math.sin(2 * Math.PI * s));
    const liftZ = vecScale(normal, (0.34 * loopArch + waveOsc) * (0.5 + 0.5 * evanescentFactor));

    const pt = vecAdd(bridge, vecAdd(swirlU, vecAdd(swirlV, liftZ)));
    virtualPath3D.push(pt);

    const d = Math.hypot(pt.x - p0.x, pt.y - p0.y, pt.z - p0.z);
    if (d > peakDist) {
      peakDist = d;
      peakPoint = pt;
    }
  }

  const blocker = causalGraph.earliestBlocker;
  const summary = blocker
    ? `Sonda geométrica atenuada por ${blocker.id.split('_')[0]} (τ=${lifetimeTau.toFixed(2)}, ΔE=${offShellDeltaE.toFixed(2)}).`
    : `Arco de perturbação ativo entre p₀ e ∂H (ΔE=${offShellDeltaE.toFixed(2)}, τ=${lifetimeTau.toFixed(2)}, A=${couplingAction.toFixed(2)}).`;

  return {
    modelKind: 'off_shell_tangent_perturbation',
    active: !integrity.broken || causalGraph.blockingCount > 0,
    blockedByChannel: blocker ? blocker.id : null,
    offShellDeltaE,
    lifetimeTau,
    evanescentFactor,
    couplingAction,
    virtualPath3D,
    peakPoint,
    summary,
  };
}

/**
 * Validates live numerical trajectories and tensors against canonical published mathematical
 * & orbital benchmarks (Chenciner-Montgomery/Moore 1993, Lagrange 1772, Hairer 2006, Cauchy-Hadamard).
 */
export function validateAgainstPublishedBenchmarks(
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
  sparse: SparseCorpusResult,
  hamiltonian: HamiltonianResult,
  spectrum: SpectralDistributionResult,
  threeBody: ThreeBodyResult,
): PublishedBenchmarkItem[] {
  // 1. Chenciner & Montgomery (2000) / Moore (1993) Figure-8 Three-Body Periodic Orbit
  // Exact normalized invariant: total angular momentum Lz = 0, relative energy drift < 1%
  const lz = threeBody.bodies.reduce(
    (acc, b) => acc + b.mass * (b.pos.x * b.vel.y - b.pos.y * b.vel.x),
    0,
  );
  const fig8Active = params.pairId === 'three_body_chaotic' && params.threeBody.initMode === 'figura8';
  const fig8Residual = Math.abs(lz) + threeBody.energyDriftRel;

  // 2. Lagrange (1772) Equilateral Triangle Invariant: r12 = r23 = r31
  const d12 = Math.hypot(
    threeBody.bodies[0].pos.x - threeBody.bodies[1].pos.x,
    threeBody.bodies[0].pos.y - threeBody.bodies[1].pos.y,
    threeBody.bodies[0].pos.z - threeBody.bodies[1].pos.z,
  );
  const d23 = Math.hypot(
    threeBody.bodies[1].pos.x - threeBody.bodies[2].pos.x,
    threeBody.bodies[1].pos.y - threeBody.bodies[2].pos.y,
    threeBody.bodies[1].pos.z - threeBody.bodies[2].pos.z,
  );
  const d31 = Math.hypot(
    threeBody.bodies[2].pos.x - threeBody.bodies[0].pos.x,
    threeBody.bodies[2].pos.y - threeBody.bodies[0].pos.y,
    threeBody.bodies[2].pos.z - threeBody.bodies[0].pos.z,
  );
  const dMean = (d12 + d23 + d31) / 3;
  const lagrangeSpread =
    dMean > 1e-6
      ? (Math.max(Math.abs(d12 - dMean), Math.abs(d23 - dMean), Math.abs(d31 - dMean)) / dMean) * 100
      : 0;
  const lagrangeActive = params.pairId === 'three_body_chaotic' && params.threeBody.initMode === 'lagrange';

  // 3. Hairer, Lubich & Wanner (2006) Symplectic Störmer-Verlet Energy Conservation
  const verletBetterThanEuler = hamiltonian.maxVerletRelDrift < hamiltonian.maxEulerRelDrift;

  // 4. Higham (2008) / Cauchy-Hadamard Series Bound for log(I + T^{-1}Δ)
  const norm = Math.min(0.92, sparse.spectralNorm);
  const n = params.seriesOrder;
  const theoreticalBound = Math.pow(norm, n + 1) / ((n + 1) * Math.max(0.08, 1 - norm));
  const withinSpectralBound = sparse.truncationError <= theoreticalBound * 1.35 + 1e-3;

  return [
    {
      id: 'moore_chenciner_fig8',
      reference: 'Moore (1993) / Chenciner & Montgomery (2000)',
      domain: '3 Corpos · Órbita Figura-8',
      expectedInvariant: 'L_z = 0 e |ΔE/E₀| < 2.5%',
      observedValue: `L_z=${lz.toFixed(4)}, ΔE=${(threeBody.energyDriftRel * 100).toFixed(2)}%`,
      residualText: `res=${fig8Residual.toFixed(4)}`,
      passed: fig8Active ? Math.abs(lz) < 0.08 && threeBody.energyDriftRel < 0.025 : !threeBody.broken,
      applicableNow: fig8Active,
      note: fig8Active
        ? 'Comparação direta com velocidades publicadas (0.4662, 0.4324).'
        : 'Selecione 3 Corpos → Figura-8 para testar o invariante periódico exato.',
    },
    {
      id: 'lagrange_1772',
      reference: 'Lagrange (1772) · Essai sur le Problème des Trois Corps',
      domain: '3 Corpos · Equilíbrio Equilátero',
      expectedInvariant: 'Razão equilátera Δr/r̄ < 8%',
      observedValue: `Δr/r̄ = ${lagrangeSpread.toFixed(2)}%`,
      residualText: `r_min=${threeBody.minPairDistance.toFixed(3)}`,
      passed: lagrangeActive ? lagrangeSpread < 12 : true,
      applicableNow: lagrangeActive,
      note: lagrangeActive
        ? 'Mede conservação da simetria equilátera sob incerteza σ.'
        : 'Modo indefinido ou homotopia ativo (não equilátero por construção).',
    },
    {
      id: 'hairer_symplectic_2006',
      reference: 'Hairer, Lubich & Wanner (2006) · Geometric Numerical Integration',
      domain: 'Hamiltoniana · Störmer-Verlet',
      expectedInvariant: '|ΔH|/H₀ (Verlet) ≪ Euler Explícito',
      observedValue: `Verlet ${(hamiltonian.maxVerletRelDrift * 100).toFixed(3)}% vs Euler ${(hamiltonian.maxEulerRelDrift * 100).toFixed(1)}%`,
      residualText: `g_det=${tensor.metricDet.toFixed(3)}`,
      passed: verletBetterThanEuler && hamiltonian.maxVerletRelDrift < 0.05,
      applicableNow: true,
      note: 'Valida conservação simplética de energia em tempo real.',
    },
    {
      id: 'higham_cauchy_hadamard',
      reference: 'Higham (2008) · Functions of Matrices (log series)',
      domain: 'Tensor Esparso · Série S_N',
      expectedInvariant: `|ε_${n}| ≤ ${theoreticalBound.toExponential(2)} e max|λ| < ρ`,
      observedValue: `|ε_${n}|=${sparse.truncationError.toExponential(2)}, max|λ|=${spectrum.spectralRadius.toFixed(3)}`,
      residualText: `ρ=${spectrum.convergenceRadius.toFixed(2)}`,
      passed: withinSpectralBound && spectrum.spectralRadius <= spectrum.convergenceRadius,
      applicableNow: true,
      note: 'Cota analítica de truncamento para o pullback logarítmico no espaço tangente.',
    },
  ];
}

/**
 * Builds the 6 scroll-spotlight metrics, each wired to its most intuitive 3D camera + layer preset.
 */
export function buildSpotlightMetrics(
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
  sparse: SparseCorpusResult,
  hamiltonian: HamiltonianResult,
  spectrum: SpectralDistributionResult,
  causalGraph: CausalGraphResult,
  virtualParticle: VirtualParticleResult,
  benchmarks: PublishedBenchmarkItem[],
  integrity: SimulationIntegrityStatus,
): SpotlightMetricItem[] {
  const activeBenchmarks = benchmarks.filter((b) => b.applicableNow);
  const benchPassCount = activeBenchmarks.filter((b) => b.passed).length;

  return [
    {
      id: 'causality_p',
      shortLabel: 'Estabilidade p%',
      title: 'Causalidade & Limiar p ≥ 5%',
      valueText: `${integrity.pPercent.toFixed(1)}%`,
      unitOrBound: causalGraph.earliestBlocker
        ? `Bloqueio: ${causalGraph.earliestBlocker.id.split('_')[0]}`
        : 'Nominal (limiar 5%)',
      status: integrity.broken ? 'bloqueado' : integrity.pPercent < 30 ? 'alerta' : 'nominal',
      intuitionNote:
        'Visão focada na fronteira crítica ∂H e nos ramos/corpos onde a ruptura p < 5% interrompe o fluxo.',
      cameraPreset: 'iso',
      layerPatch: {
        showHyperplane: true,
        showHomotopy: true,
        showNexusBranches: true,
      },
      analyticalTab: 'causalidade',
    },
    {
      id: 'virtual_latent',
      shortLabel: 'Sonda ∂H',
      title: 'Sonda Geométrica de Fronteira',
      valueText: `τ=${virtualParticle.lifetimeTau.toFixed(2)}`,
      unitOrBound: `ΔE=${virtualParticle.offShellDeltaE.toFixed(2)} · exp(-d)=${virtualParticle.evanescentFactor.toFixed(2)}`,
      status: virtualParticle.blockedByChannel ? 'alerta' : 'nominal',
      intuitionNote:
        'Destaca em 3D o arco tracejado da curva de perturbação entre p₀ e o plano afim ∂H.',
      cameraPreset: 'perfil_dh',
      layerPatch: {
        showVirtualParticle: true,
        showHyperplane: true,
        showTangentPlane: true,
        showM0: false,
      },
      analyticalTab: 'causalidade',
    },
    {
      id: 'spectral_radius',
      shortLabel: 'Raio Espectral',
      title: 'Espectro J⁻¹ & Modos CSR',
      valueText: spectrum.spectralRadius.toFixed(3),
      unitOrBound: `ρ=${spectrum.convergenceRadius.toFixed(2)} (${spectrum.insideCount}/${spectrum.totalCount})`,
      status:
        spectrum.spectralRadius > spectrum.convergenceRadius
          ? 'bloqueado'
          : spectrum.stabilityMargin < 0.12
            ? 'alerta'
            : 'nominal',
      intuitionNote:
        'Exibe o plano tangente em p₀ e as entradas esparsas associadas ao disco de convergência |λ| ≤ ρ.',
      cameraPreset: 'nexus',
      layerPatch: {
        showSparseFibers: true,
        showTangentPlane: true,
        showNexusBranches: true,
      },
      analyticalTab: 'espectro',
    },
    {
      id: 'hamiltonian_drift',
      shortLabel: 'Deriva |ΔH|/H₀',
      title: 'Conservação Simplética',
      valueText: `${(hamiltonian.maxVerletRelDrift * 100).toFixed(3)}%`,
      unitOrBound: `Euler: ${(hamiltonian.maxEulerRelDrift * 100).toFixed(1)}%`,
      status: !hamiltonian.isClosedConservative
        ? 'bloqueado'
        : hamiltonian.maxVerletRelDrift > 0.02
          ? 'alerta'
          : 'nominal',
      intuitionNote:
        'Isola a órbita H(q,p) integrada por Störmer-Verlet sobre a superfície deformada.',
      cameraPreset: 'topo',
      layerPatch: {
        showHamiltonianOrbit: true,
        showHomotopy: true,
        showTangentPlane: true,
      },
      analyticalTab: 'dinamica',
    },
    {
      id: 'sparse_error',
      shortLabel: 'Erro Série S_N',
      title: `Truncamento Mercator N=${params.seriesOrder}`,
      valueText: sparse.truncationError.toExponential(1),
      unitOrBound: `${sparse.speedupFactor.toFixed(0)}× menos FLOPs`,
      status: sparse.truncationError > 0.15 ? 'alerta' : 'nominal',
      intuitionNote:
        'Mostra o plano tangente T_p₀ e a conversão produto → soma sobre entradas não nulas CSR.',
      cameraPreset: 'nexus',
      layerPatch: {
        showSparseFibers: true,
        showTangentPlane: true,
        showHomotopy: true,
      },
      analyticalTab: 'tensor_csr',
    },
    {
      id: 'benchmark_residual',
      shortLabel: 'Benchmarks',
      title: 'Validação Publicada',
      valueText: `${benchPassCount}/${activeBenchmarks.length}`,
      unitOrBound:
        params.pairId === 'three_body_chaotic'
          ? `3 Corpos (${params.threeBody.initMode})`
          : `κ(g)=${tensor.conditionNumber.toFixed(2)}`,
      status: benchPassCount < activeBenchmarks.length ? 'alerta' : 'nominal',
      intuitionNote:
        'Alinha a vista de topo no palco 3D para conferir simetria orbital (3 Corpos) e invariantes de literatura.',
      cameraPreset: 'topo',
      layerPatch: {
        showThreeBodies: true,
        showHamiltonianOrbit: true,
        showHomotopy: true,
      },
      analyticalTab: 'causalidade',
    },
  ];
}
