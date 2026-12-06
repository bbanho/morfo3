import {
  CausalGraphResult,
  PublishedBenchmarkItem,
  VirtualParticleResult,
} from './causalValidation';
import { SpectralDistributionResult } from './spectralAnalysis';
import {
  HamiltonianResult,
  ManifoldParams,
  SimulationIntegrityStatus,
  SparseCorpusResult,
  TensorAnalysisResult,
  ThreeBodyResult,
} from './types';
import { DEFAULT_USER_EMAIL } from './visualCombos';

export interface NotebookSegmentCell {
  id: string;
  segment: 'manuscrito' | 'algoritmo' | 'computacao';
  cellType: 'markdown' | 'code';
  title: string;
  source: string;
}

export interface NotebookBuildInput {
  userEmail: string;
  params: ManifoldParams;
  tensor: TensorAnalysisResult;
  sparse: SparseCorpusResult;
  hamiltonian: HamiltonianResult;
  spectrum: SpectralDistributionResult;
  threeBody: ThreeBodyResult;
  integrity: SimulationIntegrityStatus;
  causalGraph: CausalGraphResult;
  virtualParticle: VirtualParticleResult;
  benchmarks: PublishedBenchmarkItem[];
}

export function getNotebookSegmentedCells(input: NotebookBuildInput): NotebookSegmentCell[] {
  const {
    userEmail,
    params,
    tensor,
    sparse,
    hamiltonian,
    spectrum,
    threeBody,
    integrity,
    causalGraph,
    virtualParticle,
    benchmarks,
  } = input;

  const manuscritoMd = `# Homotopia · Jacobiano Local · Restrições & Validação

**Autor / Sessão:** \`${userEmail || DEFAULT_USER_EMAIL}\`  
**Par de Variedades:** \`${params.pairId}\` ($t = ${params.homotopyT.toFixed(2)}$, $\\lambda = ${params.nonlinearity.toFixed(2)}$)

## 1. Manuscrito Matemático

Seja a homotopia diferenciável entre $M_0$ e $M_1$ avaliada na origem $p_0 = (${tensor.originPoint.x.toFixed(3)}, ${tensor.originPoint.y.toFixed(3)}, ${tensor.originPoint.z.toFixed(3)})$:

$$H(u, v; t) = (1 - \\alpha(t)) M_0(u, v) + \\alpha(t) M_1(u, v) + \\beta(t, \\lambda)\\,\\Phi_{\\text{ponte}}(u, v)$$

Na base tangente local $T_{p_0}$, o Jacobiano inverso $J^{-1}(p_0)$ projeta vetores do $\\mathbb{R}^3$ e a série logarítmica de Mercator truncada na ordem $N = ${params.seriesOrder}$ converte produtos em somas:

$$\\ln\\left(\\prod_i (1 + u_i)\\right) \\approx \\sum_i \\sum_{k=1}^{${params.seriesOrder}} \\frac{(-1)^{k-1}}{k} u_i^k, \\qquad \\rho = ${sparse.convergenceRadius.toFixed(2)}$$

## 2. Cadeia de Restrições (C1–C4) & Sonda de Fronteira

* **Bloqueios Ativos:** ${causalGraph.blockingCount} · Auditoria: *${causalGraph.causeEffectAudit}*
* **Limiar de Parada:** $p_{\\text{efetivo}} = ${integrity.pPercent.toFixed(1)}\\%$ (mínimo: $5.0\\%$, estado: \`${integrity.broken ? 'QUEBRADA' : 'NOMINAL'}\`)
* **Sonda Geométrica ($p_0 \\to \\partial\\mathcal{H}$):** $\\Delta E = ${virtualParticle.offShellDeltaE.toFixed(3)}$, $\\tau = ${virtualParticle.lifetimeTau.toFixed(3)}$, atenuação $e^{-d} = ${virtualParticle.evanescentFactor.toFixed(3)}$`;

  const algoritmoCode = `import numpy as np

# 2. Algoritmo · Parâmetros ancorados da sessão
params = {
    "pair_id": "${params.pairId}",
    "homotopy_t": ${params.homotopyT.toFixed(4)},
    "nonlinearity": ${params.nonlinearity.toFixed(4)},
    "origin_uv": (${params.originU.toFixed(4)}, ${params.originV.toFixed(4)}),
    "series_order": ${params.seriesOrder},
    "corpus_dim": ${params.corpusDim},
    "sparsity": ${params.sparsity.toFixed(4)},
    "hamiltonian_coupling": ${params.hamiltonianCoupling.toFixed(4)},
    "hamiltonian_step_dt": ${params.hamiltonianStep.toFixed(4)},
    "p_factor_percent": ${params.pFactorPercent.toFixed(2)},
}

J = np.array([
    [${tensor.jacobian3x3[0].map((v) => v.toFixed(6)).join(', ')}],
    [${tensor.jacobian3x3[1].map((v) => v.toFixed(6)).join(', ')}],
    [${tensor.jacobian3x3[2].map((v) => v.toFixed(6)).join(', ')}],
])
T_inv = np.array([
    [${tensor.inverseTensor3x3[0].map((v) => v.toFixed(6)).join(', ')}],
    [${tensor.inverseTensor3x3[1].map((v) => v.toFixed(6)).join(', ')}],
    [${tensor.inverseTensor3x3[2].map((v) => v.toFixed(6)).join(', ')}],
])

def verlet_conservative_orbit(g_inv_scale: float, coupling: float, barrier: float, dt: float, steps: int = 120):
    q, p = 0.65, 0.25
    traj = []
    grad_V = lambda x: coupling * x + barrier * np.sin(2.0 * x)
    for _ in range(steps):
        p_half = p - 0.5 * dt * grad_V(q)
        q = q + dt * g_inv_scale * p_half
        p = p_half - 0.5 * dt * grad_V(q)
        H = 0.5 * g_inv_scale * p**2 + 0.5 * coupling * q**2 + 0.5 * barrier * (1 - np.cos(2.0 * q))
        traj.append((q, p, H))
    return np.array(traj)`;

  const benchSummary = benchmarks
    .map(
      (b) =>
        `    ("${b.id}", "${b.reference}", ${b.passed ? 'True' : 'False'}, "${b.observedValue}"),`,
    )
    .join('\n');

  const computacaoCode = `# 3. Computação & Validação contra Benchmarks Publicados
identity_err = np.max(np.abs(J @ T_inv - np.eye(3)))
assert identity_err < 1e-4, f"Erro T^-1(p0): {identity_err}"

eigvals = np.linalg.eigvalsh(0.5 * (T_inv + T_inv.T))
traj = verlet_conservative_orbit(
    g_inv_scale=${tensor.inverseMetricG[0][0].toFixed(5)},
    coupling=${params.hamiltonianCoupling.toFixed(4)},
    barrier=${params.hamiltonianBarrier.toFixed(4)},
    dt=${params.hamiltonianStep.toFixed(4)},
)
rel_drift = np.max(np.abs(traj[:, 2] - traj[0, 2])) / max(1e-8, abs(traj[0, 2]))

benchmarks = [
${benchSummary}
]

print(f"Identidade J·T^-1=I erro max: {identity_err:.2e}")
print(f"Autovalores principais T^-1: {np.sort(eigvals)[::-1].round(4)}")
print(f"Deriva relativa Verlet |ΔH|/H0: {rel_drift*100:.4f}% (Web app: ${(hamiltonian.maxVerletRelDrift * 100).toFixed(4)}%)")
print(f"Raio espectral max|λ|=${spectrum.spectralRadius.toFixed(4)} vs ρ=${spectrum.convergenceRadius.toFixed(2)}")
print(f"Integridade p=${integrity.pPercent.toFixed(1)}% · 3 Corpos minR=${threeBody.minPairDistance.toFixed(3)}")
for bid, ref, ok, obs in benchmarks:
    print(f"[{'PASS' if ok else 'FAIL'}] {bid} ({ref}): {obs}")`;

  return [
    {
      id: 'cell_manuscrito',
      segment: 'manuscrito',
      cellType: 'markdown',
      title: '1. Manuscrito (Teoria, Restrições C1–C4 & Sonda)',
      source: manuscritoMd,
    },
    {
      id: 'cell_algoritmo',
      segment: 'algoritmo',
      cellType: 'code',
      title: '2. Algoritmo (Jacobiano Inverso & Integrador Simplético)',
      source: algoritmoCode,
    },
    {
      id: 'cell_computacao',
      segment: 'computacao',
      cellType: 'code',
      title: '3. Computação & Validação Experimental / Benchmarks',
      source: computacaoCode,
    },
  ];
}

export function buildJupyterNotebookJson(input: NotebookBuildInput): string {
  const segments = getNotebookSegmentedCells(input);
  const cells = segments.map((c) => {
    const lines = c.source.split('\n').map((line, idx, arr) =>
      idx < arr.length - 1 ? `${line}\n` : line,
    );
    if (c.cellType === 'markdown') {
      return {
        cell_type: 'markdown',
        metadata: { segment: c.segment, title: c.title },
        source: lines,
      };
    }
    return {
      cell_type: 'code',
      execution_count: null,
      metadata: { segment: c.segment, title: c.title },
      outputs: [],
      source: lines,
    };
  });

  const nb = {
    nbformat: 4,
    nbformat_minor: 5,
    metadata: {
      kernelspec: {
        display_name: 'Python 3',
        language: 'python',
        name: 'python3',
      },
      language_info: {
        name: 'python',
        version: '3.11',
      },
      user_email: input.userEmail || DEFAULT_USER_EMAIL,
      pair_id: input.params.pairId,
    },
    cells,
  };

  return JSON.stringify(nb, null, 2);
}

export function triggerNotebookDownload(input: NotebookBuildInput): string {
  const safeUser = (input.userEmail || DEFAULT_USER_EMAIL).replace(/[^a-zA-Z0-9._-]/g, '_');
  const filename = `homotopia-manuscrito-${safeUser}-${Date.now()}.ipynb`;
  const content = buildJupyterNotebookJson(input);
  const blob = new Blob([content], { type: 'application/x-ipynb+json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}
