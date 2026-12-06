import { useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  GitCompare,
  History,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  computeSnapshotDiff,
  StateSnapshot,
} from '../math/stateHistory';

interface StateHistoryProps {
  snapshots: StateSnapshot[];
  currentSnapshot: StateSnapshot;
  expanded: boolean;
  onToggleExpanded: () => void;
  onSaveSnapshot: (label?: string) => void;
  onRestoreSnapshot: (snapshot: StateSnapshot) => void;
  onDeleteSnapshot: (id: string) => void;
  onClearHistory: () => void;
  isDark: boolean;
}

function formatSigned(val: number, digits = 3, suffix = ''): string {
  const sign = val > 0 ? '+' : '';
  return `${sign}${val.toFixed(digits)}${suffix}`;
}

export function StateHistory({
  snapshots,
  currentSnapshot,
  expanded,
  onToggleExpanded,
  onSaveSnapshot,
  onRestoreSnapshot,
  onDeleteSnapshot,
  onClearHistory,
  isDark,
}: StateHistoryProps) {
  const [draftLabel, setDraftLabel] = useState<string>('');
  const [compareIds, setCompareIds] = useState<[string | null, string | null]>([null, null]);
  const [showMatrixDiff, setShowMatrixDiff] = useState<boolean>(false);

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const panelBg = isDark ? 'bg-slate-950/95' : 'bg-[#FAF8F2]';
  const cardBg = isDark ? 'bg-slate-900/75' : 'bg-[#F4F1E8]';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';
  const monoCol = isDark ? 'text-slate-200' : 'text-stone-900';

  const resolvedCompare = useMemo(() => {
    const snapA = snapshots.find((s) => s.id === compareIds[0]) ?? snapshots[0] ?? null;
    const snapB =
      (compareIds[1] ? snapshots.find((s) => s.id === compareIds[1]) : null) ??
      currentSnapshot;
    if (!snapA) return null;
    return {
      base: snapA,
      target: snapB,
      targetIsCurrent: snapB.id === currentSnapshot.id,
      diff: computeSnapshotDiff(snapA, snapB),
    };
  }, [snapshots, compareIds, currentSnapshot]);

  const toggleCompareSelection = (id: string) => {
    setCompareIds(([a, b]) => {
      if (a === id) return [b, null];
      if (b === id) return [a, null];
      if (!a) return [id, b];
      return [a, id];
    });
  };

  if (!expanded) {
    return (
      <aside
        data-testid="state-history-collapsed"
        aria-label="Histórico de Estados recolhido"
        className={`hidden xl:flex flex-col items-center justify-between py-3 px-1.5 border-l ${borderCol} ${
          isDark ? 'bg-slate-900/70' : 'bg-[#FAF8F2]'
        }`}
      >
        <button
          type="button"
          data-testid="state-history-expand-btn"
          onClick={onToggleExpanded}
          title="Expandir histórico de estados e comparação"
          className={`flex flex-col items-center gap-2 py-2 px-1 rounded-md border transition-colors cursor-pointer ${
            isDark
              ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
              : 'border-stone-300 text-stone-900 hover:bg-stone-200/70'
          }`}
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <History className="w-4 h-4" />
          <span
            className="text-[11px] font-medium tracking-wide"
            style={{ writingMode: 'vertical-rl', transform: 'rotate(180deg)' }}
          >
            Histórico ({snapshots.length})
          </span>
        </button>

        <button
          type="button"
          data-testid="quick-save-snapshot-rail-btn"
          onClick={() => onSaveSnapshot()}
          title="Salvar snapshot atual no histórico"
          className={`p-1.5 rounded-md border transition-colors cursor-pointer ${
            isDark
              ? 'border-sky-500/50 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25'
              : 'border-blue-600/50 bg-blue-50 text-blue-800 hover:bg-blue-100'
          }`}
        >
          <Camera className="w-3.5 h-3.5" />
        </button>
      </aside>
    );
  }

  return (
    <aside
      data-testid="state-history-drawer"
      aria-label="Histórico de Estados e Comparação"
      className={`w-full xl:w-[372px] shrink-0 flex flex-col border-t xl:border-t-0 xl:border-l ${borderCol} ${panelBg}`}
    >
      {/* Header */}
      <div className={`flex items-center justify-between gap-2 px-3.5 py-2.5 border-b ${borderCol}`}>
        <div className="flex items-center gap-2 min-w-0">
          <History className={`w-4 h-4 shrink-0 ${isDark ? 'text-sky-400' : 'text-blue-700'}`} />
          <div className="min-w-0">
            <h2 className={`text-xs font-semibold truncate ${titleCol}`}>
              StateHistory · Snapshots ({snapshots.length})
            </h2>
            <div className={`text-[10px] font-mono-tabular truncate ${mutedCol}`}>
              Linha do tempo reversível
            </div>
          </div>
        </div>
        <button
          type="button"
          data-testid="state-history-collapse-btn"
          onClick={onToggleExpanded}
          title="Recolher lista lateral"
          className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border cursor-pointer ${
            isDark
              ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
              : 'border-stone-300 text-stone-800 hover:bg-stone-200/70'
          }`}
        >
          <ChevronRight className="w-3.5 h-3.5" />
          <span>Recolher</span>
        </button>
      </div>

      {/* Capture Snapshot Controls */}
      <div className={`p-3 border-b space-y-2 ${borderCol}`}>
        <div className="flex items-center gap-1.5">
          <input
            type="text"
            value={draftLabel}
            onChange={(e) => setDraftLabel(e.target.value)}
            placeholder="Rótulo do snapshot (opcional)..."
            data-testid="snapshot-label-input"
            className={`flex-1 min-w-0 rounded-md border px-2.5 py-1.5 text-xs outline-none ${
              isDark
                ? 'bg-slate-900 border-slate-800 text-slate-100 focus:border-sky-500'
                : 'bg-white border-stone-300 text-stone-950 focus:border-blue-800'
            }`}
          />
          <button
            type="button"
            data-testid="save-snapshot-btn"
            onClick={() => {
              onSaveSnapshot(draftLabel);
              setDraftLabel('');
            }}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
              isDark
                ? 'bg-sky-500/20 border-sky-400/70 text-sky-200 hover:bg-sky-500/30'
                : 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Salvar</span>
          </button>
        </div>
        <div className="flex items-center justify-between text-[11px]">
          <span className={mutedCol}>
            Selecione 1 (vs Atual) ou 2 (A vs B) para diff
          </span>
          {snapshots.length > 0 && (
            <button
              type="button"
              data-testid="clear-history-btn"
              onClick={() => {
                setCompareIds([null, null]);
                onClearHistory();
              }}
              className={`underline underline-offset-2 cursor-pointer ${mutedCol} hover:text-rose-500`}
            >
              Limpar
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Snapshot List */}
      <div
        data-testid="snapshot-list"
        className="max-h-[290px] overflow-y-auto p-3 space-y-2"
      >
        {snapshots.length === 0 ? (
          <div
            className={`rounded-md border border-dashed p-3 text-xs text-center ${borderCol} ${mutedCol}`}
          >
            Nenhum snapshot salvo. Clique em <strong>Salvar</strong> para registrar o estado FSM e Jacobiano atuais.
          </div>
        ) : (
          snapshots.map((snap) => {
            const isSlotA = compareIds[0] === snap.id;
            const isSlotB = compareIds[1] === snap.id;
            const selected = isSlotA || isSlotB;

            return (
              <div
                key={snap.id}
                data-testid={`snapshot-item-${snap.id}`}
                className={`rounded-md border p-2.5 space-y-1.5 text-xs transition-colors ${
                  selected
                    ? isDark
                      ? 'border-sky-400 bg-sky-950/30'
                      : 'border-blue-700 bg-blue-50/60'
                    : `${borderCol} ${cardBg}`
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`font-semibold truncate ${titleCol}`}>{snap.label}</div>
                    <div className={`text-[10px] font-mono-tabular ${mutedCol}`}>
                      {new Date(snap.createdAt).toLocaleTimeString('pt-BR')} ·{' '}
                      {snap.fsmSnapshot ? snap.fsmSnapshot.scenarioId : snap.params.pairId}
                    </div>
                  </div>
                  <span
                    className={`font-mono-tabular text-[10px] font-semibold shrink-0 ${
                      snap.metrics.broken || (snap.fsmSnapshot?.blockedNodeIds.length ?? 0) > 0
                        ? 'text-rose-500'
                        : isDark
                          ? 'text-emerald-400'
                          : 'text-emerald-700'
                    }`}
                  >
                    {snap.fsmSnapshot
                      ? `${snap.fsmSnapshot.envelopeDecision} · t=${snap.fsmSnapshot.timeSec.toFixed(1)}s`
                      : `p=${snap.metrics.pPercent.toFixed(1)}%`}
                  </span>
                </div>

                {snap.fsmSnapshot && (
                  <div className={`font-mono-tabular text-[10px] truncate ${monoCol}`}>
                    ◈ t={snap.fsmSnapshot.timeSec.toFixed(1)}s · nós={snap.fsmSnapshot.activeCount}/10 ·{' '}
                    {snap.fsmSnapshot.blockedNodeIds.length > 0
                      ? `✕ ${snap.fsmSnapshot.blockedNodeIds.join('+')}`
                      : '✓ livre'}
                  </div>
                )}

                <div className={`grid grid-cols-3 gap-1 font-mono-tabular text-[10px] ${mutedCol}`}>
                  <span>det(g)={snap.metrics.metricDet.toFixed(2)}</span>
                  <span>κ(g)={snap.metrics.conditionNumber.toFixed(2)}</span>
                  <span>ρ={snap.metrics.spectralRadius.toFixed(2)}</span>
                </div>

                <div className="flex items-center justify-between gap-1.5 pt-1">
                  <button
                    type="button"
                    data-testid={`compare-snapshot-btn-${snap.id}`}
                    onClick={() => toggleCompareSelection(snap.id)}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded border cursor-pointer ${
                      selected
                        ? isDark
                          ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                          : 'border-blue-700 bg-blue-100 text-blue-900'
                        : isDark
                          ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                          : 'border-stone-300 bg-white text-stone-700 hover:bg-stone-100'
                    }`}
                  >
                    <GitCompare className="w-3 h-3" />
                    <span>
                      {isSlotA ? 'Base (A)' : isSlotB ? 'Alvo (B)' : 'Comparar'}
                    </span>
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      data-testid={`restore-snapshot-btn-${snap.id}`}
                      onClick={() => onRestoreSnapshot(snap)}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded border cursor-pointer ${
                        isDark
                          ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                          : 'border-stone-300 bg-white text-stone-800 hover:bg-stone-100'
                      }`}
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Restaurar</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Remover ${snap.label}`}
                      onClick={() => {
                        setCompareIds(([a, b]) => [a === snap.id ? null : a, b === snap.id ? null : b]);
                        onDeleteSnapshot(snap.id);
                      }}
                      className={`p-1 rounded border cursor-pointer ${
                        isDark
                          ? 'border-slate-800 text-slate-400 hover:text-rose-400'
                          : 'border-stone-200 text-stone-500 hover:text-rose-600'
                      }`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Side-by-Side Comparison Panel */}
      {resolvedCompare && (
        <div
          data-testid="snapshot-comparison-panel"
          className={`border-t p-3 space-y-2.5 ${borderCol}`}
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`font-semibold flex items-center gap-1.5 ${titleCol}`}>
              <GitCompare className="w-3.5 h-3.5" />
              <span>Diff de Estados</span>
            </span>
            <span className={`font-mono-tabular text-[10px] ${mutedCol}`}>
              ‖ΔJ⁻¹‖_F = {resolvedCompare.diff.tensorFrobeniusDiff.toFixed(4)}
            </span>
          </div>

          <div className={`text-[10px] font-mono-tabular leading-snug ${mutedCol}`}>
            <div>A (Base): {resolvedCompare.base.label}</div>
            <div>
              B ({resolvedCompare.targetIsCurrent ? 'Atual' : 'Snapshot'}):{' '}
              {resolvedCompare.target.label}
            </div>
          </div>

          {resolvedCompare.diff.fsmDiff && (
            <div
              data-testid="fsm-diff-summary"
              className={`rounded border px-2 py-1.5 text-[11px] font-mono-tabular ${borderCol} ${cardBg} ${titleCol}`}
            >
              ⇄ {resolvedCompare.diff.fsmDiff.summary}
            </div>
          )}

          <div
            className={`rounded border divide-y text-[11px] font-mono-tabular ${borderCol} ${cardBg}`}
          >
            {[
              {
                name: 'det(g)',
                a: resolvedCompare.base.metrics.metricDet.toFixed(3),
                b: resolvedCompare.target.metrics.metricDet.toFixed(3),
                d: formatSigned(resolvedCompare.diff.deltaDet, 3),
              },
              {
                name: 'κ(g)',
                a: resolvedCompare.base.metrics.conditionNumber.toFixed(3),
                b: resolvedCompare.target.metrics.conditionNumber.toFixed(3),
                d: formatSigned(resolvedCompare.diff.deltaCond, 3),
              },
              {
                name: 'max|λ|',
                a: resolvedCompare.base.metrics.spectralRadius.toFixed(3),
                b: resolvedCompare.target.metrics.spectralRadius.toFixed(3),
                d: formatSigned(resolvedCompare.diff.deltaSpectralRadius, 3),
              },
              {
                name: 'Deriva |ΔH|',
                a: `${resolvedCompare.base.metrics.verletDriftPct.toFixed(3)}%`,
                b: `${resolvedCompare.target.metrics.verletDriftPct.toFixed(3)}%`,
                d: formatSigned(resolvedCompare.diff.deltaVerletDriftPct, 3, '%'),
              },
              {
                name: 'p (%)',
                a: `${resolvedCompare.base.metrics.pPercent.toFixed(1)}%`,
                b: `${resolvedCompare.target.metrics.pPercent.toFixed(1)}%`,
                d: formatSigned(resolvedCompare.diff.deltaPPercent, 1, '%'),
              },
            ].map((row) => (
              <div
                key={row.name}
                className={`grid grid-cols-[80px_1fr_1fr_1fr] gap-1 px-2 py-1 text-right ${borderCol}`}
              >
                <span className={`text-left whitespace-nowrap ${mutedCol}`}>{row.name}</span>
                <span className={monoCol}>{row.a}</span>
                <span className={titleCol}>{row.b}</span>
                <span
                  className={
                    row.d.startsWith('+')
                      ? isDark
                        ? 'text-sky-300'
                        : 'text-blue-700'
                      : row.d.startsWith('-')
                        ? 'text-amber-500'
                        : mutedCol
                  }
                >
                  {row.d}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[10px] font-mono-tabular ${mutedCol}`}>
                Matriz ΔJ⁻¹(p₀) (máx |Δ| = {resolvedCompare.diff.tensorMaxAbsDiff.toFixed(4)})
              </span>
              <button
                type="button"
                onClick={() => setShowMatrixDiff((v) => !v)}
                className={`text-[10px] underline underline-offset-2 cursor-pointer ${mutedCol}`}
              >
                {showMatrixDiff ? 'Ocultar' : 'Ver mais'}
              </button>
            </div>
            {showMatrixDiff && (
              <div
                className={`rounded border p-2 font-mono-tabular text-[10px] ${borderCol} ${
                  isDark ? 'bg-slate-900' : 'bg-[#F4F1E8]'
                }`}
              >
                {resolvedCompare.diff.tensorDiffMatrix.map((row, rIdx) => (
                  <div key={rIdx} className="grid grid-cols-3 gap-1.5 text-right">
                    {row.map((val, cIdx) => (
                      <span key={cIdx} className={monoCol}>
                        {formatSigned(val, 4)}
                      </span>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}
