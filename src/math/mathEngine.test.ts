import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeTensorAtOrigin,
  computeCanoeKinematics,
  computeNexusBranchGeometry,
  evaluateHomotopy,
  evaluateManifold0,
  evaluateManifold1,
  invert3x3,
  mat3MulVec,
} from './manifoldHomotopy';
import { computeSparseLogAlgebra, truncatedLogSeries } from './sparseLogAlgebra';
import { simulateConservativeHamiltonian } from './hamiltonian';
import {
  evaluateSimulationIntegrity,
  simulateThreeBodySystem,
} from './threeBody';
import {
  DEFAULT_AESTHETIC_CONFIG,
  DEFAULT_MANIFOLD_PARAMS,
  DEFAULT_NEXUS_CONTEXT,
  DEFAULT_STORYBOARD_ACTS,
  getActTimeWindows,
  resolveStoryboardAtTime,
  stepWrappedTime,
  SUGGESTED_DURATION_PRESETS,
} from './storyboard';
import {
  analyzeOralityDisambiguation,
  buildNexusGovernanceSnapshot,
  computeEigenvalueDistribution,
  computeSymmetric3x3Eigenvalues,
  nexusGoalsToBranchSignals,
} from './spectralAnalysis';
import {
  buildSessionExportPackage,
  DEFAULT_USER_EMAIL,
  remixVisualCombo,
  resetVisualCombo,
} from './visualCombos';
import {
  extractFromColabNotebook,
  extractFromSparseJson,
  getXmlAutocompleteSuggestions,
  parseXmlToScene,
  serializeSceneToXml,
} from './xmlSchema';
import {
  buildSpotlightMetrics,
  computeCausalBlockingGraph,
  simulateLatentVirtualParticle,
  validateAgainstPublishedBenchmarks,
} from './causalValidation';
import { buildJupyterNotebookJson } from './notebookExport';
import {
  computeSnapshotDiff,
  createStateSnapshot,
  loadStateHistoryFromStorage,
  saveStateHistoryToStorage,
} from './stateHistory';
import {
  applyDidacticExample,
  DIDACTIC_EXAMPLES,
  layersForManifoldPair,
  MINIMAL_THREE_BODY_LAYERS,
} from './didacticExamples';

test('homotopy endpoints match M0 and M1 smoothly when nonlinearity is zero across pairs', () => {
  for (const pairId of ['nexus_state_field', 'gaussian_hyperbolic', 'transverse_wave_canoe'] as const) {
    const params0 = { ...DEFAULT_MANIFOLD_PARAMS, pairId, homotopyT: 0, nonlinearity: 0 };
    const params1 = { ...DEFAULT_MANIFOLD_PARAMS, pairId, homotopyT: 1, nonlinearity: 0 };

    const h0 = evaluateHomotopy(0.4, -0.3, params0);
    const m0 = evaluateManifold0(0.4, -0.3, pairId, params0.curvatureM0);
    assert.ok(Math.abs(h0.x - m0.x) < 1e-9);
    assert.ok(Math.abs(h0.y - m0.y) < 1e-9);
    assert.ok(Math.abs(h0.z - m0.z) < 1e-9);

    const h1 = evaluateHomotopy(0.4, -0.3, params1);
    const m1 = evaluateManifold1(
      0.4,
      -0.3,
      pairId,
      params1.curvatureM1,
      params1.waveAmplitude,
      params1.waveFrequencyX,
      params1.waveFrequencyY,
      0,
    );
    assert.ok(Math.abs(h1.x - m1.x) < 1e-9);
    assert.ok(Math.abs(h1.y - m1.y) < 1e-9);
    assert.ok(Math.abs(h1.z - m1.z) < 1e-9);
  }
});

test('wooden cylinder canoe kinematics ride transverse wave dynamically with 3 anchor points', () => {
  const canoeParams = { ...DEFAULT_MANIFOLD_PARAMS, pairId: 'transverse_wave_canoe' as const };
  const k0 = computeCanoeKinematics(canoeParams, 0);
  const kShift = computeCanoeKinematics(canoeParams, 1.4);

  assert.ok(Number.isFinite(k0.pitchAngleDeg) && Number.isFinite(k0.rollAngleDeg));
  assert.ok(k0.buoyancyLift > 0);
  // Bow and stern must remain separated along canoe length
  const dx = k0.bow.x - k0.stern.x;
  const dy = k0.bow.y - k0.stern.y;
  assert.ok(Math.hypot(dx, dy) > 0.7);
  // Wave phase progression alters bow/center/stern vertical height
  assert.notEqual(k0.center.z.toFixed(5), kShift.center.z.toFixed(5));
});

test('inverse construction tensor T^{-1}(p0) satisfies J * T^{-1} = I and metric is positive definite', () => {
  const tensor = analyzeTensorAtOrigin(DEFAULT_MANIFOLD_PARAMS);
  assert.ok(tensor.metricDet > 0, 'Metric determinant must be strictly positive');
  assert.ok(tensor.inverseMetricG[0][0] > 0 && tensor.inverseMetricG[1][1] > 0);

  const testVec = { x: 0.7, y: -0.4, z: 1.2 };
  const pulledBack = mat3MulVec(tensor.inverseTensor3x3, testVec);
  const reconstructed = mat3MulVec(tensor.jacobian3x3, pulledBack);

  assert.ok(Math.abs(reconstructed.x - testVec.x) < 1e-7);
  assert.ok(Math.abs(reconstructed.y - testVec.y) < 1e-7);
  assert.ok(Math.abs(reconstructed.z - testVec.z) < 1e-7);

  const doubleInv = invert3x3(tensor.inverseTensor3x3);
  assert.ok(Math.abs(doubleInv[0][0] - tensor.jacobian3x3[0][0]) < 1e-7);
});

test('truncated logarithmic product-to-sum series and custom sparse samples converge accurately', () => {
  const u = 0.25;
  const exact = Math.log(1 + u);
  const e1 = Math.abs(exact - truncatedLogSeries(u, 1));
  const e3 = Math.abs(exact - truncatedLogSeries(u, 3));
  const e6 = Math.abs(exact - truncatedLogSeries(u, 6));

  assert.ok(e3 < e1, 'Order 3 must have smaller truncation error than order 1');
  assert.ok(e6 < e3, 'Order 6 must have smaller truncation error than order 3');
  assert.ok(e6 < 1e-4, 'Order 6 error should be < 1e-4 for u=0.25');

  const tensor = analyzeTensorAtOrigin(DEFAULT_MANIFOLD_PARAMS);
  const sparseRes = computeSparseLogAlgebra(
    { ...DEFAULT_MANIFOLD_PARAMS, customSparseSamples: [0.18, -0.12, 0.24, -0.09, 0.15] },
    tensor,
  );
  assert.ok(sparseRes.speedupFactor > 10, 'Sparse pullback must yield >10x FLOP reduction at 94% sparsity');
  assert.ok(sparseRes.ordersCurve[5].logError < sparseRes.ordersCurve[0].logError);
  assert.equal(sparseRes.productFactors.length, 6);
});

test('definable conservative Hamiltonian conserves energy far better than explicit Euler', () => {
  const customHamParams = {
    ...DEFAULT_MANIFOLD_PARAMS,
    hamiltonianCoupling: 1.25,
    hamiltonianQuartic: 0.28,
    hamiltonianBarrier: 0.45,
  };
  const tensor = analyzeTensorAtOrigin(customHamParams);
  const ham = simulateConservativeHamiltonian(customHamParams, tensor, 180, 0.5);

  assert.equal(ham.isClosedConservative, true);
  assert.ok(ham.maxVerletRelDrift < 0.01, `Verlet drift was ${ham.maxVerletRelDrift}`);
  assert.ok(ham.maxVerletRelDrift < ham.maxEulerRelDrift, 'Symplectic Verlet must outperform Explicit Euler');
  assert.ok(ham.manifoldLoop3D.length > 40);
});

test('small dt (0.005) conservative Hamiltonian stays fast, finite, and decimated', () => {
  const fineParams = {
    ...DEFAULT_MANIFOLD_PARAMS,
    hamiltonianStep: 0.005,
    hamiltonianCoupling: 1.8,
  };
  const tensor = analyzeTensorAtOrigin(fineParams);
  const ham = simulateConservativeHamiltonian(fineParams, tensor, 140);

  assert.equal(ham.isClosedConservative, true);
  assert.ok(ham.trajectory.length <= 165, `Expected decimated trajectory <= 165, got ${ham.trajectory.length}`);
  assert.ok(ham.maxVerletRelDrift < 0.002, `Fine Verlet drift was ${ham.maxVerletRelDrift}`);
  for (const pt of ham.trajectory) {
    assert.ok(Number.isFinite(pt.q1) && Number.isFinite(pt.p1) && Number.isFinite(pt.eulerQ1) && Number.isFinite(pt.eulerEnergy));
  }
});

test('storyboard resolver advances smoothly across all 5 acts', () => {
  const r0 = resolveStoryboardAtTime(DEFAULT_STORYBOARD_ACTS, 0.5, 'contemplativo');
  assert.equal(r0.act.id, 'homotopy');

  const r2 = resolveStoryboardAtTime(DEFAULT_STORYBOARD_ACTS, 12.0, 'didatico');
  assert.equal(r2.act.id, 'product_to_sum');
  assert.ok(r2.interpolatedHomotopyT >= 0 && r2.interpolatedHomotopyT <= 1);
});

test('NEXUS branch geometry projects parent->child signal nodes onto homotopy surface and classifies hyperplane side', () => {
  const tensor = analyzeTensorAtOrigin(DEFAULT_MANIFOLD_PARAMS);
  const nodes = computeNexusBranchGeometry(DEFAULT_MANIFOLD_PARAMS, DEFAULT_NEXUS_CONTEXT, tensor);
  assert.equal(nodes.length, DEFAULT_NEXUS_CONTEXT.signals.length);
  for (const n of nodes) {
    assert.ok(Number.isFinite(n.point.x) && Number.isFinite(n.point.y) && Number.isFinite(n.point.z));
    assert.ok(n.hyperplaneSide === '+' || n.hyperplaneSide === '-');
  }
  const child = nodes.find((n) => n.id === 'attr_atrator');
  const parent = nodes.find((n) => n.id === 'sig_coerencia');
  assert.ok(child && parent);
  assert.ok(Math.abs(child.parentPoint.x - parent.point.x) < 1e-9);
});

test('anchored XML schema round-trips NEXUS signals cleanly, rejects malformed tags, and extracts Colab/JSON', () => {
  const baseScene = {
    params: { ...DEFAULT_MANIFOLD_PARAMS, pairId: 'nexus_state_field' as const },
    aesthetic: DEFAULT_AESTHETIC_CONFIG,
    acts: DEFAULT_STORYBOARD_ACTS,
    nexus: DEFAULT_NEXUS_CONTEXT,
  };
  const xml = serializeSceneToXml(baseScene);
  assert.ok(xml.includes('<nexus_context'));
  assert.ok(xml.includes('<signal id="sig_coerencia"'));

  const parsed = parseXmlToScene(xml, baseScene);

  assert.equal(parsed.ok, true);
  assert.ok(parsed.scene);
  assert.equal(parsed.scene.params.pairId, 'nexus_state_field');
  assert.equal(parsed.scene.params.hamiltonianQuartic, 0.14);
  assert.equal(parsed.scene.nexus?.signals.length, DEFAULT_NEXUS_CONTEXT.signals.length);
  assert.equal(parsed.scene.nexus?.signals[0]?.label, 'Coerência Semântica');

  const badXml = '<simulation_scene><manifold pair="nexus_state_field"></simulation_scene>';
  const badParsed = parseXmlToScene(badXml, baseScene);
  assert.equal(badParsed.ok, false);
  assert.ok(badParsed.errors.length > 0);

  const colab = JSON.stringify({
    cells: [
      {
        source: [
          'wave_amplitude = 0.62\n',
          'sparse_vals = [0.12, -0.25, 0.31, -0.08, 0.19]\n',
        ],
      },
    ],
  });
  const colabRes = extractFromColabNotebook(colab, baseScene);
  assert.equal(colabRes.scene.params.waveAmplitude, 0.62);
  assert.equal(colabRes.scene.params.customSparseSamples?.length, 5);

  const jsonRes = extractFromSparseJson(
    JSON.stringify({ dimension: 1024, sparsity: 0.96, values: [0.1, 0.2, -0.15, 0.05] }),
    baseScene,
  );
  assert.equal(jsonRes.scene.params.corpusDim, 1024);
  assert.equal(jsonRes.scene.params.customSparseSamples?.length, 4);

  const hints = getXmlAutocompleteSuggestions('<simulation_scene><signal', 25);
  assert.ok(hints.some((h) => h.insertText.includes('<signal')));
});

test('three-body chaotic system supports undefined initial state and reacts to seed resampling', () => {
  assert.equal(DEFAULT_MANIFOLD_PARAMS.threeBody.initMode, 'indefinido');
  assert.equal(DEFAULT_MANIFOLD_PARAMS.threeBody.initialPositions, undefined);
  assert.equal(DEFAULT_MANIFOLD_PARAMS.threeBody.initialVelocities, undefined);

  const tbParamsA = {
    ...DEFAULT_MANIFOLD_PARAMS,
    pairId: 'three_body_chaotic' as const,
  };
  const tbParamsB = {
    ...tbParamsA,
    threeBody: { ...tbParamsA.threeBody, seed: tbParamsA.threeBody.seed + 1 },
  };

  const resA = simulateThreeBodySystem(tbParamsA);
  const resB = simulateThreeBodySystem(tbParamsB);

  assert.equal(resA.isInitialUndefined, true);
  assert.equal(resA.bodies.length, 3);
  assert.ok(resA.bodies.every((b) => b.trail.length >= 1 && Number.isFinite(b.pos.x) && Number.isFinite(b.pos.y)));
  assert.notEqual(resA.bodies[0].trail[0].x.toFixed(5), resB.bodies[0].trail[0].x.toFixed(5));
});

test('strict p < 5% invariant forces simulation rupture across 3-body and Hamiltonian modes', () => {
  // 1. Parameter-driven rupture in 3-body mode (pFactorPercent = 4.5% < 5%)
  const lowPThreeBody = {
    ...DEFAULT_MANIFOLD_PARAMS,
    pairId: 'three_body_chaotic' as const,
    pFactorPercent: 4.5,
  };
  const resLowP = simulateThreeBodySystem(lowPThreeBody);
  assert.equal(resLowP.broken, true);
  assert.equal(resLowP.breakStep, 0);
  assert.ok(resLowP.pPercent < 5.0);
  assert.ok(resLowP.breakReason && resLowP.breakReason.includes('5.0%'));

  // 2. Physical divergence rupture under critical close encounter or extreme uncertainty
  const collisionParams = {
    ...DEFAULT_MANIFOLD_PARAMS,
    pairId: 'three_body_chaotic' as const,
    threeBody: {
      ...DEFAULT_MANIFOLD_PARAMS.threeBody,
      initMode: 'colisao_critica' as const,
      softening: 0.04,
      uncertaintySigma: 1.35,
    },
  };
  const resCollision = simulateThreeBodySystem(collisionParams);
  assert.equal(resCollision.broken, true);
  assert.ok(resCollision.pPercent < 5.0);
  assert.ok(resCollision.breakReason);

  // 3. Global evaluator breaks in non-3-body Hamiltonian mode when p < 5%
  const lowPHamParams = {
    ...DEFAULT_MANIFOLD_PARAMS,
    pairId: 'nexus_state_field' as const,
    pFactorPercent: 3.0,
  };
  const tensor = analyzeTensorAtOrigin(lowPHamParams);
  const ham = simulateConservativeHamiltonian(lowPHamParams, tensor, 140);
  const integrity = evaluateSimulationIntegrity(lowPHamParams, ham, tensor, resLowP);
  assert.equal(integrity.broken, true);
  assert.ok(integrity.pPercent < 5.0);
  assert.ok(integrity.breakReason);
});

test('XML schema round-trips <three_body> undefined state and p_percent < 5%', () => {
  const scene = {
    params: {
      ...DEFAULT_MANIFOLD_PARAMS,
      pairId: 'three_body_chaotic' as const,
      pFactorPercent: 4.0,
    },
    aesthetic: DEFAULT_AESTHETIC_CONFIG,
    acts: DEFAULT_STORYBOARD_ACTS,
    nexus: DEFAULT_NEXUS_CONTEXT,
  };
  const xml = serializeSceneToXml(scene);
  assert.ok(xml.includes('pair="three_body_chaotic"'));
  assert.ok(xml.includes('<three_body'));
  assert.ok(xml.includes('initial_state="undefined"'));
  assert.ok(xml.includes('p_percent="4.0"'));

  const parsed = parseXmlToScene(xml, scene);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.scene?.params.pairId, 'three_body_chaotic');
  assert.equal(parsed.scene?.params.pFactorPercent, 4.0);
  assert.equal(parsed.scene?.params.threeBody.initMode, 'indefinido');
  assert.equal(parsed.scene?.params.threeBody.initialPositions, undefined);
});

test('spectral eigenvalue distribution computes sorted 3x3 eigenvalues and shifts under stress', () => {
  const diagSorted = computeSymmetric3x3Eigenvalues([
    [1.2, 0.35, -0.15],
    [0.35, 2.8, 0.42],
    [-0.15, 0.42, 0.9],
  ]);
  assert.ok(diagSorted[0] >= diagSorted[1] && diagSorted[1] >= diagSorted[2]);
  const traceApprox = diagSorted[0] + diagSorted[1] + diagSorted[2];
  assert.ok(Math.abs(traceApprox - (1.2 + 2.8 + 0.9)) < 1e-9);

  const baseParams = { ...DEFAULT_MANIFOLD_PARAMS, sparsity: 0.94, pFactorPercent: 100 };
  const baseTensor = analyzeTensorAtOrigin(baseParams);
  const baseSparse = computeSparseLogAlgebra(baseParams, baseTensor);
  const baseHam = simulateConservativeHamiltonian(baseParams, baseTensor, 120);
  const baseThree = simulateThreeBodySystem(baseParams);
  const baseIntegrity = evaluateSimulationIntegrity(baseParams, baseHam, baseTensor, baseThree);
  const baseSpec = computeEigenvalueDistribution(baseParams, baseTensor, baseSparse, baseIntegrity);

  assert.equal(baseSpec.principalEigenvalues.length, 3);
  assert.ok(baseSpec.points.length >= 9);
  assert.ok(baseSpec.points.every((pt) => Number.isFinite(pt.re) && Number.isFinite(pt.im)));

  const brokenParams = { ...baseParams, pFactorPercent: 3.2, nonlinearity: 0.95 };
  const brokenTensor = analyzeTensorAtOrigin(brokenParams);
  const brokenSparse = computeSparseLogAlgebra(brokenParams, brokenTensor);
  const brokenHam = simulateConservativeHamiltonian(brokenParams, brokenTensor, 120);
  const brokenIntegrity = evaluateSimulationIntegrity(brokenParams, brokenHam, brokenTensor, baseThree);
  const brokenSpec = computeEigenvalueDistribution(
    brokenParams,
    brokenTensor,
    brokenSparse,
    brokenIntegrity,
  );
  assert.notEqual(
    baseSpec.spectralRadius.toFixed(4),
    brokenSpec.spectralRadius.toFixed(4),
  );
});

test('grounded visual combos default to editorial Papel Milimetrado and remix/reset cleanly', () => {
  assert.equal(DEFAULT_AESTHETIC_CONFIG.preset, 'editorial');

  const remixed = remixVisualCombo(DEFAULT_AESTHETIC_CONFIG, 1);
  assert.notEqual(remixed.combo.id, 'papel_cientifico');
  assert.notEqual(remixed.aesthetic.preset, DEFAULT_AESTHETIC_CONFIG.preset);

  const reset = resetVisualCombo();
  assert.equal(reset.combo.id, 'papel_cientifico');
  assert.equal(reset.aesthetic.preset, DEFAULT_AESTHETIC_CONFIG.preset);
  assert.equal(reset.aesthetic.drawStyle, DEFAULT_AESTHETIC_CONFIG.drawStyle);

  const tensor = analyzeTensorAtOrigin(DEFAULT_MANIFOLD_PARAMS);
  const sparse = computeSparseLogAlgebra(DEFAULT_MANIFOLD_PARAMS, tensor);
  const ham = simulateConservativeHamiltonian(DEFAULT_MANIFOLD_PARAMS, tensor, 100);
  const threeBody = simulateThreeBodySystem(DEFAULT_MANIFOLD_PARAMS);
  const integrity = evaluateSimulationIntegrity(DEFAULT_MANIFOLD_PARAMS, ham, tensor, threeBody);
  const spectrum = computeEigenvalueDistribution(DEFAULT_MANIFOLD_PARAMS, tensor, sparse, integrity);
  const nexusGoals = buildNexusGovernanceSnapshot(integrity);
  const anchoredXml = serializeSceneToXml({
    params: DEFAULT_MANIFOLD_PARAMS,
    aesthetic: remixed.aesthetic,
    acts: DEFAULT_STORYBOARD_ACTS,
    nexus: DEFAULT_NEXUS_CONTEXT,
  });

  const pkg = buildSessionExportPackage({
    userEmail: DEFAULT_USER_EMAIL,
    params: DEFAULT_MANIFOLD_PARAMS,
    aesthetic: remixed.aesthetic,
    acts: DEFAULT_STORYBOARD_ACTS,
    nexusContext: DEFAULT_NEXUS_CONTEXT,
    integrity,
    spectrum,
    threeBody,
    nexusGoals,
    anchoredXml,
  });

  assert.equal(pkg.userEmail, 'bruno@axio.eng.br');
  assert.equal(pkg.nexusGovernanceGoals.length, 6);
  assert.ok(pkg.anchoredXml.includes('<simulation_scene'));
  assert.equal(pkg.spectralDistribution.principalEigenvalues.length, 3);
});

test('NEXUS governance snapshot enforces M1-M6 and locks M6 under p < 5% rupture', () => {
  const healthyParams = { ...DEFAULT_MANIFOLD_PARAMS, pFactorPercent: 100 };
  const tHealthy = analyzeTensorAtOrigin(healthyParams);
  const hHealthy = simulateConservativeHamiltonian(healthyParams, tHealthy, 100);
  const tbHealthy = simulateThreeBodySystem(healthyParams);
  const iHealthy = evaluateSimulationIntegrity(healthyParams, hHealthy, tHealthy, tbHealthy);
  const goalsHealthy = buildNexusGovernanceSnapshot(iHealthy);
  assert.equal(goalsHealthy.length, 6);
  assert.equal(goalsHealthy[5].id, 'M6');
  assert.equal(goalsHealthy[5].envelope, 'PREVIEW');

  const brokenParams = { ...DEFAULT_MANIFOLD_PARAMS, pFactorPercent: 2.5 };
  const tbBroken = simulateThreeBodySystem(brokenParams);
  const iBroken = evaluateSimulationIntegrity(brokenParams, hHealthy, tHealthy, tbBroken);
  const goalsBroken = buildNexusGovernanceSnapshot(iBroken);
  assert.equal(goalsBroken[5].status, 'bloqueado');
  assert.equal(goalsBroken[5].envelope, 'DENY');

  const mappedSignals = nexusGoalsToBranchSignals(goalsBroken);
  assert.equal(mappedSignals.length, 6);
  assert.equal(mappedSignals[5].status, 'critico');
});

test('orality disambiguation gate refuses unimplemented air-pressure vortex CFD and accepts supported modes', () => {
  const vortexReport = analyzeOralityDisambiguation(
    'Plotar um vórtice fechando sob pressão do ar em movimento com traços delicados em animação',
    DEFAULT_MANIFOLD_PARAMS,
  );
  assert.equal(vortexReport.supported, false);
  assert.equal(vortexReport.readyFor3D, false);
  assert.ok(vortexReport.refusalReason && vortexReport.refusalReason.includes('Recusa técnica'));

  const threeBodyReport = analyzeOralityDisambiguation(
    'Simular problema dos 3 corpos com valor inicial indefinido e quebra se p < 5%',
    DEFAULT_MANIFOLD_PARAMS,
  );
  assert.equal(threeBodyReport.supported, true);
  assert.equal(threeBodyReport.readyFor3D, true);
  assert.equal(threeBodyReport.refusalReason, null);
  assert.ok(threeBodyReport.xmlTagsPreview.some((t) => t.includes('three_body')));
});

test('independent causal blocking channels C1-C4, latent virtual particle, published benchmarks, and Jupyter .ipynb segmentation work cohesively', () => {
  const fig8Params = {
    ...DEFAULT_MANIFOLD_PARAMS,
    pairId: 'three_body_chaotic' as const,
    pFactorPercent: 100,
    threeBody: {
      ...DEFAULT_MANIFOLD_PARAMS.threeBody,
      initMode: 'figura8' as const,
    },
  };
  const tensor = analyzeTensorAtOrigin(fig8Params);
  const sparse = computeSparseLogAlgebra(fig8Params, tensor);
  const ham = simulateConservativeHamiltonian(fig8Params, tensor, 120);
  const tb = simulateThreeBodySystem(fig8Params);
  const integrity = evaluateSimulationIntegrity(fig8Params, ham, tensor, tb);
  const spectrum = computeEigenvalueDistribution(fig8Params, tensor, sparse, integrity);

  const causalOk = computeCausalBlockingGraph(fig8Params, tensor, sparse, ham, spectrum, tb, integrity);
  assert.equal(causalOk.channels.length, 4);
  assert.equal(causalOk.blockingCount, 0);
  assert.equal(causalOk.causeEffectConsistent, true);

  const vParticle = simulateLatentVirtualParticle(fig8Params, tensor, ham, causalOk, integrity, 0.4);
  assert.equal(vParticle.modelKind, 'off_shell_tangent_perturbation');
  assert.ok(Number.isFinite(vParticle.offShellDeltaE) && vParticle.lifetimeTau > 0);
  assert.ok(vParticle.evanescentFactor > 0 && vParticle.evanescentFactor <= 1);
  assert.equal(vParticle.virtualPath3D.length, 45);
  assert.equal(vParticle.blockedByChannel, null);

  // Check independent C4 rupture at p < 5%
  const brokenParams = { ...fig8Params, pFactorPercent: 4.0 };
  const tbBroken = simulateThreeBodySystem(brokenParams);
  const integrityBroken = evaluateSimulationIntegrity(brokenParams, ham, tensor, tbBroken);
  const causalBlocked = computeCausalBlockingGraph(brokenParams, tensor, sparse, ham, spectrum, tbBroken, integrityBroken);
  assert.ok(causalBlocked.blockingCount >= 1);
  assert.ok(causalBlocked.channels.find((c) => c.id === 'C4_integrity')?.independentBlock);
  const vBlocked = simulateLatentVirtualParticle(brokenParams, tensor, ham, causalBlocked, integrityBroken, 0.4);
  assert.ok(vBlocked.blockedByChannel !== null);

  // Published benchmarks: Figure-8 passes
  const benchmarks = validateAgainstPublishedBenchmarks(fig8Params, tensor, sparse, ham, spectrum, tb);
  assert.equal(benchmarks.length, 4);
  const fig8Bench = benchmarks.find((b) => b.id === 'moore_chenciner_fig8');
  assert.ok(fig8Bench && fig8Bench.applicableNow && fig8Bench.passed);

  // Spotlight metrics map cleanly to 3D presets
  const spotlight = buildSpotlightMetrics(
    fig8Params,
    tensor,
    sparse,
    ham,
    spectrum,
    causalOk,
    vParticle,
    benchmarks,
    integrity,
  );
  assert.equal(spotlight.length, 6);
  assert.ok(spotlight.every((m) => m.intuitionNote.length > 10 && Object.keys(m.layerPatch).length > 0));

  // Segmented Jupyter Notebook JSON export
  const ipynbRaw = buildJupyterNotebookJson({
    userEmail: DEFAULT_USER_EMAIL,
    params: fig8Params,
    tensor,
    sparse,
    hamiltonian: ham,
    spectrum,
    threeBody: tb,
    integrity,
    causalGraph: causalOk,
    virtualParticle: vParticle,
    benchmarks,
  });
  const parsedNb = JSON.parse(ipynbRaw);
  assert.equal(parsedNb.nbformat, 4);
  assert.equal(parsedNb.nbformat_minor, 5);
  assert.equal(parsedNb.cells.length, 3);
  assert.equal(parsedNb.cells[0].cell_type, 'markdown');
  assert.equal(parsedNb.cells[0].metadata.segment, 'manuscrito');
  assert.equal(parsedNb.cells[1].metadata.segment, 'algoritmo');
  assert.equal(parsedNb.cells[2].metadata.segment, 'computacao');
});

test('StateHistory captures immutable snapshots, persists to storage, computes tensor diffs, and round-trips paper_map XML', () => {
  const pA = { ...DEFAULT_MANIFOLD_PARAMS, homotopyT: 0.25, curvatureM0: 0.8 };
  const tA = analyzeTensorAtOrigin(pA);
  const sA = computeSparseLogAlgebra(pA, tA);
  const hA = simulateConservativeHamiltonian(pA, tA, 100);
  const tbA = simulateThreeBodySystem(pA);
  const iA = evaluateSimulationIntegrity(pA, hA, tA, tbA);
  const specA = computeEigenvalueDistribution(pA, tA, sA, iA);

  const snapA = createStateSnapshot({
    label: 'Estado Base A',
    preset: 'editorial',
    params: pA,
    tensor: tA,
    sparse: sA,
    hamiltonian: hA,
    spectrum: specA,
    integrity: iA,
  });

  const pB = { ...DEFAULT_MANIFOLD_PARAMS, homotopyT: 0.85, curvatureM1: 1.5, nonlinearity: 0.9 };
  const tB = analyzeTensorAtOrigin(pB);
  const sB = computeSparseLogAlgebra(pB, tB);
  const hB = simulateConservativeHamiltonian(pB, tB, 100);
  const iB = evaluateSimulationIntegrity(pB, hB, tB, tbA);
  const specB = computeEigenvalueDistribution(pB, tB, sB, iB);

  const snapB = createStateSnapshot({
    label: 'Estado Alvo B',
    preset: 'manim',
    params: pB,
    tensor: tB,
    sparse: sB,
    hamiltonian: hB,
    spectrum: specB,
    integrity: iB,
  });

  const diff = computeSnapshotDiff(snapA, snapB);
  assert.ok(Math.abs(diff.deltaHomotopyT - 0.6) < 1e-9);
  assert.ok(diff.tensorFrobeniusDiff > 0);
  assert.ok(diff.tensorMaxAbsDiff > 0);

  const memMap = new Map<string, string>();
  const mockStorage = {
    getItem: (k: string) => memMap.get(k) ?? null,
    setItem: (k: string, v: string) => {
      memMap.set(k, v);
    },
  };

  saveStateHistoryToStorage([snapB, snapA], mockStorage);
  const loaded = loadStateHistoryFromStorage(mockStorage);
  assert.equal(loaded.length, 2);
  assert.equal(loaded[0].label, 'Estado Alvo B');
  assert.equal(loaded[1].label, 'Estado Base A');

  // Verify paper_map XML serialization & parsing
  const scene = {
    params: pA,
    aesthetic: {
      ...DEFAULT_AESTHETIC_CONFIG,
      layers: { ...DEFAULT_AESTHETIC_CONFIG.layers, showPaperMap: false },
    },
    acts: DEFAULT_STORYBOARD_ACTS,
    nexus: DEFAULT_NEXUS_CONTEXT,
  };
  const xml = serializeSceneToXml(scene);
  assert.ok(xml.includes('paper_map="false"'));
  const parsed = parseXmlToScene(xml, {
    ...scene,
    aesthetic: DEFAULT_AESTHETIC_CONFIG,
  });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.scene?.aesthetic.layers.showPaperMap, false);
});

test('5-act sequence windows and backward time stepping restore exact manifold & tensor states deterministically', () => {
  const { windows, totalDurationSec } = getActTimeWindows(DEFAULT_STORYBOARD_ACTS);
  assert.equal(windows.length, 5);
  assert.equal(totalDurationSec, 26);
  assert.equal(windows[0].startSec, 0);
  assert.equal(windows[0].endSec, 5);
  assert.equal(windows[4].startSec, 20);
  assert.equal(windows[4].endSec, 26);

  // Stepping backward wraps cleanly across 0s
  assert.equal(stepWrappedTime(0.5, -1, totalDurationSec), 25.5);
  assert.equal(stepWrappedTime(18.5, -14.5, totalDurationSec), 4.0);

  // Forward to t=18.5s then rewind back to t=4.0s gives bit-exact identical state
  const f4Initial = resolveStoryboardAtTime(DEFAULT_STORYBOARD_ACTS, 4.0, 'didatico');
  const t4Params = {
    ...DEFAULT_MANIFOLD_PARAMS,
    homotopyT: f4Initial.interpolatedHomotopyT,
  };
  const wave4 = 4.0 * t4Params.wavePhaseSpeed;
  const tensor4Initial = analyzeTensorAtOrigin(t4Params, wave4);

  const backTime = stepWrappedTime(18.5, -14.5, totalDurationSec);
  const f4Rewound = resolveStoryboardAtTime(DEFAULT_STORYBOARD_ACTS, backTime, 'didatico');
  const rewoundParams = {
    ...DEFAULT_MANIFOLD_PARAMS,
    homotopyT: f4Rewound.interpolatedHomotopyT,
  };
  const waveRewound = backTime * rewoundParams.wavePhaseSpeed;
  const tensor4Rewound = analyzeTensorAtOrigin(rewoundParams, waveRewound);

  assert.equal(f4Rewound.act.id, f4Initial.act.id);
  assert.equal(f4Rewound.interpolatedHomotopyT, f4Initial.interpolatedHomotopyT);
  assert.equal(tensor4Rewound.metricDet, tensor4Initial.metricDet);
  assert.equal(tensor4Rewound.originPoint.z, tensor4Initial.originPoint.z);
});

test('minimal 3-body default, didactic examples, layer switching, and Figure-8 G=1.0 closure work cleanly', () => {
  assert.equal(DEFAULT_MANIFOLD_PARAMS.pairId, 'three_body_chaotic');
  assert.equal(DEFAULT_AESTHETIC_CONFIG.layers.showThreeBodies, true);
  assert.equal(DEFAULT_AESTHETIC_CONFIG.layers.showHomotopy, false);
  assert.equal(DEFAULT_AESTHETIC_CONFIG.layers.showPaperMap, false);
  assert.equal(MINIMAL_THREE_BODY_LAYERS.showThreeBodies, true);
  assert.equal(DIDACTIC_EXAMPLES.length, 4);

  const fig8Applied = applyDidacticExample(
    DEFAULT_MANIFOLD_PARAMS,
    DEFAULT_AESTHETIC_CONFIG,
    'figura8_periodic',
  );
  assert.equal(fig8Applied.params.threeBody.initMode, 'figura8');
  assert.equal(fig8Applied.aesthetic.layers.showThreeBodies, true);
  assert.equal(fig8Applied.aesthetic.layers.showHomotopy, false);

  const fig8Sim = simulateThreeBodySystem(fig8Applied.params);
  assert.equal(fig8Sim.broken, false);
  // Period T = 6.3259 with G = 1.0 returns body 0 near its initial position
  const b0Start = fig8Sim.bodies[0].trail[0];
  const b0End = fig8Sim.bodies[0].trail[fig8Sim.bodies[0].trail.length - 1];
  const closureErr = Math.hypot(b0End.x - b0Start.x, b0End.y - b0Start.y);
  assert.ok(closureErr < 0.08, `Expected Figure-8 closure error < 0.08, got ${closureErr}`);

  const ruptureApplied = applyDidacticExample(
    DEFAULT_MANIFOLD_PARAMS,
    DEFAULT_AESTHETIC_CONFIG,
    'three_body_rupture',
  );
  const ruptureSim = simulateThreeBodySystem(ruptureApplied.params);
  assert.equal(ruptureSim.broken, true);
  assert.ok(ruptureSim.pPercent < 5.0);

  const nexusLayers = layersForManifoldPair(DEFAULT_AESTHETIC_CONFIG.layers, 'nexus_state_field');
  assert.equal(nexusLayers.showHomotopy, true);
  assert.equal(nexusLayers.showNexusBranches, true);
  assert.equal(nexusLayers.showThreeBodies, false);
});

test('adjustable total time presets, XML total_time round-trip, and natural-language physical adjustments work cleanly', () => {
  assert.ok(SUGGESTED_DURATION_PRESETS.length >= 4);
  const longPreset = SUGGESTED_DURATION_PRESETS.find((p) => p.id === 'long_drift_check');
  assert.ok(longPreset && longPreset.durationSec === 20.0 && longPreset.recommendedStep <= 0.05);

  const longParams = {
    ...DEFAULT_MANIFOLD_PARAMS,
    hamiltonianStep: longPreset.recommendedStep,
    simulationDurationSec: longPreset.durationSec,
  };
  const tensor = analyzeTensorAtOrigin(longParams);
  const hamLong = simulateConservativeHamiltonian(longParams, tensor, 140);
  const lastSample = hamLong.trajectory[hamLong.trajectory.length - 1];
  const finalTime = lastSample.step * longParams.hamiltonianStep;
  assert.ok(finalTime >= 19.5 && finalTime <= 20.5, `Expected final t near 20s, got ${finalTime}`);

  const xmlScene = {
    params: longParams,
    aesthetic: DEFAULT_AESTHETIC_CONFIG,
    acts: DEFAULT_STORYBOARD_ACTS,
    nexus: DEFAULT_NEXUS_CONTEXT,
  };
  const xml = serializeSceneToXml(xmlScene);
  assert.ok(xml.includes('total_time="20.00"'));
  const parsed = parseXmlToScene(xml, { ...xmlScene, params: DEFAULT_MANIFOLD_PARAMS });
  assert.equal(parsed.ok, true);
  assert.equal(parsed.scene?.params.simulationDurationSec, 20.0);

  const nlu = analyzeOralityDisambiguation(
    'Oscilador pendular suave com passo fino e horizonte longo para vários ciclos',
    DEFAULT_MANIFOLD_PARAMS,
  );
  assert.equal(nlu.supported, true);
  assert.equal(nlu.readyFor3D, true);
  assert.ok(nlu.xmlTagsPreview.some((t) => t.includes('total_time="20.00"')));
});

import {
  DEFAULT_ENVELOPE_INPUT,
  evaluateNexusEnvelope,
  posixNormalize,
  resolveFsmAtTime,
} from './fsmEngine';
import {
  compileMathExpression,
  DEFAULT_OPEN_ALGEBRA_MODEL,
  evaluateOpenAlgebraModel,
} from './openAlgebra';

test('hierarchical parallel FSM supports unlimited time, exact rewind to t=0, and explicit undefined_state_block lock', () => {
  const fsm0 = resolveFsmAtTime('nominal_w0_w1', 0, DEFAULT_ENVELOPE_INPUT);
  assert.equal(fsm0.timeSec, 0);
  assert.equal(fsm0.blockedNodeIds.length, 0);
  assert.ok(fsm0.nodes.every((n) => n.status === 'pendente'));

  // Parallel W0 contracts execute concurrently around t=1.5s
  const fsmParallel = resolveFsmAtTime('nominal_w0_w1', 1.5, DEFAULT_ENVELOPE_INPUT);
  const w0Running = fsmParallel.nodes.filter((n) => n.lane === 'W0' && n.status === 'executando');
  assert.equal(w0Running.length, 4);

  // Unlimited horizon beyond 26s stays valid and advances cursor monotonically
  const fsm45 = resolveFsmAtTime('nominal_w0_w1', 45.0, DEFAULT_ENVELOPE_INPUT);
  assert.equal(fsm45.timeSec, 45.0);
  assert.ok(fsm45.stepIndex > 50);
  assert.equal(fsm45.nodes.find((n) => n.id === 'W1')?.status, 'concluido');

  // Rewind back to t=0 yields bit-identical initial state
  const fsmRewound = resolveFsmAtTime('nominal_w0_w1', 0, DEFAULT_ENVELOPE_INPUT);
  assert.equal(fsmRewound.activeCount, fsm0.activeCount);
  assert.equal(fsmRewound.stepIndex, fsm0.stepIndex);

  // Undefined state block locks explicitly on M6 + W1
  const fsmBlocked = resolveFsmAtTime('undefined_state_block', 6.4, DEFAULT_ENVELOPE_INPUT);
  assert.ok(fsmBlocked.blockedNodeIds.includes('M6'));
  assert.ok(fsmBlocked.blockedNodeIds.includes('W1'));
  assert.ok(fsmBlocked.lockedReason && fsmBlocked.lockedReason.includes('M6'));
});

test('Inverse Reversibility Envelope A = U \\ N normalizes paths and enforces ALLOW / PREVIEW / DENY invariants', () => {
  assert.equal(posixNormalize('/var/home/bruno/_dev/../_dev/repo'), '/var/home/bruno/_dev/repo');

  const forceDeny = evaluateNexusEnvelope({
    ...DEFAULT_ENVELOPE_INPUT,
    force: true,
  });
  assert.equal(forceDeny.decision, 'DENY');

  const protectedDeny = evaluateNexusEnvelope({
    ...DEFAULT_ENVELOPE_INPUT,
    operation: 'prune',
    targetPath: '/var/home/bruno/_dev/../_dev/repo',
    force: false,
  });
  assert.equal(protectedDeny.decision, 'DENY');

  const readAllow = evaluateNexusEnvelope({
    ...DEFAULT_ENVELOPE_INPUT,
    operation: 'read',
    force: false,
    previewInspected: false,
    confirmationText: '',
  });
  assert.equal(readAllow.decision, 'ALLOW');

  const unconfirmedPreview = evaluateNexusEnvelope({
    ...DEFAULT_ENVELOPE_INPUT,
    confirmationText: 'errado',
  });
  assert.equal(unconfirmedPreview.decision, 'PREVIEW');

  const confirmedAllow = evaluateNexusEnvelope(DEFAULT_ENVELOPE_INPUT);
  assert.equal(confirmedAllow.decision, 'ALLOW');
});

test('open algebra recursive-descent compiler & Euler-Cromer vs Verlet vs Explicit Euler verification work safely', () => {
  const compiled = compileMathExpression('0.5 * p^2 + 0.5 * k * q^2 + 0.25 * lambda * q^4');
  assert.equal(compiled.error, null);
  assert.ok(compiled.fn);
  const val = compiled.fn({ q: 1, p: 2, k: 1, lambda: 0.4, barrier: 0 });
  assert.ok(Math.abs(val - (0.5 * 4 + 0.5 * 1 + 0.25 * 0.4)) < 1e-9);

  const badExpr = compileMathExpression('sin(q');
  assert.equal(badExpr.fn, null);
  assert.ok(badExpr.error);

  const evalRes = evaluateOpenAlgebraModel(DEFAULT_OPEN_ALGEBRA_MODEL);
  assert.equal(evalRes.ok, true);
  assert.ok(evalRes.trajectory.length > 50);
  assert.ok(evalRes.vectorField.length > 20);
  assert.ok(
    evalRes.eulerCromerDriftPct < evalRes.explicitEulerDriftPct,
    `Expected Euler-Cromer drift (${evalRes.eulerCromerDriftPct}) < Explicit Euler (${evalRes.explicitEulerDriftPct})`,
  );
  assert.ok(
    evalRes.verletDriftPct < evalRes.explicitEulerDriftPct,
    `Expected Verlet drift (${evalRes.verletDriftPct}) < Explicit Euler (${evalRes.explicitEulerDriftPct})`,
  );
});

test('StateHistory computes accurate fsmDiff across FSM snapshots', () => {
  const p = DEFAULT_MANIFOLD_PARAMS;
  const t = analyzeTensorAtOrigin(p);
  const s = computeSparseLogAlgebra(p, t);
  const h = simulateConservativeHamiltonian(p, t, 80);
  const tb = simulateThreeBodySystem(p);
  const i = evaluateSimulationIntegrity(p, h, t, tb);
  const spec = computeEigenvalueDistribution(p, t, s, i);

  const fsmA = resolveFsmAtTime('nominal_w0_w1', 0.0, DEFAULT_ENVELOPE_INPUT);
  const fsmB = resolveFsmAtTime('undefined_state_block', 6.4, {
    ...DEFAULT_ENVELOPE_INPUT,
    domain: 'indefinido',
  });

  const snapA = createStateSnapshot({
    label: 'FSM t=0',
    preset: 'manim',
    params: p,
    tensor: t,
    sparse: s,
    hamiltonian: h,
    spectrum: spec,
    integrity: i,
    fsmSnapshot: {
      scenarioId: fsmA.scenarioId,
      timeSec: fsmA.timeSec,
      stepIndex: fsmA.stepIndex,
      activeCount: fsmA.activeCount,
      blockedNodeIds: fsmA.blockedNodeIds,
      envelopeDecision: fsmA.envelope.decision,
      lockedReason: fsmA.lockedReason,
    },
  });

  const snapB = createStateSnapshot({
    label: 'FSM Bloqueado',
    preset: 'manim',
    params: p,
    tensor: t,
    sparse: s,
    hamiltonian: h,
    spectrum: spec,
    integrity: i,
    fsmSnapshot: {
      scenarioId: fsmB.scenarioId,
      timeSec: fsmB.timeSec,
      stepIndex: fsmB.stepIndex,
      activeCount: fsmB.activeCount,
      blockedNodeIds: fsmB.blockedNodeIds,
      envelopeDecision: fsmB.envelope.decision,
      lockedReason: fsmB.lockedReason,
    },
  });

  const diff = computeSnapshotDiff(snapA, snapB);
  assert.ok(diff.fsmDiff);
  assert.equal(diff.fsmDiff.deltaTimeSec, 6.4);
  assert.equal(diff.fsmDiff.envelopeChanged, true);
  assert.equal(diff.fsmDiff.blockedChanged, true);
  assert.ok(diff.fsmDiff.summary.includes('ALLOW→DENY'));
});


