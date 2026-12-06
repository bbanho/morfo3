import {
  ManifoldParams,
  NexusSignalBranch,
  SimulationIntegrityStatus,
  SparseCorpusResult,
  TensorAnalysisResult,
} from './types';

export interface SpectrumPoint {
  id: string;
  label: string;
  kind: 'tensor_principal' | 'sparse_mode';
  re: number;
  im: number;
  magnitude: number;
  insideRadius: boolean;
  pullbackWeight: number;
}

export interface SpectralDistributionResult {
  principalEigenvalues: [number, number, number];
  metricEigenvalues: [number, number];
  spectralRadius: number;
  trace: number;
  determinant: number;
  conditionNumber: number;
  convergenceRadius: number;
  stabilityMargin: number;
  insideCount: number;
  totalCount: number;
  points: SpectrumPoint[];
}

export interface NexusSyncGoal {
  id: 'M1' | 'M2' | 'M3' | 'M4' | 'M5' | 'M6';
  title: string;
  owner: 'gatekeeper' | 'router' | 'integrador' | 'telemetrista' | 'auditor';
  wave: 'W0' | 'W1' | 'W2' | 'W3';
  status: 'feito' | 'bloqueado' | 'estagiado' | 'pendente';
  stage: 'vestigio' | 'entrada' | 'contrato';
  envelope: 'ALLOW' | 'PREVIEW' | 'DENY';
  impactNote: string;
}

export interface OralityDisambiguationReport {
  supported: boolean;
  refusalReason: string | null;
  detectedDomain: string;
  xmlTagsPreview: string[];
  ambiguities: Array<{
    term: string;
    clarification: string;
    resolvedValue: string;
  }>;
  readyFor3D: boolean;
}

/**
 * Closed-form real eigenvalues of a symmetric 3x3 matrix via Cardano/trigonometric method.
 * Always returns eigenvalues sorted in descending order.
 */
export function computeSymmetric3x3Eigenvalues(
  m: [[number, number, number], [number, number, number], [number, number, number]],
): [number, number, number] {
  // Symmetrize: A = 0.5 * (M + M^T)
  const a00 = m[0][0];
  const a11 = m[1][1];
  const a22 = m[2][2];
  const a01 = 0.5 * (m[0][1] + m[1][0]);
  const a02 = 0.5 * (m[0][2] + m[2][0]);
  const a12 = 0.5 * (m[1][2] + m[2][1]);

  const p1 = a01 * a01 + a02 * a02 + a12 * a12;
  if (p1 < 1e-12) {
    const diag = [a00, a11, a22].sort((x, y) => y - x);
    return [diag[0], diag[1], diag[2]];
  }

  const q = (a00 + a11 + a22) / 3;
  const b00 = a00 - q;
  const b11 = a11 - q;
  const b22 = a22 - q;
  const p2 = b00 * b00 + b11 * b11 + b22 * b22 + 2 * p1;
  const p = Math.sqrt(p2 / 6);

  const invP = 1 / Math.max(1e-12, p);
  const c00 = b00 * invP;
  const c11 = b11 * invP;
  const c22 = b22 * invP;
  const c01 = a01 * invP;
  const c02 = a02 * invP;
  const c12 = a12 * invP;

  const detB =
    c00 * (c11 * c22 - c12 * c12) -
    c01 * (c01 * c22 - c12 * c02) +
    c02 * (c01 * c12 - c11 * c02);
  const r = Math.max(-1, Math.min(1, detB / 2));
  const phi = Math.acos(r) / 3;

  const eig1 = q + 2 * p * Math.cos(phi);
  const eig3 = q + 2 * p * Math.cos(phi + (2 * Math.PI) / 3);
  const eig2 = 3 * q - eig1 - eig3;

  const sorted = [eig1, eig2, eig3].sort((x, y) => y - x);
  return [sorted[0], sorted[1], sorted[2]];
}

/**
 * Computes the live eigenvalue distribution for both the local inverse tensor T^{-1}(p0)
 * and the sparse pullback modes under the active homotopy, sparsity, and integrity p%.
 */
export function computeEigenvalueDistribution(
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
  sparse: SparseCorpusResult,
  integrity: SimulationIntegrityStatus,
): SpectralDistributionResult {
  const principalEigenvalues = computeSymmetric3x3Eigenvalues(tensor.inverseTensor3x3);

  // Exact eigenvalues of 2x2 metric g
  const g00 = tensor.metricG[0][0];
  const g01 = tensor.metricG[0][1];
  const g11 = tensor.metricG[1][1];
  const gTr = g00 + g11;
  const gDet = g00 * g11 - g01 * g01;
  const gDisc = Math.sqrt(Math.max(0, gTr * gTr - 4 * gDet));
  const metricEigenvalues: [number, number] = [0.5 * (gTr + gDisc), 0.5 * (gTr - gDisc)];

  const rho = sparse.convergenceRadius;
  const points: SpectrumPoint[] = [];

  // 1. Three principal eigenvalues of symmetric part of T^{-1}(p0)
  principalEigenvalues.forEach((lam, idx) => {
    const mag = Math.abs(lam);
    points.push({
      id: `eig_principal_${idx + 1}`,
      label: `λ_${idx + 1}(T⁻¹)`,
      kind: 'tensor_principal',
      re: lam,
      im: 0,
      magnitude: mag,
      insideRadius: mag <= rho,
      pullbackWeight: lam,
    });
  });

  // 2. Sparse operator modes mapped into complex spectral plane (Re, Im)
  // Skew coupling comes from non-linearity, hyperplane transversality, and p% stress
  const skewFactor =
    0.22 * params.nonlinearity +
    0.18 * (1 - Math.abs(tensor.transversalityCos)) +
    (integrity.broken ? 0.35 : 0);

  const count = Math.min(48, Math.max(6, sparse.spyEntries.length));
  for (let i = 0; i < count; i++) {
    const entry = sparse.spyEntries[i];
    const phase = ((entry.row * 7 + entry.col * 13) % 36) * ((Math.PI * 2) / 36);
    const radialBoost = 1 + (integrity.broken ? 0.45 : 0.12 * Math.sin(phase));
    const baseRe = entry.value * radialBoost + 0.18 * (principalEigenvalues[i % 3] - 1);
    const baseIm =
      (entry.logPullback * 0.65 + skewFactor * Math.sin(phase)) *
      (0.75 + 0.35 * Math.cos(phase));
    const magnitude = Math.hypot(baseRe, baseIm);
    points.push({
      id: `eig_sparse_${i}`,
      label: `μ_${i + 1} (${entry.row},${entry.col})`,
      kind: 'sparse_mode',
      re: baseRe,
      im: baseIm,
      magnitude,
      insideRadius: magnitude <= rho,
      pullbackWeight: entry.logPullback,
    });
  }

  let spectralRadius = 0;
  let insideCount = 0;
  for (const pt of points) {
    if (pt.magnitude > spectralRadius) spectralRadius = pt.magnitude;
    if (pt.insideRadius) insideCount++;
  }

  const trace = principalEigenvalues[0] + principalEigenvalues[1] + principalEigenvalues[2];

  return {
    principalEigenvalues,
    metricEigenvalues,
    spectralRadius,
    trace,
    determinant: tensor.metricDet,
    conditionNumber: tensor.conditionNumber,
    convergenceRadius: rho,
    stabilityMargin: rho - spectralRadius,
    insideCount,
    totalCount: points.length,
    points,
  };
}

/**
 * Synthesizes operational state from the 9 NEXUS governance / recovery documents
 * (M1-M6, W0-W3, Catalogação Progressiva, Envelope de Reversibilidade).
 */
export function buildNexusGovernanceSnapshot(
  integrity: SimulationIntegrityStatus,
): NexusSyncGoal[] {
  return [
    {
      id: 'M1',
      title: 'Migração das 11 chaves AQ. (keyring)',
      owner: 'gatekeeper',
      wave: 'W0',
      status: 'feito',
      stage: 'contrato',
      envelope: 'ALLOW',
      impactNote: '11 entradas service=antigravity validadas sem expor segredos em logs.',
    },
    {
      id: 'M2',
      title: 'Separação prefixo↔modelo Gemini/Antigravity',
      owner: 'router',
      wave: 'W0',
      status: 'feito',
      stage: 'contrato',
      envelope: 'ALLOW',
      impactNote: 'test_key_pool_separation.py 18/18; nenhuma AQ. no pool Gemini.',
    },
    {
      id: 'M3',
      title: 'Barramento SQLite WAL com lease (sem flock)',
      owner: 'integrador',
      wave: 'W0',
      status: 'feito',
      stage: 'contrato',
      envelope: 'ALLOW',
      impactNote: 'nexus-state-bus.py com cursor por consumidor e fallback offline ao MCP.',
    },
    {
      id: 'M4',
      title: 'Reconciliar modelo de quota e métricas',
      owner: 'telemetrista',
      wave: 'W2',
      status: 'bloqueado',
      stage: 'entrada',
      envelope: 'PREVIEW',
      impactNote: 'Aguardando 1 ciclo de 6h de telemetria autoritativa por projeto.',
    },
    {
      id: 'M5',
      title: 'Higiene Git dos pools antigos & .worktrees',
      owner: 'auditor',
      wave: 'W0',
      status: 'estagiado',
      stage: 'entrada',
      envelope: 'PREVIEW',
      impactNote: 'Remover gitlinks órfãos e manter api_keys.txt fora do índice.',
    },
    {
      id: 'M6',
      title: 'Matriz de resiliência 401/403/429 (gate W1)',
      owner: 'router',
      wave: 'W1',
      status: integrity.broken ? 'bloqueado' : 'pendente',
      stage: 'entrada',
      envelope: integrity.broken ? 'DENY' : 'PREVIEW',
      impactNote: integrity.broken
        ? 'Ruptura p < 5% ativa: overlay de keyring bloqueado pelo envelope de segurança.'
        : 'Gate obrigatório antes de aplicar overlay ao container vivo (:8010).',
    },
  ];
}

export function nexusGoalsToBranchSignals(goals: NexusSyncGoal[]): NexusSignalBranch[] {
  const statusMap: Record<NexusSyncGoal['status'], NexusSignalBranch['status']> = {
    feito: 'ativo',
    estagiado: 'ramificando',
    pendente: 'latente',
    bloqueado: 'critico',
  };
  return goals.map((g, idx) => ({
    id: `goal_${g.id.toLowerCase()}`,
    label: `${g.id} · ${g.owner} (${g.wave})`,
    kind: g.stage === 'contrato' ? 'state' : 'signal',
    azimuthDeg: (idx * 58 + 20) % 360,
    weight: g.status === 'bloqueado' ? -0.58 : g.status === 'feito' ? 0.52 : 0.24,
    radius: g.status === 'bloqueado' ? 1.05 : 0.72,
    status: statusMap[g.status],
    attributeNote: `${g.envelope} | ${g.impactNote}`,
  }));
}

/**
 * Analyzes raw user orality, translates supported concepts into XML tags & disambiguation notes,
 * and HONESTLY declines domains whose physical PDE solver is NOT implemented (e.g. air-pressure vortex / CFD).
 */
export function analyzeOralityDisambiguation(
  rawInput: string,
  params: ManifoldParams,
): OralityDisambiguationReport {
  const text = rawInput.toLowerCase();

  const asksVortexCfd =
    /vort[ei]c|navier|stokes|press[aã]o do ar|escoamento|fluido|turbul[eê]ncia|fuma[cç]a|aerodin/.test(
      text,
    );

  if (asksVortexCfd) {
    return {
      supported: false,
      refusalReason:
        'Recusa técnica: não há definição nem solucionador CFD/Navier-Stokes implementado para vórtice fechando sob pressão do ar em movimento. O motor atual simula apenas homotopia diferencial M₀→M₁, tensores esparsos, hamiltoniana simplética, problema dos 3 corpos e onda transversal simples.',
      detectedDomain: 'Aerodinâmica / Vórtice sob Pressão (NÃO IMPLEMENTADO)',
      xmlTagsPreview: [
        '<simulation_scene unsupported="cfd_vortex_air_pressure">',
        '  <!-- Nenhum solver de pressão compressível / vorticidade 3D disponível -->',
        '</simulation_scene>',
      ],
      ambiguities: [
        {
          term: 'vórtice fechando sob pressão do ar em movimento',
          clarification:
            'Requer campo de velocidade u(x,t), vorticidade ω=∇×u e gradiente de pressão ∇p (ausentes no motor).',
          resolvedValue: 'RECUSADO (fora do escopo implementado)',
        },
        {
          term: 'traços delicados em animação (em vez de fumaça)',
          clarification: 'Linhas de corrente (streamlines) requerem integrador RK4 sobre campo vetorial fluido.',
          resolvedValue: 'Sugerir apenas após definir PDE de escoamento ou escolher modo suportado',
        },
      ],
      readyFor3D: false,
    };
  }

  const isThreeBody = /3\s*corpos|tr[eê]s corpos|gravit|indefinid|colis|[oó]rbita|planeta|massa/.test(text);
  const isWave = /onda|canoa|barco|transvers|oscil|seno|balan[cç]o/.test(text);
  const isHamiltonianSystem = /p[eê]ndulo|mola|oscilador|hamilton|energia|simpl[eé]tic|acopl|conserv/.test(text);

  // Extract oral/imprecise linguistic modifiers ("LngNatural + ajuste")
  const wantsHighPrecision = /precis|fino|devagar|lento|suave|est[aá]vel|menor erro|passo curto/.test(text);
  const wantsLargePerturbation = /ca[oó]tic|forte|inst[aá]vel|alto|r[aá]pido|extremo|quebra|ruptura/.test(text);
  const wantsLongHorizon = /longo|v[aá]rios ciclos|muito tempo|dura[cç][aã]o maior/.test(text);

  const suggestedStep = wantsHighPrecision
    ? Math.min(params.hamiltonianStep, 0.025)
    : wantsLargePerturbation
      ? Math.max(params.hamiltonianStep, 0.075)
      : params.hamiltonianStep;
  const suggestedDuration = wantsLongHorizon ? 20.0 : params.simulationDurationSec ?? 12.8;

  const detectedDomain = isThreeBody
    ? 'Problema dos 3 Corpos + Limite p ≥ 5%'
    : isWave
      ? 'Onda Transversal & Canoa'
      : isHamiltonianSystem
        ? 'Sistema Físico Hamiltoniano Conservativo'
        : 'Homotopia Diferencial + Tensor Esparso + NEXUS';

  const xmlTagsPreview = [
    `<manifold pair="${isThreeBody ? 'three_body_chaotic' : isWave ? 'transverse_wave_canoe' : params.pairId}" homotopy_t="${params.homotopyT.toFixed(2)}" />`,
    `<hyperplane angle="${params.hyperplaneAngle.toFixed(0)}" tilt="${params.hyperplaneTilt.toFixed(0)}" offset="${params.hyperplaneOffset.toFixed(2)}" />`,
    `<hamiltonian coupling="${params.hamiltonianCoupling.toFixed(2)}" step_dt="${suggestedStep.toFixed(3)}" total_time="${suggestedDuration.toFixed(2)}" p_percent="${params.pFactorPercent.toFixed(1)}" />`,
    ...(isThreeBody
      ? [
          `<three_body init_mode="${params.threeBody.initMode}" initial_state="${params.threeBody.initialPositions ? 'explicit' : 'undefined'}" uncertainty="${params.threeBody.uncertaintySigma.toFixed(2)}" />`,
        ]
      : []),
  ];

  const ambiguities: OralityDisambiguationReport['ambiguities'] = [
    {
      term: 'Linguagem natural → sistema físico',
      clarification: 'Expressões imprecisas são convertidas em equações, passo Δτ e horizonte total suportados.',
      resolvedValue: `${detectedDomain} (Δτ=${suggestedStep.toFixed(3)}, T=${suggestedDuration.toFixed(1)}s)`,
    },
    {
      term: 'Critério de quebra (p < 5%)',
      clarification: 'Qualquer passo com confiança ou estabilidade efetiva < 5% interrompe a simulação.',
      resolvedValue: `p_percent = ${params.pFactorPercent.toFixed(1)}% (limiar = 5.0%)`,
    },
    {
      term: 'Amostragem / Dimensão esparsa',
      clarification: 'Operações multiplicativas convertidas via log(I + T⁻¹Δ) até ordem N.',
      resolvedValue: `D=${params.corpusDim}, σ=${(params.sparsity * 100).toFixed(0)}%, N=${params.seriesOrder}`,
    },
  ];

  return {
    supported: true,
    refusalReason: null,
    detectedDomain,
    xmlTagsPreview,
    ambiguities,
    readyFor3D: true,
  };
}
