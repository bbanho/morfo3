import {
  HamiltonianResult,
  ManifoldParams,
  SimulationIntegrityStatus,
  TensorAnalysisResult,
  ThreeBodyBodySnapshot,
  ThreeBodyEnergyPoint,
  ThreeBodyResult,
  Vec3,
} from './types';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function add3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

function sub3(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

function scale3(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

function dist3(a: Vec3, b: Vec3): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

const BODY_COLORS: [string, string, string] = ['#58C4DD', '#F4D03F', '#5CD0B3'];
const BODY_LABELS: [string, string, string] = ['m₁', 'm₂', 'm₃'];

/**
 * Resolves initial positions and velocities for the 3-Body Problem.
 * When `initMode === 'indefinido'` and explicit coordinates are `undefined`,
 * samples a zero-barycenter, zero-total-momentum realization parameterized by
 * `seed` and `uncertaintySigma`.
 */
function resolveInitialState(params: ManifoldParams): {
  pos: [Vec3, Vec3, Vec3];
  vel: [Vec3, Vec3, Vec3];
  isUndefined: boolean;
  summary: string;
} {
  const cfg = params.threeBody;
  const masses = cfg.masses;
  const totalM = Math.max(1e-6, masses[0] + masses[1] + masses[2]);
  const hasExplicit =
    cfg.initialPositions !== undefined &&
    cfg.initialVelocities !== undefined &&
    cfg.initialPositions.every(
      (p) => Number.isFinite(p.x) && Number.isFinite(p.y) && Number.isFinite(p.z),
    ) &&
    cfg.initialVelocities.every(
      (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z),
    );

  if (hasExplicit && cfg.initMode !== 'indefinido') {
    return {
      pos: cfg.initialPositions!.map((p) => ({ ...p })) as [Vec3, Vec3, Vec3],
      vel: cfg.initialVelocities!.map((v) => ({ ...v })) as [Vec3, Vec3, Vec3],
      isUndefined: false,
      summary: `Condição explícita (${cfg.initMode})`,
    };
  }

  let pos: [Vec3, Vec3, Vec3];
  let vel: [Vec3, Vec3, Vec3];
  const rng = mulberry32(cfg.seed * 7919 + 104729);
  const sigma = Math.max(0.02, Math.min(1.5, cfg.uncertaintySigma));

  if (cfg.initMode === 'figura8') {
    // Chenciner & Montgomery (2000) / Moore (1993) planar Figure-8 choreography (G = 1, m = 1, T = 6.3259)
    const x1 = 0.97000436;
    const y1 = -0.24308753;
    const vx3 = -0.93240737;
    const vy3 = -0.86473146;
    pos = [
      { x: x1, y: y1, z: 0 },
      { x: -x1, y: -y1, z: 0 },
      { x: 0, y: 0, z: 0 },
    ];
    vel = [
      { x: -0.5 * vx3, y: -0.5 * vy3, z: 0 },
      { x: -0.5 * vx3, y: -0.5 * vy3, z: 0 },
      { x: vx3, y: vy3, z: 0 },
    ];
  } else if (cfg.initMode === 'lagrange') {
    const r = 0.88;
    const v = 0.84;
    pos = [0, 1, 2].map((k) => {
      const a = (k * 2 * Math.PI) / 3;
      return { x: r * Math.cos(a), y: r * Math.sin(a), z: 0.08 * Math.sin(a * 2) };
    }) as [Vec3, Vec3, Vec3];
    vel = [0, 1, 2].map((k) => {
      const a = (k * 2 * Math.PI) / 3 + Math.PI / 2;
      return { x: v * Math.cos(a), y: v * Math.sin(a), z: 0.06 * Math.cos(a) };
    }) as [Vec3, Vec3, Vec3];
  } else if (cfg.initMode === 'colisao_critica') {
    // Near-singular triple approach designed to provoke close-encounter break (p < 5%)
    pos = [
      { x: -0.32, y: 0.04, z: 0.02 },
      { x: 0.28, y: -0.03, z: -0.02 },
      { x: 0.04, y: 0.14, z: 0.0 },
    ];
    vel = [
      { x: 0.92, y: -0.08, z: 0.02 },
      { x: -0.88, y: 0.06, z: -0.02 },
      { x: -0.04, y: -0.35, z: 0.0 },
    ];
  } else {
    // 'indefinido': initial state is NOT fixed — drawn dynamically from indeterminate seed & sigma
    const baseAngle = rng() * Math.PI * 2;
    const baseRad = 0.65 + rng() * 0.42;
    const rawPos: [Vec3, Vec3, Vec3] = [0, 1, 2].map((k) => {
      const th = baseAngle + (k * 2 * Math.PI) / 3 + (rng() - 0.5) * sigma * 0.9;
      const rad = Math.max(0.28, baseRad + (rng() - 0.5) * sigma * 0.55);
      return {
        x: rad * Math.cos(th),
        y: rad * Math.sin(th),
        z: (rng() - 0.5) * (0.35 + sigma * 0.3),
      };
    }) as [Vec3, Vec3, Vec3];

    const rawVel: [Vec3, Vec3, Vec3] = [0, 1, 2].map((k) => {
      const th = baseAngle + (k * 2 * Math.PI) / 3 + Math.PI / 2 + (rng() - 0.5) * sigma * 0.8;
      const speed = Math.max(0.25, 0.72 + (rng() - 0.5) * sigma * 0.75);
      return {
        x: speed * Math.cos(th),
        y: speed * Math.sin(th),
        z: (rng() - 0.5) * 0.28,
      };
    }) as [Vec3, Vec3, Vec3];

    pos = rawPos;
    vel = rawVel;
  }

  // Center of mass & zero total momentum normalization
  let rCm = { x: 0, y: 0, z: 0 };
  let pTot = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 3; i++) {
    rCm = add3(rCm, scale3(pos[i], masses[i] / totalM));
    pTot = add3(pTot, scale3(vel[i], masses[i]));
  }
  const vCm = scale3(pTot, 1 / totalM);
  for (let i = 0; i < 3; i++) {
    pos[i] = sub3(pos[i], rCm);
    vel[i] = sub3(vel[i], vCm);
  }

  const isUndefined = cfg.initMode === 'indefinido';
  const summary = isUndefined
    ? `Valor inicial indefinido · amostra #${cfg.seed} (σ₀=${sigma.toFixed(2)})`
    : `Modo predefinido: ${cfg.initMode} (σ₀=${sigma.toFixed(2)})`;

  return { pos, vel, isUndefined, summary };
}

/**
 * Integrates the 3-Body Gravitational Hamiltonian using Symplectic Velocity-Verlet.
 * Strictly enforces the rupture invariant: if probability p < 5% (or singular divergence occurs),
 * integration halts immediately and returns `broken: true`.
 */
export function simulateThreeBodySystem(
  params: ManifoldParams,
  maxHorizonProgress = 1.0,
): ThreeBodyResult {
  const cfg = params.threeBody;
  const masses = cfg.masses.map((m) => Math.max(0.25, Math.min(2.5, m))) as [
    number,
    number,
    number,
  ];
  const eps =
    cfg.initMode === 'figura8'
      ? Math.max(0.004, Math.min(0.04, cfg.softening * 0.12))
      : Math.max(0.02, Math.min(0.35, cfg.softening));
  const G = cfg.initMode === 'figura8' ? 1.0 : 0.85;
  const isDefaultStep = Math.abs(params.hamiltonianStep - 0.08) < 0.001;
  const dt =
    cfg.initMode === 'figura8' && isDefaultStep
      ? 6.32591398 / 640
      : Math.max(0.004, Math.min(0.08, params.hamiltonianStep * 0.35));

  const init = resolveInitialState(params);
  const pos: [Vec3, Vec3, Vec3] = init.pos.map((p) => ({ ...p })) as [Vec3, Vec3, Vec3];
  const vel: [Vec3, Vec3, Vec3] = init.vel.map((v) => ({ ...v })) as [Vec3, Vec3, Vec3];

  const trails: [Vec3[], Vec3[], Vec3[]] = [[{ ...pos[0] }], [{ ...pos[1] }], [{ ...pos[2] }]];

  const computeAcc = (p: [Vec3, Vec3, Vec3]): [Vec3, Vec3, Vec3] => {
    const acc: [Vec3, Vec3, Vec3] = [
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
      { x: 0, y: 0, z: 0 },
    ];
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        const diff = sub3(p[j], p[i]);
        const r2 = diff.x * diff.x + diff.y * diff.y + diff.z * diff.z + eps * eps;
        const invR3 = G / (r2 * Math.sqrt(r2));
        acc[i] = add3(acc[i], scale3(diff, masses[j] * invR3));
        acc[j] = sub3(acc[j], scale3(diff, masses[i] * invR3));
      }
    }
    return acc;
  };

  const computeEnergyAndMinR = (p: [Vec3, Vec3, Vec3], v: [Vec3, Vec3, Vec3]) => {
    let kinetic = 0;
    let potential = 0;
    let minR = Infinity;
    let closestMid: Vec3 = { x: 0, y: 0, z: 0 };
    let maxR = 0;

    for (let i = 0; i < 3; i++) {
      const v2 = v[i].x * v[i].x + v[i].y * v[i].y + v[i].z * v[i].z;
      kinetic += 0.5 * masses[i] * v2;
      const rMag = Math.hypot(p[i].x, p[i].y, p[i].z);
      if (rMag > maxR) maxR = rMag;

      for (let j = i + 1; j < 3; j++) {
        const rawD = dist3(p[i], p[j]);
        if (rawD < minR) {
          minR = rawD;
          closestMid = scale3(add3(p[i], p[j]), 0.5);
        }
        const softD = Math.sqrt(rawD * rawD + eps * eps);
        potential -= (G * masses[i] * masses[j]) / softD;
      }
    }

    return { energy: kinetic + potential, minR, maxR, closestMid };
  };

  const evalStepProbability = (
    driftRel: number,
    minR: number,
    maxR: number,
    sigma: number,
  ): number => {
    if (!Number.isFinite(driftRel) || !Number.isFinite(minR) || !Number.isFinite(maxR)) {
      return 0;
    }
    const driftFactor = Math.exp(-5.5 * Math.min(20, driftRel));
    // Close encounter below critical threshold collapses stability probability
    const collisionFactor = Math.max(0.01, Math.min(1, (minR - 0.11) / 0.22));
    // Escape / ejection penalty
    const escapeFactor = Math.max(0.01, Math.min(1, 1 - Math.max(0, maxR - 2.3) / 1.4));
    // Indeterminacy penalty when initial uncertainty sigma is extreme (>= 1.25 approaches <5%)
    const sigmaFactor =
      sigma >= 1.25
        ? Math.max(0.015, Math.exp(-4.2 * (sigma - 0.75)))
        : Math.exp(-0.55 * Math.max(0, sigma - 0.35));

    const physP = 100 * driftFactor * collisionFactor * escapeFactor * sigmaFactor;
    return Math.max(0, Math.min(100, Math.min(physP, params.pFactorPercent)));
  };

  const initialMetrics = computeEnergyAndMinR(pos, vel);
  const e0 = initialMetrics.energy;
  const eScale = Math.max(0.25, Math.abs(e0));

  const customDur = params.simulationDurationSec;
  const isDefaultDur = customDur === undefined || Math.abs(customDur - 12.8) < 0.05;
  const baseHorizon =
    cfg.initMode === 'figura8'
      ? isDefaultDur
        ? 6.32591398
        : Math.max(2.0, Math.min(30.0, customDur))
      : isDefaultDur
        ? 3.6
        : Math.max(1.2, Math.min(18.0, customDur * (3.6 / 12.8)));
  const horizonT = baseHorizon * Math.max(0.25, Math.min(1.5, maxHorizonProgress));
  const maxSteps = cfg.initMode === 'figura8' ? 1800 : 1200;
  const totalSteps = Math.max(24, Math.min(maxSteps, Math.round(horizonT / dt)));
  const stride = Math.max(1, Math.floor(totalSteps / 140));

  let minPairDistance = initialMetrics.minR;
  let maxEnergyDrift = 0;
  let broken = false;
  let breakReason: string | null = null;
  let breakStep: number | null = null;
  let breakPoint: Vec3 | null = null;
  let currentP = evalStepProbability(
    0,
    initialMetrics.minR,
    initialMetrics.maxR,
    cfg.uncertaintySigma,
  );
  const energySeries: ThreeBodyEnergyPoint[] = [
    { step: 0, energy: e0, minR: initialMetrics.minR, pPercent: currentP },
  ];

  // Check immediate break at step 0 (e.g. pFactorPercent < 5% or singular undefined initialization)
  if (currentP < 5.0) {
    broken = true;
    breakStep = 0;
    breakPoint = initialMetrics.closestMid;
    breakReason =
      params.pFactorPercent < 5
        ? `Simulação quebrada: p = ${currentP.toFixed(2)}% (< 5.0%) por parâmetro de confiança.`
        : `Simulação quebrada no início (t=0): incerteza indefinida levou p = ${currentP.toFixed(2)}% (< 5.0%).`;
  }

  let acc = computeAcc(pos);
  for (let s = 1; s <= totalSteps && !broken; s++) {
    // Velocity-Verlet position update
    for (let i = 0; i < 3; i++) {
      pos[i] = {
        x: pos[i].x + vel[i].x * dt + 0.5 * acc[i].x * dt * dt,
        y: pos[i].y + vel[i].y * dt + 0.5 * acc[i].y * dt * dt,
        z: pos[i].z + vel[i].z * dt + 0.5 * acc[i].z * dt * dt,
      };
    }

    const nextAcc = computeAcc(pos);
    for (let i = 0; i < 3; i++) {
      vel[i] = {
        x: vel[i].x + 0.5 * (acc[i].x + nextAcc[i].x) * dt,
        y: vel[i].y + 0.5 * (acc[i].y + nextAcc[i].y) * dt,
        z: vel[i].z + 0.5 * (acc[i].z + nextAcc[i].z) * dt,
      };
    }
    acc = nextAcc;

    const m = computeEnergyAndMinR(pos, vel);
    if (m.minR < minPairDistance) minPairDistance = m.minR;
    const drift = Math.abs(m.energy - e0) / eScale;
    if (drift > maxEnergyDrift) maxEnergyDrift = drift;

    currentP = evalStepProbability(drift, m.minR, m.maxR, cfg.uncertaintySigma);

    if (s % stride === 0 || s === totalSteps || currentP < 5.0) {
      for (let i = 0; i < 3; i++) trails[i].push({ ...pos[i] });
      energySeries.push({ step: s, energy: m.energy, minR: m.minR, pPercent: currentP });
    }

    if (currentP < 5.0 || !Number.isFinite(m.energy)) {
      broken = true;
      breakStep = s;
      breakPoint = m.closestMid;
      breakReason = `Ruptura dinâmica no passo ${s}: encontro crítico r_min=${m.minR.toFixed(3)} reduziu p = ${currentP.toFixed(2)}% (< 5.0%).`;
      break;
    }
  }

  const lyapunovExponent =
    (Math.log(1 + maxEnergyDrift * 12) + Math.max(0, 0.35 - minPairDistance) * 4.5) /
    Math.max(0.4, horizonT);

  const bodies: [ThreeBodyBodySnapshot, ThreeBodyBodySnapshot, ThreeBodyBodySnapshot] = [0, 1, 2].map(
    (i) => ({
      id: (i + 1) as 1 | 2 | 3,
      label: BODY_LABELS[i],
      mass: masses[i],
      pos: pos[i],
      vel: vel[i],
      trail: trails[i],
      color: BODY_COLORS[i],
    }),
  ) as [ThreeBodyBodySnapshot, ThreeBodyBodySnapshot, ThreeBodyBodySnapshot];

  return {
    initMode: cfg.initMode,
    isInitialUndefined: init.isUndefined,
    initialVectorSummary: init.summary,
    bodies,
    minPairDistance,
    lyapunovExponent,
    energyDriftRel: maxEnergyDrift,
    pPercent: currentP,
    broken,
    breakReason,
    breakStep,
    breakPoint,
    energySeries,
  };
}

/**
 * Evaluates the global simulation integrity & strictly enforces the invariant:
 * if effective p < 5%, the simulation MUST BREAK (`broken: true`).
 */
export function evaluateSimulationIntegrity(
  params: ManifoldParams,
  hamiltonian: HamiltonianResult,
  tensor: TensorAnalysisResult,
  threeBody: ThreeBodyResult,
): SimulationIntegrityStatus {
  const thresholdPercent = 5.0;

  if (params.pairId === 'three_body_chaotic') {
    const effectiveP = Math.max(0, Math.min(threeBody.pPercent, params.pFactorPercent));
    const broken = threeBody.broken || effectiveP < thresholdPercent;
    return {
      pPercent: effectiveP,
      thresholdPercent,
      broken,
      breakReason:
        threeBody.breakReason ??
        (effectiveP < thresholdPercent
          ? `Ruptura 3 Corpos: p = ${effectiveP.toFixed(2)}% < 5.0%.`
          : null),
      breakPoint: threeBody.breakPoint ?? threeBody.bodies[0].pos,
      source: params.pFactorPercent < thresholdPercent ? 'parametro_p' : 'three_body',
    };
  }

  const condPenalty = 1 / (1 + 0.06 * Math.max(0, tensor.conditionNumber - 4));
  const hamPhysP =
    100 * Math.exp(-28 * Math.min(20, hamiltonian.maxVerletRelDrift)) * condPenalty;
  const pPercent = Math.max(
    0,
    Math.min(100, Math.min(hamPhysP, params.pFactorPercent)),
  );
  const broken = !Number.isFinite(pPercent) || pPercent < thresholdPercent;

  let breakReason: string | null = null;
  if (broken) {
    breakReason =
      params.pFactorPercent < thresholdPercent
        ? `Simulação quebrada: p = ${pPercent.toFixed(2)}% (< 5.0%) — limiar crítico violado.`
        : `Simulação quebrada por deriva simplética (${(hamiltonian.maxVerletRelDrift * 100).toFixed(1)}%): p = ${pPercent.toFixed(2)}% (< 5.0%).`;
  }

  return {
    pPercent,
    thresholdPercent,
    broken,
    breakReason,
    breakPoint: broken ? tensor.originPoint : null,
    source: params.pFactorPercent < thresholdPercent ? 'parametro_p' : 'hamiltonian',
  };
}
