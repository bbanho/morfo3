import { MutableRefObject, RefObject, useState } from 'react';
import {
  CausalGraphResult,
  MetricSpotlightId,
  PublishedBenchmarkItem,
  SpotlightMetricItem,
  VirtualParticleResult,
} from '../math/causalValidation';
import { DIDACTIC_EXAMPLES, DidacticExampleId, MetricLayerSuggestion } from '../math/didacticExamples';
import { NotebookSegmentCell } from '../math/notebookExport';
import { SpectralDistributionResult, NexusSyncGoal } from '../math/spectralAnalysis';
import {
  AestheticDirectorConfig,
  CuriosityTip,
  GeneratedManimResult,
  HamiltonianResult,
  ManifoldParams,
  NexusContextState,
  SimulationIntegrityStatus,
  SparseCorpusResult,
  StoryboardAct,
  TensorAnalysisResult,
  ThreeBodyResult,
} from '../math/types';
import { AnchoredSceneState } from '../math/xmlSchema';
import { ActSequenceStrip, CameraTelemetry } from './ActSequenceStrip';
import { AlgebraicMorphBar } from './AlgebraicMorphBar';
import { AnalyticalCharts, AnalyticalTabId } from './AnalyticalCharts';
import { ControlDeck, MenuTabId } from './ControlDeck';
import {
  GeometricStage,
  GeometricStageHandle,
  LiveStageSnapshot,
} from './GeometricStage';
import { ProductToSumVisual } from './ProductToSumVisual';

interface ExamplesPageProps {
  stageRef: RefObject<GeometricStageHandle | null>;
  stageAnchorRef: RefObject<HTMLDivElement | null>;
  liveSnapshotRef: MutableRefObject<LiveStageSnapshot>;
  menuOpen: boolean;
  onToggleMenuOpen: () => void;
  menuTab: MenuTabId;
  onChangeMenuTab: (tab: MenuTabId) => void;
  activeExampleId: DidacticExampleId | null;
  onSelectExample: (id: DidacticExampleId) => void;
  onToggleSuggestion: (sug: MetricLayerSuggestion) => void;
  onSwitchToFullNexus: () => void;
  params: ManifoldParams;
  onChangeParams: (next: ManifoldParams) => void;
  aesthetic: AestheticDirectorConfig;
  onChangeAesthetic: (next: AestheticDirectorConfig) => void;
  acts: StoryboardAct[];
  onChangeActs: (next: StoryboardAct[]) => void;
  nexusContext: NexusContextState;
  onChangeNexusContext: (next: NexusContextState) => void;
  onRemixVisualCombo: () => void;
  onResetVisualCombo: () => void;
  userEmail: string;
  onChangeUserEmail: (email: string) => void;
  onDownloadUserPackage: () => void;
  onDownloadNotebook: () => void;
  focusedSignalId: string | null;
  onFocusSignalId: (id: string | null) => void;
  activeActIndex: number;
  activeAct: StoryboardAct;
  actProgress: number;
  actLocalProgress: number;
  playbackTimeSec: number;
  onJumpToAct: (index: number) => void;
  onStepTime: (deltaSec: number) => void;
  onResetDefaults: () => void;
  onApplyScene: (scene: AnchoredSceneState) => void;
  onApplyAiResult: (result: GeneratedManimResult) => void;
  onShowCuriosity: (tip: CuriosityTip) => void;
  isPlaying: boolean;
  onFrameTick: (dt: number) => void;
  onRecordingStateChange: (recording: boolean) => void;
  renderVersion: number;
  activeCuriosity: CuriosityTip | null;
  onDismissCuriosity: () => void;
  onResampleThreeBody: () => void;
  onRestoreStability: () => void;
  cameraCommand: { preset: 'nexus' | 'iso' | 'topo' | 'perfil_dh'; nonce: number } | null;
  activeMetricBanner: { label: string; intuition: string } | null;
  cameraTelemetry: CameraTelemetry;
  onCameraChange: (cam: CameraTelemetry) => void;
  mouseControlsEnabled: boolean;
  onToggleMouseControls: (enabled: boolean) => void;
  isDesktopViewport: boolean;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  isPip: boolean;
  onExitPip: () => void;
  onReturnToTop: () => void;
  onTogglePlay: () => void;
  tensor: TensorAnalysisResult;
  sparse: SparseCorpusResult;
  hamiltonian: HamiltonianResult;
  threeBody: ThreeBodyResult;
  integrity: SimulationIntegrityStatus;
  spectrum: SpectralDistributionResult;
  nexusGoals: NexusSyncGoal[];
  causalGraph: CausalGraphResult;
  virtualParticle: VirtualParticleResult;
  benchmarks: PublishedBenchmarkItem[];
  spotlightMetrics: SpotlightMetricItem[];
  activeMetricId: MetricSpotlightId | null;
  onActivateMetric: (metric: SpotlightMetricItem) => void;
  notebookCells: NotebookSegmentCell[];
  activeAnalyticalTab: AnalyticalTabId;
  onChangeAnalyticalTab: (tab: AnalyticalTabId) => void;
  onSyncGoalsToNexus: () => void;
  isDark: boolean;
}

export function ExamplesPage(props: ExamplesPageProps) {
  const {
    stageRef,
    stageAnchorRef,
    liveSnapshotRef,
    menuOpen,
    onToggleMenuOpen,
    menuTab,
    onChangeMenuTab,
    activeExampleId,
    onSelectExample,
    onToggleSuggestion,
    onSwitchToFullNexus,
    params,
    onChangeParams,
    aesthetic,
    onChangeAesthetic,
    acts,
    onChangeActs,
    nexusContext,
    onChangeNexusContext,
    onRemixVisualCombo,
    onResetVisualCombo,
    userEmail,
    onChangeUserEmail,
    onDownloadUserPackage,
    onDownloadNotebook,
    focusedSignalId,
    onFocusSignalId,
    activeActIndex,
    activeAct,
    actProgress,
    actLocalProgress,
    playbackTimeSec,
    onJumpToAct,
    onStepTime,
    onResetDefaults,
    onApplyScene,
    onApplyAiResult,
    onShowCuriosity,
    isPlaying,
    onFrameTick,
    onRecordingStateChange,
    renderVersion,
    activeCuriosity,
    onDismissCuriosity,
    onResampleThreeBody,
    onRestoreStability,
    cameraCommand,
    activeMetricBanner,
    cameraTelemetry,
    onCameraChange,
    mouseControlsEnabled,
    onToggleMouseControls,
    isDesktopViewport,
    isFullscreen,
    onToggleFullscreen,
    isPip,
    onExitPip,
    onReturnToTop,
    onTogglePlay,
    tensor,
    sparse,
    hamiltonian,
    threeBody,
    integrity,
    spectrum,
    nexusGoals,
    causalGraph,
    virtualParticle,
    benchmarks,
    spotlightMetrics,
    activeMetricId,
    onActivateMetric,
    notebookCells,
    activeAnalyticalTab,
    onChangeAnalyticalTab,
    onSyncGoalsToNexus,
    isDark,
  } = props;

  const [showIntermediateSteps, setShowIntermediateSteps] = useState(false);

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';

  return (
    <div data-testid="examples-page" className="flex-1 flex flex-col lg:flex-row min-w-0">
      <ControlDeck
        isOpen={menuOpen}
        onToggleOpen={onToggleMenuOpen}
        activeTab={menuTab}
        onChangeTab={onChangeMenuTab}
        activeExampleId={activeExampleId}
        onSelectExample={onSelectExample}
        onToggleSuggestion={onToggleSuggestion}
        onSwitchToFullNexus={onSwitchToFullNexus}
        params={params}
        onChangeParams={onChangeParams}
        aesthetic={aesthetic}
        onChangeAesthetic={onChangeAesthetic}
        acts={acts}
        onChangeActs={onChangeActs}
        nexusContext={nexusContext}
        onChangeNexusContext={onChangeNexusContext}
        onRemixVisualCombo={onRemixVisualCombo}
        onResetVisualCombo={onResetVisualCombo}
        userEmail={userEmail}
        onChangeUserEmail={onChangeUserEmail}
        onDownloadUserPackage={onDownloadUserPackage}
        onDownloadNotebook={onDownloadNotebook}
        focusedSignalId={focusedSignalId}
        onFocusSignalId={onFocusSignalId}
        activeActIndex={activeActIndex}
        onJumpToAct={onJumpToAct}
        onResetDefaults={onResetDefaults}
        onApplyScene={onApplyScene}
        onApplyAiResult={onApplyAiResult}
        onShowCuriosity={onShowCuriosity}
        isDark={isDark}
      />

      <div className="flex-1 flex flex-col min-w-0">
        {/* Isolated Examples Preset Strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-2 px-4 py-2 border-b ${borderCol} ${
            isDark ? 'bg-slate-900/50' : 'bg-[#FAF8F2]'
          }`}
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[11px] font-semibold mr-1 ${titleCol}`}>
              ◈ Exemplos Ancorados:
            </span>
            {DIDACTIC_EXAMPLES.map((ex) => {
              const active = activeExampleId === ex.id && params.pairId !== 'nexus_state_field';
              return (
                <button
                  key={ex.id}
                  type="button"
                  data-testid={`example-pill-${ex.id}`}
                  onClick={() => onSelectExample(ex.id)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    active
                      ? isDark
                        ? 'bg-sky-500/20 text-sky-200 ring-1 ring-sky-400/70'
                        : 'bg-blue-50 text-blue-950 ring-1 ring-blue-800/70'
                      : isDark
                        ? 'bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                        : 'bg-[#F3EFE4] text-stone-800 hover:bg-stone-200/80'
                  }`}
                >
                  {ex.shortTitle}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onSwitchToFullNexus}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                params.pairId === 'nexus_state_field'
                  ? isDark
                    ? 'bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/70'
                    : 'bg-amber-50 text-amber-950 ring-1 ring-amber-700/70'
                  : isDark
                    ? 'bg-slate-950/70 text-slate-300 hover:bg-slate-800'
                    : 'bg-[#F3EFE4] text-stone-800 hover:bg-stone-200/80'
              }`}
            >
              ◇ Campos &amp; Sinais
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleMenuOpen}
            className={`text-[11px] font-mono-tabular underline underline-offset-2 cursor-pointer ${mutedCol}`}
          >
            {menuOpen ? 'Ocultar painel lateral' : 'Parâmetros & Estética'}
          </button>
        </div>

        {/* 3D Manifold & Physics Stage */}
        <div
          ref={stageAnchorRef}
          className={isPip ? 'h-[340px] sm:h-[430px] lg:h-[520px] w-full' : 'w-full'}
        >
          <div
            data-testid="stage-container"
            data-pip={isPip ? 'true' : 'false'}
            data-fullscreen={isFullscreen ? 'true' : 'false'}
            className={
              isFullscreen
                ? `fixed inset-0 z-50 w-screen h-screen flex flex-col ${
                    isDark ? 'bg-slate-950' : 'bg-[#FAF8F2]'
                  }`
                : isPip
                  ? `fixed top-3 right-3 z-40 w-[40vw] min-w-[260px] max-w-[600px] aspect-[16/10] max-h-[38vh] rounded-xl shadow-2xl overflow-hidden transform-gpu will-change-transform ${
                      isDark ? 'bg-slate-950' : 'bg-[#FAF8F2]'
                    }`
                  : 'relative w-full'
            }
          >
            <GeometricStage
              ref={stageRef}
              liveSnapshotRef={liveSnapshotRef}
              aesthetic={aesthetic}
              isPlaying={isPlaying}
              onFrameTick={onFrameTick}
              onRecordingStateChange={onRecordingStateChange}
              renderVersion={renderVersion}
              activeCuriosity={activeCuriosity}
              onDismissCuriosity={onDismissCuriosity}
              onResampleThreeBody={onResampleThreeBody}
              onRestoreStability={onRestoreStability}
              cameraCommand={cameraCommand}
              activeMetricBanner={activeMetricBanner}
              onCameraChange={onCameraChange}
              mouseControlsEnabled={mouseControlsEnabled}
              onToggleMouseControls={onToggleMouseControls}
              isDesktopViewport={isDesktopViewport}
              isFullscreen={isFullscreen}
              onToggleFullscreen={onToggleFullscreen}
              isPip={isPip}
              onExitPip={onExitPip}
              onReturnToTop={onReturnToTop}
              onTogglePlay={onTogglePlay}
              onChangeAesthetic={onChangeAesthetic}
            />
          </div>
        </div>

        {/* Concise Ver mais / Ocultar toggle for intermediate Manim algebra steps */}
        <div className={`border-b ${borderCol} ${isDark ? 'bg-slate-950/70' : 'bg-[#F5F1E8]'}`}>
          <div className="flex items-center justify-between gap-3 px-4 py-1.5">
            <button
              type="button"
              data-testid="toggle-intermediate-steps-btn"
              onClick={() => setShowIntermediateSteps((v) => !v)}
              aria-expanded={showIntermediateSteps}
              className={`inline-flex items-center gap-2 text-xs font-medium cursor-pointer transition-colors ${
                isDark ? 'text-slate-300 hover:text-sky-300' : 'text-stone-900 hover:text-blue-900'
              }`}
            >
              <span aria-hidden="true">λ</span>
              <span>Etapas da Animação (5 Atos &amp; Álgebra)</span>
              <span className={`text-[11px] underline underline-offset-2 ${mutedCol}`}>
                {showIntermediateSteps ? 'Ocultar' : 'Ver mais'}
              </span>
            </button>
            <span className={`font-mono-tabular text-[11px] truncate ${mutedCol}`}>
              {activeAct.title} · H({params.homotopyT.toFixed(2)})
            </span>
          </div>

          {showIntermediateSteps && (
            <div>
              <AlgebraicMorphBar
                activeAct={activeAct}
                actProgress={actProgress}
                params={params}
                tensor={tensor}
                sparse={sparse}
                hamiltonian={hamiltonian}
                isDark={isDark}
              />
              {(aesthetic.layers.showSparseFibers ||
                aesthetic.layers.showTangentPlane ||
                params.pairId === 'nexus_state_field') && (
                <ProductToSumVisual
                  params={params}
                  tensor={tensor}
                  sparse={sparse}
                  isDark={isDark}
                />
              )}
              <ActSequenceStrip
                acts={acts}
                activeActId={activeAct.id}
                actLocalProgress={actLocalProgress}
                playbackTimeSec={playbackTimeSec}
                homotopyT={params.homotopyT}
                cameraTelemetry={cameraTelemetry}
                onJumpToAct={onJumpToAct}
                onStepTime={onStepTime}
                isDark={isDark}
              />
            </div>
          )}
        </div>

        {/* Analytical Charts Section */}
        <div className="p-4 sm:p-6">
          <AnalyticalCharts
            params={params}
            onChangeParams={onChangeParams}
            aesthetic={aesthetic}
            onChangeAesthetic={onChangeAesthetic}
            onResampleThreeBody={onResampleThreeBody}
            onRestoreStability={onRestoreStability}
            onResetDefaults={onResetDefaults}
            tensor={tensor}
            sparse={sparse}
            hamiltonian={hamiltonian}
            threeBody={threeBody}
            integrity={integrity}
            spectrum={spectrum}
            nexusGoals={nexusGoals}
            causalGraph={causalGraph}
            virtualParticle={virtualParticle}
            benchmarks={benchmarks}
            spotlightMetrics={spotlightMetrics}
            activeMetricId={activeMetricId}
            onActivateMetric={onActivateMetric}
            notebookCells={notebookCells}
            onDownloadNotebook={onDownloadNotebook}
            activeTab={activeAnalyticalTab}
            onChangeTab={onChangeAnalyticalTab}
            onSyncGoalsToNexus={onSyncGoalsToNexus}
            isDark={isDark}
          />
        </div>
      </div>
    </div>
  );
}
