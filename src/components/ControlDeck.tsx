import { useState } from 'react';
import {
  ChevronRight,
  Download,
  Eye,
  Film,
  FlaskConical,
  Layers,
  Palette,
  PanelLeftOpen,
  Plus,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Sparkles,
  X,
} from 'lucide-react';
import {
  DIDACTIC_EXAMPLES,
  DidacticExampleId,
  METRIC_LAYER_SUGGESTIONS,
  MetricLayerSuggestion,
} from '../math/didacticExamples';
import { AESTHETIC_PALETTES } from '../math/storyboard';
import {
  AestheticDirectorConfig,
  AestheticPresetId,
  CuriosityTip,
  DirectorToneId,
  DrawStyleId,
  GeneratedManimResult,
  ManifoldPairId,
  ManifoldParams,
  NexusContextState,
  StoryboardAct,
} from '../math/types';
import {
  applyVisualCombo,
  detectActiveComboId,
  GROUNDED_VISUAL_COMBOS,
  VisualComboId,
} from '../math/visualCombos';
import { AnchoredSceneState } from '../math/xmlSchema';
import { ParamSlider } from './ParamSlider';
import { XmlAiWorkbench } from './XmlAiWorkbench';

export type MenuTabId = 'experimentos' | 'roteiro' | 'estetica' | 'xml_ia';
type AestheticSubTab = 'combos' | 'estilo' | 'camadas';

interface ControlDeckProps {
  isOpen: boolean;
  onToggleOpen: () => void;
  activeTab: MenuTabId;
  onChangeTab: (tab: MenuTabId) => void;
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
  onJumpToAct: (index: number) => void;
  onResetDefaults: () => void;
  onApplyScene: (scene: AnchoredSceneState) => void;
  onApplyAiResult: (result: GeneratedManimResult) => void;
  onShowCuriosity: (tip: CuriosityTip) => void;
  isDark: boolean;
}

const MENU_TABS: ReadonlyArray<{
  id: MenuTabId;
  label: string;
  shortLabel: string;
  icon: typeof FlaskConical;
  darkAccent: string;
  lightAccent: string;
}> = [
  {
    id: 'experimentos',
    label: 'Experimentos',
    shortLabel: 'Exp.',
    icon: FlaskConical,
    darkAccent: '#38BDF8',
    lightAccent: '#1E3A8A',
  },
  {
    id: 'roteiro',
    label: 'Roteiro',
    shortLabel: 'Atos',
    icon: Film,
    darkAccent: '#F59E0B',
    lightAccent: '#9A3412',
  },
  {
    id: 'estetica',
    label: 'Estética',
    shortLabel: 'Visual',
    icon: Palette,
    darkAccent: '#5CD0B3',
    lightAccent: '#0F766E',
  },
  {
    id: 'xml_ia',
    label: 'XML & IA',
    shortLabel: 'NEXUS',
    icon: Sparkles,
    darkAccent: '#A78BFA',
    lightAccent: '#5B21B6',
  },
];

export function ControlDeck({
  isOpen,
  onToggleOpen,
  activeTab,
  onChangeTab,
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
  onJumpToAct,
  onResetDefaults,
  onApplyScene,
  onApplyAiResult,
  onShowCuriosity,
  isDark,
}: ControlDeckProps) {
  const [aestheticSubTab, setAestheticSubTab] = useState<AestheticSubTab>('combos');
  const activeComboId = detectActiveComboId(aesthetic);
  const isNexusMode = params.pairId === 'nexus_state_field';

  const updateAct = (index: number, patch: Partial<StoryboardAct>) => {
    const next = acts.map((act, idx) => (idx === index ? { ...act, ...patch } : act));
    onChangeActs(next);
  };

  const toggleLayer = (key: keyof AestheticDirectorConfig['layers']) => {
    onChangeAesthetic({
      ...aesthetic,
      layers: {
        ...aesthetic.layers,
        [key]: !aesthetic.layers[key],
      },
    });
  };

  const palette = AESTHETIC_PALETTES[aesthetic.preset];
  const canoeColor = isDark ? '#F59E0B' : '#9A3412';
  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const drawerBg = isDark ? 'bg-slate-900' : 'bg-[#FAF8F2]';
  const insetBg = isDark ? 'bg-slate-950/70' : 'bg-[#F3EFE4]';
  const mutedText = isDark ? 'text-slate-400' : 'text-stone-700';
  const headingText = isDark ? 'text-slate-100' : 'text-stone-950';

  if (!isOpen) {
    return (
      <aside
        data-testid="expandable-menu-rail"
        aria-label="Menu expansivo recolhido"
        className={`hidden lg:flex w-12 shrink-0 flex-col items-center py-3 gap-2.5 border-r ${borderCol} ${drawerBg} transition-colors duration-200`}
      >
        <button
          type="button"
          data-testid="menu-expand-btn"
          onClick={onToggleOpen}
          title="Expandir menu de experimentos, roteiro, estética e XML/IA"
          className={`p-2 rounded-lg border transition-colors cursor-pointer ${
            isDark
              ? 'border-slate-700 bg-slate-950 text-sky-300 hover:bg-slate-800'
              : 'border-stone-300 bg-[#F3EFE4] text-stone-950 hover:bg-stone-200/80'
          }`}
        >
          <PanelLeftOpen className="w-4 h-4" />
        </button>

        <div className={`w-6 border-t ${borderCol}`} />

        {MENU_TABS.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          const accent = isDark ? item.darkAccent : item.lightAccent;
          return (
            <button
              key={item.id}
              type="button"
              data-testid={`rail-tab-${item.id}`}
              title={`Abrir ${item.label}`}
              onClick={() => {
                onChangeTab(item.id);
                onToggleOpen();
              }}
              className={`p-2 rounded-lg border transition-colors cursor-pointer ${
                active
                  ? isDark
                    ? 'border-slate-700 bg-slate-800'
                    : 'border-stone-400 bg-white'
                  : isDark
                    ? 'border-transparent hover:bg-slate-800/70'
                    : 'border-transparent hover:bg-stone-200/60'
              }`}
              style={{ color: accent }}
            >
              <Icon className="w-4 h-4" />
            </button>
          );
        })}
      </aside>
    );
  }

  return (
    <>
      {/* Backdrop on mobile/tablet when menu drawer is open */}
      <div
        aria-hidden="true"
        onClick={onToggleOpen}
        className="fixed inset-0 z-30 bg-black/45 lg:hidden"
      />

      <aside
        data-testid="expandable-menu-drawer"
        aria-label="Menu expansivo de experimentos e direção"
        className={`fixed inset-y-0 left-0 z-40 w-[360px] max-w-[92vw] lg:static lg:z-auto lg:w-[376px] shrink-0 flex flex-col border-r shadow-2xl lg:shadow-none ${borderCol} ${drawerBg} transition-colors duration-200`}
      >
        {/* Drawer Header */}
        <div className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border-b ${borderCol}`}>
          <div className="flex items-center gap-2 min-w-0">
            <Layers
              className="w-4 h-4 shrink-0"
              style={{ color: isDark ? '#38BDF8' : '#1E3A8A' }}
            />
            <span className={`text-xs font-semibold tracking-tight truncate ${headingText}`}>
              Menu · Experimentos &amp; Direção
            </span>
          </div>
          <button
            type="button"
            data-testid="menu-close-btn"
            onClick={onToggleOpen}
            title="Recolher menu"
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border cursor-pointer whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
            }`}
          >
            <X className="w-3.5 h-3.5" />
            <span>Fechar</span>
          </button>
        </div>

        {/* Segmented Menu Tab Switch */}
        <div className={`p-2.5 border-b ${borderCol}`}>
          <div
            role="tablist"
            aria-label="Seções do menu"
            className={`grid grid-cols-4 gap-1 p-1 rounded-lg border ${
              isDark ? 'bg-slate-950 border-slate-800' : 'bg-[#ECE8DE] border-stone-300'
            }`}
          >
            {MENU_TABS.map((item) => {
              const active = activeTab === item.id;
              const Icon = item.icon;
              const accent = isDark ? item.darkAccent : item.lightAccent;
              return (
                <button
                  key={item.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`menu-tab-${item.id}`}
                  onClick={() => onChangeTab(item.id)}
                  className={`inline-flex items-center justify-center gap-1 px-1.5 py-1.5 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? isDark
                        ? 'bg-slate-800 text-white'
                        : 'bg-white text-stone-950 shadow-xs'
                      : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-stone-700 hover:text-stone-950'
                  }`}
                >
                  <Icon className="w-3 h-3 shrink-0" style={{ color: active ? accent : undefined }} />
                  <span>{item.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {activeTab === 'experimentos' && (
            <div className="space-y-4">
              {/* Manifold / Model Pair Quick Selector */}
              <section className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="menu-manifold-pair-select"
                    className={`text-xs font-semibold ${headingText}`}
                  >
                    Modelo &amp; Par de Variedades
                  </label>
                  <button
                    type="button"
                    onClick={onResetDefaults}
                    className={`text-[11px] underline underline-offset-2 cursor-pointer ${mutedText} hover:opacity-80`}
                  >
                    Restaurar padrão
                  </button>
                </div>
                <select
                  id="menu-manifold-pair-select"
                  value={params.pairId}
                  onChange={(e) =>
                    onChangeParams({ ...params, pairId: e.target.value as ManifoldPairId })
                  }
                  className={`w-full rounded-lg border px-3 py-2 text-xs font-medium outline-none transition-colors ${
                    isDark
                      ? 'bg-slate-950 border-slate-800 text-slate-100 focus:border-sky-500'
                      : 'bg-white border-stone-300 text-stone-950 focus:border-blue-800'
                  }`}
                >
                  <option value="three_body_chaotic">Problema dos 3 Corpos (Velocity-Verlet)</option>
                  <option value="nexus_state_field">NEXUS · Campos &amp; Estados Ramificados</option>
                  <option value="gaussian_hyperbolic">Sino Gaussiano → Sela Hiperbólica</option>
                  <option value="torus_paraboloid">Cúpula Toroidal → Folha Logarítmica</option>
                  <option value="wave_saddle">Onda Harmônica → Paraboloide Convexo</option>
                  <option value="transverse_wave_canoe">Canoa na Onda Transversal</option>
                </select>
              </section>

              <div className={`border-t ${borderCol}`} />

              {/* Published Anchored Didactic Experiments (menu-only access) */}
              <section className="space-y-2.5" data-testid="didactic-examples-menu">
                <div className="flex items-center justify-between gap-2">
                  <h2 className={`text-xs font-semibold uppercase tracking-wide ${headingText}`}>
                    Experimentos Ancorados
                  </h2>
                  <button
                    type="button"
                    data-testid="switch-nexus-full-btn"
                    onClick={onSwitchToFullNexus}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      isNexusMode
                        ? isDark
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-amber-700 bg-amber-100/80 text-amber-950'
                        : isDark
                          ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          : 'border-stone-300 bg-[#F3EFE4] text-stone-900 hover:bg-stone-200/80'
                    }`}
                  >
                    <Sparkles className="w-3 h-3" />
                    <span>Campos &amp; Sinais</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {DIDACTIC_EXAMPLES.map((ex, idx) => {
                    const active = activeExampleId === ex.id && !isNexusMode;
                    const accentColors = isDark
                      ? ['#38BDF8', '#5CD0B3', '#F59E0B', '#FB7185']
                      : ['#1E3A8A', '#0F766E', '#9A3412', '#B91C1C'];
                    const barColor = accentColors[idx % accentColors.length];
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        data-testid={`didactic-example-${ex.id}`}
                        onClick={() => onSelectExample(ex.id)}
                        className={`w-full rounded-lg border p-2.5 text-left transition-colors cursor-pointer flex items-start gap-2.5 ${
                          active
                            ? isDark
                              ? 'border-sky-400 bg-slate-950'
                              : 'border-blue-800 bg-white'
                            : isDark
                              ? 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                              : 'border-stone-300 bg-[#F3EFE4] hover:border-stone-400'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="w-1 self-stretch rounded-full shrink-0"
                          style={{ backgroundColor: barColor }}
                        />
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className={`text-xs font-semibold truncate ${headingText}`}>
                              {ex.shortTitle}
                            </span>
                            <ChevronRight className={`w-3.5 h-3.5 shrink-0 ${mutedText}`} />
                          </div>
                          <p className={`text-[11px] leading-snug ${mutedText}`}>
                            {ex.description}
                          </p>
                          <p className={`text-[10px] font-mono-tabular leading-snug ${mutedText}`}>
                            {ex.didacticPrompt}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              <div className={`border-t ${borderCol}`} />

              {/* Progressive Metric Layer Toggles */}
              <section className="space-y-2">
                <h2 className={`text-xs font-semibold uppercase tracking-wide ${headingText}`}>
                  Camadas Analíticas no Palco
                </h2>
                <div className="grid grid-cols-1 gap-1.5">
                  {METRIC_LAYER_SUGGESTIONS.map((sug) => {
                    const allActive = sug.layerKeys.every((k) => aesthetic.layers[k]);
                    return (
                      <button
                        key={sug.id}
                        type="button"
                        data-testid={`suggest-layer-${sug.id}`}
                        onClick={() => onToggleSuggestion(sug)}
                        title={sug.hint}
                        aria-pressed={allActive}
                        className={`w-full flex items-center justify-between gap-2 rounded-md border px-2.5 py-1.5 text-left text-xs transition-colors cursor-pointer ${
                          allActive
                            ? isDark
                              ? 'border-emerald-500/70 bg-emerald-500/15 text-emerald-200'
                              : 'border-emerald-800 bg-emerald-50 text-emerald-950'
                            : isDark
                              ? 'border-slate-800 bg-slate-950/50 text-slate-300 hover:border-slate-700'
                              : 'border-stone-300 bg-[#F3EFE4] text-stone-800 hover:bg-stone-200/70'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="font-medium truncate">{sug.label}</div>
                          <div className={`text-[10px] truncate ${mutedText}`}>{sug.hint}</div>
                        </div>
                        {allActive ? (
                          <Eye className="w-3.5 h-3.5 shrink-0" />
                        ) : (
                          <Plus className="w-3.5 h-3.5 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            </div>
          )}

          {activeTab === 'roteiro' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className={`text-sm font-semibold ${headingText}`}>
                  Roteiro de Animação por Atos
                </h2>
                <p className={`text-xs ${mutedText}`}>
                  Ajuste a sequência por atos, edite as legendas narrativas e defina a duração de cada segmento.
                </p>
              </div>

              <div className="space-y-3">
                {acts.map((act, idx) => {
                  const isActive = idx === activeActIndex;
                  return (
                    <div
                      key={act.id}
                      className={`rounded-lg border p-3 space-y-2.5 transition-colors ${
                        isActive
                          ? isDark
                            ? 'border-amber-400/60 bg-slate-950/90'
                            : 'border-amber-700 bg-amber-50/70'
                          : `${borderCol} ${insetBg}`
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onJumpToAct(idx)}
                          className={`text-left text-xs font-semibold cursor-pointer hover:underline ${
                            isActive
                              ? isDark
                                ? 'text-amber-300'
                                : 'text-amber-900'
                              : headingText
                          }`}
                        >
                          {act.index}. {act.title}
                        </button>
                        <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                          <input
                            type="checkbox"
                            checked={act.enabled}
                            onChange={(e) => updateAct(idx, { enabled: e.target.checked })}
                            className="rounded cursor-pointer"
                          />
                          <span className={mutedText}>Ativo</span>
                        </label>
                      </div>

                      <div className="flex flex-col gap-1">
                        <label
                          htmlFor={`act-caption-${act.id}`}
                          className={`text-xs ${mutedText}`}
                        >
                          Legenda / Direção do Ato
                        </label>
                        <textarea
                          id={`act-caption-${act.id}`}
                          rows={3}
                          value={act.caption}
                          onChange={(e) => updateAct(idx, { caption: e.target.value })}
                          className={`w-full rounded-md border px-2.5 py-1.5 text-xs leading-relaxed outline-none resize-none ${
                            isDark
                              ? 'bg-slate-900 border-slate-800 text-slate-200 focus:border-sky-500'
                              : 'bg-white border-stone-300 text-stone-950 focus:border-blue-800'
                          }`}
                        />
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <ParamSlider
                          id={`act-dur-${act.id}`}
                          label="Duração"
                          value={act.durationSec}
                          min={2}
                          max={12}
                          step={0.5}
                          unit="s"
                          precision={1}
                          accentColor={palette.homotopyStroke}
                          onChange={(v) => updateAct(idx, { durationSec: v })}
                          isDark={isDark}
                        />
                        <ParamSlider
                          id={`act-t-${act.id}`}
                          label="Alvo t"
                          value={act.targetHomotopyT}
                          min={0}
                          max={1}
                          step={0.05}
                          accentColor={palette.homotopyStroke}
                          onChange={(v) => updateAct(idx, { targetHomotopyT: v })}
                          isDark={isDark}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {activeTab === 'estetica' && (
            <div className="space-y-4">
              <div
                role="tablist"
                aria-label="Subgrupos de estética"
                className={`grid grid-cols-3 gap-1 p-1 rounded-lg border ${
                  isDark ? 'bg-slate-950/90 border-slate-800' : 'bg-[#ECE8DE] border-stone-300'
                }`}
              >
                {(
                  [
                    { id: 'combos', label: 'Combos & Dados' },
                    { id: 'estilo', label: 'Estilo & Traço' },
                    { id: 'camadas', label: 'Camadas 3D' },
                  ] as const
                ).map((st) => {
                  const active = aestheticSubTab === st.id;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      data-testid={`aesthetic-subtab-${st.id}`}
                      onClick={() => setAestheticSubTab(st.id)}
                      className={`px-2 py-1.5 text-[11px] font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                        active
                          ? isDark
                            ? 'bg-slate-800 text-sky-300'
                            : 'bg-white text-stone-950 shadow-xs'
                          : mutedText
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>

              {aestheticSubTab === 'combos' && (
                <div className="space-y-4">
                  <section className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className={`text-sm font-semibold ${headingText}`}>
                        Combos Visuais Fundamentados
                      </h2>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="remix-combo-btn"
                          onClick={onRemixVisualCombo}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                            isDark
                              ? 'border-sky-500/60 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
                              : 'border-blue-800/60 bg-blue-50 text-blue-900 hover:bg-blue-100'
                          }`}
                        >
                          <Shuffle className="w-3 h-3" />
                          <span>Remix</span>
                        </button>
                        <button
                          type="button"
                          data-testid="reset-combo-btn"
                          onClick={onResetVisualCombo}
                          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer ${
                            isDark
                              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                              : 'border-stone-300 text-stone-800 hover:bg-stone-200/70'
                          }`}
                        >
                          <RotateCcw className="w-3 h-3" />
                          <span>Reset</span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2">
                      {GROUNDED_VISUAL_COMBOS.map((combo) => {
                        const selected = activeComboId === (combo.id as VisualComboId);
                        return (
                          <button
                            key={combo.id}
                            type="button"
                            data-testid={`combo-card-${combo.id}`}
                            onClick={() => onChangeAesthetic(applyVisualCombo(aesthetic, combo.id))}
                            className={`flex items-start justify-between gap-3 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                              selected
                                ? isDark
                                  ? 'border-sky-400 bg-slate-950'
                                  : 'border-blue-800 bg-white'
                                : isDark
                                  ? 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
                                  : 'border-stone-300 bg-[#F3EFE4] hover:border-stone-400'
                            }`}
                          >
                            <div className="space-y-0.5 min-w-0">
                              <div className={`text-xs font-semibold ${headingText}`}>
                                {combo.label}
                              </div>
                              <div className={`text-[11px] leading-snug ${mutedText}`}>
                                {combo.subtitle}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 pt-0.5 shrink-0" aria-hidden="true">
                              {combo.swatches.map((hex, idx) => (
                                <span
                                  key={idx}
                                  className="w-3 h-3 rounded-xs border border-black/20"
                                  style={{ background: hex }}
                                />
                              ))}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <div className={`border-t ${borderCol}`} />

                  <section className="space-y-2.5">
                    <h2 className={`text-sm font-semibold ${headingText}`}>
                      Exportar Dados da Sessão
                    </h2>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="user-export-email"
                        className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-stone-800'}`}
                      >
                        E-mail do Usuário Vinculado
                      </label>
                      <input
                        id="user-export-email"
                        type="email"
                        value={userEmail}
                        onChange={(e) => onChangeUserEmail(e.target.value)}
                        placeholder="bruno@axio.eng.br"
                        className={`w-full rounded-md border px-2.5 py-1.5 text-xs font-mono-tabular outline-none ${
                          isDark
                            ? 'bg-slate-950 border-slate-800 text-slate-100 focus:border-sky-500'
                            : 'bg-white border-stone-300 text-stone-950 focus:border-blue-800'
                        }`}
                      />
                    </div>
                    <button
                      type="button"
                      data-testid="download-user-bundle-btn"
                      onClick={onDownloadUserPackage}
                      className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-emerald-500/15 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/25'
                          : 'bg-emerald-50 border-emerald-700 text-emerald-950 hover:bg-emerald-100'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar Pacote JSON + XML ({userEmail || 'bruno@axio.eng.br'})</span>
                    </button>
                    <button
                      type="button"
                      data-testid="control-download-ipynb-btn"
                      onClick={onDownloadNotebook}
                      className={`w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold rounded-md border transition-colors cursor-pointer ${
                        isDark
                          ? 'bg-sky-500/15 border-sky-400/60 text-sky-300 hover:bg-sky-500/25'
                          : 'bg-blue-50 border-blue-800 text-blue-950 hover:bg-blue-100'
                      }`}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Baixar Jupyter Segmentado (.ipynb)</span>
                    </button>
                  </section>
                </div>
              )}

              {aestheticSubTab === 'estilo' && (
                <div className="space-y-5">
                  <section className="space-y-2.5">
                    <h2 className={`text-sm font-semibold ${headingText}`}>
                      Estética Visual &amp; Paleta
                    </h2>
                    <div className="grid grid-cols-1 gap-2">
                      {(Object.keys(AESTHETIC_PALETTES) as AestheticPresetId[]).map((presetKey) => {
                        const p = AESTHETIC_PALETTES[presetKey];
                        const selected = aesthetic.preset === presetKey;
                        return (
                          <button
                            key={presetKey}
                            type="button"
                            onClick={() =>
                              onChangeAesthetic({
                                ...aesthetic,
                                preset: presetKey,
                                realism:
                                  presetKey === 'realistic'
                                    ? 0.85
                                    : presetKey === 'blueprint'
                                      ? 0.15
                                      : aesthetic.realism,
                              })
                            }
                            className={`flex items-start justify-between gap-3 rounded-lg border p-2.5 text-left transition-colors cursor-pointer ${
                              selected
                                ? isDark
                                  ? 'border-sky-400 bg-slate-950'
                                  : 'border-blue-800 bg-white'
                                : isDark
                                  ? 'border-slate-800 bg-slate-950/40 hover:border-slate-700'
                                  : 'border-stone-300 bg-[#F3EFE4] hover:border-stone-400'
                            }`}
                          >
                            <div className="space-y-0.5">
                              <div className={`text-xs font-semibold ${headingText}`}>
                                {p.label}
                              </div>
                              <div className={`text-xs leading-snug ${mutedText}`}>
                                {p.description}
                              </div>
                            </div>
                            <div className="flex items-center gap-1 pt-0.5 shrink-0" aria-hidden="true">
                              <span
                                className="w-3 h-3 rounded-xs border border-black/20"
                                style={{ background: p.canvasBg }}
                              />
                              <span className="w-3 h-3 rounded-xs" style={{ background: p.m0Stroke }} />
                              <span
                                className="w-3 h-3 rounded-xs"
                                style={{ background: p.homotopyStroke }}
                              />
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </section>

                  <div className={`border-t ${borderCol}`} />

                  <section className="space-y-3">
                    <h2 className={`text-sm font-semibold ${headingText}`}>
                      Realismo, Desenho &amp; Tom
                    </h2>

                    <ParamSlider
                      id="slider-realism"
                      label="Realismo de Superfície (Wireframe → Phong)"
                      value={aesthetic.realism * 100}
                      min={0}
                      max={100}
                      step={5}
                      unit="%"
                      precision={0}
                      accentColor={palette.m0Stroke}
                      onChange={(v) => onChangeAesthetic({ ...aesthetic, realism: v / 100 })}
                      isDark={isDark}
                    />

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="select-draw-style"
                        className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-stone-800'}`}
                      >
                        Estilo de Desenho
                      </label>
                      <select
                        id="select-draw-style"
                        value={aesthetic.drawStyle}
                        onChange={(e) =>
                          onChangeAesthetic({
                            ...aesthetic,
                            drawStyle: e.target.value as DrawStyleId,
                          })
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-xs font-medium outline-none ${
                          isDark
                            ? 'bg-slate-950 border-slate-800 text-slate-100'
                            : 'bg-white border-stone-300 text-stone-950'
                        }`}
                      >
                        <option value="vector">Precisão Vetorial (Limpo)</option>
                        <option value="chalk">Giz &amp; Grafite Texturizado</option>
                        <option value="calligraphic">Traço Caligráfico Orgânico</option>
                      </select>
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="select-tone"
                        className={`text-xs font-medium ${isDark ? 'text-slate-300' : 'text-stone-800'}`}
                      >
                        Tom &amp; Ritmo Cinematográfico
                      </label>
                      <select
                        id="select-tone"
                        value={aesthetic.tone}
                        onChange={(e) =>
                          onChangeAesthetic({ ...aesthetic, tone: e.target.value as DirectorToneId })
                        }
                        className={`w-full rounded-lg border px-3 py-2 text-xs font-medium outline-none ${
                          isDark
                            ? 'bg-slate-950 border-slate-800 text-slate-100'
                            : 'bg-white border-stone-300 text-stone-950'
                        }`}
                      >
                        <option value="contemplativo">Contemplativo (Suavização Quíntica)</option>
                        <option value="didatico">Didático (Equilibrado)</option>
                        <option value="rigoroso">Rigoroso / Direto (Transição Rápida)</option>
                      </select>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <ParamSlider
                        id="slider-stroke-width"
                        label="Espessura Traço"
                        value={aesthetic.strokeWidth}
                        min={0.7}
                        max={2.4}
                        step={0.1}
                        unit="px"
                        precision={1}
                        accentColor={palette.m0Stroke}
                        onChange={(v) => onChangeAesthetic({ ...aesthetic, strokeWidth: v })}
                        isDark={isDark}
                      />
                      <ParamSlider
                        id="slider-mesh-density"
                        label="Resolução Malha"
                        value={aesthetic.meshDensity}
                        min={10}
                        max={24}
                        step={2}
                        precision={0}
                        accentColor={palette.m1Stroke}
                        onChange={(v) => onChangeAesthetic({ ...aesthetic, meshDensity: v })}
                        isDark={isDark}
                      />
                    </div>
                  </section>
                </div>
              )}

              {aestheticSubTab === 'camadas' && (
                <section className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h2 className={`text-sm font-semibold ${headingText}`}>
                      Camadas Geométricas Visíveis
                    </h2>
                    <button
                      type="button"
                      onClick={onResetVisualCombo}
                      className={`inline-flex items-center gap-1 text-[11px] underline cursor-pointer ${mutedText}`}
                    >
                      <RefreshCw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    {(
                      [
                        { key: 'showM0', label: 'Variedade M₀', color: palette.m0Stroke },
                        { key: 'showM1', label: 'Variedade M₁', color: palette.m1Stroke },
                        { key: 'showHomotopy', label: 'Homotopia H(t)', color: palette.homotopyStroke },
                        {
                          key: 'showTangentPlane',
                          label: 'Plano Tangente T_p₀',
                          color: palette.tangentPlaneStroke,
                        },
                        {
                          key: 'showHyperplane',
                          label: 'Hiperplano ∂H & n',
                          color: palette.hyperplaneStroke,
                        },
                        { key: 'showSparseFibers', label: 'Estrutura CSR', color: palette.sparseColor },
                        {
                          key: 'showHamiltonianOrbit',
                          label: 'Órbita Simplética',
                          color: palette.hamiltonianColor,
                        },
                        {
                          key: 'showVirtualParticle',
                          label: 'Sonda (γ_∂H)',
                          color: isDark ? '#A78BFA' : '#5B21B6',
                        },
                        { key: 'showNexusBranches', label: 'Ramos NEXUS', color: palette.m0Stroke },
                        {
                          key: 'showThreeBodies',
                          label: '3 Corpos Gravitacionais',
                          color: palette.m1Stroke,
                        },
                        { key: 'showPaperMap', label: 'Mapa Deformável', color: palette.homotopyStroke },
                        { key: 'showCanoe', label: 'Canoa Madeira 3D', color: canoeColor },
                      ] as const
                    ).map((layer) => (
                      <label
                        key={layer.key}
                        className={`flex items-center gap-2 rounded-md border px-2.5 py-1.5 cursor-pointer ${
                          isDark
                            ? 'border-slate-800 text-slate-300'
                            : 'border-stone-300 bg-[#F3EFE4] text-stone-900'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={aesthetic.layers[layer.key]}
                          onChange={() => toggleLayer(layer.key)}
                          style={{ accentColor: layer.color }}
                          className="cursor-pointer"
                        />
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-1 rounded-xs shrink-0"
                          style={{ background: layer.color }}
                        />
                        <span className="truncate">{layer.label}</span>
                      </label>
                    ))}
                  </div>
                  <div className="flex items-center gap-4 pt-1 text-xs">
                    <label className={`flex items-center gap-2 cursor-pointer ${mutedText}`}>
                      <input
                        type="checkbox"
                        checked={aesthetic.showGrid}
                        onChange={() =>
                          onChangeAesthetic({ ...aesthetic, showGrid: !aesthetic.showGrid })
                        }
                      />
                      Grade Cartesiana
                    </label>
                    <label className={`flex items-center gap-2 cursor-pointer ${mutedText}`}>
                      <input
                        type="checkbox"
                        checked={aesthetic.showLabels}
                        onChange={() =>
                          onChangeAesthetic({ ...aesthetic, showLabels: !aesthetic.showLabels })
                        }
                      />
                      Rótulos Vetoriais
                    </label>
                  </div>
                </section>
              )}
            </div>
          )}

          {activeTab === 'xml_ia' && (
            <XmlAiWorkbench
              params={params}
              aesthetic={aesthetic}
              acts={acts}
              nexusContext={nexusContext}
              onChangeNexusContext={onChangeNexusContext}
              focusedSignalId={focusedSignalId}
              onFocusSignalId={onFocusSignalId}
              onApplyScene={onApplyScene}
              onApplyAiResult={onApplyAiResult}
              onShowCuriosity={onShowCuriosity}
              isDark={isDark}
            />
          )}
        </div>
      </aside>
    </>
  );
}
