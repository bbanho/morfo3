import {
  ManifoldParams,
  ProductFactorVisual,
  SeriesOrderPoint,
  SparseCorpusResult,
  SparseEntry,
  TensorAnalysisResult,
} from './types';

/**
 * Deterministic pseudo-random generator (Mulberry32) so sparse tensor corpus
 * evaluations remain reproducible across runs and unit tests.
 */
function createRng(seed: number) {
  let state = seed >>> 0;
  return () => {
    state |= 0;
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Evaluates truncated logarithmic series S_N(u) = sum_{k=1}^N (-1)^{k-1} u^k / k
 * which turns multiplicative tensor factors (1 + u) into additive differential sums.
 */
export function truncatedLogSeries(u: number, order: number): number {
  let sum = 0;
  let power = u;
  for (let k = 1; k <= order; k++) {
    const sign = k % 2 === 1 ? 1 : -1;
    sum += (sign * power) / k;
    power *= u;
  }
  return sum;
}

/**
 * Simulates or ingests a high-dimensional sparse tensor corpus under the inverse tensor pullback T^{-1}(p0).
 * Converts multiplicative high-dimensional combinations into sparse additive differential series,
 * computing truncation residuals, convergence radius, FLOPs, CSR memory footprint, and top active productFactors.
 */
export function computeSparseLogAlgebra(
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
): SparseCorpusResult {
  const dimension = Math.max(16, Math.round(params.corpusDim));
  const sparsity = Math.max(0.5, Math.min(0.995, params.sparsity));
  const nnz = Math.max(4, Math.min(dimension, Math.round(dimension * (1 - sparsity))));
  const order = Math.max(1, Math.min(6, Math.round(params.seriesOrder)));

  // Effective spectral norm from inverse metric tensor trace / 2
  const invTrace = 0.5 * (tensor.inverseMetricG[0][0] + tensor.inverseMetricG[1][1]);
  const spectralNorm = Math.min(
    0.82,
    Math.max(0.12, 0.28 * Math.sqrt(invTrace) + 0.08 * Math.abs(params.nonlinearity)),
  );

  // Convergence radius rho = 1 / ||T^{-1}|| for log(I + T^{-1} \Delta)
  const convergenceRadius = 1 / Math.max(0.15, Math.sqrt(invTrace));

  const rng = createRng(1337 + dimension + order * 17);
  const gridDim = Math.max(8, Math.min(32, Math.round(Math.sqrt(dimension))));
  const spyEntries: SparseEntry[] = [];

  // Pullback weights modulated by inverse tensor diagonal and hyperplane margin
  const marginDamping = 1 / (1 + 0.35 * Math.abs(tensor.hyperplaneSignedDist));
  const custom = params.customSparseSamples;
  const uValues: number[] = [];

  for (let m = 0; m < nnz; m++) {
    let raw: number;
    if (custom && custom.length > 0 && m < custom.length && Number.isFinite(custom[m])) {
      raw = custom[m] * marginDamping;
    } else {
      raw = (rng() * 2 - 1) * spectralNorm * marginDamping;
    }
    // Clamp strictly inside radius of convergence (-0.85, 0.85)
    const u = Math.max(-0.85, Math.min(0.85, raw));
    uValues.push(u);

    if (spyEntries.length < 72) {
      const row = Math.floor((m / nnz) * gridDim);
      const col = Math.floor(rng() * gridDim);
      spyEntries.push({
        row,
        col,
        value: u,
        logPullback: truncatedLogSeries(u, order),
      });
    }
  }

  let exactLogSum = 0;
  for (let m = 0; m < nnz; m++) {
    exactLogSum += Math.log(1 + uValues[m]);
  }
  const exactProduct = Math.exp(exactLogSum);

  const ordersCurve: SeriesOrderPoint[] = [];
  for (let k = 1; k <= 6; k++) {
    let approxLog = 0;
    for (let m = 0; m < nnz; m++) {
      approxLog += truncatedLogSeries(uValues[m], k);
    }
    const approxProd = Math.exp(approxLog);
    const logErr = Math.abs(exactLogSum - approxLog);
    const relProdErr = Math.abs(exactProduct - approxProd) / Math.max(1e-12, Math.abs(exactProduct));
    ordersCurve.push({
      order: k,
      logApprox: approxLog,
      logError: logErr,
      relProductError: relProdErr,
    });
  }

  const activePoint = ordersCurve[order - 1];
  const seriesApproxLog = activePoint.logApprox;
  const seriesApproxProduct = Math.exp(seriesApproxLog);
  const truncationError = activePoint.logError;

  // Build top 6 active product-to-sum factors for the Manin-inspired geometric diagram
  const productFactors: ProductFactorVisual[] = uValues.slice(0, 6).map((delta, index) => ({
    index: index + 1,
    delta,
    multiplicativeScale: 1 + delta,
    additiveLogTerm: truncatedLogSeries(delta, order),
  }));

  // Computational cost comparison:
  // Dense bilinear tensor contraction + product: O(D^2)
  // Sparse differential pullback series: nnz * (2 * order + 1)
  const denseFlops = dimension * dimension * 2;
  const sparseFlops = nnz * (2 * order + 1);
  const speedupFactor = denseFlops / Math.max(1, sparseFlops);

  const denseBytes = dimension * dimension * 8;
  const sparseBytes = nnz * 16 + (dimension + 1) * 4;

  return {
    dimension,
    sparsity,
    nnz,
    exactLogSum,
    exactProduct,
    seriesApproxLog,
    seriesApproxProduct,
    truncationError,
    convergenceRadius,
    spectralNorm,
    denseFlops,
    sparseFlops,
    speedupFactor,
    denseBytes,
    sparseBytes,
    ordersCurve,
    spyEntries,
    productFactors,
  };
}
