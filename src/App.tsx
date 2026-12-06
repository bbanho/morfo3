import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CameraTelemetry } from './components/ActSequenceStrip';
import { AnalyticalTabId } from './components/AnalyticalCharts';
import { ConfigBridgePage, ThemeMode } from './components/ConfigBridgePage';
import { MenuTabId } from './components/ControlDeck';
import { ExamplesPage } from './components/ExamplesPage';
import {
  FsmHierarchicalStage,
  FsmLayerKey,
} from './components/FsmHierarchicalStage';
import {
  AlgebraElementKey,
  GeoGebraAlgebraStage,
} from './components/GeoGebraAlgebraStage';
import {
  GeometricStageHandle,
  LiveStageSnapshot,
} from './components/GeometricStage';
import {
  ScrollMetricsSpotlight,
  SpotlightTargetKey,
} from './components/ScrollMetricsSpotlight';
import { StateHistory } from './components/StateHistory';
import {
  buildSpotlightMetrics,
  CameraPresetKey,
  computeCausalBlockingGraph,
  MetricSpotlightId,
  simulateLatentVirtualParticle,
  SpotlightMetricItem,
  validateAgainstPublishedBenchmarks,
} from './math/causalValidation';
import {
  applyDidacticExample,
  DidacticExampleId,
  layersForManifoldPair,
  MetricLayerSuggestion,
} from './math/didacticExamples';
import {
  DEFAULT_ENVELOPE_INPUT,
  EnvelopeInput,
  FSM_SCENARIOS,
  FsmScenarioId,
  resolveFsmAtTime,
} from './math/fsmEngine';
import { simulateConservativeHamiltonian } from './math/hamiltonian';
import {
  analyzeTensorAtOrigin,
  computeCanoeKinematics,
} from './math/manifoldHomotopy';
import {
  getNotebookSegmentedCells,
  triggerNotebookDownload,
} from './math/notebookExport';
import {
  DEFAULT_OPEN_ALGEBRA_MODEL,
  evaluateOpenAlgebraModel,
  OpenAlgebraModel,
} from './math/openAlgebra';
import { computeSparseLogAlgebra } from './math/sparseLogAlgebra';
import {
  buildNexusGovernanceSnapshot,
  computeEigenvalueDistribution,
  nexusGoalsToBranchSignals,
} from './math/spectralAnalysis';
import {
  createStateSnapshot,
  loadStateHistoryFromStorage,
  saveStateHistoryToStorage,
  StateSnapshot,
} from './math/stateHistory';
import {
  AESTHETIC_PALETTES,
  DEFAULT_AESTHETIC_CONFIG,
  DEFAULT_CURIOSITIES,
  DEFAULT_MANIFOLD_PARAMS,
  DEFAULT_NEXUS_CONTEXT,
  DEFAULT_STORYBOARD_ACTS,
  resolveStoryboardAtTime,
} from './math/storyboard';
import {
  evaluateSimulationIntegrity,
  simulateThreeBodySystem,
} from './math/threeBody';
import {
  AestheticDirectorConfig,
  AppPageId,
  BackgroundHypothesis,
  CuriosityTip,
  ElementVisibilityMode,
  GeneratedManimResult,
  ManifoldParams,
  NexusContextState,
  StoryboardAct,
} from './math/types';
import {
  buildSessionExportPackage,
  DEFAULT_USER_EMAIL,
  remixVisualCombo,
  resetVisualCombo,
  triggerSessionPackageDownload,
} from './math/visualCombos';
import {
  AnchoredSceneState,
  nexusSignalsToSparseSamples,
  serializeSceneToXml,
} from './math/xmlSchema';

function readSystemPrefersDark(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function readDesktopViewport(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return true;
  return window.matchMedia('(min-width: 768px)').matches;
}

const DEFAULT_FSM_VISIBILITY: Record<FsmLayerKey, ElementVisibilityMode> = {
  edges: 'exibir',
  tokens: 'exibir',
  roles: 'exibir',
  blockers: 'destacar',
};

const DEFAULT_ALGEBRA_VISIBILITY: Record<AlgebraElementKey, ElementVisibilityMode> = {
  eulerCromer: 'destacar',
  verlet: 'exibir',
  explicitEuler: 'exibir',
  vectorField: 'exibir',
  virtualProbe: 'exibir',
};

export default function App() {
  const [activePage, setActivePage] = useState<AppPageId>('fsm');
  const [themeMode, setThemeMode] = useState<ThemeMode>('escuro');
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(readSystemPrefersDark);

  // Core FSM & Envelope state
  const [fsmScenarioId, setFsmScenarioId] = useState<FsmScenarioId>('nominal_w0_w1');
  const [envelopeInput, setEnvelopeInput] = useState<EnvelopeInput>(DEFAULT_ENVELOPE_INPUT);
  const [injectedFaults, setInjectedFaults] = useState<string[]>([]);
  const [fsmVisibility, setFsmVisibility] =
    useState<Record<FsmLayerKey, ElementVisibilityMode>>(DEFAULT_FSM_VISIBILITY);

  // Open Algebra GeoGebra-style state
  const [algebraModel, setAlgebraModel] = useState<OpenAlgebraModel>(DEFAULT_OPEN_ALGEBRA_MODEL);
  const [algebraVisibility, setAlgebraVisibility] = useState<
    Record<AlgebraElementKey, ElementVisibilityMode>
  >(DEFAULT_ALGEBRA_VISIBILITY);

  // Manifold & 3D Examples state (isolated in Exemplos tab)
  const [params, setParams] = useState<ManifoldParams>(DEFAULT_MANIFOLD_PARAMS);
  const [aesthetic, setAesthetic] = useState<AestheticDirectorConfig>({
    ...DEFAULT_AESTHETIC_CONFIG,
    preset: 'manim',
    tone: 'contemplativo',
  });
  const [acts, setActs] = useState<StoryboardAct[]>(DEFAULT_STORYBOARD_ACTS);
  const [nexusContext, setNexusContext] = useState<NexusContextState>(DEFAULT_NEXUS_CONTEXT);
  const [focusedSignalId, setFocusedSignalId] = useState<string | null>(null);
  const [curiosities, setCuriosities] = useState<CuriosityTip[]>(DEFAULT_CURIOSITIES);
  const [customCuriosity, setCustomCuriosity] = useState<CuriosityTip | null>(null);
  const [curiosityVisible, setCuriosityVisible] = useState<boolean>(false);
  const [activeExampleId, setActiveExampleId] = useState<DidacticExampleId | null>(
    'three_body_motion',
  );

  // Unlimited reversible timeline (t >= 0, never clamped to 26s)
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [playbackTimeSec, setPlaybackTimeSec] = useState<number>(3.2);
  const [wavePhaseState, setWavePhaseState] = useState<number>(3.2);
  const [playbackSpeed, setPlaybackSpeed] = useState<number>(1);
  const [isRecording, setIsRecording] = useState<boolean>(false);
  const [renderVersion, setRenderVersion] = useState<number>(0);

  // Preferences, Explorer sync & Background Agents
  const [userEmail, setUserEmail] = useState<string>(DEFAULT_USER_EMAIL);
  const [remixSeed, setRemixSeed] = useState<number>(1);
  const [activeMetricId, setActiveMetricId] = useState<MetricSpotlightId | null>(null);
  const [activeSpotlightKey, setActiveSpotlightKey] = useState<SpotlightTargetKey | null>(null);
  const [cameraCommand, setCameraCommand] = useState<{
    preset: CameraPresetKey;
    nonce: number;
  } | null>(null);
  const [activeAnalyticalTab, setActiveAnalyticalTab] = useState<AnalyticalTabId>('visao_geral');
  const [menuOpen, setMenuOpen] = useState<boolean>(false);
  const [menuTab, setMenuTab] = useState<MenuTabId>('experimentos');
  const [stateHistory, setStateHistory] = useState<StateSnapshot[]>(() =>
    loadStateHistoryFromStorage(),
  );
  const [historyExpanded, setHistoryExpanded] = useState<boolean>(false);
  const [mouseControlsEnabled, setMouseControlsEnabled] = useState<boolean>(false);
  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(readDesktopViewport);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isScrolledPastStage, setIsScrolledPastStage] = useState<boolean>(false);
  const [pipDismissed, setPipDismissed] = useState<boolean>(false);
  const [lastExplorerSyncAt, setLastExplorerSyncAt] = useState<string | null>(null);

  // Background Hypothesis Agents
  const [bgAgentEnabled, setBgAgentEnabled] = useState<boolean>(true);
  const [bgAgentLoading, setBgAgentLoading] = useState<boolean>(false);
  const [bgHypotheses, setBgHypotheses] = useState<BackgroundHypothesis[]>([]);
  const [hypBannerDismissed, setHypBannerDismissed] = useState<boolean>(false);
  const [cameraTelemetry, setCameraTelemetry] = useState<CameraTelemetry>({
    yawDeg: -39,
    pitchDeg: 28,
    zoom: 1.0,
    panX: 0,
    panY: 0,
  });

  useEffect(() => {
    saveStateHistoryToStorage(stateHistory);
  }, [stateHistory]);

  const stageRef = useRef<GeometricStageHandle | null>(null);
  const stageAnchorRef = useRef<HTMLDivElement | null>(null);
  const playbackTimeRef = useRef<number>(3.2);
  const wavePhaseRef = useRef<number>(3.2);
  const playbackSpeedRef = useRef<number>(playbackSpeed);
  playbackSpeedRef.current = playbackSpeed;
  const paramsRef = useRef<ManifoldParams>(params);
  paramsRef.current = params;
  const actsRef = useRef<StoryboardAct[]>(acts);
  actsRef.current = acts;
  const toneRef = useRef(aesthetic.tone);
  toneRef.current = aesthetic.tone;
  const bgAbortRef = useRef<AbortController | null>(null);

  const palette = AESTHETIC_PALETTES[aesthetic.preset];
  const isDark = palette.isDark;

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  // OS color-scheme listener
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    setSystemPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const resolvedDark =
      themeMode === 'escuro' || (themeMode === 'sistema' && systemPrefersDark);
    setAesthetic((prev) => ({
      ...prev,
      preset: resolvedDark ? 'manim' : 'editorial',
      tone: resolvedDark ? 'contemplativo' : 'didatico',
    }));
  }, [themeMode, systemPrefersDark]);

  // Responsive viewport detection for 3D mouse controls
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(min-width: 768px)');
    const update = (matches: boolean) => {
      setIsDesktopViewport(matches);
      if (!matches) setMouseControlsEnabled(false);
    };
    update(mq.matches);
    const onChange = (e: MediaQueryListEvent) => update(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Fullscreen ESC sync
  useEffect(() => {
    const onKeyEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isFullscreen) {
        setIsFullscreen(false);
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => {});
        }
      }
    };
    window.addEventListener('keydown', onKeyEsc);
    return () => window.removeEventListener('keydown', onKeyEsc);
  }, [isFullscreen]);

  // Dock 3D stage to PiP when scrolled down on Exemplos page
  useEffect(() => {
    if (activePage !== 'exemplos') {
      setIsScrolledPastStage(false);
      return;
    }
    const el = stageAnchorRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const pastDown = !entry.isIntersecting && entry.boundingClientRect.bottom < 72;
        setIsScrolledPastStage(pastDown);
        if (!pastDown) setPipDismissed(false);
      },
      { threshold: 0.15 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [activePage]);

  // Derived FSM & Open Algebra simulations
  const fsmSnapshot = useMemo(
    () => resolveFsmAtTime(fsmScenarioId, playbackTimeSec, envelopeInput, injectedFaults),
    [fsmScenarioId, playbackTimeSec, envelopeInput, injectedFaults],
  );

  const algebraEvaluation = useMemo(
    () => evaluateOpenAlgebraModel(algebraModel),
    [algebraModel],
  );

  // Derived Manifold, Tensor, Sparse, Hamiltonian, 3-Body & Causal Graph
  const playbackFrame = useMemo(
    () => resolveStoryboardAtTime(acts, playbackTimeSec, aesthetic.tone),
    [acts, playbackTimeSec, aesthetic.tone],
  );

  const effectiveParams = useMemo<ManifoldParams>(() => {
    if (!isPlaying || activePage !== 'exemplos') return params;
    return {
      ...params,
      homotopyT: playbackFrame.interpolatedHomotopyT,
    };
  }, [isPlaying, activePage, params, playbackFrame.interpolatedHomotopyT]);

  const tensorAnalysis = useMemo(
    () => analyzeTensorAtOrigin(effectiveParams, wavePhaseState),
    [effectiveParams, wavePhaseState],
  );

  const canoeKinematics = useMemo(
    () => computeCanoeKinematics(effectiveParams, wavePhaseState),
    [effectiveParams, wavePhaseState],
  );

  const sparseResult = useMemo(
    () => computeSparseLogAlgebra(effectiveParams, tensorAnalysis),
    [effectiveParams, tensorAnalysis],
  );

  const hamiltonianResult = useMemo(
    () => simulateConservativeHamiltonian(effectiveParams, tensorAnalysis, 140, wavePhaseState),
    [effectiveParams, tensorAnalysis, wavePhaseState],
  );

  const threeBodyResult = useMemo(
    () => simulateThreeBodySystem(effectiveParams),
    [effectiveParams],
  );

  const integrity = useMemo(
    () =>
      evaluateSimulationIntegrity(
        effectiveParams,
        hamiltonianResult,
        tensorAnalysis,
        threeBodyResult,
      ),
    [effectiveParams, hamiltonianResult, tensorAnalysis, threeBodyResult],
  );

  // Auto-pause explicitly on blocker in FSM or broken integrity in Exemplos
  useEffect(() => {
    if (activePage === 'fsm' && fsmSnapshot.blockedNodeIds.length > 0 && isPlaying) {
      setIsPlaying(false);
    } else if (activePage === 'exemplos' && integrity.broken && isPlaying) {
      setIsPlaying(false);
    }
  }, [activePage, fsmSnapshot.blockedNodeIds.length, integrity.broken, isPlaying]);

  const spectrum = useMemo(
    () =>
      computeEigenvalueDistribution(
        effectiveParams,
        tensorAnalysis,
        sparseResult,
        integrity,
      ),
    [effectiveParams, tensorAnalysis, sparseResult, integrity],
  );

  const nexusGoals = useMemo(
    () => buildNexusGovernanceSnapshot(integrity),
    [integrity],
  );

  const causalGraph = useMemo(
    () =>
      computeCausalBlockingGraph(
        effectiveParams,
        tensorAnalysis,
        sparseResult,
        hamiltonianResult,
        spectrum,
        threeBodyResult,
        integrity,
      ),
    [
      effectiveParams,
      tensorAnalysis,
      sparseResult,
      hamiltonianResult,
      spectrum,
      threeBodyResult,
      integrity,
    ],
  );

  const virtualParticle = useMemo(
    () =>
      simulateLatentVirtualParticle(
        effectiveParams,
        tensorAnalysis,
        hamiltonianResult,
        causalGraph,
        integrity,
        wavePhaseState,
      ),
    [
      effectiveParams,
      tensorAnalysis,
      hamiltonianResult,
      causalGraph,
      integrity,
      wavePhaseState,
    ],
  );

  const benchmarks = useMemo(
    () =>
      validateAgainstPublishedBenchmarks(
        effectiveParams,
        tensorAnalysis,
        sparseResult,
        hamiltonianResult,
        spectrum,
        threeBodyResult,
      ),
    [
      effectiveParams,
      tensorAnalysis,
      sparseResult,
      hamiltonianResult,
      spectrum,
      threeBodyResult,
    ],
  );

  const spotlightMetrics = useMemo(
    () =>
      buildSpotlightMetrics(
        effectiveParams,
        tensorAnalysis,
        sparseResult,
        hamiltonianResult,
        spectrum,
        causalGraph,
        virtualParticle,
        benchmarks,
        integrity,
      ),
    [
      effectiveParams,
      tensorAnalysis,
      sparseResult,
      hamiltonianResult,
      spectrum,
      causalGraph,
      virtualParticle,
      benchmarks,
      integrity,
    ],
  );

  const notebookCells = useMemo(
    () =>
      getNotebookSegmentedCells({
        userEmail,
        params: effectiveParams,
        tensor: tensorAnalysis,
        sparse: sparseResult,
        hamiltonian: hamiltonianResult,
        spectrum,
        threeBody: threeBodyResult,
        integrity,
        causalGraph,
        virtualParticle,
        benchmarks,
      }),
    [
      userEmail,
      effectiveParams,
      tensorAnalysis,
      sparseResult,
      hamiltonianResult,
      spectrum,
      threeBodyResult,
      integrity,
      causalGraph,
      virtualParticle,
      benchmarks,
    ],
  );

  const activeMetricBanner = useMemo(() => {
    if (!activeMetricId) return null;
    const found = spotlightMetrics.find((m) => m.id === activeMetricId);
    if (!found) return null;
    return { label: `${found.title} (${found.valueText})`, intuition: found.intuitionNote };
  }, [activeMetricId, spotlightMetrics]);

  const currentSnapshot = useMemo(
    () =>
      createStateSnapshot({
        label: 'Estado Atual',
        preset: aesthetic.preset,
        params: effectiveParams,
        tensor: tensorAnalysis,
        sparse: sparseResult,
        hamiltonian: hamiltonianResult,
        spectrum,
        integrity,
        fsmSnapshot: {
          scenarioId: fsmSnapshot.scenarioId,
          timeSec: fsmSnapshot.timeSec,
          stepIndex: fsmSnapshot.stepIndex,
          activeCount: fsmSnapshot.activeCount,
          blockedNodeIds: fsmSnapshot.blockedNodeIds,
          envelopeDecision: fsmSnapshot.envelope.decision,
          lockedReason: fsmSnapshot.lockedReason,
        },
      }),
    [
      aesthetic.preset,
      effectiveParams,
      tensorAnalysis,
      sparseResult,
      hamiltonianResult,
      spectrum,
      integrity,
      fsmSnapshot,
    ],
  );

  const liveSnapshotRef = useRef<LiveStageSnapshot>({
    params: effectiveParams,
    tensor: tensorAnalysis,
    sparse: sparseResult,
    hamiltonian: hamiltonianResult,
    threeBody: threeBodyResult,
    integrity,
    virtualParticle,
    canoe: canoeKinematics,
    nexus: nexusContext,
    focusedSignalId,
    wavePhase: wavePhaseState,
    playbackTimeSec,
    activeActId: playbackFrame.act.id,
    actProgress: playbackFrame.easedProgress,
  });

  useEffect(() => {
    liveSnapshotRef.current = {
      params: effectiveParams,
      tensor: tensorAnalysis,
      sparse: sparseResult,
      hamiltonian: hamiltonianResult,
      threeBody: threeBodyResult,
      integrity,
      virtualParticle,
      canoe: canoeKinematics,
      nexus: nexusContext,
      focusedSignalId,
      wavePhase: wavePhaseState,
      playbackTimeSec,
      activeActId: playbackFrame.act.id,
      actProgress: playbackFrame.easedProgress,
    };
    setRenderVersion((v) => v + 1);
  }, [
    effectiveParams,
    tensorAnalysis,
    sparseResult,
    hamiltonianResult,
    threeBodyResult,
    integrity,
    virtualParticle,
    canoeKinematics,
    nexusContext,
    focusedSignalId,
    wavePhaseState,
    playbackTimeSec,
    playbackFrame,
  ]);

  // Frame tick callback when 3D canvas is active on Exemplos page
  const handleStageFrameTick = useCallback(
    (dt: number) => {
      if (liveSnapshotRef.current.integrity.broken) return;
      const stepDt = dt * playbackSpeedRef.current;
      playbackTimeRef.current = Math.max(0, playbackTimeRef.current + stepDt);
      wavePhaseRef.current = playbackTimeRef.current * paramsRef.current.wavePhaseSpeed;

      const frame = resolveStoryboardAtTime(
        actsRef.current,
        playbackTimeRef.current,
        toneRef.current,
      );
      const liveParams: ManifoldParams = {
        ...paramsRef.current,
        homotopyT: frame.interpolatedHomotopyT,
      };
      const liveTensor = analyzeTensorAtOrigin(liveParams, wavePhaseRef.current);
      const liveCanoe = computeCanoeKinematics(liveParams, wavePhaseRef.current);
      const liveVirtual = simulateLatentVirtualParticle(
        liveParams,
        liveTensor,
        liveSnapshotRef.current.hamiltonian,
        causalGraph,
        liveSnapshotRef.current.integrity,
        wavePhaseRef.current,
      );

      liveSnapshotRef.current = {
        ...liveSnapshotRef.current,
        params: liveParams,
        tensor: liveTensor,
        virtualParticle: liveVirtual,
        canoe: liveCanoe,
        wavePhase: wavePhaseRef.current,
        playbackTimeSec: playbackTimeRef.current,
        activeActId: frame.act.id,
        actProgress: frame.easedProgress,
      };
    },
    [causalGraph],
  );

  // Unified unlimited-time clock (runs on FSM / Algebra without 26s wrapping, and syncs React state smoothly)
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = 125;
    const timer = window.setInterval(() => {
      if (activePage !== 'exemplos') {
        const dt = (intervalMs / 1000) * playbackSpeedRef.current;
        playbackTimeRef.current = Math.max(0, playbackTimeRef.current + dt);
        wavePhaseRef.current = playbackTimeRef.current * paramsRef.current.wavePhaseSpeed;
      }
      setPlaybackTimeSec(playbackTimeRef.current);
      setWavePhaseState(wavePhaseRef.current);
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [isPlaying, activePage]);

  const activeActIndex = useMemo(() => {
    const idx = acts.findIndex((a) => a.id === playbackFrame.act.id);
    return idx >= 0 ? idx : 0;
  }, [acts, playbackFrame.act.id]);

  const activeCuriosity = useMemo<CuriosityTip | null>(() => {
    if (!curiosityVisible) return null;
    if (customCuriosity) return customCuriosity;
    return curiosities[activeActIndex % curiosities.length] ?? null;
  }, [curiosityVisible, customCuriosity, curiosities, activeActIndex]);

  // Unlimited reversible time seek (clamped only at t >= 0, never capped at 26s)
  const seekTimelineTo = useCallback(
    (nextTimeSec: number) => {
      const clamped = Math.max(0, nextTimeSec);
      const frame = resolveStoryboardAtTime(acts, clamped, aesthetic.tone);
      const nextPhase = clamped * paramsRef.current.wavePhaseSpeed;
      playbackTimeRef.current = clamped;
      wavePhaseRef.current = nextPhase;
      setPlaybackTimeSec(clamped);
      setWavePhaseState(nextPhase);
      if (activePage === 'exemplos') {
        setParams((prev) => ({ ...prev, homotopyT: frame.interpolatedHomotopyT }));
      }
    },
    [acts, aesthetic.tone, activePage],
  );

  const handleStepTime = useCallback(
    (deltaSec: number) => {
      seekTimelineTo(playbackTimeRef.current + deltaSec);
    },
    [seekTimelineTo],
  );

  const handleJumpToTimeZero = useCallback(() => {
    setIsPlaying(false);
    seekTimelineTo(0);
  }, [seekTimelineTo]);

  const jumpToAct = useCallback(
    (actIndex: number) => {
      const target = acts[actIndex];
      if (!target) return;
      let startSec = 0;
      for (let i = 0; i < actIndex; i++) {
        if (acts[i].enabled) startSec += Math.max(1, acts[i].durationSec);
      }
      const nextTime = startSec + 0.15;
      const nextPhase = nextTime * paramsRef.current.wavePhaseSpeed;
      playbackTimeRef.current = nextTime;
      wavePhaseRef.current = nextPhase;
      setPlaybackTimeSec(nextTime);
      setWavePhaseState(nextPhase);
      setCustomCuriosity(null);
      setParams((prev) => ({ ...prev, homotopyT: target.targetHomotopyT }));
    },
    [acts],
  );

  const stepAct = useCallback(
    (delta: number) => {
      if (activePage !== 'exemplos') {
        handleStepTime(delta * 0.8);
        return;
      }
      const next = (activeActIndex + delta + acts.length) % acts.length;
      jumpToAct(next);
    },
    [activePage, activeActIndex, acts.length, jumpToAct, handleStepTime],
  );

  const handleTogglePlay = useCallback(() => {
    if (activePage === 'exemplos' && integrity.broken) {
      setIsPlaying(false);
      return;
    }
    setIsPlaying((prev) => {
      if (!prev && activePage === 'fsm' && fsmSnapshot.blockedNodeIds.length > 0) {
        // Rewind to t=0 before replaying if currently parked on a blocker
        seekTimelineTo(0);
      }
      return !prev;
    });
  }, [activePage, integrity.broken, fsmSnapshot.blockedNodeIds.length, seekTimelineTo]);

  const handleSelectFsmScenario = useCallback(
    (id: FsmScenarioId) => {
      const preset = FSM_SCENARIOS.find((s) => s.id === id);
      setFsmScenarioId(id);
      if (preset) {
        setEnvelopeInput({ ...preset.defaultEnvelope });
      }
      setInjectedFaults([]);
      if (id === 'undefined_state_block') {
        setIsPlaying(false);
        seekTimelineTo(4.2);
      } else if (id === 'envelope_deny_force') {
        setIsPlaying(false);
        seekTimelineTo(6.4);
      } else {
        seekTimelineTo(3.2);
      }
    },
    [seekTimelineTo],
  );

  const handleToggleFault = useCallback((nodeId: string) => {
    setInjectedFaults((prev) =>
      prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId],
    );
  }, []);

  const handleReset = useCallback(() => {
    setIsPlaying(true);
    seekTimelineTo(0);
    setParams(DEFAULT_MANIFOLD_PARAMS);
    setActs(DEFAULT_STORYBOARD_ACTS);
    setNexusContext(DEFAULT_NEXUS_CONTEXT);
    setFocusedSignalId(null);
    setCuriosities(DEFAULT_CURIOSITIES);
    setCustomCuriosity(null);
    setCuriosityVisible(false);
    setActiveExampleId('three_body_motion');
    setActiveMetricId(null);
    setInjectedFaults([]);
  }, [seekTimelineTo]);

  const handleResampleThreeBody = useCallback(() => {
    setParams((prev) => ({
      ...prev,
      pairId: 'three_body_chaotic',
      pFactorPercent: Math.max(prev.pFactorPercent, 100),
      threeBody: {
        ...prev.threeBody,
        initMode: 'indefinido',
        initialPositions: undefined,
        initialVelocities: undefined,
        uncertaintySigma: Math.min(prev.threeBody.uncertaintySigma, 0.45),
        seed: prev.threeBody.seed + 1,
      },
    }));
    setIsPlaying(true);
  }, []);

  const handleRestoreStability = useCallback(() => {
    setParams((prev) => ({
      ...prev,
      pFactorPercent: 100,
      hamiltonianStep: Math.min(prev.hamiltonianStep, 0.045),
      threeBody:
        prev.pairId === 'three_body_chaotic'
          ? {
              ...prev.threeBody,
              initMode:
                prev.threeBody.initMode === 'colisao_critica'
                  ? 'indefinido'
                  : prev.threeBody.initMode,
              initialPositions: undefined,
              initialVelocities: undefined,
              uncertaintySigma: Math.min(prev.threeBody.uncertaintySigma, 0.34),
              softening: Math.max(prev.threeBody.softening, 0.14),
              seed: prev.threeBody.seed + 1,
            }
          : prev.threeBody,
    }));
    setIsPlaying(true);
  }, []);

  const handleApplyScene = useCallback((scene: AnchoredSceneState) => {
    setIsPlaying(false);
    setParams(scene.params);
    setAesthetic(scene.aesthetic);
    setActs(scene.acts);
    if (scene.nexus) {
      setNexusContext(scene.nexus);
    }
    setActiveExampleId(null);
    setCustomCuriosity(null);
  }, []);

  const handleApplyAiResult = useCallback((result: GeneratedManimResult) => {
    setActs(result.acts);
    if (result.curiosities && result.curiosities.length > 0) {
      setCuriosities(result.curiosities);
      setCustomCuriosity(null);
      setCuriosityVisible(true);
    }
  }, []);

  const handleShowCuriosity = useCallback((tip: CuriosityTip) => {
    setCustomCuriosity(tip);
    setCuriosityVisible(true);
  }, []);

  const handleRemixVisualCombo = useCallback(() => {
    const res = remixVisualCombo(aesthetic, remixSeed);
    setAesthetic(res.aesthetic);
    setRemixSeed((s) => s + 1);
  }, [aesthetic, remixSeed]);

  const handleResetVisualCombo = useCallback(() => {
    setIsPlaying(true);
    const res = resetVisualCombo();
    setAesthetic(res.aesthetic);
    setParams(DEFAULT_MANIFOLD_PARAMS);
    setActiveExampleId('three_body_motion');
    setActiveMetricId(null);
    setCuriosityVisible(false);
  }, []);

  const handleSelectExample = useCallback(
    (id: DidacticExampleId) => {
      const applied = applyDidacticExample(paramsRef.current, aesthetic, id);
      setParams(applied.params);
      setAesthetic(applied.aesthetic);
      setActiveExampleId(id);
      setCustomCuriosity(null);
      setCuriosityVisible(false);
      setIsPlaying(id !== 'three_body_rupture');
      setActiveMetricId(applied.example.recommendedMetricId ?? null);
    },
    [aesthetic],
  );

  const handleToggleSuggestion = useCallback((sug: MetricLayerSuggestion) => {
    setAesthetic((prev) => {
      const allActive = sug.layerKeys.every((k) => prev.layers[k]);
      const nextLayers = { ...prev.layers };
      for (const k of sug.layerKeys) {
        nextLayers[k] = !allActive;
      }
      return { ...prev, layers: nextLayers };
    });
    if (sug.spotlightId) {
      setActiveMetricId((prevId) => (prevId === sug.spotlightId ? null : sug.spotlightId!));
    }
  }, []);

  const handleSwitchToFullNexus = useCallback(() => {
    setActiveExampleId(null);
    setParams((prev) => ({
      ...prev,
      pairId: 'nexus_state_field',
      pFactorPercent: Math.max(prev.pFactorPercent, 100),
    }));
    setAesthetic((prev) => ({
      ...prev,
      layers: layersForManifoldPair(prev.layers, 'nexus_state_field'),
    }));
    setIsPlaying(true);
  }, []);

  const handleCycleThemeMode = useCallback(() => {
    setThemeMode((prev) =>
      prev === 'escuro' ? 'claro' : prev === 'claro' ? 'sistema' : 'escuro',
    );
  }, []);

  const handleActivateMetric = useCallback((metric: SpotlightMetricItem) => {
    setActiveMetricId(metric.id);
    setCameraCommand((prev) => ({
      preset: metric.cameraPreset,
      nonce: (prev?.nonce ?? 0) + 1,
    }));
    setAesthetic((prev) => ({
      ...prev,
      layers: {
        ...prev.layers,
        ...metric.layerPatch,
      },
    }));
    setActiveAnalyticalTab(metric.analyticalTab);
  }, []);

  const handleSelectSpotlight = useCallback(
    (key: SpotlightTargetKey, targetPage: AppPageId) => {
      setActiveSpotlightKey(key);
      setActivePage(targetPage);
      if (key === 'fsm_blockers') {
        setFsmVisibility((prev) => ({ ...prev, blockers: 'destacar' }));
      } else if (key === 'fsm_envelope') {
        setFsmVisibility((prev) => ({ ...prev, edges: 'destacar' }));
      } else if (key === 'algebra_euler_cromer') {
        setAlgebraVisibility((prev) => ({ ...prev, eulerCromer: 'destacar' }));
      } else if (key === 'algebra_verlet') {
        setAlgebraVisibility((prev) => ({ ...prev, verlet: 'destacar' }));
      } else if (key === 'virtual_probe') {
        setFsmVisibility((prev) => ({ ...prev, tokens: 'destacar' }));
      } else if (key === 'tensor_spectral') {
        setActiveAnalyticalTab('espectro');
      }
    },
    [],
  );

  const handleDownloadNotebook = useCallback(() => {
    triggerNotebookDownload({
      userEmail,
      params: effectiveParams,
      tensor: tensorAnalysis,
      sparse: sparseResult,
      hamiltonian: hamiltonianResult,
      spectrum,
      threeBody: threeBodyResult,
      integrity,
      causalGraph,
      virtualParticle,
      benchmarks,
    });
  }, [
    userEmail,
    effectiveParams,
    tensorAnalysis,
    sparseResult,
    hamiltonianResult,
    spectrum,
    threeBodyResult,
    integrity,
    causalGraph,
    virtualParticle,
    benchmarks,
  ]);

  const handleDownloadUserPackage = useCallback(() => {
    const anchoredXml = serializeSceneToXml({
      params: effectiveParams,
      aesthetic,
      acts,
      nexus: nexusContext,
    });
    const payload = buildSessionExportPackage({
      userEmail,
      params: effectiveParams,
      aesthetic,
      acts,
      nexusContext,
      integrity,
      spectrum,
      threeBody: threeBodyResult,
      nexusGoals,
      anchoredXml,
    });
    triggerSessionPackageDownload(payload);
  }, [
    effectiveParams,
    aesthetic,
    acts,
    nexusContext,
    userEmail,
    integrity,
    spectrum,
    threeBodyResult,
    nexusGoals,
  ]);

  const handleSaveSnapshot = useCallback(
    (label?: string) => {
      const snap = createStateSnapshot({
        label,
        preset: aesthetic.preset,
        params: effectiveParams,
        tensor: tensorAnalysis,
        sparse: sparseResult,
        hamiltonian: hamiltonianResult,
        spectrum,
        integrity,
        fsmSnapshot: {
          scenarioId: fsmSnapshot.scenarioId,
          timeSec: fsmSnapshot.timeSec,
          stepIndex: fsmSnapshot.stepIndex,
          activeCount: fsmSnapshot.activeCount,
          blockedNodeIds: fsmSnapshot.blockedNodeIds,
          envelopeDecision: fsmSnapshot.envelope.decision,
          lockedReason: fsmSnapshot.lockedReason,
        },
        existingCount: stateHistory.length,
      });
      setStateHistory((prev) => [snap, ...prev].slice(0, 30));
      setHistoryExpanded(true);
    },
    [
      aesthetic.preset,
      effectiveParams,
      tensorAnalysis,
      sparseResult,
      hamiltonianResult,
      spectrum,
      integrity,
      fsmSnapshot,
      stateHistory.length,
    ],
  );

  const handleRestoreSnapshot = useCallback(
    (snap: StateSnapshot) => {
      setIsPlaying(false);
      setParams(snap.params);
      setAesthetic((prev) => ({
        ...prev,
        preset: snap.preset,
      }));
      if (snap.fsmSnapshot) {
        const sId = snap.fsmSnapshot.scenarioId as FsmScenarioId;
        if (FSM_SCENARIOS.some((s) => s.id === sId)) {
          setFsmScenarioId(sId);
        }
        seekTimelineTo(snap.fsmSnapshot.timeSec);
      }
    },
    [seekTimelineTo],
  );

  const handleDeleteSnapshot = useCallback((id: string) => {
    setStateHistory((prev) => prev.filter((s) => s.id !== id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setStateHistory([]);
  }, []);

  const handleSyncGoalsToNexus = useCallback(() => {
    setIsPlaying(false);
    const goalSignals = nexusGoalsToBranchSignals(nexusGoals);
    setNexusContext((prev) => ({
      ...prev,
      contextTitle: 'NEXUS · Governança M1–M6 & Ondas W0–W3',
      activeStateLabel: 'M1–M3 contrato · M4–M6 gate',
      enrichedIntent:
        'Projeção direta das metas operacionais M1–M6 e envelope ALLOW/PREVIEW/DENY sobre a variedade 3D.',
      signals: goalSignals,
    }));
    setParams((prev) => ({
      ...prev,
      pairId: 'nexus_state_field',
      customSparseSamples: nexusSignalsToSparseSamples(goalSignals),
    }));
    setFocusedSignalId(goalSignals[5]?.id ?? null);
  }, [nexusGoals]);

  // Background Hypothesis Agents fetch (manual or triggered quietly on blockers / drift)
  const fetchBackgroundHypotheses = useCallback(async () => {
    bgAbortRef.current?.abort();
    const controller = new AbortController();
    bgAbortRef.current = controller;
    setBgAgentLoading(true);
    try {
      const res = await fetch('/api/ai/hypotheses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          activePage,
          fsmSummary: {
            scenarioId: fsmSnapshot.scenarioId,
            timeSec: fsmSnapshot.timeSec,
            envelope: fsmSnapshot.envelope.decision,
            blockedNodes: fsmSnapshot.blockedNodeIds,
            lockedReason: fsmSnapshot.lockedReason,
          },
          algebraSummary: {
            title: algebraModel.title,
            eulerCromerDriftPct: algebraEvaluation.eulerCromerDriftPct,
            verletDriftPct: algebraEvaluation.verletDriftPct,
            explicitEulerDriftPct: algebraEvaluation.explicitEulerDriftPct,
            dt: algebraModel.dt,
            lambda: algebraModel.lambda,
          },
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as { hypotheses?: BackgroundHypothesis[] };
      if (!controller.signal.aborted && Array.isArray(data.hypotheses) && data.hypotheses.length > 0) {
        setBgHypotheses(data.hypotheses.slice(0, 3));
        setHypBannerDismissed(false);
      }
    } catch {
      // Silent background agent fallback: never blocks UI if key absent or aborted
    } finally {
      if (!controller.signal.aborted) {
        setBgAgentLoading(false);
      }
    }
  }, [
    activePage,
    fsmSnapshot.scenarioId,
    fsmSnapshot.timeSec,
    fsmSnapshot.envelope.decision,
    fsmSnapshot.blockedNodeIds,
    fsmSnapshot.lockedReason,
    algebraModel.title,
    algebraModel.dt,
    algebraModel.lambda,
    algebraEvaluation.eulerCromerDriftPct,
    algebraEvaluation.verletDriftPct,
    algebraEvaluation.explicitEulerDriftPct,
  ]);

  // Quietly trigger background hypotheses when FSM encounters a blocker or Algebra drift > 2.5%
  const hasTriggerCondition =
    fsmSnapshot.blockedNodeIds.length > 0 || algebraEvaluation.eulerCromerDriftPct > 2.5;
  useEffect(() => {
    if (!bgAgentEnabled || !hasTriggerCondition) return;
    const timer = window.setTimeout(() => {
      void fetchBackgroundHypotheses();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [bgAgentEnabled, hasTriggerCondition, fetchBackgroundHypotheses]);

  useEffect(() => {
    return () => bgAbortRef.current?.abort();
  }, []);

  const handleApplyHypothesis = useCallback(
    (hyp: BackgroundHypothesis) => {
      if (hyp.fsmScenarioId) {
        handleSelectFsmScenario(hyp.fsmScenarioId);
      }
      if (hyp.algebraPatch) {
        setAlgebraModel((prev) => ({
          ...prev,
          ...hyp.algebraPatch,
        }));
      }
      if (hyp.paramsPatch) {
        setParams((prev) => ({ ...prev, ...hyp.paramsPatch }));
      }
      setActivePage(hyp.targetPage);
      setHypBannerDismissed(true);
    },
    [handleSelectFsmScenario],
  );

  // Live BroadcastChannel bridge with NEXUS Explorer
  const broadcastExplorerSync = useCallback(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('nexus-homotopy-bridge');
    channel.postMessage({
      type: 'homotopy:slice-update',
      pairId: effectiveParams.pairId,
      homotopyT: effectiveParams.homotopyT,
      originU: effectiveParams.originU,
      originV: effectiveParams.originV,
      focusedSignalId,
      activeStateLabel: nexusContext.activeStateLabel,
      signalCount: nexusContext.signals.length,
    });
    channel.postMessage({
      type: 'nexus:fsm-state',
      scenarioId: fsmSnapshot.scenarioId,
      explorerSyncPayload: fsmSnapshot.explorerSyncPayload,
      blockedNodeIds: fsmSnapshot.blockedNodeIds,
      envelope: fsmSnapshot.envelope.decision,
    });
    channel.close();
    setLastExplorerSyncAt(new Date().toLocaleTimeString('pt-BR'));
  }, [
    effectiveParams.pairId,
    effectiveParams.homotopyT,
    effectiveParams.originU,
    effectiveParams.originV,
    focusedSignalId,
    nexusContext.activeStateLabel,
    nexusContext.signals.length,
    fsmSnapshot.scenarioId,
    fsmSnapshot.explorerSyncPayload,
    fsmSnapshot.blockedNodeIds,
    fsmSnapshot.envelope.decision,
  ]);

  useEffect(() => {
    const channel =
      typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('nexus-homotopy-bridge') : null;

    const applyIncoming = (payload: unknown) => {
      if (!payload || typeof payload !== 'object') return;
      const msg = payload as {
        type?: string;
        signalId?: string;
        originU?: number;
        originV?: number;
        nexus?: Partial<NexusContextState>;
        scenarioId?: FsmScenarioId;
      };
      if (msg.type === 'nexus:focus-node') {
        if (typeof msg.signalId === 'string') setFocusedSignalId(msg.signalId);
        if (typeof msg.originU === 'number' && typeof msg.originV === 'number') {
          setParams((prev) => ({
            ...prev,
            originU: Math.max(-1.1, Math.min(1.1, msg.originU!)),
            originV: Math.max(-1.1, Math.min(1.1, msg.originV!)),
          }));
        }
      } else if (msg.type === 'nexus:sync-context' && msg.nexus) {
        setNexusContext((prev) => {
          const nextSignals = Array.isArray(msg.nexus?.signals) ? msg.nexus.signals : prev.signals;
          const next: NexusContextState = {
            ...prev,
            ...msg.nexus,
            signals: nextSignals,
          };
          setParams((p) => ({
            ...p,
            customSparseSamples: nexusSignalsToSparseSamples(nextSignals),
          }));
          return next;
        });
      } else if (msg.type === 'nexus:select-scenario' && msg.scenarioId) {
        handleSelectFsmScenario(msg.scenarioId);
      }
    };

    if (channel) {
      channel.onmessage = (ev) => applyIncoming(ev.data);
    }
    const onWindowMessage = (ev: MessageEvent) => applyIncoming(ev.data);
    window.addEventListener('message', onWindowMessage);

    return () => {
      channel?.close();
      window.removeEventListener('message', onWindowMessage);
    };
  }, [handleSelectFsmScenario]);

  useEffect(() => {
    broadcastExplorerSync();
  }, [broadcastExplorerSync]);

  // Global keyboard shortcuts (Space play/pause, Home -> t=0, Left/Right step when Shift not held)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'Home') {
        e.preventDefault();
        handleJumpToTimeZero();
      } else if (e.code === 'ArrowRight' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        stepAct(1);
      } else if (e.code === 'ArrowLeft' && !e.shiftKey && !e.ctrlKey && !e.altKey) {
        stepAct(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleJumpToTimeZero, stepAct]);

  const handleParamsUpdate = useCallback(
    (next: ManifoldParams) => {
      if (next.pairId !== params.pairId) {
        setAesthetic((prev) => ({
          ...prev,
          layers: layersForManifoldPair(prev.layers, next.pairId),
        }));
        setActiveExampleId(next.pairId === 'three_body_chaotic' ? 'three_body_motion' : null);
      } else if (Math.abs(next.homotopyT - effectiveParams.homotopyT) > 1e-6) {
        setIsPlaying(false);
      }
      setParams(next);
    },
    [params.pairId, effectiveParams.homotopyT],
  );

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const pageBg = isDark ? 'bg-[#090D16] text-slate-100' : 'bg-[#ECE8DE] text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';

  const navItems: ReadonlyArray<{ id: AppPageId; glyph: string; label: string }> = [
    { id: 'fsm', glyph: '◈', label: 'Simulador FSM' },
    { id: 'algebra', glyph: '∑', label: 'Álgebra' },
    { id: 'exemplos', glyph: '◇', label: 'Exemplos' },
    { id: 'config', glyph: '⇄', label: 'Config & Dados' },
  ];

  const sliderMax = Math.max(30, Math.ceil(playbackTimeSec + 10));
  const isPip = activePage === 'exemplos' && isScrolledPastStage && !pipDismissed && !isFullscreen;

  return (
    <div
      className={`min-h-screen flex flex-col transition-colors duration-200 ${pageBg}`}
      data-playing={isPlaying ? 'true' : 'false'}
      data-broken={integrity.broken || fsmSnapshot.blockedNodeIds.length > 0 ? 'true' : 'false'}
      data-active-page={activePage}
      data-preset={aesthetic.preset}
    >
      {/* Clean 3-Zone Top Bar */}
      <header
        className={`flex items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 py-3 border-b ${borderCol} ${
          isDark ? 'bg-[#0B0F17]' : 'bg-[#FAF8F2]'
        }`}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <span
            aria-hidden="true"
            className={`text-base ${isDark ? 'text-sky-400' : 'text-blue-900'}`}
          >
            ◈
          </span>
          <span className="font-display text-base sm:text-lg font-semibold tracking-tight whitespace-nowrap shrink-0">
            NEXUS · Simulador
          </span>
        </div>

        <nav
          aria-label="Navegação principal"
          className="flex items-center gap-1 sm:gap-2 overflow-x-auto"
        >
          {navItems.map((item) => {
            const active = activePage === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`nav-tab-${item.id}`}
                onClick={() => setActivePage(item.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? isDark
                      ? 'bg-slate-800 text-sky-300 ring-1 ring-sky-400/50'
                      : 'bg-white text-stone-950 ring-1 ring-stone-400 shadow-xs'
                    : isDark
                      ? 'text-slate-300 hover:bg-slate-900'
                      : 'text-stone-800 hover:bg-stone-200/70'
                }`}
              >
                <span aria-hidden="true">{item.glyph}</span>
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            data-testid="theme-mode-toggle"
            onClick={handleCycleThemeMode}
            title={`Tema: ${themeMode}. Clique para alternar Escuro / Claro / Sistema.`}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDark
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                : 'border-stone-300 bg-[#F3EFE4] text-stone-950 hover:bg-stone-200/80'
            }`}
          >
            <span aria-hidden="true">{isDark ? '◐' : '◯'}</span>
            <span>
              {themeMode === 'escuro' ? 'Escuro' : themeMode === 'claro' ? 'Claro' : 'Sistema'}
            </span>
          </button>

          <button
            type="button"
            data-testid="header-play-toggle"
            onClick={handleTogglePlay}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              isDark
                ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                : 'bg-stone-950 text-white hover:bg-stone-800'
            }`}
          >
            <span aria-hidden="true">{isPlaying ? '⏸' : '▸'}</span>
            <span>{isPlaying ? 'Pausar' : 'Executar'}</span>
          </button>
        </div>
      </header>

      {/* Quiet Background Hypothesis Suggestion Strip (non-intrusive) */}
      {bgAgentEnabled && !hypBannerDismissed && bgHypotheses.length > 0 && activePage !== 'config' && (
        <div
          data-testid="bg-hypothesis-strip"
          className={`flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-1.5 border-b text-xs ${borderCol} ${
            isDark ? 'bg-slate-900/75 text-slate-200' : 'bg-[#F4EFE4] text-stone-900'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <span aria-hidden="true">◇</span>
            <span className="font-semibold truncate">{bgHypotheses[0].title}</span>
            <span className={`truncate hidden sm:inline ${mutedCol}`}>
              — {bgHypotheses[0].rationale}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleApplyHypothesis(bgHypotheses[0])}
              className={`px-2.5 py-0.5 text-[11px] font-semibold rounded cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-blue-800 text-white hover:bg-blue-900'
              }`}
            >
              ▸ Aplicar Hipótese
            </button>
            <button
              type="button"
              onClick={() => setHypBannerDismissed(true)}
              className={`text-[11px] underline underline-offset-2 cursor-pointer ${mutedCol}`}
            >
              Ocultar
            </button>
          </div>
        </div>
      )}

      {/* Unlimited Reversible Timeline Strip (FSM, Algebra & Exemplos) */}
      {activePage !== 'config' && (
        <div
          data-testid="reversible-timeline-bar"
          className={`flex flex-wrap items-center justify-between gap-3 px-4 sm:px-6 py-2 border-b ${borderCol} ${
            isDark ? 'bg-slate-900/55' : 'bg-[#FAF8F2]'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              data-testid="jump-t0-btn"
              onClick={handleJumpToTimeZero}
              title="Voltar ao t = 0.0s (atalho Home)"
              className={`px-2 py-1 text-[11px] font-mono-tabular font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'border-slate-700 text-sky-300 hover:bg-slate-800'
                  : 'border-stone-300 bg-[#F3EFE4] text-blue-900 hover:bg-stone-200/80'
              }`}
            >
              ↺ t=0
            </button>
            <button
              type="button"
              aria-label="Voltar 1 segundo"
              data-testid="step-back-1s-btn"
              onClick={() => handleStepTime(-1)}
              className={`px-2 py-1 text-[11px] font-mono-tabular font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
              }`}
            >
              −1s
            </button>
            <button
              type="button"
              aria-label="Passo anterior"
              onClick={() => stepAct(-1)}
              className={`px-2 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
              }`}
            >
              ‹
            </button>
            <button
              type="button"
              aria-label={isPlaying ? 'Pausar linha do tempo' : 'Executar linha do tempo'}
              onClick={handleTogglePlay}
              className={`px-2.5 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                isDark
                  ? 'border-slate-700 text-slate-100 hover:bg-slate-800'
                  : 'border-stone-300 bg-[#F3EFE4] text-stone-950 hover:bg-stone-200/80'
              }`}
            >
              {isPlaying ? '⏸' : '▸'}
            </button>
            <button
              type="button"
              aria-label="Próximo passo"
              onClick={() => stepAct(1)}
              className={`px-2 py-1 text-xs rounded-md border transition-colors cursor-pointer ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
              }`}
            >
              ›
            </button>
            <button
              type="button"
              aria-label="Avançar 1 segundo"
              data-testid="step-forward-1s-btn"
              onClick={() => handleStepTime(1)}
              className={`px-2 py-1 text-[11px] font-mono-tabular font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
              }`}
            >
              +1s
            </button>
          </div>

          <div className="flex-1 min-w-[200px] flex items-center gap-3">
            <label htmlFor="timeline-scrubber" className="sr-only">
              Linha do tempo ilimitada e reversível
            </label>
            <input
              id="timeline-scrubber"
              type="range"
              min={0}
              max={sliderMax}
              step={0.1}
              value={playbackTimeSec}
              onChange={(e) => seekTimelineTo(parseFloat(e.target.value))}
              className={`precision-slider flex-1 cursor-pointer ${
                isDark ? 'bg-slate-800 text-amber-400' : 'bg-stone-300 text-amber-800'
              }`}
            />
            <span
              data-testid="timeline-readout"
              className={`font-mono-tabular text-xs whitespace-nowrap ${
                isDark ? 'text-slate-200' : 'text-stone-900'
              }`}
            >
              t = {playbackTimeSec.toFixed(1)}s · passo {fsmSnapshot.stepIndex}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Velocidade da simulação"
              value={playbackSpeed}
              onChange={(e) => setPlaybackSpeed(parseFloat(e.target.value))}
              className={`rounded-md border px-2 py-1 text-xs font-mono-tabular outline-none ${
                isDark
                  ? 'bg-slate-950 border-slate-700 text-slate-200'
                  : 'bg-white border-stone-300 text-stone-950'
              }`}
            >
              <option value={0.5}>0.5×</option>
              <option value={1}>1.0×</option>
              <option value={2}>2.0×</option>
            </select>

            {activePage === 'exemplos' && (
              <>
                <button
                  type="button"
                  onClick={() => stageRef.current?.exportPng()}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                    isDark
                      ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                      : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
                  }`}
                >
                  PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const started = stageRef.current?.toggleVideoRecording() ?? false;
                    setIsRecording(started);
                  }}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                    isRecording
                      ? 'border-rose-500 bg-rose-500/20 text-rose-400'
                      : isDark
                        ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
                  }`}
                >
                  {isRecording ? '● Gravando' : 'WebM'}
                </button>
              </>
            )}

            <button
              type="button"
              data-testid="toggle-history-btn"
              onClick={() => setHistoryExpanded((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                historyExpanded
                  ? isDark
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-blue-800 bg-blue-50 text-blue-950'
                  : isDark
                    ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
              }`}
            >
              <span aria-hidden="true">↺</span>
              <span>Histórico ({stateHistory.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Workspace + Right-Hand StateHistory Diff Rail */}
      <div className="flex-1 flex flex-col xl:flex-row min-w-0">
        <main className="flex-1 flex flex-col min-w-0">
          {activePage === 'fsm' && (
            <div className="p-4 sm:p-6">
              <FsmHierarchicalStage
                scenarioId={fsmScenarioId}
                onSelectScenario={handleSelectFsmScenario}
                envelopeInput={envelopeInput}
                onChangeEnvelopeInput={setEnvelopeInput}
                injectedFaults={injectedFaults}
                onToggleFault={handleToggleFault}
                onClearFaults={() => setInjectedFaults([])}
                fsmSnapshot={fsmSnapshot}
                causalGraph={causalGraph}
                virtualParticle={virtualParticle}
                onJumpToTimeZero={handleJumpToTimeZero}
                onFocusMetric={(metricId) => {
                  setActiveMetricId(metricId);
                }}
                layerVisibility={fsmVisibility}
                onChangeLayerVisibility={(key, mode) =>
                  setFsmVisibility((prev) => ({ ...prev, [key]: mode }))
                }
                isDark={isDark}
              />
            </div>
          )}

          {activePage === 'algebra' && (
            <div className="p-4 sm:p-6">
              <GeoGebraAlgebraStage
                model={algebraModel}
                onChangeModel={setAlgebraModel}
                evaluation={algebraEvaluation}
                playbackTimeSec={playbackTimeSec}
                benchmarks={benchmarks}
                notebookCells={notebookCells}
                onDownloadNotebook={handleDownloadNotebook}
                visibility={algebraVisibility}
                onChangeVisibility={(key, mode) =>
                  setAlgebraVisibility((prev) => ({ ...prev, [key]: mode }))
                }
                isDark={isDark}
              />
            </div>
          )}

          {activePage === 'exemplos' && (
            <ExamplesPage
              stageRef={stageRef}
              stageAnchorRef={stageAnchorRef}
              liveSnapshotRef={liveSnapshotRef}
              menuOpen={menuOpen}
              onToggleMenuOpen={() => setMenuOpen((v) => !v)}
              menuTab={menuTab}
              onChangeMenuTab={setMenuTab}
              activeExampleId={activeExampleId}
              onSelectExample={handleSelectExample}
              onToggleSuggestion={handleToggleSuggestion}
              onSwitchToFullNexus={handleSwitchToFullNexus}
              params={effectiveParams}
              onChangeParams={handleParamsUpdate}
              aesthetic={aesthetic}
              onChangeAesthetic={setAesthetic}
              acts={acts}
              onChangeActs={setActs}
              nexusContext={nexusContext}
              onChangeNexusContext={(next) => {
                setNexusContext(next);
                setParams((prev) => ({
                  ...prev,
                  customSparseSamples: nexusSignalsToSparseSamples(next.signals),
                }));
              }}
              onRemixVisualCombo={handleRemixVisualCombo}
              onResetVisualCombo={handleResetVisualCombo}
              userEmail={userEmail}
              onChangeUserEmail={setUserEmail}
              onDownloadUserPackage={handleDownloadUserPackage}
              onDownloadNotebook={handleDownloadNotebook}
              focusedSignalId={focusedSignalId}
              onFocusSignalId={setFocusedSignalId}
              activeActIndex={activeActIndex}
              activeAct={playbackFrame.act}
              actProgress={playbackFrame.easedProgress}
              actLocalProgress={playbackFrame.actLocalProgress}
              playbackTimeSec={playbackTimeSec}
              onJumpToAct={jumpToAct}
              onStepTime={handleStepTime}
              onResetDefaults={handleReset}
              onApplyScene={handleApplyScene}
              onApplyAiResult={handleApplyAiResult}
              onShowCuriosity={handleShowCuriosity}
              isPlaying={isPlaying}
              onFrameTick={handleStageFrameTick}
              onRecordingStateChange={setIsRecording}
              renderVersion={renderVersion}
              activeCuriosity={activeCuriosity}
              onDismissCuriosity={() => setCuriosityVisible(false)}
              onResampleThreeBody={handleResampleThreeBody}
              onRestoreStability={handleRestoreStability}
              cameraCommand={cameraCommand}
              activeMetricBanner={activeMetricBanner}
              cameraTelemetry={cameraTelemetry}
              onCameraChange={setCameraTelemetry}
              mouseControlsEnabled={mouseControlsEnabled}
              onToggleMouseControls={setMouseControlsEnabled}
              isDesktopViewport={isDesktopViewport}
              isFullscreen={isFullscreen}
              onToggleFullscreen={() => setIsFullscreen((v) => !v)}
              isPip={isPip}
              onExitPip={() => setPipDismissed(true)}
              onReturnToTop={() =>
                stageAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
              }
              onTogglePlay={handleTogglePlay}
              tensor={tensorAnalysis}
              sparse={sparseResult}
              hamiltonian={hamiltonianResult}
              threeBody={threeBodyResult}
              integrity={integrity}
              spectrum={spectrum}
              nexusGoals={nexusGoals}
              causalGraph={causalGraph}
              virtualParticle={virtualParticle}
              benchmarks={benchmarks}
              spotlightMetrics={spotlightMetrics}
              activeMetricId={activeMetricId}
              onActivateMetric={handleActivateMetric}
              notebookCells={notebookCells}
              activeAnalyticalTab={activeAnalyticalTab}
              onChangeAnalyticalTab={setActiveAnalyticalTab}
              onSyncGoalsToNexus={handleSyncGoalsToNexus}
              isDark={isDark}
            />
          )}

          {activePage === 'config' && (
            <ConfigBridgePage
              fsmSnapshot={fsmSnapshot}
              lastExplorerSyncAt={lastExplorerSyncAt}
              onBroadcastExplorerSync={broadcastExplorerSync}
              bgAgentEnabled={bgAgentEnabled}
              onToggleBgAgent={setBgAgentEnabled}
              bgAgentLoading={bgAgentLoading}
              bgHypotheses={bgHypotheses}
              onRefreshHypotheses={() => void fetchBackgroundHypotheses()}
              onApplyHypothesis={handleApplyHypothesis}
              themeMode={themeMode}
              onChangeThemeMode={setThemeMode}
              userEmail={userEmail}
              onChangeUserEmail={setUserEmail}
              onDownloadUserPackage={handleDownloadUserPackage}
              onDownloadNotebook={handleDownloadNotebook}
              params={effectiveParams}
              aesthetic={aesthetic}
              acts={acts}
              nexusContext={nexusContext}
              onChangeNexusContext={(next) => {
                setNexusContext(next);
                setParams((prev) => ({
                  ...prev,
                  customSparseSamples: nexusSignalsToSparseSamples(next.signals),
                }));
              }}
              focusedSignalId={focusedSignalId}
              onFocusSignalId={setFocusedSignalId}
              onApplyScene={handleApplyScene}
              onApplyAiResult={handleApplyAiResult}
              onShowCuriosity={handleShowCuriosity}
              isDark={isDark}
            />
          )}
        </main>

        {activePage !== 'config' && (
          <StateHistory
            snapshots={stateHistory}
            currentSnapshot={currentSnapshot}
            expanded={historyExpanded}
            onToggleExpanded={() => setHistoryExpanded((v) => !v)}
            onSaveSnapshot={handleSaveSnapshot}
            onRestoreSnapshot={handleRestoreSnapshot}
            onDeleteSnapshot={handleDeleteSnapshot}
            onClearHistory={handleClearHistory}
            isDark={isDark}
          />
        )}
      </div>

      <ScrollMetricsSpotlight
        activePage={activePage}
        fsmSnapshot={fsmSnapshot}
        algebraEvaluation={algebraEvaluation}
        spectrum={spectrum}
        virtualParticle={virtualParticle}
        activeSpotlightKey={activeSpotlightKey}
        onSelectSpotlight={handleSelectSpotlight}
        isDark={isDark}
      />
    </div>
  );
}
