import {
  ActId,
  HamiltonianResult,
  ManifoldParams,
  SparseCorpusResult,
  StoryboardAct,
  TensorAnalysisResult,
} from '../math/types';
import { MathTex } from './MathTex';

interface AlgebraicMorphBarProps {
  activeAct: StoryboardAct;
  actProgress: number;
  params: ManifoldParams;
  tensor: TensorAnalysisResult;
  sparse: SparseCorpusResult;
  hamiltonian: HamiltonianResult;
  isDark: boolean;
}

function buildActFormula(
  actId: ActId,
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
  sparse: SparseCorpusResult,
  hamiltonian: HamiltonianResult,
): { lhsTex: string; arrowTex: string; rhsTex: string; note: string } {
  const tStr = params.homotopyT.toFixed(2);
  const nlStr = params.nonlinearity.toFixed(2);
  const detStr = tensor.metricDet.toFixed(3);
  const errStr = sparse.truncationError.toExponential(2);
  const driftStr = (hamiltonian.maxVerletRelDrift * 100).toExponential(1);

  switch (actId) {
    case 'homotopy':
      return {
        lhsTex: String.raw`H(u,v; ${tStr}) = (1-\alpha)\Phi_0 + \alpha\Phi_1`,
        arrowTex: String.raw`\xrightarrow{\;\beta=${nlStr}\;}`,
        rhsTex: String.raw`p_0 = (${tensor.originPoint.x.toFixed(2)},\,${tensor.originPoint.y.toFixed(2)},\,${tensor.originPoint.z.toFixed(2)})`,
        note: 'Homotopia suave interpolando M₀ e M₁ com termo de ponte parametrizado por λ.',
      };
    case 'inverse_tensor':
      return {
        lhsTex: String.raw`J(p_0) = [\,\mathbf{e}_u \;\; \mathbf{e}_v \;\; \mathbf{n}_M\,]`,
        arrowTex: String.raw`\xrightarrow{\;\det g = ${detStr}\;}`,
        rhsTex: String.raw`J^{-1}(p_0) \cdot J(p_0) = I_3`,
        note: 'Métrica induzida g_{ij} e Jacobiano inverso J⁻¹(p₀) definem a carta tangente local em p₀.',
      };
    case 'product_to_sum':
      return {
        lhsTex: String.raw`\prod_{m=1}^{\text{nnz}} (1 + u_m)`,
        arrowTex: String.raw`\xrightarrow{\;\ln(1+u),\; N=${params.seriesOrder}\;}`,
        rhsTex: String.raw`\exp\!\left(\sum_{m=1}^{${sparse.nnz}} \sum_{k=1}^{${params.seriesOrder}} \frac{(-1)^{k-1}}{k} u_m^k\right) \;\; (\varepsilon = ${errStr})`,
        note: 'Série de Mercator truncada na ordem N converte produtórios de fatores positivos em somas aditivas.',
      };
    case 'hyperplane_sparse':
      return {
        lhsTex: String.raw`\partial\mathcal{H}:\; \langle \mathbf{n}, x \rangle + ${params.hyperplaneOffset.toFixed(2)} = 0`,
        arrowTex: String.raw`\xrightarrow{\;D=${sparse.dimension},\; \sigma=${(sparse.sparsity * 100).toFixed(0)}\%\;}`,
        rhsTex: String.raw`\text{Redução} = ${sparse.speedupFactor.toFixed(1)}\times \quad (\text{nnz}=${sparse.nnz})`,
        note: 'Plano afim ∂H de normal unitária n combinado à indexação esparsa CSR para entradas ativas.',
      };
    case 'hamiltonian':
      return {
        lhsTex: String.raw`\mathcal{H}(q,p) = \tfrac{1}{2}p^\top g^{-1}(q)p + V(q)`,
        arrowTex: String.raw`\xrightarrow{\;\text{Verlet}\;}`,
        rhsTex: String.raw`\mathcal{H}_0 = ${hamiltonian.initialEnergy.toFixed(3)} \quad (\max|\Delta\mathcal{H}| = ${driftStr}\%)`,
        note: 'Integrador simplético Störmer-Verlet preserva a energia modificada H(q,p) frente ao Euler explícito.',
      };
  }
}

export function AlgebraicMorphBar({
  activeAct,
  actProgress,
  params,
  tensor,
  sparse,
  hamiltonian,
  isDark,
}: AlgebraicMorphBarProps) {
  const { lhsTex, arrowTex, rhsTex, note } = buildActFormula(
    activeAct.id,
    params,
    tensor,
    sparse,
    hamiltonian,
  );

  // Keep algebraic formulas crisp and high-contrast at all times
  const revealOpacity = 0.94 + 0.06 * Math.min(1, actProgress * 3);

  return (
    <div
      className={`border-t px-4 py-3 transition-colors duration-200 ${
        isDark
          ? 'bg-slate-950/95 border-slate-800 text-slate-100'
          : 'bg-[#FAF8F2] border-stone-300 text-stone-950'
      }`}
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
          <span
            className={`font-semibold tracking-tight ${
              isDark ? 'text-amber-300' : 'text-amber-900'
            }`}
          >
            Ato {activeAct.index}. {activeAct.title}
          </span>
          <span
            className={`text-xs ${
              isDark ? 'text-slate-300' : 'text-stone-700'
            }`}
          >
            {activeAct.caption}
          </span>
        </div>

        <div
          className="flex flex-wrap items-center gap-3 py-1 overflow-x-auto"
          style={{ opacity: revealOpacity }}
        >
          <div className="text-sm sm:text-base whitespace-nowrap">
            <MathTex tex={lhsTex} />
          </div>
          <div
            className={`text-sm whitespace-nowrap ${
              isDark ? 'text-sky-400' : 'text-blue-800'
            }`}
          >
            <MathTex tex={arrowTex} />
          </div>
          <div className="text-sm sm:text-base whitespace-nowrap">
            <MathTex tex={rhsTex} />
          </div>
        </div>

        <p
          className={`text-xs leading-snug ${
            isDark ? 'text-slate-400' : 'text-stone-700'
          }`}
        >
          {note}
        </p>
      </div>
    </div>
  );
}
