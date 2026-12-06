import {
  CanoeKinematics,
  ManifoldPairId,
  ManifoldParams,
  NexusBranchStatus,
  NexusContextState,
  NexusNodeKind,
  TensorAnalysisResult,
  Vec3,
} from './types';

export function vecAdd(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function vecSub(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x - b.x, y: a.y - b.y, z: a.z - b.z };
}

export function vecScale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function vecDot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function vecCross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function vecNorm(a: Vec3): number {
  return Math.sqrt(a.x * a.x + a.y * a.y + a.z * a.z);
}

export function vecNormalize(a: Vec3): Vec3 {
  const n = vecNorm(a);
  if (n < 1e-12) return { x: 0, y: 0, z: 1 };
  return { x: a.x / n, y: a.y / n, z: a.z / n };
}

export function evaluateManifold0(
  u: number,
  v: number,
  pairId: ManifoldPairId,
  curvatureM0: number,
): Vec3 {
  switch (pairId) {
    case 'nexus_state_field': {
      const z = curvatureM0 * (0.58 * Math.cos(0.95 * u) * Math.cos(0.95 * v) - 0.14);
      return { x: u, y: v, z };
    }
    case 'gaussian_hyperbolic': {
      const r2 = u * u + v * v;
      const z = curvatureM0 * (1.05 * Math.exp(-0.55 * r2) - 0.35);
      return { x: u, y: v, z };
    }
    case 'torus_paraboloid': {
      const z = curvatureM0 * (0.78 * Math.cos(0.75 * u) * Math.cos(0.75 * v) - 0.15);
      return { x: u, y: v, z };
    }
    case 'wave_saddle': {
      const z = curvatureM0 * (0.72 * Math.sin(0.9 * u) * Math.cos(0.7 * v) + 0.12 * u);
      return { x: u, y: v, z };
    }
    case 'three_body_chaotic': {
      const r2 = u * u + v * v;
      const z = curvatureM0 * (0.24 * r2 - 0.36);
      return { x: u, y: v, z };
    }
    case 'transverse_wave_canoe': {
      // Reference flat calm water plane before transverse wave excitation
      return { x: u, y: v, z: 0 };
    }
  }
}

export function evaluateManifold1(
  u: number,
  v: number,
  pairId: ManifoldPairId,
  curvatureM1: number,
  waveAmp = 0.42,
  waveKx = 2.1,
  waveKy = 1.1,
  wavePhase = 0,
): Vec3 {
  switch (pairId) {
    case 'nexus_state_field': {
      const basin1 = 0.38 * Math.exp(-1.15 * ((u - 0.45) * (u - 0.45) + (v - 0.35) * (v - 0.35)));
      const basin2 = -0.34 * Math.exp(-1.15 * ((u + 0.45) * (u + 0.45) + (v + 0.35) * (v + 0.35)));
      const ridge = 0.32 * Math.sin(1.35 * u + 0.45 * v);
      const z = curvatureM1 * (ridge + basin1 + basin2);
      return { x: u, y: v, z };
    }
    case 'gaussian_hyperbolic': {
      const z = curvatureM1 * (0.28 * (u * u - v * v) + 0.18 * Math.sin(0.6 * u));
      return { x: u, y: v, z };
    }
    case 'torus_paraboloid': {
      const r2 = u * u + v * v;
      const z = curvatureM1 * (0.65 * Math.log(1 + 0.45 * r2) - 0.35);
      return { x: u, y: v, z };
    }
    case 'wave_saddle': {
      const r2 = u * u + v * v;
      const z = curvatureM1 * (0.26 * r2 - 0.42);
      return { x: u, y: v, z };
    }
    case 'three_body_chaotic': {
      const w1 = -0.42 * Math.exp(-2.2 * ((u - 0.55) * (u - 0.55) + (v - 0.25) * (v - 0.25)));
      const w2 = -0.38 * Math.exp(-2.2 * ((u + 0.55) * (u + 0.55) + (v + 0.2) * (v + 0.2)));
      const w3 = -0.36 * Math.exp(-2.2 * (u * u + (v - 0.55) * (v - 0.55)));
      const z = curvatureM1 * (w1 + w2 + w3 + 0.16);
      return { x: u, y: v, z };
    }
    case 'transverse_wave_canoe': {
      const z =
        curvatureM1 *
        waveAmp *
        Math.sin(waveKx * u - wavePhase) *
        Math.cos(waveKy * v * 0.65);
      return { x: u, y: v, z };
    }
  }
}

/**
 * Nonlinear homotopy H(u, v; t) with smoothstep blend alpha(t) = 3t^2 - 2t^3
 * and curvature-weighted nonlinear geodesic bridge beta(t) = 4t(1-t).
 */
export function evaluateHomotopy(
  u: number,
  v: number,
  params: ManifoldParams,
  wavePhase = 0,
): Vec3 {
  const t = Math.max(0, Math.min(1, params.homotopyT));
  const alpha = t * t * (3 - 2 * t);
  const beta = 4 * t * (1 - t) * params.nonlinearity;

  if (params.pairId === 'transverse_wave_canoe') {
    const p0 = evaluateManifold0(u, v, params.pairId, params.curvatureM0);
    const p1 = evaluateManifold1(
      u,
      v,
      params.pairId,
      params.curvatureM1,
      params.waveAmplitude,
      params.waveFrequencyX,
      params.waveFrequencyY,
      wavePhase,
    );
    // Transverse wave nonlinear steepening harmonic (Stokes-like crest sharpening)
    const stokes =
      beta *
      0.14 *
      params.waveAmplitude *
      Math.cos(2 * (params.waveFrequencyX * u - wavePhase));
    return {
      x: u,
      y: v,
      z: (1 - alpha) * p0.z + alpha * p1.z + stokes,
    };
  }

  const p0 = evaluateManifold0(u, v, params.pairId, params.curvatureM0);
  const p1 = evaluateManifold1(u, v, params.pairId, params.curvatureM1);

  const m0Origin = evaluateManifold0(
    params.originU,
    params.originV,
    params.pairId,
    params.curvatureM0,
  );
  const m1Origin = evaluateManifold1(
    params.originU,
    params.originV,
    params.pairId,
    params.curvatureM1,
  );
  const commonZ = 0.5 * (m0Origin.z + m1Origin.z);

  // Smooth bump that is strictly 0 at t=0 and t=1 and peaks at 1 at t=0.5 so M0 and M1 kiss at p0
  const touchWeight = Math.pow(4 * t * (1 - t), 1.5);
  const z0Adjusted = p0.z + touchWeight * (commonZ - m0Origin.z) * (1 - alpha);
  const z1Adjusted = p1.z + touchWeight * (commonZ - m1Origin.z) * alpha;

  const du = u - params.originU;
  const dv = v - params.originV;
  const nonlinearBridgeZ =
    beta * 0.42 * (Math.sin(1.2 * du) * Math.cos(1.1 * dv) + 0.25 * (du * du + dv * dv));
  const nonlinearBridgeX = beta * 0.08 * Math.sin(dv);
  const nonlinearBridgeY = -beta * 0.08 * Math.sin(du);

  return {
    x: (1 - alpha) * p0.x + alpha * p1.x + nonlinearBridgeX,
    y: (1 - alpha) * p0.y + alpha * p1.y + nonlinearBridgeY,
    z: (1 - alpha) * z0Adjusted + alpha * z1Adjusted + nonlinearBridgeZ,
  };
}

/**
 * Computes the 3 strategic 3D anchor points (Bow/Proa, Center/Common Origin p0, Stern/Popa)
 * of the wooden cylinder canoe riding the transverse wave surface.
 */
export function computeCanoeKinematics(
  params: ManifoldParams,
  wavePhase = 0,
): CanoeKinematics {
  const halfLen = Math.max(0.25, params.canoeLength * 0.5);
  const headingRad = (params.hyperplaneAngle * Math.PI) / 180;
  // Canoe heads roughly perpendicular to wavefront or along characteristic vector projection
  const dirX = Math.cos(headingRad);
  const dirY = Math.sin(headingRad);

  const center = evaluateHomotopy(params.originU, params.originV, params, wavePhase);
  const bowSurf = evaluateHomotopy(
    params.originU + dirX * halfLen,
    params.originV + dirY * halfLen,
    params,
    wavePhase,
  );
  const sternSurf = evaluateHomotopy(
    params.originU - dirX * halfLen,
    params.originV - dirY * halfLen,
    params,
    wavePhase,
  );

  const liftOffset = params.canoeRadius * 0.35;
  const bow = { x: bowSurf.x, y: bowSurf.y, z: bowSurf.z + liftOffset };
  const stern = { x: sternSurf.x, y: sternSurf.y, z: sternSurf.z + liftOffset };
  const centerLifted = { x: center.x, y: center.y, z: center.z + liftOffset };

  const chord = vecSub(bow, stern);
  const horiz = Math.max(1e-6, Math.hypot(chord.x, chord.y));
  const pitchAngleDeg = (Math.atan2(chord.z, horiz) * 180) / Math.PI;

  // Lateral roll sampled across beam width
  const latX = -dirY * params.canoeRadius;
  const latY = dirX * params.canoeRadius;
  const port = evaluateHomotopy(params.originU + latX, params.originV + latY, params, wavePhase);
  const stbd = evaluateHomotopy(params.originU - latX, params.originV - latY, params, wavePhase);
  const rollAngleDeg =
    (Math.atan2(port.z - stbd.z, 2 * params.canoeRadius) * 180) / Math.PI;

  const buoyancyLift = 1 + 0.65 * center.z;

  return {
    bow,
    center: centerLifted,
    stern,
    pitchAngleDeg,
    rollAngleDeg,
    buoyancyLift,
    waveHeightAtOrigin: center.z,
  };
}

export function invert3x3(
  m: [[number, number, number], [number, number, number], [number, number, number]],
): [[number, number, number], [number, number, number], [number, number, number]] {
  const [a, b, c] = m[0];
  const [d, e, f] = m[1];
  const [g, h, i] = m[2];

  const A = e * i - f * h;
  const B = -(d * i - f * g);
  const C = d * h - e * g;
  const D = -(b * i - c * h);
  const E = a * i - c * g;
  const F = -(a * h - b * g);
  const G = b * f - c * e;
  const H = -(a * f - c * d);
  const I = a * e - b * d;

  const det = a * A + b * B + c * C;
  const safeDet = Math.abs(det) < 1e-9 ? (det >= 0 ? 1e-9 : -1e-9) : det;
  const invDet = 1 / safeDet;

  return [
    [A * invDet, D * invDet, G * invDet],
    [B * invDet, E * invDet, H * invDet],
    [C * invDet, F * invDet, I * invDet],
  ];
}

export function mat3MulVec(
  m: [[number, number, number], [number, number, number], [number, number, number]],
  v: Vec3,
): Vec3 {
  return {
    x: m[0][0] * v.x + m[0][1] * v.y + m[0][2] * v.z,
    y: m[1][0] * v.x + m[1][1] * v.y + m[1][2] * v.z,
    z: m[2][0] * v.x + m[2][1] * v.y + m[2][2] * v.z,
  };
}

export function computeHyperplaneNormal(angleDeg: number, tiltDeg: number): Vec3 {
  const az = (angleDeg * Math.PI) / 180;
  const tilt = (tiltDeg * Math.PI) / 180;
  return vecNormalize({
    x: Math.sin(tilt) * Math.cos(az),
    y: Math.sin(tilt) * Math.sin(az),
    z: Math.cos(tilt),
  });
}

export function analyzeTensorAtOrigin(
  params: ManifoldParams,
  wavePhase = 0,
): TensorAnalysisResult {
  const eps = 1e-4;
  const u0 = params.originU;
  const v0 = params.originV;

  const originPoint = evaluateHomotopy(u0, v0, params, wavePhase);
  const m0AtOrigin = evaluateManifold0(u0, v0, params.pairId, params.curvatureM0);
  const m1AtOrigin = evaluateManifold1(
    u0,
    v0,
    params.pairId,
    params.curvatureM1,
    params.waveAmplitude,
    params.waveFrequencyX,
    params.waveFrequencyY,
    wavePhase,
  );

  const puPlus = evaluateHomotopy(u0 + eps, v0, params, wavePhase);
  const puMinus = evaluateHomotopy(u0 - eps, v0, params, wavePhase);
  const pvPlus = evaluateHomotopy(u0, v0 + eps, params, wavePhase);
  const pvMinus = evaluateHomotopy(u0, v0 - eps, params, wavePhase);

  const tangentU = vecScale(vecSub(puPlus, puMinus), 1 / (2 * eps));
  const tangentV = vecScale(vecSub(pvPlus, pvMinus), 1 / (2 * eps));
  const normalM = vecNormalize(vecCross(tangentU, tangentV));

  const g11 = vecDot(tangentU, tangentU);
  const g12 = vecDot(tangentU, tangentV);
  const g22 = vecDot(tangentV, tangentV);
  const metricDet = Math.max(1e-9, g11 * g22 - g12 * g12);

  const metricG: [[number, number], [number, number]] = [
    [g11, g12],
    [g12, g22],
  ];
  const inverseMetricG: [[number, number], [number, number]] = [
    [g22 / metricDet, -g12 / metricDet],
    [-g12 / metricDet, g11 / metricDet],
  ];

  const jacobian3x3: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ] = [
    [tangentU.x, tangentV.x, normalM.x],
    [tangentU.y, tangentV.y, normalM.y],
    [tangentU.z, tangentV.z, normalM.z],
  ];

  const inverseTensor3x3 = invert3x3(jacobian3x3);

  const trace = g11 + g22;
  const disc = Math.sqrt(Math.max(0, trace * trace - 4 * metricDet));
  const lambdaMax = 0.5 * (trace + disc);
  const lambdaMin = Math.max(1e-9, 0.5 * (trace - disc));
  const conditionNumber = Math.sqrt(lambdaMax / lambdaMin);

  const hyperplaneNormal = computeHyperplaneNormal(params.hyperplaneAngle, params.hyperplaneTilt);
  const hyperplaneSignedDist = vecDot(hyperplaneNormal, originPoint) + params.hyperplaneOffset;
  const hyperplaneProjPoint = vecSub(originPoint, vecScale(hyperplaneNormal, hyperplaneSignedDist));
  const transversalityCos = vecDot(normalM, hyperplaneNormal);

  return {
    originPoint,
    m0AtOrigin,
    m1AtOrigin,
    tangentU,
    tangentV,
    normalM,
    metricG,
    metricDet,
    inverseMetricG,
    jacobian3x3,
    inverseTensor3x3,
    conditionNumber,
    hyperplaneNormal,
    hyperplaneSignedDist,
    hyperplaneProjPoint,
    transversalityCos,
  };
}

export interface NexusBranch3DNode {
  id: string;
  label: string;
  kind: NexusNodeKind;
  status: NexusBranchStatus;
  weight: number;
  parentPoint: Vec3;
  point: Vec3;
  hyperplaneSide: '+' | '-';
  signedDistance: number;
}

export function computeNexusBranchGeometry(
  params: ManifoldParams,
  nexus: NexusContextState,
  tensor: TensorAnalysisResult,
  wavePhase = 0,
): NexusBranch3DNode[] {
  const byId = new Map<string, Vec3>();
  const nodes: NexusBranch3DNode[] = [];

  for (const sig of nexus.signals) {
    const az = (sig.azimuthDeg * Math.PI) / 180;
    const clampedR = Math.max(0.22, Math.min(1.32, sig.radius));
    const u = Math.max(-1.35, Math.min(1.35, params.originU + Math.cos(az) * clampedR));
    const v = Math.max(-1.35, Math.min(1.35, params.originV + Math.sin(az) * clampedR));

    const surf = evaluateHomotopy(u, v, params, wavePhase);
    const point: Vec3 = {
      x: surf.x,
      y: surf.y,
      z: surf.z + 0.06 + sig.weight * 0.14,
    };
    byId.set(sig.id, point);
  }

  for (const sig of nexus.signals) {
    const point = byId.get(sig.id) ?? tensor.originPoint;
    const parentPoint = (sig.parentId ? byId.get(sig.parentId) : undefined) ?? tensor.originPoint;
    const signedDistance = vecDot(tensor.hyperplaneNormal, point) + params.hyperplaneOffset;
    nodes.push({
      id: sig.id,
      label: sig.label,
      kind: sig.kind,
      status: sig.status,
      weight: sig.weight,
      parentPoint,
      point,
      hyperplaneSide: signedDistance >= 0 ? '+' : '-',
      signedDistance,
    });
  }

  return nodes;
}
