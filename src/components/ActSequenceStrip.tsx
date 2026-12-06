import { Compass, RotateCcw } from 'lucide-react';
import { getActTimeWindows } from '../math/storyboard';
import { ActId, StoryboardAct } from '../math/types';

export interface CameraTelemetry {
  yawDeg: number;
  pitchDeg: number;
  zoom: number;
  panX: number;
  panY: number;
}

interface ActSequenceStripProps {
  acts: StoryboardAct[];
  activeActId: ActId;
  actLocalProgress: number;
  playbackTimeSec: number;
  homotopyT: number;
  cameraTelemetry: CameraTelemetry;
  onJumpToAct: (actIndex: number) => void;
  onStepTime: (deltaSec: number) => void;
  isDark: boolean;
}

function ActGlyph({
  actId,
  active,
  isDark,
}: {
  actId: ActId;
  active: boolean;
  isDark: boolean;
}) {
  const primary = active
    ? isDark
      ? '#38BDF8'
      : '#1D4ED8'
    : isDark
      ? '#94A3B8'
      : '#64748B';
  const secondary = active
    ? isDark
      ? '#FBBF24'
      : '#B45309'
    : isDark
      ? '#64748B'
      : '#94A3B8';
  const accent = active
    ? isDark
      ? '#34D399'
      : '#047857'
    : isDark
      ? '#475569'
      : '#CBD5E1';

  switch (actId) {
    case 'homotopy':
      return (
        <svg viewBox="0 0 44 24" className="w-11 h-6 shrink-0" aria-hidden="true">
          <path d="M4 18 Q22 6 40 16" fill="none" stroke={primary} strokeWidth="1.6" />
          <path d="M4 8 Q22 18 40 6" fill="none" stroke={accent} strokeWidth="1.6" strokeDasharray="3 2" />
          <path d="M22 11 L22 16" stroke={secondary} strokeWidth="1.5" />
          <circle cx="22" cy="13" r="2.2" fill={secondary} />
        </svg>
      );
    case 'inverse_tensor':
      return (
        <svg viewBox="0 0 44 24" className="w-11 h-6 shrink-0" aria-hidden="true">
          <polygon points="8,14 22,7 36,14 22,21" fill="none" stroke={secondary} strokeWidth="1.3" />
          <line x1="22" y1="14" x2="34" y2="11" stroke={primary} strokeWidth="1.6" />
          <line x1="22" y1="14" x2="22" y2="3" stroke={accent} strokeWidth="1.6" />
          <circle cx="22" cy="14" r="2.1" fill={primary} />
        </svg>
      );
    case 'product_to_sum':
      return (
        <svg viewBox="0 0 44 24" className="w-11 h-6 shrink-0" aria-hidden="true">
          <circle cx="7" cy="9" r="2.1" fill={primary} />
          <circle cx="13" cy="15" r="2.1" fill={primary} />
          <path d="M18 12 L25 12" stroke={secondary} strokeWidth="1.5" />
          <polyline points="23,9 26,12 23,15" fill="none" stroke={secondary} strokeWidth="1.5" />
          <line x1="29" y1="8" x2="40" y2="8" stroke={accent} strokeWidth="2" />
          <line x1="29" y1="13" x2="37" y2="13" stroke={secondary} strokeWidth="2" />
          <line x1="29" y1="18" x2="34" y2="18" stroke={primary} strokeWidth="2" />
        </svg>
      );
    case 'hyperplane_sparse':
      return (
        <svg viewBox="0 0 44 24" className="w-11 h-6 shrink-0" aria-hidden="true">
          <line x1="12" y1="21" x2="32" y2="3" stroke={secondary} strokeWidth="1.7" />
          <line x1="22" y1="12" x2="31" y2="19" stroke={primary} strokeWidth="1.6" />
          <circle cx="11" cy="7" r="2" fill={accent} />
          <circle cx="34" cy="9" r="2" fill={primary} />
          <circle cx="29" cy="19" r="2" fill={secondary} />
        </svg>
      );
    case 'hamiltonian':
      return (
        <svg viewBox="0 0 44 24" className="w-11 h-6 shrink-0" aria-hidden="true">
          <ellipse cx="22" cy="12" rx="14" ry="7.5" fill="none" stroke={accent} strokeWidth="1.6" />
          <ellipse cx="22" cy="12" rx="8.5" ry="4.5" fill="none" stroke={primary} strokeWidth="1.2" strokeDasharray="2 2" />
          <circle cx="33" cy="8.5" r="2.4" fill={secondary} />
        </svg>
      );
  }
}

export function ActSequenceStrip({
  acts,
  activeActId,
  actLocalProgress,
  playbackTimeSec,
  homotopyT,
  cameraTelemetry,
  onJumpToAct,
  onStepTime,
  isDark,
}: ActSequenceStripProps) {
  const { windows, totalDurationSec } = getActTimeWindows(acts);
  const activeIdx = Math.max(
    0,
    windows.findIndex((w) => w.act.id === activeActId),
  );
  const wrappedSec = ((playbackTimeSec % totalDurationSec) + totalDurationSec) % totalDurationSec;

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const wrapBg = isDark ? 'bg-slate-950/90' : 'bg-[#F5F2EA]';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';

  return (
    <section
      aria-label="Sequência visual dos 5 atos com câmera livre"
      data-testid="act-sequence-strip"
      className={`border-t px-4 py-2.5 space-y-2 transition-colors ${borderCol} ${wrapBg}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className={`font-semibold whitespace-nowrap ${titleCol}`}>
            Sequência Visual dos 5 Atos
          </span>
          <span aria-hidden="true" className={mutedCol}>·</span>
          <span className={`font-mono-tabular whitespace-nowrap ${mutedCol}`}>
            Ato {activeIdx + 1}/{windows.length}
          </span>
          <span aria-hidden="true" className={mutedCol}>·</span>
          <span
            data-testid="sequence-time-readout"
            className={`font-mono-tabular font-medium whitespace-nowrap ${
              isDark ? 'text-amber-300' : 'text-amber-900'
            }`}
          >
            Tempo reversível {wrappedSec.toFixed(1)}s / {totalDurationSec.toFixed(0)}s (t={homotopyT.toFixed(2)})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            data-testid="decoupled-camera-readout"
            className={`inline-flex items-center gap-1.5 font-mono-tabular text-[11px] font-medium whitespace-nowrap ${
              isDark ? 'text-sky-300' : 'text-blue-900'
            }`}
          >
            <Compass className="w-3.5 h-3.5 shrink-0" />
            <span>
              Câmera livre: yaw {cameraTelemetry.yawDeg.toFixed(0)}° · pitch {cameraTelemetry.pitchDeg.toFixed(0)}° · {cameraTelemetry.zoom.toFixed(2)}×
            </span>
          </span>

          <button
            type="button"
            data-testid="sequence-step-back-btn"
            onClick={() => onStepTime(-1)}
            title="Voltar 1 segundo mantendo a câmera atual"
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-mono-tabular font-semibold rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                : 'border-stone-400 bg-white text-stone-900 hover:bg-stone-100'
            }`}
          >
            <RotateCcw className="w-3 h-3" />
            <span>−1s no tempo</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {windows.map((win) => {
          const isCurrent = win.act.id === activeActId;
          const isPast = win.index < activeIdx;
          const fillPct = isCurrent
            ? Math.round(actLocalProgress * 100)
            : isPast
              ? 100
              : 0;

          return (
            <button
              key={win.act.id}
              type="button"
              data-testid={`act-sequence-card-${win.act.id}`}
              onClick={() => onJumpToAct(win.index)}
              disabled={!win.act.enabled}
              aria-current={isCurrent ? 'step' : undefined}
              className={`group text-left rounded-md border px-2.5 py-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                isCurrent
                  ? isDark
                    ? 'border-sky-400 bg-slate-900 text-slate-100'
                    : 'border-blue-800 bg-white text-stone-950 shadow-xs'
                  : isDark
                    ? 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-700 hover:bg-slate-900/80'
                    : 'border-stone-300 bg-white/95 text-stone-800 hover:border-stone-500 hover:bg-white'
              }`}
            >
              <div className="flex items-center justify-between gap-1.5">
                <span className="font-mono-tabular text-[11px] font-semibold whitespace-nowrap">
                  {win.act.index}. {win.startSec.toFixed(0)}–{win.endSec.toFixed(0)}s
                </span>
                <ActGlyph actId={win.act.id} active={isCurrent} isDark={isDark} />
              </div>

              <div className="mt-1 text-xs font-semibold truncate">
                {win.act.title}
              </div>

              <div className={`mt-0.5 font-mono-tabular text-[10px] truncate ${mutedCol}`}>
                t→{win.act.targetHomotopyT.toFixed(2)} · {isCurrent ? 'em foco' : isPast ? 'anterior' : 'próximo'}
              </div>

              <div
                className={`mt-1.5 h-1 w-full rounded-sm overflow-hidden ${
                  isDark ? 'bg-slate-800' : 'bg-stone-200'
                }`}
              >
                <div
                  className={`h-full transition-all duration-150 ${
                    isCurrent
                      ? isDark
                        ? 'bg-sky-400'
                        : 'bg-blue-700'
                      : isPast
                        ? isDark
                          ? 'bg-emerald-500/70'
                          : 'bg-emerald-700/60'
                        : 'bg-transparent'
                  }`}
                  style={{ width: `${fillPct}%` }}
                />
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
