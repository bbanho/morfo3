import { SpectralDistributionResult } from './spectralAnalysis';
import {
  AestheticPresetId,
  HamiltonianResult,
  ManifoldParams,
  SimulationIntegrityStatus,
  SparseCorpusResult,
  TensorAnalysisResult,
  Vec3,
} from './types';

export const STATE_HISTORY_STORAGE_KEY = 'homotopia_state_history_v1';
export const MAX_STATE_HISTORY_ITEMS = 30;

export type Mat3 = [
  [number, number, number],
  [number, number, number],
  [number, number, number],
];

export interface StateSnapshotMetrics {
  metricDet: number;
  conditionNumber: number;
  hyperplaneSignedDist: number;
  transversalityCos: number;
  inverseTensor3x3: Mat3;
  spectralRadius: number;
  stabilityMargin: number;
  verletDriftPct: number;
  sparseSpeedup: number;
  pPercent: number;
  broken: boolean;
  originPoint: Vec3;
}

export interface FsmSnapshotSummary {
  scenarioId: string;
  timeSec: number;
  stepIndex: number;
  activeCount: number;
  blockedNodeIds: string[];
  envelopeDecision: string;
  lockedReason: string | null;
}

export interface StateSnapshot {
  id: string;
  label: string;
  createdAt: string;
  preset: AestheticPresetId;
  params: ManifoldParams;
  metrics: StateSnapshotMetrics;
  fsmSnapshot?: FsmSnapshotSummary;
}

export interface StateSnapshotDiff {
  deltaDet: number;
  deltaCond: number;
  deltaSpectralRadius: number;
  deltaVerletDriftPct: number;
  deltaPPercent: number;
  deltaHomotopyT: number;
  deltaNonlinearity: number;
  deltaHyperplaneDist: number;
  tensorDiffMatrix: Mat3;
  tensorFrobeniusDiff: number;
  tensorMaxAbsDiff: number;
  fsmDiff?: {
    deltaTimeSec: number;
    deltaActiveNodes: number;
    envelopeChanged: boolean;
    blockedChanged: boolean;
    summary: string;
  };
}

function cloneMat3(m: Mat3): Mat3 {
  return [
    [m[0][0], m[0][1], m[0][2]],
    [m[1][0], m[1][1], m[1][2]],
    [m[2][0], m[2][1], m[2][2]],
  ];
}

function cloneParams(p: ManifoldParams): ManifoldParams {
  return {
    ...p,
    threeBody: {
      ...p.threeBody,
      masses: [...p.threeBody.masses] as [number, number, number],
      initialPositions: p.threeBody.initialPositions
        ? (p.threeBody.initialPositions.map((v) => ({ ...v })) as [Vec3, Vec3, Vec3])
        : undefined,
      initialVelocities: p.threeBody.initialVelocities
        ? (p.threeBody.initialVelocities.map((v) => ({ ...v })) as [Vec3, Vec3, Vec3])
        : undefined,
    },
    customSparseSamples: p.customSparseSamples ? [...p.customSparseSamples] : undefined,
  };
}

export function createStateSnapshot(input: {
  label?: string;
  preset: AestheticPresetId;
  params: ManifoldParams;
  tensor: TensorAnalysisResult;
  sparse: SparseCorpusResult;
  hamiltonian: HamiltonianResult;
  spectrum: SpectralDistributionResult;
  integrity: SimulationIntegrityStatus;
  fsmSnapshot?: FsmSnapshotSummary;
  existingCount?: number;
}): StateSnapshot {
  const idx = (input.existingCount ?? 0) + 1;
  const cleanLabel =
    input.label?.trim() ||
    (input.fsmSnapshot
      ? `Snapshot #${idx} · t=${input.fsmSnapshot.timeSec.toFixed(1)}s (${input.fsmSnapshot.envelopeDecision})`
      : `Snapshot #${idx} · t=${input.params.homotopyT.toFixed(2)} (${input.params.pairId})`);
  return {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    label: cleanLabel,
    createdAt: new Date().toISOString(),
    preset: input.preset,
    params: cloneParams(input.params),
    metrics: {
      metricDet: input.tensor.metricDet,
      conditionNumber: input.tensor.conditionNumber,
      hyperplaneSignedDist: input.tensor.hyperplaneSignedDist,
      transversalityCos: input.tensor.transversalityCos,
      inverseTensor3x3: cloneMat3(input.tensor.inverseTensor3x3),
      spectralRadius: input.spectrum.spectralRadius,
      stabilityMargin: input.spectrum.stabilityMargin,
      verletDriftPct: input.hamiltonian.maxVerletRelDrift * 100,
      sparseSpeedup: input.sparse.speedupFactor,
      pPercent: input.integrity.pPercent,
      broken: input.integrity.broken,
      originPoint: { ...input.tensor.originPoint },
    },
    fsmSnapshot: input.fsmSnapshot
      ? {
          ...input.fsmSnapshot,
          blockedNodeIds: [...input.fsmSnapshot.blockedNodeIds],
        }
      : undefined,
  };
}

export function loadStateHistoryFromStorage(storage?: Pick<Storage, 'getItem'>): StateSnapshot[] {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return [];
    const raw = store.getItem(STATE_HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is StateSnapshot =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.label === 'string' &&
        typeof item.params === 'object' &&
        typeof item.metrics === 'object' &&
        Array.isArray(item.metrics.inverseTensor3x3),
    );
  } catch {
    return [];
  }
}

export function saveStateHistoryToStorage(
  snapshots: StateSnapshot[],
  storage?: Pick<Storage, 'setItem'>,
): void {
  try {
    const store = storage ?? (typeof window !== 'undefined' ? window.localStorage : undefined);
    if (!store) return;
    const bounded = snapshots.slice(0, MAX_STATE_HISTORY_ITEMS);
    store.setItem(STATE_HISTORY_STORAGE_KEY, JSON.stringify(bounded));
  } catch {
    // Ignore storage quota or private browsing write failures cleanly
  }
}

export function computeSnapshotDiff(base: StateSnapshot, target: StateSnapshot): StateSnapshotDiff {
  const diffM: Mat3 = [
    [0, 0, 0],
    [0, 0, 0],
    [0, 0, 0],
  ];
  let sqSum = 0;
  let maxAbs = 0;

  for (let r = 0; r < 3; r++) {
    for (let c = 0; c < 3; c++) {
      const d =
        (target.metrics.inverseTensor3x3[r]?.[c] ?? 0) -
        (base.metrics.inverseTensor3x3[r]?.[c] ?? 0);
      diffM[r][c] = d;
      sqSum += d * d;
      if (Math.abs(d) > maxAbs) maxAbs = Math.abs(d);
    }
  }

  let fsmDiff: StateSnapshotDiff['fsmDiff'] = undefined;
  if (base.fsmSnapshot && target.fsmSnapshot) {
    const deltaTimeSec = target.fsmSnapshot.timeSec - base.fsmSnapshot.timeSec;
    const deltaActiveNodes = target.fsmSnapshot.activeCount - base.fsmSnapshot.activeCount;
    const envelopeChanged =
      target.fsmSnapshot.envelopeDecision !== base.fsmSnapshot.envelopeDecision;
    const blockedChanged =
      target.fsmSnapshot.blockedNodeIds.join(',') !== base.fsmSnapshot.blockedNodeIds.join(',');
    fsmDiff = {
      deltaTimeSec,
      deltaActiveNodes,
      envelopeChanged,
      blockedChanged,
      summary: `Δt=${deltaTimeSec >= 0 ? '+' : ''}${deltaTimeSec.toFixed(1)}s · Δnós=${deltaActiveNodes >= 0 ? '+' : ''}${deltaActiveNodes} · Envelope ${base.fsmSnapshot.envelopeDecision}→${target.fsmSnapshot.envelopeDecision}`,
    };
  }

  return {
    deltaDet: target.metrics.metricDet - base.metrics.metricDet,
    deltaCond: target.metrics.conditionNumber - base.metrics.conditionNumber,
    deltaSpectralRadius: target.metrics.spectralRadius - base.metrics.spectralRadius,
    deltaVerletDriftPct: target.metrics.verletDriftPct - base.metrics.verletDriftPct,
    deltaPPercent: target.metrics.pPercent - base.metrics.pPercent,
    deltaHomotopyT: target.params.homotopyT - base.params.homotopyT,
    deltaNonlinearity: target.params.nonlinearity - base.params.nonlinearity,
    deltaHyperplaneDist: target.metrics.hyperplaneSignedDist - base.metrics.hyperplaneSignedDist,
    tensorDiffMatrix: diffM,
    tensorFrobeniusDiff: Math.sqrt(sqSum),
    tensorMaxAbsDiff: maxAbs,
    fsmDiff,
  };
}
