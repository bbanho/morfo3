import { useState } from 'react';
import {
  FsmSimulationSnapshot,
  NOMAD_ROLES,
} from '../math/fsmEngine';
import {
  AestheticDirectorConfig,
  BackgroundHypothesis,
  CuriosityTip,
  GeneratedManimResult,
  ManifoldParams,
  NexusContextState,
  StoryboardAct,
} from '../math/types';
import { AnchoredSceneState } from '../math/xmlSchema';
import { XmlAiWorkbench } from './XmlAiWorkbench';

export type ThemeMode = 'sistema' | 'claro' | 'escuro';

interface ConfigBridgePageProps {
  fsmSnapshot: FsmSimulationSnapshot;
  lastExplorerSyncAt: string | null;
  onBroadcastExplorerSync: () => void;
  bgAgentEnabled: boolean;
  onToggleBgAgent: (enabled: boolean) => void;
  bgAgentLoading: boolean;
  bgHypotheses: BackgroundHypothesis[];
  onRefreshHypotheses: () => void;
  onApplyHypothesis: (hyp: BackgroundHypothesis) => void;
  themeMode: ThemeMode;
  onChangeThemeMode: (mode: ThemeMode) => void;
  userEmail: string;
  onChangeUserEmail: (email: string) => void;
  onDownloadUserPackage: () => void;
  onDownloadNotebook: () => void;
  params: ManifoldParams;
  aesthetic: AestheticDirectorConfig;
  acts: StoryboardAct[];
  nexusContext: NexusContextState;
  onChangeNexusContext: (next: NexusContextState) => void;
  focusedSignalId: string | null;
  onFocusSignalId: (id: string | null) => void;
  onApplyScene: (scene: AnchoredSceneState) => void;
  onApplyAiResult: (result: GeneratedManimResult) => void;
  onShowCuriosity: (tip: CuriosityTip) => void;
  isDark: boolean;
}

export function ConfigBridgePage({
  fsmSnapshot,
  lastExplorerSyncAt,
  onBroadcastExplorerSync,
  bgAgentEnabled,
  onToggleBgAgent,
  bgAgentLoading,
  bgHypotheses,
  onRefreshHypotheses,
  onApplyHypothesis,
  themeMode,
  onChangeThemeMode,
  userEmail,
  onChangeUserEmail,
  onDownloadUserPackage,
  onDownloadNotebook,
  params,
  aesthetic,
  acts,
  nexusContext,
  onChangeNexusContext,
  focusedSignalId,
  onFocusSignalId,
  onApplyScene,
  onApplyAiResult,
  onShowCuriosity,
  isDark,
}: ConfigBridgePageProps) {
  const [showRolesTable, setShowRolesTable] = useState(false);

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const cardBg = isDark ? 'bg-slate-900/70' : 'bg-white';
  const insetBg = isDark ? 'bg-slate-950/80 border-slate-800' : 'bg-[#FAF8F2] border-stone-300';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';
  const monoCol = isDark ? 'text-slate-200' : 'text-stone-900';

  return (
    <div
      data-testid="config-bridge-page"
      className="flex-1 p-4 sm:p-6 max-w-[1400px] w-full mx-auto space-y-5"
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card 1: NEXUS <-> Explorer Bridge */}
        <section className={`rounded-xl border p-4 space-y-3 ${borderCol} ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={`text-sm font-semibold ${titleCol}`}>
                ⇄ Ponte Operacional NEXUS ↔ Explorer
              </h2>
              <p className={`text-[11px] ${mutedCol}`}>
                Barramento BroadcastChannel (&apos;nexus-homotopy-bridge&apos;) · SQLite WAL cursor {fsmSnapshot.explorerSyncPayload.busCursor}
              </p>
            </div>
            <button
              type="button"
              data-testid="sync-explorer-now-btn"
              onClick={onBroadcastExplorerSync}
              className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap ${
                isDark
                  ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                  : 'bg-blue-800 text-white hover:bg-blue-900'
              }`}
            >
              ⇄ Sincronizar Explorer
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs font-mono-tabular">
            <div className={`rounded-lg border p-2 ${insetBg}`}>
              <div className={`text-[10px] ${mutedCol}`}>Pool AQ.</div>
              <div className={`font-semibold ${titleCol}`}>
                {fsmSnapshot.pools.aqPoolReady}/{fsmSnapshot.pools.aqPoolTotal}
              </div>
            </div>
            <div className={`rounded-lg border p-2 ${insetBg}`}>
              <div className={`text-[10px] ${mutedCol}`}>Pool Gemini</div>
              <div className={`font-semibold ${titleCol}`}>
                {fsmSnapshot.pools.geminiPoolReady}
              </div>
            </div>
            <div className={`rounded-lg border p-2 ${insetBg}`}>
              <div className={`text-[10px] ${mutedCol}`}>RetryBudget</div>
              <div className={`font-semibold ${titleCol}`}>
                {fsmSnapshot.pools.retryBudget}
              </div>
            </div>
            <div className={`rounded-lg border p-2 ${insetBg}`}>
              <div className={`text-[10px] ${mutedCol}`}>Lease hb</div>
              <div className={`font-semibold ${titleCol}`}>
                #{fsmSnapshot.pools.leaseHeartbeat}
              </div>
            </div>
          </div>

          <div className={`rounded-lg border p-2.5 space-y-1.5 ${insetBg}`}>
            <div className="flex items-center justify-between text-[11px] font-mono-tabular">
              <span className={mutedCol}>Payload enviado ao Explorer</span>
              <span className={mutedCol}>
                {lastExplorerSyncAt ? `Último envio: ${lastExplorerSyncAt}` : 'Canal ativo em tempo real'}
              </span>
            </div>
            <pre className={`text-[11px] font-mono-tabular overflow-x-auto leading-relaxed ${monoCol}`}>
              {JSON.stringify(fsmSnapshot.explorerSyncPayload, null, 2)}
            </pre>
          </div>

          <div className="flex items-center justify-between">
            <span className={`text-xs font-medium ${titleCol}`}>
              Papéis Nomad &amp; Invariantes ({NOMAD_ROLES.length})
            </span>
            <button
              type="button"
              onClick={() => setShowRolesTable((v) => !v)}
              className={`text-[11px] underline underline-offset-2 cursor-pointer ${mutedCol}`}
            >
              {showRolesTable ? 'Ocultar' : 'Ver mais'}
            </button>
          </div>

          {showRolesTable && (
            <div className={`rounded-lg border divide-y text-[11px] ${insetBg}`}>
              {NOMAD_ROLES.map((r) => (
                <div key={r.role} className={`p-2 space-y-0.5 ${borderCol}`}>
                  <div className="flex items-center justify-between font-mono-tabular">
                    <span className={`font-semibold ${titleCol}`}>{r.role}</span>
                    <span className={mutedCol}>{r.nomadKey}</span>
                  </div>
                  <div className={mutedCol}>{r.spec}</div>
                  <div className={`font-mono-tabular text-[10px] ${monoCol}`}>{r.invariants}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Card 2: Background Hypothesis Agents + Preferences + Exports */}
        <section className={`rounded-xl border p-4 space-y-4 ${borderCol} ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className={`text-sm font-semibold ${titleCol}`}>
                ◇ Agentes de Hipóteses em Background
              </h2>
              <p className={`text-[11px] ${mutedCol}`}>
                Sugerem hipóteses de teste quando há bloqueios FSM ou deriva simplética elevada.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={bgAgentEnabled}
                  onChange={(e) => onToggleBgAgent(e.target.checked)}
                />
                <span className={titleCol}>Ativo</span>
              </label>
              <button
                type="button"
                data-testid="refresh-hypotheses-btn"
                onClick={onRefreshHypotheses}
                disabled={bgAgentLoading}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg border cursor-pointer disabled:opacity-50 ${
                  isDark
                    ? 'border-slate-700 bg-slate-950 text-sky-300 hover:bg-slate-800'
                    : 'border-stone-300 bg-[#FAF8F2] text-blue-900 hover:bg-stone-200/70'
                }`}
              >
                {bgAgentLoading ? 'Gerando…' : '↺ Gerar Hipóteses'}
              </button>
            </div>
          </div>

          <div className="space-y-2">
            {bgHypotheses.length === 0 ? (
              <div className={`rounded-lg border border-dashed p-3 text-xs ${borderCol} ${mutedCol}`}>
                Nenhuma hipótese pendente. Clique em &ldquo;↺ Gerar Hipóteses&rdquo; ou simule um bloqueio/deriva.
              </div>
            ) : (
              bgHypotheses.map((hyp) => (
                <div
                  key={hyp.id}
                  data-testid={`hypothesis-card-${hyp.id}`}
                  className={`rounded-lg border p-2.5 flex items-start justify-between gap-3 ${insetBg}`}
                >
                  <div className="space-y-0.5 min-w-0">
                    <div className={`text-xs font-semibold ${titleCol}`}>
                      ◇ {hyp.title}
                    </div>
                    <p className={`text-[11px] leading-snug ${mutedCol}`}>{hyp.rationale}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onApplyHypothesis(hyp)}
                    className={`px-2.5 py-1 text-[11px] font-semibold rounded-md cursor-pointer shrink-0 whitespace-nowrap ${
                      isDark
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-blue-800 text-white hover:bg-blue-900'
                    }`}
                  >
                    ▸ Aplicar Hipótese
                  </button>
                </div>
              ))
            )}
          </div>

          <div className={`border-t pt-3 space-y-3 ${borderCol}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`text-xs font-semibold ${titleCol}`}>Tema &amp; Atalhos</span>
              <div className="inline-flex items-center gap-1 rounded-lg p-0.5 border border-inherit">
                {(['escuro', 'claro', 'sistema'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangeThemeMode(m)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer capitalize ${
                      themeMode === m
                        ? isDark
                          ? 'bg-slate-800 text-white'
                          : 'bg-stone-900 text-white'
                        : mutedCol
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className={`rounded-lg border p-2.5 text-[11px] font-mono-tabular grid grid-cols-1 sm:grid-cols-2 gap-1.5 ${insetBg}`}>
              <div><span className={titleCol}>Shift + Setas / Alt+Arrasto:</span> {mutedCol && 'Transladar plano'}</div>
              <div><span className={titleCol}>Ctrl + + / − / 0:</span> Zoom &amp; Reset</div>
              <div><span className={titleCol}>Pinça (2 dedos):</span> Zoom contínuo</div>
              <div><span className={titleCol}>Home / Espaço:</span> Ir p/ t=0 / Pausar</div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto] gap-2 items-center">
              <input
                type="email"
                aria-label="E-mail do Usuário Vinculado"
                value={userEmail}
                onChange={(e) => onChangeUserEmail(e.target.value)}
                placeholder="bruno@axio.eng.br"
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-mono-tabular outline-none ${insetBg} ${titleCol}`}
              />
              <button
                type="button"
                onClick={onDownloadUserPackage}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                  isDark
                    ? 'border-slate-700 text-emerald-300 hover:bg-slate-800'
                    : 'border-stone-300 bg-[#FAF8F2] text-emerald-900 hover:bg-stone-200/70'
                }`}
              >
                ↓ JSON + XML
              </button>
              <button
                type="button"
                onClick={onDownloadNotebook}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                  isDark
                    ? 'border-slate-700 text-sky-300 hover:bg-slate-800'
                    : 'border-stone-300 bg-[#FAF8F2] text-blue-900 hover:bg-stone-200/70'
                }`}
              >
                ↓ Jupyter .ipynb
              </button>
            </div>
          </div>
        </section>
      </div>

      {/* Consolidated XML & AI Modeling Workbench */}
      <section className={`rounded-xl border p-4 ${borderCol} ${cardBg}`}>
        <div className="mb-3">
          <h2 className={`text-sm font-semibold ${titleCol}`}>
            ∑ Editor XML Ancorado &amp; Modelagem IA (LngNatural)
          </h2>
          <p className={`text-[11px] ${mutedCol}`}>
            Importe/edite XML ou descreva fenômenos em linguagem natural para ajustar os parâmetros físicos.
          </p>
        </div>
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
      </section>
    </div>
  );
}
