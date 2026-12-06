import { useEffect, useState } from 'react';
import { VirtualParticleResult } from '../math/causalValidation';
import { FsmSimulationSnapshot } from '../math/fsmEngine';
import { OpenAlgebraEvaluation } from '../math/openAlgebra';
import { SpectralDistributionResult } from '../math/spectralAnalysis';
import { AppPageId } from '../math/types';

export type SpotlightTargetKey =
  | 'fsm_blockers'
  | 'fsm_envelope'
  | 'algebra_euler_cromer'
  | 'algebra_verlet'
  | 'tensor_spectral'
  | 'virtual_probe';

interface ScrollMetricsSpotlightProps {
  activePage: AppPageId;
  fsmSnapshot: FsmSimulationSnapshot;
  algebraEvaluation: OpenAlgebraEvaluation;
  spectrum: SpectralDistributionResult;
  virtualParticle: VirtualParticleResult;
  activeSpotlightKey: SpotlightTargetKey | null;
  onSelectSpotlight: (key: SpotlightTargetKey, targetPage: AppPageId) => void;
  isDark: boolean;
}

export function ScrollMetricsSpotlight({
  activePage,
  fsmSnapshot,
  algebraEvaluation,
  spectrum,
  virtualParticle,
  activeSpotlightKey,
  onSelectSpotlight,
  isDark,
}: ScrollMetricsSpotlightProps) {
  const [scrolledDown, setScrolledDown] = useState(false);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolledDown(window.scrollY > 180);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!scrolledDown || activePage === 'config') {
    return null;
  }

  const surfaceBg = isDark
    ? 'bg-slate-950/92 border-slate-800 text-slate-100'
    : 'bg-[#FAF8F2]/95 border-stone-300 text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-700';

  const items: Array<{
    key: SpotlightTargetKey;
    glyph: string;
    label: string;
    value: string;
    targetPage: AppPageId;
    detail: string;
    critical?: boolean;
  }> = [
    {
      key: 'fsm_blockers',
      glyph: fsmSnapshot.blockedNodeIds.length > 0 ? '✕' : '✓',
      label: 'Bloqueios',
      value:
        fsmSnapshot.blockedNodeIds.length > 0
          ? fsmSnapshot.blockedNodeIds.join('+')
          : '0',
      targetPage: 'fsm',
      detail: fsmSnapshot.lockedReason ?? 'Nenhum bloqueio causal ativo.',
      critical: fsmSnapshot.blockedNodeIds.length > 0,
    },
    {
      key: 'fsm_envelope',
      glyph: '◇',
      label: 'Envelope',
      value: fsmSnapshot.envelope.decision,
      targetPage: 'fsm',
      detail: `${fsmSnapshot.envelope.ruleSet} · ${fsmSnapshot.envelope.normalizedTarget}`,
      critical: fsmSnapshot.envelope.decision === 'DENY',
    },
    {
      key: 'algebra_euler_cromer',
      glyph: '∑',
      label: 'Euler-Cromer',
      value: `${algebraEvaluation.eulerCromerDriftPct.toFixed(2)}%`,
      targetPage: 'algebra',
      detail: 'Deriva máxima relativa |ΔH|/H₀ via integrador simplético Euler-Cromer.',
    },
    {
      key: 'algebra_verlet',
      glyph: 'λ',
      label: 'Verlet',
      value: `${algebraEvaluation.verletDriftPct.toFixed(2)}%`,
      targetPage: 'algebra',
      detail: 'Deriva máxima relativa via Störmer-Verlet de 2ª ordem.',
    },
    {
      key: 'tensor_spectral',
      glyph: '∂',
      label: 'Raio ρ',
      value: spectrum.spectralRadius.toFixed(2),
      targetPage: 'exemplos',
      detail: `Margem espectral = ${spectrum.stabilityMargin.toFixed(3)} · ‖J⁻¹‖ acoplado.`,
    },
    {
      key: 'virtual_probe',
      glyph: '◇',
      label: 'Sonda γ_∂H',
      value: `τ=${virtualParticle.lifetimeTau.toFixed(2)}`,
      targetPage: 'fsm',
      detail: virtualParticle.summary,
    },
  ];

  const activeItem = items.find((i) => i.key === activeSpotlightKey) ?? items[0];

  return (
    <div
      data-testid="scroll-metrics-spotlight"
      className={`fixed bottom-4 right-4 z-30 max-w-[92vw] sm:max-w-[540px] rounded-xl border backdrop-blur-md shadow-xl transition-all ${surfaceBg}`}
    >
      <div className="px-3 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[11px] font-mono-tabular">
          <span aria-hidden="true">◈</span>
          <span className="font-semibold">Destaque de Métricas</span>
          <span className={mutedCol}>· t={fsmSnapshot.timeSec.toFixed(1)}s</span>
        </div>
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className={`text-[11px] underline underline-offset-2 cursor-pointer ${mutedCol}`}
        >
          {expanded ? 'Ocultar' : 'Ver mais'}
        </button>
      </div>

      <div className="px-2.5 pb-2.5 flex flex-wrap gap-1.5">
        {items.map((item) => {
          const selected = activeSpotlightKey === item.key;
          return (
            <button
              key={item.key}
              type="button"
              data-testid={`spotlight-metric-${item.key}`}
              onClick={() => onSelectSpotlight(item.key, item.targetPage)}
              className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-mono-tabular transition-colors cursor-pointer whitespace-nowrap ${
                selected
                  ? isDark
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-blue-800 bg-blue-50 text-blue-950'
                  : item.critical
                    ? isDark
                      ? 'border-rose-500/60 bg-rose-950/40 text-rose-300'
                      : 'border-rose-500 bg-rose-50 text-rose-900'
                    : isDark
                      ? 'border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-600'
                      : 'border-stone-300 bg-white text-stone-800 hover:border-stone-400'
              }`}
            >
              <span aria-hidden="true">{item.glyph}</span>
              <span>{item.label}:</span>
              <span className="font-semibold">{item.value}</span>
            </button>
          );
        })}
      </div>

      {expanded && (
        <div
          className={`px-3 py-2 border-t text-[11px] leading-snug ${
            isDark ? 'border-slate-800 text-slate-300' : 'border-stone-300 text-stone-800'
          }`}
        >
          <span className="font-semibold">
            {activeItem.glyph} {activeItem.label}:{' '}
          </span>
          {activeItem.detail}
        </div>
      )}
    </div>
  );
}
