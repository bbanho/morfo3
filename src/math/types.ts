export type ManifoldPairId =
  | 'nexus_state_field'
  | 'three_body_chaotic'
  | 'gaussian_hyperbolic'
  | 'torus_paraboloid'
  | 'wave_saddle'
  | 'transverse_wave_canoe';

export type AestheticPresetId = 'manim' | 'editorial' | 'blueprint' | 'realistic';

export type DrawStyleId = 'vector' | 'chalk' | 'calligraphic';

export type DirectorToneId = 'contemplativo' | 'didatico' | 'rigoroso';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type NexusBranchStatus = 'ativo' | 'ramificando' | 'latente' | 'critico';
export type NexusNodeKind = 'signal' | 'attribute' | 'state';

export interface NexusSignalBranch {
  id: string;
  label: string;
  kind: NexusNodeKind;
  parentId?: string;
  azimuthDeg: number;
  weight: number;
  radius: number;
  status: NexusBranchStatus;
  attributeNote: string;
}

export interface NexusContextState {
  contextTitle: string;
  contextSummary: string;
  userRawInput: string;
  enrichedIntent: string;
  activeStateLabel: string;
  signals: NexusSignalBranch[];
}

export type PipelineStageId =
  | 'input'
  | 'enrich_input'
  | 'to_xml'
  | 'enrich_xml'
  | 'generate_script'
  | 'enrich_script';

export type ThreeBodyInitMode = 'indefinido' | 'figura8' | 'lagrange' | 'colisao_critica';

export interface ThreeBodyConfig {
  initMode: ThreeBodyInitMode;
  /** Literally undefined when initial positions/velocities are left indeterminate */
  initialPositions?: [Vec3, Vec3, Vec3];
  initialVelocities?: [Vec3, Vec3, Vec3];
  masses: [number, number, number];
  uncertaintySigma: number; // 0.05..1.5
  softening: number; // 0.02..0.35
  seed: number;
}

export interface ThreeBodyBodySnapshot {
  id: 1 | 2 | 3;
  label: string;
  mass: number;
  pos: Vec3;
  vel: Vec3;
  trail: Vec3[];
  color: string;
}

export interface ThreeBodyEnergyPoint {
  step: number;
  energy: number;
  minR: number;
  pPercent: number;
}

export interface ThreeBodyResult {
  initMode: ThreeBodyInitMode;
  isInitialUndefined: boolean;
  initialVectorSummary: string;
  bodies: [ThreeBodyBodySnapshot, ThreeBodyBodySnapshot, ThreeBodyBodySnapshot];
  minPairDistance: number;
  lyapunovExponent: number;
  energyDriftRel: number;
  pPercent: number;
  broken: boolean;
  breakReason: string | null;
  breakStep: number | null;
  breakPoint: Vec3 | null;
  energySeries: ThreeBodyEnergyPoint[];
}

export interface SimulationIntegrityStatus {
  pPercent: number;
  thresholdPercent: number;
  broken: boolean;
  breakReason: string | null;
  breakPoint: Vec3 | null;
  source: 'three_body' | 'hamiltonian' | 'parametro_p';
}

export interface ManifoldParams {
  pairId: ManifoldPairId;
  homotopyT: number; // 0..1
  nonlinearity: number; // -1.2..1.2
  curvatureM0: number; // 0.3..1.8
  curvatureM1: number; // 0.3..1.8
  originU: number; // -1.2..1.2
  originV: number; // -1.2..1.2
  hyperplaneAngle: number; // 0..360 deg
  hyperplaneTilt: number; // 10..85 deg
  hyperplaneOffset: number; // -1.2..1.2
  seriesOrder: number; // 1..6
  corpusDim: number; // 64..16384
  sparsity: number; // 0.75..0.99
  hamiltonianCoupling: number; // 0.2..2.0
  hamiltonianQuartic: number; // 0.0..0.6
  hamiltonianBarrier: number; // 0.0..0.8
  hamiltonianStep: number; // 0.005..0.16
  simulationDurationSec?: number; // 3.0..30.0 total integration time
  /** Confidence / survival probability ceiling p (0..100%). If effective p < 5%, simulation MUST break. */
  pFactorPercent: number;
  threeBody: ThreeBodyConfig;
  // Transverse Wave & Wooden Cylinder Canoe parameters (graphic example mode)
  waveAmplitude: number; // 0.1..0.85
  waveFrequencyX: number; // 1.0..4.0
  waveFrequencyY: number; // 0.4..2.5
  wavePhaseSpeed: number; // 0.2..3.0
  canoeLength: number; // 0.5..1.4
  canoeRadius: number; // 0.08..0.24
  customSparseSamples?: number[];
}

export interface CanoeKinematics {
  bow: Vec3;
  center: Vec3;
  stern: Vec3;
  pitchAngleDeg: number;
  rollAngleDeg: number;
  buoyancyLift: number;
  waveHeightAtOrigin: number;
}

export interface LayerVisibility {
  showM0: boolean;
  showM1: boolean;
  showHomotopy: boolean;
  showTangentPlane: boolean;
  showHyperplane: boolean;
  showSparseFibers: boolean;
  showHamiltonianOrbit: boolean;
  showCanoe: boolean;
  showNexusBranches: boolean;
  showThreeBodies: boolean;
  showVirtualParticle: boolean;
  showPaperMap: boolean;
}

export interface AestheticDirectorConfig {
  preset: AestheticPresetId;
  realism: number; // 0..1 (0 = pure wireframe, 1 = shaded Phong surface)
  drawStyle: DrawStyleId;
  strokeWidth: number; // 0.7..2.4
  meshDensity: number; // 10..26
  tone: DirectorToneId;
  showGrid: boolean;
  showLabels: boolean;
  layers: LayerVisibility;
}

export type ActId =
  | 'homotopy'
  | 'inverse_tensor'
  | 'product_to_sum'
  | 'hyperplane_sparse'
  | 'hamiltonian';

export interface StoryboardAct {
  id: ActId;
  index: number;
  title: string;
  subtitle: string;
  caption: string;
  durationSec: number;
  enabled: boolean;
  targetHomotopyT: number;
}

export interface TensorAnalysisResult {
  originPoint: Vec3;
  m0AtOrigin: Vec3;
  m1AtOrigin: Vec3;
  tangentU: Vec3;
  tangentV: Vec3;
  normalM: Vec3;
  metricG: [[number, number], [number, number]];
  metricDet: number;
  inverseMetricG: [[number, number], [number, number]];
  jacobian3x3: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  inverseTensor3x3: [
    [number, number, number],
    [number, number, number],
    [number, number, number],
  ];
  conditionNumber: number;
  hyperplaneNormal: Vec3;
  hyperplaneSignedDist: number;
  hyperplaneProjPoint: Vec3;
  transversalityCos: number;
}

export interface SeriesOrderPoint {
  order: number;
  logApprox: number;
  logError: number;
  relProductError: number;
}

export interface SparseEntry {
  row: number;
  col: number;
  value: number;
  logPullback: number;
}

export interface ProductFactorVisual {
  index: number;
  delta: number;
  multiplicativeScale: number;
  additiveLogTerm: number;
}

export interface SparseCorpusResult {
  dimension: number;
  sparsity: number;
  nnz: number;
  exactLogSum: number;
  exactProduct: number;
  seriesApproxLog: number;
  seriesApproxProduct: number;
  truncationError: number;
  convergenceRadius: number;
  spectralNorm: number;
  denseFlops: number;
  sparseFlops: number;
  speedupFactor: number;
  denseBytes: number;
  sparseBytes: number;
  ordersCurve: SeriesOrderPoint[];
  spyEntries: SparseEntry[];
  productFactors: ProductFactorVisual[];
}

export interface PhasePoint {
  step: number;
  q1: number;
  q2: number;
  p1: number;
  p2: number;
  energy: number;
  eulerQ1: number;
  eulerP1: number;
  eulerEnergy: number;
}

export interface HamiltonianResult {
  initialEnergy: number;
  maxVerletRelDrift: number;
  maxEulerRelDrift: number;
  isClosedConservative: boolean;
  trajectory: PhasePoint[];
  manifoldLoop3D: Vec3[];
}

export interface CuriosityTip {
  id: string;
  title: string;
  body: string;
  variableTag: string;
}

export interface GeneratedManimResult {
  summary: string;
  acts: StoryboardAct[];
  pythonScript: string;
  curiosities: CuriosityTip[];
}

export type AppPageId = 'fsm' | 'algebra' | 'exemplos' | 'config';

export type ElementVisibilityMode = 'ocultar' | 'exibir' | 'destacar';

export interface BackgroundHypothesis {
  id: string;
  title: string;
  rationale: string;
  targetPage: 'fsm' | 'algebra';
  paramsPatch?: Partial<ManifoldParams>;
  algebraPatch?: {
    qDotExpr?: string;
    pDotExpr?: string;
    hamiltonianExpr?: string;
    k?: number;
    lambda?: number;
    dt?: number;
  };
  fsmScenarioId?: 'nominal_w0_w1' | 'resilience_401_403_429' | 'undefined_state_block' | 'envelope_deny_force';
}

