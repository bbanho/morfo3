import { useEffect, useMemo, useRef, useState } from 'react';
import {
  EnvelopeDomain,
  EnvelopeInput,
  EnvelopeOperation,
  FSM_SCENARIOS,
  FsmLaneId,
  FsmNodeState,
  FsmScenarioId,
  FsmSimulationSnapshot,
} from '../math/fsmEngine';
import {
  CausalGraphResult,
  MetricSpotlightId,
  VirtualParticleResult,
} from '../math/causalValidation';
import { ElementVisibilityMode } from '../math/types';
import { FeynmanCausalDiagram } from './FeynmanCausalDiagram';

export type FsmLayerKey = 'edges' | 'tokens' | 'roles' | 'blockers';

interface FsmHierarchicalStageProps {
  scenarioId: FsmScenarioId;
  onSelectScenario: (id: FsmScenarioId) => void;
  envelopeInput: EnvelopeInput;
  onChangeEnvelopeInput: (next: EnvelopeInput) => void;
  injectedFaults: string[];
  onToggleFault: (nodeId: string) => void;
  onClearFaults: () => void;
  fsmSnapshot: FsmSimulationSnapshot;
  causalGraph: CausalGraphResult;
  virtualParticle: VirtualParticleResult;
  onJumpToTimeZero: () => void;
  onFocusMetric?: (metricId: MetricSpotlightId) => void;
  layerVisibility: Record<FsmLayerKey, ElementVisibilityMode>;
  onChangeLayerVisibility: (key: FsmLayerKey, mode: ElementVisibilityMode) => void;
  isDark: boolean;
}

const LANE_META: ReadonlyArray<{ id: FsmLaneId; glyph: string; title: string }> = [
  { id: 'W0', glyph: '◈', title: 'W0 · Contratos Paralelos (M1 ∥ M2 ∥ M3 ∥ M5)' },
  { id: 'W1', glyph: '⇄', title: 'W1 · Gateway 401/403/429 & Gate M6 → Overlay :8010' },
  { id: 'ENV_W2', glyph: '◇', title: 'ENV · Envelope A = U \\ N & W2 · Telemetria 6h' },
  { id: 'W3', glyph: '●', title: 'W3 · Malha MCP & Cursor Explorer' },
];

const NODE_POSITIONS: Record<string, { x: number; y: number }> = {
  M1: { x: 118, y: 62 },
  M2: { x: 298, y: 62 },
  M3: { x: 478, y: 62 },
  M5: { x: 658, y: 62 },
  G1: { x: 158, y: 174 },
  M6: { x: 388, y: 174 },
  W1: { x: 618, y: 174 },
  ENV: { x: 218, y: 286 },
  M4: { x: 548, y: 286 },
  W3: { x: 618, y: 392 },
};

const NODE_W = 148;
const NODE_H = 62;

function statusGlyph(status: FsmNodeState['status']): string {
  switch (status) {
    case 'concluido':
      return '✓';
    case 'executando':
      return '▸';
    case 'bloqueado':
    case 'negado':
      return '✕';
    default:
      return '◌';
  }
}

export function FsmHierarchicalStage({
  scenarioId,
  onSelectScenario,
  envelopeInput,
  onChangeEnvelopeInput,
  injectedFaults,
  onToggleFault,
  onClearFaults,
  fsmSnapshot,
  causalGraph,
  virtualParticle,
  onJumpToTimeZero,
  onFocusMetric,
  layerVisibility,
  onChangeLayerVisibility,
  isDark,
}: FsmHierarchicalStageProps) {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('W1');
  const [showEnvelopeDetails, setShowEnvelopeDetails] = useState<boolean>(false);
  const [showEventsExpanded, setShowEventsExpanded] = useState<boolean>(false);
  const [showParallelCausal, setShowParallelCausal] = useState<boolean>(true);
  const [feynmanVis, setFeynmanVis] = useState<{
    virtualProbe: ElementVisibilityMode;
    channels: ElementVisibilityMode;
    audit: ElementVisibilityMode;
  }>({
    virtualProbe: 'exibir',
    channels: 'exibir',
    audit: 'exibir',
  });

  const [viewTransform, setViewTransform] = useState<{ zoom: number; panX: number; panY: number }>({
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  const panDragRef = useRef<{ active: boolean; x: number; y: number }>({
    active: false,
    x: 0,
    y: 0,
  });
  const pinchRef = useRef<{ dist: number | null; startZoom: number }>({
    dist: null,
    startZoom: 1,
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setViewTransform((v) => ({ ...v, zoom: Math.min(2.2, Number((v.zoom + 0.12).toFixed(2))) }));
      } else if (e.ctrlKey && e.key === '-') {
        e.preventDefault();
        setViewTransform((v) => ({ ...v, zoom: Math.max(0.55, Number((v.zoom - 0.12).toFixed(2))) }));
      } else if (e.ctrlKey && e.key === '0') {
        e.preventDefault();
        setViewTransform({ zoom: 1, panX: 0, panY: 0 });
      } else if (
        e.shiftKey &&
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        const step = 28;
        setViewTransform((v) => ({
          ...v,
          panX:
            e.key === 'ArrowLeft'
              ? v.panX + step
              : e.key === 'ArrowRight'
                ? v.panX - step
                : v.panX,
          panY:
            e.key === 'ArrowUp'
              ? v.panY + step
              : e.key === 'ArrowDown'
                ? v.panY - step
                : v.panY,
        }));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const surfaceBg = isDark ? 'bg-[#0B111C]' : 'bg-[#F8F6F0]';
  const cardBg = isDark ? 'bg-[#101826]/90' : 'bg-white/95';
  const insetBg = isDark ? 'bg-[#090E17]/90' : 'bg-[#F1EEE5]';
  const borderHairline = isDark ? 'border-slate-800/80' : 'border-stone-300/90';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-600';

  const selectedNode = useMemo(
    () => fsmSnapshot.nodes.find((n) => n.id === selectedNodeId) ?? fsmSnapshot.nodes[0],
    [fsmSnapshot.nodes, selectedNodeId],
  );

  const anyHighlightActive = Object.values(layerVisibility).some((m) => m === 'destacar');
  const highlightMatch = (key: FsmLayerKey) => layerVisibility[key] === 'destacar';

  const edgeOpacity = (active: boolean, blocked: boolean) => {
    if (layerVisibility.edges === 'ocultar') return 0;
    if (layerVisibility.edges === 'destacar') return active || blocked ? 1 : 0.65;
    if (anyHighlightActive) {
      if (layerVisibility.blockers === 'destacar' && blocked) return 0.95;
      return 0.22;
    }
    return active || blocked ? 0.92 : 0.42;
  };

  const nodeById = useMemo(
    () => new Map(fsmSnapshot.nodes.map((n) => [n.id, n])),
    [fsmSnapshot.nodes],
  );

  const visibleEvents = showEventsExpanded
    ? fsmSnapshot.events
    : fsmSnapshot.events.slice(-4);

  return (
    <div
      data-testid="fsm-hierarchical-stage"
      className={`flex-1 grid grid-cols-1 lg:grid-cols-[328px_minmax(0,1fr)] gap-4 p-4 ${surfaceBg}`}
    >
      {/* Left Sidebar: Scenarios + Envelope Guard + Fault Injection */}
      <aside className="space-y-3.5 min-w-0">
        <section className={`rounded-lg border p-3 space-y-2.5 ${borderHairline} ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={`text-xs font-semibold tracking-tight ${titleCol}`}>
              ◈ Cenários da Máquina de Estados
            </h2>
            <button
              type="button"
              data-testid="fsm-reset-zero-btn"
              onClick={() => {
                onClearFaults();
                onJumpToTimeZero();
              }}
              className={`text-[11px] font-mono-tabular cursor-pointer hover:underline ${mutedCol}`}
            >
              ↺ t=0
            </button>
          </div>

          <div className="space-y-1.5">
            {FSM_SCENARIOS.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  type="button"
                  data-testid={`fsm-scenario-${sc.id}`}
                  onClick={() => onSelectScenario(sc.id)}
                  className={`w-full rounded-md border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                    active
                      ? isDark
                        ? 'border-sky-400/80 bg-sky-500/10 text-slate-100'
                        : 'border-blue-800 bg-blue-50/70 text-stone-950'
                      : isDark
                        ? 'border-slate-800 bg-[#0B111C]/70 text-slate-300 hover:border-slate-700'
                        : 'border-stone-300 bg-[#FAF8F2] text-stone-800 hover:border-stone-400'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span className="truncate">
                      {active ? '◈ ' : '◇ '}
                      {sc.title}
                    </span>
                  </div>
                  <p className={`mt-0.5 text-[11px] leading-snug ${mutedCol}`}>
                    {sc.description}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Envelope A = U \ N Guard */}
        <section
          data-testid="fsm-envelope-panel"
          className={`rounded-lg border p-3 space-y-2.5 ${borderHairline} ${cardBg}`}
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className={`text-xs font-semibold ${titleCol}`}>
              ◇ Envelope A = U \ N
            </h2>
            <span
              data-testid="envelope-decision-readout"
              className={`font-mono-tabular text-[11px] font-semibold ${
                fsmSnapshot.envelope.decision === 'DENY'
                  ? isDark
                    ? 'text-rose-400'
                    : 'text-rose-700'
                  : fsmSnapshot.envelope.decision === 'PREVIEW'
                    ? isDark
                      ? 'text-amber-300'
                      : 'text-amber-800'
                    : isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-800'
              }`}
            >
              {fsmSnapshot.envelope.decision === 'DENY'
                ? '✕ DENY'
                : fsmSnapshot.envelope.decision === 'PREVIEW'
                  ? '◇ PREVIEW'
                  : '✓ ALLOW'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="space-y-1">
              <label htmlFor="env-op" className={`block text-[10px] ${mutedCol}`}>
                Operação
              </label>
              <select
                id="env-op"
                value={envelopeInput.operation}
                onChange={(e) =>
                  onChangeEnvelopeInput({
                    ...envelopeInput,
                    operation: e.target.value as EnvelopeOperation,
                  })
                }
                className={`w-full rounded border px-2 py-1 text-xs outline-none ${
                  isDark
                    ? 'bg-[#090E17] border-slate-800 text-slate-100'
                    : 'bg-white border-stone-300 text-stone-950'
                }`}
              >
                <option value="overlay">overlay (W1)</option>
                <option value="read">read</option>
                <option value="write">write</option>
                <option value="prune">prune</option>
                <option value="rm">rm</option>
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="env-domain" className={`block text-[10px] ${mutedCol}`}>
                Domínio
              </label>
              <select
                id="env-domain"
                value={envelopeInput.domain}
                onChange={(e) =>
                  onChangeEnvelopeInput({
                    ...envelopeInput,
                    domain: e.target.value as EnvelopeDomain,
                  })
                }
                className={`w-full rounded border px-2 py-1 text-xs outline-none ${
                  isDark
                    ? 'bg-[#090E17] border-slate-800 text-slate-100'
                    : 'bg-white border-stone-300 text-stone-950'
                }`}
              >
                <option value="trabalho">trabalho</option>
                <option value="ferramentas">ferramentas</option>
                <option value="pessoal">pessoal</option>
                <option value="indefinido">indefinido</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label htmlFor="env-target" className={`block text-[10px] ${mutedCol}`}>
              Alvo (posixNormalize)
            </label>
            <input
              id="env-target"
              type="text"
              value={envelopeInput.targetPath}
              onChange={(e) =>
                onChangeEnvelopeInput({ ...envelopeInput, targetPath: e.target.value })
              }
              className={`w-full rounded border px-2 py-1 text-xs font-mono-tabular outline-none ${
                isDark
                  ? 'bg-[#090E17] border-slate-800 text-slate-100'
                  : 'bg-white border-stone-300 text-stone-950'
              }`}
            />
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px]">
            <label className={`inline-flex items-center gap-1.5 cursor-pointer ${mutedCol}`}>
              <input
                type="checkbox"
                checked={envelopeInput.force}
                onChange={(e) =>
                  onChangeEnvelopeInput({ ...envelopeInput, force: e.target.checked })
                }
              />
              <span>--force</span>
            </label>
            <label className={`inline-flex items-center gap-1.5 cursor-pointer ${mutedCol}`}>
              <input
                type="checkbox"
                checked={envelopeInput.explicitScope}
                onChange={(e) =>
                  onChangeEnvelopeInput({ ...envelopeInput, explicitScope: e.target.checked })
                }
              />
              <span>Escopo explícito</span>
            </label>
            <button
              type="button"
              onClick={() =>
                onChangeEnvelopeInput({
                  ...envelopeInput,
                  previewInspected: true,
                  confirmationText: fsmSnapshot.envelope.requiredConfirmation,
                })
              }
              className={`ml-auto px-2 py-0.5 text-[10px] font-mono-tabular rounded border cursor-pointer ${
                isDark
                  ? 'border-slate-700 text-sky-300 hover:bg-slate-800'
                  : 'border-stone-300 bg-white text-blue-900 hover:bg-stone-100'
              }`}
            >
              ✓ Aplicar CONFIRMO
            </button>
          </div>

          <div className={`text-[11px] leading-snug ${mutedCol}`}>
            {fsmSnapshot.envelope.reasons[0]}
          </div>

          <button
            type="button"
            onClick={() => setShowEnvelopeDetails((v) => !v)}
            className={`text-[10px] font-mono-tabular underline underline-offset-2 cursor-pointer ${mutedCol}`}
          >
            {showEnvelopeDetails ? 'Ocultar' : 'Ver mais'}
          </button>

          {showEnvelopeDetails && (
            <div
              className={`rounded border p-2 text-[10px] font-mono-tabular space-y-1 ${borderHairline} ${insetBg} ${mutedCol}`}
            >
              <div>normalizado: {fsmSnapshot.envelope.normalizedTarget}</div>
              <div>regra: {fsmSnapshot.envelope.ruleSet}</div>
              <div>req: {fsmSnapshot.envelope.requiredConfirmation}</div>
            </div>
          )}
        </section>

        {/* Fault Injection Matrix */}
        <section className={`rounded-lg border p-3 space-y-2 ${borderHairline} ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={`text-xs font-semibold ${titleCol}`}>
              ✕ Injetar Bloqueios Paralelos
            </h2>
            {injectedFaults.length > 0 && (
              <button
                type="button"
                onClick={onClearFaults}
                className={`text-[10px] font-mono-tabular underline cursor-pointer ${mutedCol}`}
              >
                Limpar ({injectedFaults.length})
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['M1', 'M2', 'M3', 'M5', 'G1', 'M6', 'W1'].map((id) => {
              const faulty = injectedFaults.includes(id);
              return (
                <button
                  key={id}
                  type="button"
                  data-testid={`fault-toggle-${id}`}
                  onClick={() => onToggleFault(id)}
                  className={`px-2 py-1 text-[11px] font-mono-tabular rounded border transition-colors cursor-pointer ${
                    faulty
                      ? isDark
                        ? 'border-rose-500/80 bg-rose-950/50 text-rose-300'
                        : 'border-rose-600 bg-rose-50 text-rose-800'
                      : isDark
                        ? 'border-slate-800 bg-[#0B111C] text-slate-300 hover:border-slate-600'
                        : 'border-stone-300 bg-white text-stone-800 hover:border-stone-400'
                  }`}
                >
                  {faulty ? '✕ ' : '◌ '}
                  {id}
                </button>
              );
            })}
          </div>
        </section>
      </aside>

      {/* Main Workspace */}
      <div className="space-y-4 min-w-0">
        {/* Top Summary & 3-State Element Selector */}
        <div className={`rounded-lg border px-3.5 py-2.5 space-y-2 ${borderHairline} ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
              <span className={`font-semibold ${titleCol}`}>
                ◈ FSM Hierárquica · t = {fsmSnapshot.timeSec.toFixed(1)}s
              </span>
              <span className={mutedCol}>
                ● Ativos {fsmSnapshot.activeCount}/{fsmSnapshot.nodes.length}
              </span>
              <span className={mutedCol}>
                AQ. {fsmSnapshot.pools.aqPoolReady}/{fsmSnapshot.pools.aqPoolTotal}
              </span>
              <span className={mutedCol}>Gemini {fsmSnapshot.pools.geminiPoolReady}</span>
              <span className={mutedCol}>Retry {fsmSnapshot.pools.retryBudget}</span>
              {fsmSnapshot.pools.http401Count +
                fsmSnapshot.pools.http403Count +
                fsmSnapshot.pools.http429Count >
                0 && (
                <span className={isDark ? 'text-amber-300' : 'text-amber-800'}>
                  ⇄ 401:{fsmSnapshot.pools.http401Count} · 403:{fsmSnapshot.pools.http403Count} · 429:
                  {fsmSnapshot.pools.http429Count}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular">
              <button
                type="button"
                onClick={() =>
                  setViewTransform((v) => ({
                    ...v,
                    zoom: Math.min(2.0, Number((v.zoom + 0.15).toFixed(2))),
                  }))
                }
                title="Zoom + (Ctrl +)"
                className={`px-2 py-0.5 rounded border cursor-pointer ${borderHairline} ${mutedCol} hover:opacity-80`}
              >
                +
              </button>
              <button
                type="button"
                onClick={() =>
                  setViewTransform((v) => ({
                    ...v,
                    zoom: Math.max(0.6, Number((v.zoom - 0.15).toFixed(2))),
                  }))
                }
                title="Zoom − (Ctrl -)"
                className={`px-2 py-0.5 rounded border cursor-pointer ${borderHairline} ${mutedCol} hover:opacity-80`}
              >
                −
              </button>
              <button
                type="button"
                onClick={() => setViewTransform({ zoom: 1, panX: 0, panY: 0 })}
                title="Resetar enquadramento (Ctrl 0)"
                className={`px-2 py-0.5 rounded border cursor-pointer ${borderHairline} ${mutedCol} hover:opacity-80`}
              >
                ↺ {Math.round(viewTransform.zoom * 100)}%
              </button>
            </div>
          </div>

          {/* 3-State Selector: Ocultar / Exibir / Destacar */}
          <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-inherit text-[11px]">
            {(
              [
                { key: 'edges', label: 'Arestas' },
                { key: 'tokens', label: 'Tokens' },
                { key: 'roles', label: 'Papel / Nomad' },
                { key: 'blockers', label: 'Bloqueios' },
              ] as const
            ).map((item) => {
              const mode = layerVisibility[item.key];
              return (
                <div
                  key={item.key}
                  data-testid={`fsm-visibility-${item.key}`}
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 ${borderHairline} ${insetBg}`}
                >
                  <span className={`font-medium pr-1 ${mutedCol}`}>{item.label}</span>
                  {(
                    [
                      { m: 'ocultar', glyph: '◌', title: 'Ocultar' },
                      { m: 'exibir', glyph: '●', title: 'Exibir' },
                      { m: 'destacar', glyph: '◈', title: 'Destacar' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.m}
                      type="button"
                      title={`${item.label}: ${opt.title}`}
                      aria-pressed={mode === opt.m}
                      onClick={() => onChangeLayerVisibility(item.key, opt.m)}
                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono-tabular cursor-pointer transition-colors ${
                        mode === opt.m
                          ? isDark
                            ? 'bg-sky-500/25 text-sky-200'
                            : 'bg-stone-900 text-white'
                          : `${mutedCol} hover:opacity-80`
                      }`}
                    >
                      {opt.glyph} {opt.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {/* Explicit Blocker Callout */}
        {fsmSnapshot.blockedNodeIds.length > 0 && (
          <div
            data-testid="fsm-explicit-blocker-banner"
            role="alert"
            className={`rounded-lg border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
              isDark
                ? 'border-rose-500/70 bg-rose-950/35 text-rose-200'
                : 'border-rose-500 bg-rose-50 text-rose-950'
            }`}
          >
            <div className="space-y-0.5 min-w-0">
              <div className="font-semibold font-mono-tabular">
                ✕ Bloqueio Explícito ({fsmSnapshot.blockedNodeIds.join(' ∥ ')})
              </div>
              <div className="text-[11px] opacity-90">{fsmSnapshot.lockedReason}</div>
            </div>
            <button
              type="button"
              onClick={onJumpToTimeZero}
              className="px-2.5 py-1 text-[11px] font-mono-tabular font-semibold rounded border border-rose-400/70 bg-rose-600 text-white hover:bg-rose-500 cursor-pointer shrink-0"
            >
              ↺ Voltar ao t = 0
            </button>
          </div>
        )}

        {/* Borderless Fading Hierarchical Swimlane Diagram (Pinch + Keyboard Pan/Zoom) */}
        <div
          className="relative overflow-hidden select-none touch-none border-0"
          style={{
            backgroundImage: isDark
              ? 'radial-gradient(circle, rgba(148,163,184,0.16) 1px, transparent 1px)'
              : 'radial-gradient(circle, rgba(68,64,60,0.15) 1px, transparent 1px)',
            backgroundSize: '20px 20px',
            maskImage: 'radial-gradient(ellipse 96% 94% at 50% 50%, black 70%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 96% 94% at 50% 50%, black 70%, transparent 100%)',
          }}
          onPointerDown={(e) => {
            if (e.altKey || e.shiftKey || e.button === 1) {
              panDragRef.current = { active: true, x: e.clientX, y: e.clientY };
            }
          }}
          onPointerMove={(e) => {
            if (!panDragRef.current.active) return;
            const dx = e.clientX - panDragRef.current.x;
            const dy = e.clientY - panDragRef.current.y;
            panDragRef.current = { active: true, x: e.clientX, y: e.clientY };
            setViewTransform((v) => ({
              ...v,
              panX: Math.max(-260, Math.min(260, v.panX + dx)),
              panY: Math.max(-180, Math.min(180, v.panY + dy)),
            }));
          }}
          onPointerUp={() => {
            panDragRef.current.active = false;
          }}
          onWheel={(e) => {
            if (!e.ctrlKey && !e.metaKey) return;
            e.preventDefault();
            setViewTransform((v) => ({
              ...v,
              zoom: Math.max(0.55, Math.min(2.2, Number((v.zoom - e.deltaY * 0.0015).toFixed(2)))),
            }));
          }}
          onTouchStart={(e) => {
            if (e.touches.length === 2) {
              const d = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY,
              );
              pinchRef.current = { dist: d, startZoom: viewTransform.zoom };
            }
          }}
          onTouchMove={(e) => {
            if (e.touches.length === 2 && pinchRef.current.dist) {
              const d = Math.hypot(
                e.touches[0].clientX - e.touches[1].clientX,
                e.touches[0].clientY - e.touches[1].clientY,
              );
              const ratio = d / pinchRef.current.dist;
              setViewTransform((v) => ({
                ...v,
                zoom: Math.max(0.55, Math.min(2.2, Number((pinchRef.current.startZoom * ratio).toFixed(2)))),
              }));
            }
          }}
          onTouchEnd={() => {
            pinchRef.current.dist = null;
          }}
        >
          <svg
            viewBox="0 0 800 452"
            className="w-full h-[360px] sm:h-[420px] block"
            role="img"
            aria-label="Diagrama hierárquico de estados paralelos W0 a W3"
          >
            <g
              transform={`translate(${viewTransform.panX + 400 * (1 - viewTransform.zoom)}, ${viewTransform.panY + 226 * (1 - viewTransform.zoom)}) scale(${viewTransform.zoom})`}
            >
              {LANE_META.map((lane, idx) => {
                const yBand = 16 + idx * 110;
                return (
                  <g key={lane.id}>
                    <rect
                      x={16}
                      y={yBand}
                      width={768}
                      height={idx === 3 ? 92 : 96}
                      rx={8}
                      fill={isDark ? 'rgba(15, 23, 42, 0.42)' : 'rgba(255, 255, 255, 0.55)'}
                      stroke={isDark ? 'rgba(51, 65, 85, 0.35)' : 'rgba(168, 162, 158, 0.35)'}
                      strokeWidth="1"
                    />
                    <text
                      x={28}
                      y={yBand + 16}
                      fontSize="10"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={isDark ? '#94a3b8' : '#57534e'}
                    >
                      {lane.glyph} {lane.title}
                    </text>
                  </g>
                );
              })}

              <defs>
                <marker
                  id="fsm-arrow"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill={isDark ? '#38bdf8' : '#1e3a8a'} />
                </marker>
                <marker
                  id="fsm-arrow-blk"
                  viewBox="0 0 10 10"
                  refX="8"
                  refY="5"
                  markerWidth="5"
                  markerHeight="5"
                  orient="auto-start-reverse"
                >
                  <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#fb7185" />
                </marker>
              </defs>

              {fsmSnapshot.edges.map((edge, idx) => {
                const pA = NODE_POSITIONS[edge.from];
                const pB = NODE_POSITIONS[edge.to];
                if (!pA || !pB) return null;
                const op = edgeOpacity(edge.active, edge.blocked);
                if (op <= 0) return null;

                const sameRow = Math.abs(pA.y - pB.y) < 10;
                const x1 = sameRow ? pA.x + NODE_W / 2 : pA.x;
                const y1 = sameRow ? pA.y : pA.y + NODE_H / 2;
                const x2 = sameRow ? pB.x - NODE_W / 2 - 4 : pB.x;
                const y2 = sameRow ? pB.y : pB.y - NODE_H / 2 - 4;
                const midX = (x1 + x2) * 0.5;
                const midY = (y1 + y2) * 0.5;

                const strokeCol = edge.blocked
                  ? '#fb7185'
                  : edge.active
                    ? isDark
                      ? '#34d399'
                      : '#047857'
                    : isDark
                      ? '#475569'
                      : '#a8a29e';

                return (
                  <g key={`${edge.from}-${edge.to}-${idx}`} opacity={op}>
                    <path
                      d={
                        sameRow
                          ? `M ${x1} ${y1} L ${x2} ${y2}`
                          : `M ${x1} ${y1} Q ${x1} ${midY}, ${x2} ${y2}`
                      }
                      fill="none"
                      stroke={strokeCol}
                      strokeWidth={edge.active || edge.blocked ? 1.8 : 1.2}
                      strokeDasharray={edge.blocked || edge.parallel ? '4 3' : undefined}
                      markerEnd={edge.blocked ? 'url(#fsm-arrow-blk)' : 'url(#fsm-arrow)'}
                    />
                    {layerVisibility.tokens !== 'ocultar' && (
                      <text
                        x={midX}
                        y={midY - 3}
                        textAnchor="middle"
                        fontSize="8.8"
                        fontFamily="IBM Plex Mono, monospace"
                        fill={strokeCol}
                      >
                        {edge.label}
                      </text>
                    )}
                  </g>
                );
              })}

              {fsmSnapshot.nodes.map((node) => {
                const pos = NODE_POSITIONS[node.id];
                if (!pos) return null;
                const isBlocked = node.status === 'bloqueado' || node.status === 'negado';
                const isSelected = selectedNodeId === node.id;

                if (layerVisibility.blockers === 'ocultar' && isBlocked) {
                  return null;
                }

                let nodeOpacity = 1;
                if (anyHighlightActive) {
                  if (highlightMatch('blockers')) {
                    nodeOpacity = isBlocked ? 1 : 0.22;
                  } else if (highlightMatch('roles')) {
                    nodeOpacity = 0.95;
                  } else if (highlightMatch('tokens')) {
                    nodeOpacity = node.status === 'executando' || node.status === 'concluido' ? 1 : 0.35;
                  }
                }

                const strokeCol = isSelected
                  ? isDark
                    ? '#38bdf8'
                    : '#1d4ed8'
                  : isBlocked
                    ? '#fb7185'
                    : node.status === 'concluido'
                      ? isDark
                        ? '#34d399'
                        : '#047857'
                      : node.status === 'executando'
                        ? isDark
                          ? '#fbbf24'
                          : '#b45309'
                        : isDark
                          ? '#334155'
                          : '#d6d3d1';

                const fillCol = isBlocked
                  ? isDark
                    ? 'rgba(127, 29, 29, 0.32)'
                    : 'rgba(254, 226, 226, 0.9)'
                  : isDark
                    ? '#0f172a'
                    : '#ffffff';

                return (
                  <g
                    key={node.id}
                    data-testid={`fsm-node-${node.id}`}
                    className="cursor-pointer"
                    opacity={nodeOpacity}
                    onClick={() => setSelectedNodeId(node.id)}
                  >
                    <rect
                      x={pos.x - NODE_W / 2}
                      y={pos.y - NODE_H / 2}
                      width={NODE_W}
                      height={NODE_H}
                      rx={7}
                      fill={fillCol}
                      stroke={strokeCol}
                      strokeWidth={isSelected || (highlightMatch('blockers') && isBlocked) ? 2.2 : 1.3}
                    />
                    <rect
                      x={pos.x - NODE_W / 2 + 4}
                      y={pos.y + NODE_H / 2 - 4}
                      width={(NODE_W - 8) * Math.max(0.04, Math.min(1, node.progress))}
                      height={2}
                      rx={1}
                      fill={strokeCol}
                    />
                    <text
                      x={pos.x - NODE_W / 2 + 8}
                      y={pos.y - 11}
                      fontSize="10.2"
                      fontWeight="700"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={isDark ? '#f1f5f9' : '#1c1917'}
                    >
                      {statusGlyph(node.status)} {node.code}
                    </text>
                    <text
                      x={pos.x - NODE_W / 2 + 8}
                      y={pos.y + 4}
                      fontSize="8.8"
                      fontFamily="IBM Plex Mono, monospace"
                      fill={isBlocked ? '#fb7185' : isDark ? '#94a3b8' : '#57534e'}
                    >
                      {node.subtitle.slice(0, 23)}
                    </text>
                    {layerVisibility.roles !== 'ocultar' && (
                      <text
                        x={pos.x - NODE_W / 2 + 8}
                        y={pos.y + 18}
                        fontSize="8.2"
                        fontFamily="IBM Plex Mono, monospace"
                        fill={
                          highlightMatch('roles')
                            ? isDark
                              ? '#38bdf8'
                              : '#1d4ed8'
                            : isDark
                              ? '#64748b'
                              : '#78716c'
                        }
                      >
                        λ:{node.role} · {node.nomadKey.slice(0, 8)}
                      </text>
                    )}
                  </g>
                );
              })}
            </g>
          </svg>
        </div>

        {/* Selected Node Detail + Parallel Event Log */}
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_1.15fr] gap-3">
          {selectedNode && (
            <div className={`rounded-lg border p-3 space-y-1.5 text-xs ${borderHairline} ${cardBg}`}>
              <div className="flex items-center justify-between gap-2">
                <span className={`font-semibold font-mono-tabular ${titleCol}`}>
                  {statusGlyph(selectedNode.status)} {selectedNode.code} · {selectedNode.title}
                </span>
                <span className={`font-mono-tabular text-[10px] ${mutedCol}`}>
                  {selectedNode.role} ({selectedNode.nomadKey})
                </span>
              </div>
              <p className={`text-[11px] leading-snug ${mutedCol}`}>{selectedNode.detail}</p>
              {selectedNode.blockReason && (
                <div className={`text-[11px] font-mono-tabular ${isDark ? 'text-rose-300' : 'text-rose-700'}`}>
                  ✕ {selectedNode.blockReason}
                </div>
              )}
              <div className={`text-[10px] font-mono-tabular ${mutedCol}`}>
                Dependências:{' '}
                {selectedNode.dependsOn.length > 0
                  ? selectedNode.dependsOn
                      .map((id) => `${id} (${statusGlyph(nodeById.get(id)?.status ?? 'pendente')})`)
                      .join(' · ')
                  : 'raiz W0'}
              </div>
            </div>
          )}

          <div className={`rounded-lg border p-3 space-y-1.5 text-xs ${borderHairline} ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`font-semibold font-mono-tabular ${titleCol}`}>
                ⇄ Fluxo Causal &amp; Eventos ({fsmSnapshot.events.length})
              </span>
              <button
                type="button"
                onClick={() => setShowEventsExpanded((v) => !v)}
                className={`text-[10px] font-mono-tabular underline cursor-pointer ${mutedCol}`}
              >
                {showEventsExpanded ? 'Ocultar' : 'Ver mais'}
              </button>
            </div>
            <div className="space-y-1 font-mono-tabular text-[11px]">
              {visibleEvents.map((ev) => (
                <div
                  key={`${ev.step}-${ev.nodeId}`}
                  className={`flex items-baseline gap-2 ${
                    ev.kind === 'blocker'
                      ? isDark
                        ? 'text-rose-300'
                        : 'text-rose-700'
                      : mutedCol
                  }`}
                >
                  <span className="shrink-0">{ev.symbol}</span>
                  <span className="shrink-0 opacity-75">t={ev.timeSec.toFixed(1)}s</span>
                  <span className="truncate">{ev.summary}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Parallel Independent Causal Blocking Feynman Diagram */}
        <div className={`rounded-lg border p-3.5 space-y-2.5 ${borderHairline} ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setShowParallelCausal((v) => !v)}
              className={`text-xs font-semibold cursor-pointer ${titleCol}`}
            >
              {showParallelCausal ? '▾ ' : '▸ '}
              Grafo Causal Paralelo (C1 ∥ C2 ∥ C3 ∥ C4) &amp; Sonda ◇ γ_∂H
            </button>
            <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-mono-tabular">
              {(
                [
                  { k: 'virtualProbe', label: '◇ Sonda γ_∂H' },
                  { k: 'channels', label: '∥ Canais' },
                ] as const
              ).map((item) => {
                const mode = feynmanVis[item.k];
                return (
                  <button
                    key={item.k}
                    type="button"
                    onClick={() =>
                      setFeynmanVis((prev) => ({
                        ...prev,
                        [item.k]:
                          prev[item.k] === 'exibir'
                            ? 'destacar'
                            : prev[item.k] === 'destacar'
                              ? 'ocultar'
                              : 'exibir',
                      }))
                    }
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      mode === 'destacar'
                        ? isDark
                          ? 'border-violet-400 bg-violet-500/20 text-violet-200'
                          : 'border-violet-700 bg-violet-50 text-violet-900'
                        : `${borderHairline} ${mutedCol}`
                    }`}
                  >
                    {mode === 'ocultar' ? '◌ ' : mode === 'destacar' ? '◈ ' : '● '}
                    {item.label}
                  </button>
                );
              })}
            </div>
          </div>

          {showParallelCausal && (
            <FeynmanCausalDiagram
              causalGraph={causalGraph}
              virtualParticle={virtualParticle}
              onFocusMetric={onFocusMetric}
              elementVisibility={feynmanVis}
              isDark={isDark}
            />
          )}
        </div>
      </div>
    </div>
  );
}
