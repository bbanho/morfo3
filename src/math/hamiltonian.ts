import { evaluateHomotopy } from './manifoldHomotopy';
import {
  HamiltonianResult,
  ManifoldParams,
  PhasePoint,
  TensorAnalysisResult,
  Vec3,
} from './types';

/**
 * Closed and conservative Hamiltonian H(q, p) = 1/2 p^T g^{-1}(q) p + V(q)
 * where g^{-1} is the manifold inverse metric at p0 and V(q) includes
 * the hyperplane characteristic barrier potential.
 *
 * Keeps physical integration horizon T_horizon constant (~12.8) regardless of small dt,
 * using bounded substeps and decimated output points so small dt stays fast and exact.
 */
export function simulateConservativeHamiltonian(
  params: ManifoldParams,
  tensor: TensorAnalysisResult,
  maxOutputPoints = 160,
  wavePhase = 0,
): HamiltonianResult {
  const dt = Math.max(0.005, Math.min(0.2, params.hamiltonianStep));
  const kCoupling = Math.max(0.15, Math.min(2.5, params.hamiltonianCoupling));
  const lambda4 = Math.max(0.0, Math.min(0.8, params.hamiltonianQuartic));
  const kBarrier = Math.max(0.0, Math.min(1.0, params.hamiltonianBarrier));

  // Configurable physical horizon (default 12.8s) so small dt yields higher precision without shrinking the orbit
  const horizonT = Math.max(2.0, Math.min(40.0, params.simulationDurationSec ?? 12.8));
  const totalSteps = Math.max(80, Math.min(4000, Math.round(horizonT / dt)));
  const sampleStride = Math.max(1, Math.floor(totalSteps / maxOutputPoints));

  const gInv = tensor.inverseMetricG;
  const n1 = tensor.hyperplaneNormal.x;
  const n2 = tensor.hyperplaneNormal.y;
  const b = 0.25 * params.hyperplaneOffset;

  const potential = (q1: number, q2: number): number => {
    const r2 = q1 * q1 + q2 * q2;
    const hpMargin = n1 * q1 + n2 * q2 + b;
    return 0.5 * kCoupling * r2 + lambda4 * r2 * r2 + kBarrier * hpMargin * hpMargin;
  };

  const gradPotential = (q1: number, q2: number): [number, number] => {
    const r2 = q1 * q1 + q2 * q2;
    const hpMargin = n1 * q1 + n2 * q2 + b;
    const dVdq1 = kCoupling * q1 + 4 * lambda4 * r2 * q1 + 2 * kBarrier * hpMargin * n1;
    const dVdq2 = kCoupling * q2 + 4 * lambda4 * r2 * q2 + 2 * kBarrier * hpMargin * n2;
    return [dVdq1, dVdq2];
  };

  const kinetic = (p1: number, p2: number): number => {
    const gp1 = gInv[0][0] * p1 + gInv[0][1] * p2;
    const gp2 = gInv[1][0] * p1 + gInv[1][1] * p2;
    return 0.5 * (p1 * gp1 + p2 * gp2);
  };

  const velocityFromP = (p1: number, p2: number): [number, number] => [
    gInv[0][0] * p1 + gInv[0][1] * p2,
    gInv[1][0] * p1 + gInv[1][1] * p2,
  ];

  const totalEnergy = (q1: number, q2: number, p1: number, p2: number): number => {
    const e = kinetic(p1, p2) + potential(q1, q2);
    return Number.isFinite(e) ? e : 1e6;
  };

  const clampPhase = (v: number): number => {
    if (!Number.isFinite(v)) return 6.0;
    return Math.max(-6.0, Math.min(6.0, v));
  };

  let q1 = 0.72;
  let q2 = 0.18;
  let p1 = 0.12;
  let p2 = 0.68;

  let eq1 = q1;
  let eq2 = q2;
  let ep1 = p1;
  let ep2 = p2;

  const initialEnergy = totalEnergy(q1, q2, p1, p2);
  const trajectory: PhasePoint[] = [];
  const manifoldLoop3D: Vec3[] = [];

  let maxVerletRelDrift = 0;
  let maxEulerRelDrift = 0;

  for (let s = 0; s <= totalSteps; s++) {
    const energy = totalEnergy(q1, q2, p1, p2);
    const eulerEnergy = totalEnergy(eq1, eq2, ep1, ep2);

    const verletDrift = Math.abs(energy - initialEnergy) / Math.max(1e-9, initialEnergy);
    const eulerDrift = Math.abs(eulerEnergy - initialEnergy) / Math.max(1e-9, initialEnergy);
    if (Number.isFinite(verletDrift) && verletDrift > maxVerletRelDrift) {
      maxVerletRelDrift = verletDrift;
    }
    if (Number.isFinite(eulerDrift) && eulerDrift > maxEulerRelDrift) {
      maxEulerRelDrift = eulerDrift;
    }

    if (s % sampleStride === 0 || s === totalSteps) {
      trajectory.push({
        step: s,
        q1,
        q2,
        p1,
        p2,
        energy,
        eulerQ1: eq1,
        eulerP1: ep1,
        eulerEnergy,
      });

      if (trajectory.length % 2 === 1) {
        const u = Math.max(-1.6, Math.min(1.6, params.originU + 0.65 * q1));
        const v = Math.max(-1.6, Math.min(1.6, params.originV + 0.65 * q2));
        const pt = evaluateHomotopy(u, v, params, wavePhase);
        manifoldLoop3D.push({ x: pt.x, y: pt.y, z: pt.z + 0.025 });
      }
    }

    // 1. Symplectic Störmer-Verlet (Leapfrog) step
    const [dV1, dV2] = gradPotential(q1, q2);
    const p1Half = p1 - 0.5 * dt * dV1;
    const p2Half = p2 - 0.5 * dt * dV2;

    const [vq1, vq2] = velocityFromP(p1Half, p2Half);
    q1 = clampPhase(q1 + dt * vq1);
    q2 = clampPhase(q2 + dt * vq2);

    const [dV1Next, dV2Next] = gradPotential(q1, q2);
    p1 = clampPhase(p1Half - 0.5 * dt * dV1Next);
    p2 = clampPhase(p2Half - 0.5 * dt * dV2Next);

    // 2. Explicit Euler step (non-symplectic comparison, safely bounded)
    const [edV1, edV2] = gradPotential(eq1, eq2);
    const [evq1, evq2] = velocityFromP(ep1, ep2);
    eq1 = clampPhase(eq1 + dt * evq1);
    eq2 = clampPhase(eq2 + dt * evq2);
    ep1 = clampPhase(ep1 - dt * edV1);
    ep2 = clampPhase(ep2 - dt * edV2);
  }

  return {
    initialEnergy,
    maxVerletRelDrift,
    maxEulerRelDrift,
    isClosedConservative: maxVerletRelDrift < 0.02,
    trajectory,
    manifoldLoop3D,
  };
}
