import { useEffect, useMemo, useRef, useState } from 'react';
import { PublishedBenchmarkItem } from '../math/causalValidation';
import { NotebookSegmentCell } from '../math/notebookExport';
import {
  compileMathExpression,
  OpenAlgebraEvaluation,
  OpenAlgebraModel,
} from '../math/openAlgebra';
import { ElementVisibilityMode } from '../math/types';
import { ParamSlider } from './ParamSlider';

export type AlgebraElementKey =
  | 'eulerCromer'
  | 'verlet'
  | 'explicitEuler'
  | 'vectorField'
  | 'virtualProbe';

interface GeoGebraAlgebraStageProps {
  model: OpenAlgebraModel;
  onChangeModel: (next: OpenAlgebraModel) => void;
  evaluation: OpenAlgebraEvaluation;
  playbackTimeSec: number;
  benchmarks: PublishedBenchmarkItem[];
  notebookCells: NotebookSegmentCell[];
  onDownloadNotebook: () => void;
  visibility: Record<AlgebraElementKey, ElementVisibilityMode>;
  onChangeVisibility: (key: AlgebraElementKey, mode: ElementVisibilityMode) => void;
  isDark: boolean;
}

const ALGEBRA_PRESETS: ReadonlyArray<{ id: string; label: string; patch: Partial<OpenAlgebraModel> }> = [
  {
    id: 'quartic',
    label: 'Oscilador Quártico',
    patch: {
      title: 'Oscilador Quártico Acoplado · Teste Euler-Cromer vs. Verlet',
      hamiltonianExpr: '0.5 * p^2 + 0.5 * k * q^2 + 0.25 * lambda * q^4 + barrier * (1 - cos(q))',
      qDotExpr: 'p',
      pDotExpr: '-k * q - lambda * q^3 - barrier * sin(q)',
      surfaceExpr: '0.45 * sin(2.1 * u) * cos(1.2 * v) + 0.18 * lambda * (u^2 - v^2)',
      q0: 0.92,
      p0: 0.35,
      k: 1.15,
      lambda: 0.42,
      barrier: 0.24,
      dt: 0.035,
      hypothesisLabel: 'Hipótese: Euler-Cromer conserva energia limitada (< 1.5%) em órbitas anarmônicas.',
    },
  },
  {
    id: 'pendulum',
    label: 'Pêndulo Não Linear',
    patch: {
      title: 'Pêndulo Simples Não Linear · Limite Separatriz',
      hamiltonianExpr: '0.5 * p^2 + k * (1 - cos(q)) + 0.1 * lambda * q^2',
      qDotExpr: 'p',
      pDotExpr: '-k * sin(q) - 0.2 * lambda * q',
      surfaceExpr: '0.4 * (1 - cos(u)) + 0.18 * v^2 * cos(u)',
      q0: 1.45,
      p0: 0.22,
      k: 1.25,
      lambda: 0.12,
      barrier: 0.0,
      dt: 0.04,
      hypothesisLabel: 'Hipótese: perto da separatriz, Euler explícito diverge rapidamente enquanto Euler-Cromer fecha.',
    },
  },
  {
    id: 'double_well',
    label: 'Poço Duplo & Tunelamento',
    patch: {
      title: 'Potencial de Poço Duplo (Duffing) · Barreira Central',
      hamiltonianExpr: '0.5 * p^2 - 0.5 * k * q^2 + 0.25 * lambda * q^4 + barrier * exp(-q^2)',
      qDotExpr: 'p',
      pDotExpr: 'k * q - lambda * q^3 + 2 * barrier * q * exp(-q^2)',
      surfaceExpr: '-0.35 * u^2 + 0.22 * lambda * u^4 + 0.28 * barrier * exp(-u^2 - v^2)',
      q0: 1.15,
      p0: 0.45,
      k: 1.0,
      lambda: 0.95,
      barrier: 0.35,
      dt: 0.03,
      hypothesisLabel: 'Hipótese: acima da energia crítica da barreira, a sonda atravessa entre os dois mínimos.',
    },
  },
];

export function GeoGebraAlgebraStage({
  model,
  onChangeModel,
  evaluation,
  playbackTimeSec,
  benchmarks,
  notebookCells,
  onDownloadNotebook,
  visibility,
  onChangeVisibility,
  isDark,
}: GeoGebraAlgebraStageProps) {
  const [promptText, setPromptText] = useState<string>('');
  const [isEstimating, setIsEstimating] = useState<boolean>(false);
  const [estimateError, setEstimateError] = useState<string | null>(null);
  const [validationNote, setValidationNote] = useState<string | null>(null);
  const [notebookSegment, setNotebookSegment] = useState<'manuscrito' | 'algoritmo' | 'computacao'>('manuscrito');
  const [showBenchmarksMore, setShowBenchmarksMore] = useState<boolean>(false);
  const [showNotebookMore, setShowNotebookMore] = useState<boolean>(false);
  const [viewMode, setViewMode] = useState<'fase' | 'superficie'>('fase');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [viewTransform, setViewTransform] = useState<{ zoom: number; panX: number; panY: number }>({
    zoom: 1,
    panX: 0,
    panY: 0,
  });
  const dragStateRef = useRef<{ mode: 'none' | 'handle' | 'pan'; x: number; y: number }>({
    mode: 'none',
    x: 0,
    y: 0,
  });
  const pinchRef = useRef<{ dist: number | null; startZoom: number }>({ dist: null, startZoom: 1 });

  const surfaceFn = useMemo(() => compileMathExpression(model.surfaceExpr).fn, [model.surfaceExpr]);

  // Keyboard Pan & Zoom shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
        e.preventDefault();
        setViewTransform((v) => ({ ...v, zoom: Math.min(2.4, Number((v.zoom + 0.14).toFixed(2))) }));
      } else if (e.ctrlKey && e.key === '-') {
        e.preventDefault();
        setViewTransform((v) => ({ ...v, zoom: Math.max(0.55, Number((v.zoom - 0.14).toFixed(2))) }));
      } else if (e.ctrlKey && e.key === '0') {
        e.preventDefault();
        setViewTransform({ zoom: 1, panX: 0, panY: 0 });
      } else if (
        e.shiftKey &&
        (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown')
      ) {
        e.preventDefault();
        const step = 24;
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

  // Draw GeoGebra-style interactive Phase Portrait or Canonical Surface Slice
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.fillStyle = isDark ? '#0B111C' : '#F8F6F0';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5 + viewTransform.panX;
    const cy = h * 0.5 + viewTransform.panY;
    const pxPerUnit = Math.min(w, h) * 0.21 * viewTransform.zoom;

    const toScreen = (q: number, p: number) => ({
      sx: cx + q * pxPerUnit,
      sy: cy - p * pxPerUnit,
    });

    // Subtle borderless grid lines fading outward
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.1)' : 'rgba(68,64,60,0.11)';
    ctx.lineWidth = 1;
    for (let u = -4; u <= 4; u += 0.5) {
      const a = toScreen(u, -4);
      const b = toScreen(u, 4);
      ctx.beginPath();
      ctx.moveTo(a.sx, a.sy);
      ctx.lineTo(b.sx, b.sy);
      ctx.stroke();

      const c = toScreen(-4, u);
      const d = toScreen(4, u);
      ctx.beginPath();
      ctx.moveTo(c.sx, c.sy);
      ctx.lineTo(d.sx, d.sy);
      ctx.stroke();
    }

    // Axes q and p
    ctx.strokeStyle = isDark ? 'rgba(148,163,184,0.34)' : 'rgba(68,64,60,0.34)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    const anyHighlight = Object.values(visibility).some((m) => m === 'destacar');
    const alphaFor = (k: AlgebraElementKey, base = 0.92) => {
      if (visibility[k] === 'ocultar') return 0;
      if (visibility[k] === 'destacar') return 1;
      return anyHighlight ? 0.2 : base;
    };

    if (viewMode === 'superficie' && surfaceFn) {
      // Contour & Canonical Embedding z(u,v) level projection
      for (let iu = -8; iu <= 8; iu++) {
        ctx.beginPath();
        for (let iv = -12; iv <= 12; iv++) {
          const u = iu * 0.22;
          const v = iv * 0.16;
          const z = surfaceFn({ u, v, q: u, p: v, lambda: model.lambda, k: model.k, barrier: model.barrier, t: playbackTimeSec });
          const pt = toScreen(u + 0.18 * v, z + 0.28 * v);
          if (iv === -12) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.55)' : 'rgba(29, 78, 216, 0.55)';
        ctx.lineWidth = 1.25;
        ctx.stroke();
      }
      for (let iv = -8; iv <= 8; iv++) {
        ctx.beginPath();
        for (let iu = -12; iu <= 12; iu++) {
          const u = iu * 0.16;
          const v = iv * 0.22;
          const z = surfaceFn({ u, v, q: u, p: v, lambda: model.lambda, k: model.k, barrier: model.barrier, t: playbackTimeSec });
          const pt = toScreen(u + 0.18 * v, z + 0.28 * v);
          if (iu === -12) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.strokeStyle = isDark ? 'rgba(52, 211, 153, 0.45)' : 'rgba(4, 120, 87, 0.45)';
        ctx.lineWidth = 1.1;
        ctx.stroke();
      }
    } else {
      // 1. Vector field arrows
      const vfAlpha = alphaFor('vectorField', 0.52);
      if (vfAlpha > 0) {
        ctx.save();
        ctx.globalAlpha = vfAlpha;
        ctx.strokeStyle = isDark ? '#64748b' : '#78716c';
        ctx.lineWidth = visibility.vectorField === 'destacar' ? 1.5 : 1.0;
        for (const vPt of evaluation.vectorField) {
          const norm = Math.max(0.2, Math.hypot(vPt.dq, vPt.dp));
          const len = 0.22;
          const a = toScreen(vPt.q, vPt.p);
          const b = toScreen(vPt.q + (vPt.dq / norm) * len, vPt.p + (vPt.dp / norm) * len);
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();
        }
        ctx.restore();
      }

      const traj = evaluation.trajectory;
      if (traj.length > 1) {
        // 2. Explicit Euler trajectory
        const eeAlpha = alphaFor('explicitEuler', 0.72);
        if (eeAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = eeAlpha;
          ctx.strokeStyle = isDark ? '#FB7185' : '#DC2626';
          ctx.lineWidth = visibility.explicitEuler === 'destacar' ? 2.4 : 1.3;
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          traj.forEach((pt, idx) => {
            const s = toScreen(pt.eulerQ, pt.eulerP);
            if (idx === 0) ctx.moveTo(s.sx, s.sy);
            else ctx.lineTo(s.sx, s.sy);
          });
          ctx.stroke();
          ctx.restore();
        }

        // 3. Störmer-Verlet trajectory
        const vAlpha = alphaFor('verlet', 0.85);
        if (vAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = vAlpha;
          ctx.strokeStyle = isDark ? '#38BDF8' : '#1D4ED8';
          ctx.lineWidth = visibility.verlet === 'destacar' ? 2.6 : 1.7;
          ctx.beginPath();
          traj.forEach((pt, idx) => {
            const s = toScreen(pt.verletQ, pt.verletP);
            if (idx === 0) ctx.moveTo(s.sx, s.sy);
            else ctx.lineTo(s.sx, s.sy);
          });
          ctx.stroke();
          ctx.restore();
        }

        // 4. Euler-Cromer (Symplectic) trajectory + live particle
        const ecAlpha = alphaFor('eulerCromer', 0.96);
        if (ecAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = ecAlpha;
          ctx.strokeStyle = isDark ? '#34D399' : '#047857';
          ctx.lineWidth = visibility.eulerCromer === 'destacar' ? 3.0 : 2.1;
          ctx.beginPath();
          traj.forEach((pt, idx) => {
            const s = toScreen(pt.q, pt.p);
            if (idx === 0) ctx.moveTo(s.sx, s.sy);
            else ctx.lineTo(s.sx, s.sy);
          });
          ctx.stroke();

          // Live advancing phase point synced to unlimited playbackTimeSec
          const phaseFrac = (playbackTimeSec % Math.max(1, model.totalTimeSec)) / Math.max(1, model.totalTimeSec);
          const ptIdx = Math.min(traj.length - 1, Math.floor(phaseFrac * traj.length));
          const livePt = traj[ptIdx];
          const liveScreen = toScreen(livePt.q, livePt.p);
          ctx.fillStyle = isDark ? '#34D399' : '#047857';
          ctx.beginPath();
          ctx.arc(liveScreen.sx, liveScreen.sy, 5.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }

        // 5. Virtual / Latent perturbation probe ◇ γ_∂H around phase separatrix
        const vpAlpha = alphaFor('virtualProbe', 0.88);
        if (vpAlpha > 0) {
          ctx.save();
          ctx.globalAlpha = vpAlpha;
          ctx.strokeStyle = isDark ? '#C084FC' : '#7C3AED';
          ctx.lineWidth = visibility.virtualProbe === 'destacar' ? 2.4 : 1.5;
          ctx.setLineDash([5, 3]);
          ctx.beginPath();
          const stepsV = 42;
          for (let i = 0; i <= stepsV; i++) {
            const s = i / stepsV;
            const angle = s * Math.PI * 2 + playbackTimeSec * 0.7;
            const rq = model.q0 * Math.cos(angle) * (1 + 0.14 * model.barrier * Math.sin(3 * angle));
            const rp = model.p0 * Math.sin(angle) + 0.25 * Math.sin(2 * angle) * Math.exp(-0.4 * model.barrier);
            const scr = toScreen(rq, rp);
            if (i === 0) ctx.moveTo(scr.sx, scr.sy);
            else ctx.lineTo(scr.sx, scr.sy);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // Draggable Initial Condition Handle (q0, p0)
      const pInit = toScreen(model.q0, model.p0);
      ctx.save();
      ctx.beginPath();
      ctx.arc(pInit.sx, pInit.sy, 7.5, 0, Math.PI * 2);
      ctx.fillStyle = isDark ? '#FBBF24' : '#D97706';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = isDark ? '#0B111C' : '#ffffff';
      ctx.stroke();

      ctx.font = '600 11px "IBM Plex Mono", monospace';
      ctx.fillStyle = isDark ? '#FDE68A' : '#92400E';
      ctx.fillText(`(q₀=${model.q0.toFixed(2)}, p₀=${model.p0.toFixed(2)})`, pInit.sx + 10, pInit.sy - 8);
      ctx.restore();
    }

    ctx.restore();
  }, [model, evaluation, playbackTimeSec, viewTransform, visibility, viewMode, surfaceFn, isDark]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const cx = rect.width * 0.5 + viewTransform.panX;
    const cy = rect.height * 0.5 + viewTransform.panY;
    const pxPerUnit = Math.min(rect.width, rect.height) * 0.21 * viewTransform.zoom;
    const hX = cx + model.q0 * pxPerUnit;
    const hY = cy - model.p0 * pxPerUnit;

    if (!e.shiftKey && !e.altKey && Math.hypot(px - hX, py - hY) <= 22 && viewMode === 'fase') {
      dragStateRef.current = { mode: 'handle', x: e.clientX, y: e.clientY };
    } else {
      dragStateRef.current = { mode: 'pan', x: e.clientX, y: e.clientY };
    }
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch {
      // ignore synthetic events
    }
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragStateRef.current.mode === 'none') return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (dragStateRef.current.mode === 'handle') {
      const rect = canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const cx = rect.width * 0.5 + viewTransform.panX;
      const cy = rect.height * 0.5 + viewTransform.panY;
      const pxPerUnit = Math.min(rect.width, rect.height) * 0.21 * viewTransform.zoom;
      const nextQ0 = Math.max(-2.2, Math.min(2.2, Number(((px - cx) / pxPerUnit).toFixed(2))));
      const nextP0 = Math.max(-2.2, Math.min(2.2, Number((-(py - cy) / pxPerUnit).toFixed(2))));
      onChangeModel({ ...model, q0: nextQ0, p0: nextP0 });
    } else {
      const dx = e.clientX - dragStateRef.current.x;
      const dy = e.clientY - dragStateRef.current.y;
      dragStateRef.current = { mode: 'pan', x: e.clientX, y: e.clientY };
      setViewTransform((v) => ({
        ...v,
        panX: Math.max(-260, Math.min(260, v.panX + dx)),
        panY: Math.max(-200, Math.min(200, v.panY + dy)),
      }));
    }
  };

  const handleEstimateFromPrompt = async () => {
    if (!promptText.trim()) return;
    setIsEstimating(true);
    setEstimateError(null);
    try {
      const res = await fetch('/api/ai/estimate-model', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptText, currentModel: model }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Falha ao estimar modelo algébrico.');
      onChangeModel({
        title: data.title || model.title,
        hamiltonianExpr: data.hamiltonianExpr || model.hamiltonianExpr,
        qDotExpr: data.qDotExpr || model.qDotExpr,
        pDotExpr: data.pDotExpr || model.pDotExpr,
        surfaceExpr: data.surfaceExpr || model.surfaceExpr,
        q0: typeof data.q0 === 'number' ? data.q0 : model.q0,
        p0: typeof data.p0 === 'number' ? data.p0 : model.p0,
        k: typeof data.k === 'number' ? data.k : model.k,
        lambda: typeof data.lambda === 'number' ? data.lambda : model.lambda,
        barrier: typeof data.barrier === 'number' ? data.barrier : model.barrier,
        dt: typeof data.dt === 'number' ? data.dt : model.dt,
        totalTimeSec: typeof data.totalTimeSec === 'number' ? data.totalTimeSec : model.totalTimeSec,
        hypothesisLabel: data.hypothesisLabel || model.hypothesisLabel,
      });
      if (data.validationNote) setValidationNote(data.validationNote);
    } catch (err) {
      setEstimateError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsEstimating(false);
    }
  };

  const surfaceBg = isDark ? 'bg-[#0B111C]' : 'bg-[#F8F6F0]';
  const cardBg = isDark ? 'bg-[#101826]/90' : 'bg-white/95';
  const insetBg = isDark ? 'bg-[#090E17]/90' : 'bg-[#F1EEE5]';
  const borderHairline = isDark ? 'border-slate-800/80' : 'border-stone-300/90';
  const titleCol = isDark ? 'text-slate-100' : 'text-stone-950';
  const mutedCol = isDark ? 'text-slate-400' : 'text-stone-600';

  const currentCell =
    notebookCells.find((c) => c.segment === notebookSegment) ?? notebookCells[0];

  return (
    <div
      data-testid="geogebra-algebra-stage"
      className={`flex-1 grid grid-cols-1 lg:grid-cols-[348px_minmax(0,1fr)] gap-4 p-4 ${surfaceBg}`}
    >
      {/* Left Sidebar: Prompt Phenomenon Estimator + Open Algebraic Expressions + Sliders */}
      <aside className="space-y-3.5 min-w-0">
        {/* Prompt Phenomenon Estimator */}
        <section className={`rounded-lg border p-3 space-y-2 ${borderHairline} ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={`text-xs font-semibold ${titleCol}`}>
              ∑ Estimar Fenômeno &amp; Equações
            </h2>
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              data-testid="algebra-prompt-input"
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') void handleEstimateFromPrompt();
              }}
              placeholder="Ex: pêndulo amortecido fraco ou poço duplo..."
              className={`flex-1 min-w-0 rounded border px-2 py-1.5 text-xs outline-none ${
                isDark
                  ? 'bg-[#090E17] border-slate-800 text-slate-100 focus:border-sky-500'
                  : 'bg-white border-stone-300 text-stone-950 focus:border-blue-800'
              }`}
            />
            <button
              type="button"
              data-testid="algebra-estimate-btn"
              onClick={() => void handleEstimateFromPrompt()}
              disabled={isEstimating || !promptText.trim()}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded border cursor-pointer disabled:opacity-45 whitespace-nowrap ${
                isDark
                  ? 'bg-sky-500 text-slate-950 border-sky-400 hover:bg-sky-400'
                  : 'bg-stone-950 text-white border-stone-950 hover:bg-stone-800'
              }`}
            >
              {isEstimating ? 'Est…' : '▸ Estimar'}
            </button>
          </div>
          <div className="flex flex-wrap gap-1">
            {ALGEBRA_PRESETS.map((pr) => (
              <button
                key={pr.id}
                type="button"
                onClick={() => onChangeModel({ ...model, ...pr.patch })}
                className={`px-2 py-0.5 text-[10px] font-mono-tabular rounded border cursor-pointer ${borderHairline} ${mutedCol} hover:opacity-80`}
              >
                ◇ {pr.label}
              </button>
            ))}
          </div>
          {estimateError && (
            <div className="text-[11px] text-rose-400">{estimateError}</div>
          )}
          {validationNote && (
            <div className={`text-[11px] font-mono-tabular ${isDark ? 'text-emerald-300' : 'text-emerald-800'}`}>
              ✓ {validationNote}
            </div>
          )}
        </section>

        {/* GeoGebra-style Open Equations */}
        <section className={`rounded-lg border p-3 space-y-2.5 ${borderHairline} ${cardBg}`}>
          <div className="flex items-center justify-between gap-2">
            <h2 className={`text-xs font-semibold ${titleCol}`}>
              ∂ Equações Abertas (Tempo Real)
            </h2>
            <span
              className={`text-[10px] font-mono-tabular font-semibold ${
                evaluation.ok
                  ? isDark
                    ? 'text-emerald-400'
                    : 'text-emerald-800'
                  : 'text-rose-400'
              }`}
            >
              {evaluation.ok ? '✓ Parser válido' : '✕ Sintaxe'}
            </span>
          </div>

          {(
            [
              { id: 'alg-h', label: 'H(q, p)', key: 'hamiltonianExpr' as const },
              { id: 'alg-qd', label: 'q̇ = dq/dt', key: 'qDotExpr' as const },
              { id: 'alg-pd', label: 'ṗ = dp/dt', key: 'pDotExpr' as const },
              { id: 'alg-z', label: 'z(u, v) Canônica', key: 'surfaceExpr' as const },
            ] as const
          ).map((field) => (
            <div key={field.id} className="space-y-0.5">
              <label htmlFor={field.id} className={`block text-[10px] font-mono-tabular ${mutedCol}`}>
                {field.label}
              </label>
              <input
                id={field.id}
                type="text"
                spellCheck={false}
                value={model[field.key]}
                onChange={(e) => onChangeModel({ ...model, [field.key]: e.target.value })}
                className={`w-full rounded border px-2 py-1 text-[11px] font-mono-tabular outline-none ${
                  isDark
                    ? 'bg-[#090E17] border-slate-800 text-sky-200 focus:border-sky-500'
                    : 'bg-white border-stone-300 text-stone-950 focus:border-blue-800'
                }`}
              />
            </div>
          ))}

          {!evaluation.ok && evaluation.parseError && (
            <div role="alert" className="text-[11px] font-mono-tabular text-rose-400">
              ✕ {evaluation.parseError}
            </div>
          )}
        </section>

        {/* Continuous Parameter Sliders */}
        <section className={`rounded-lg border p-3 space-y-2.5 ${borderHairline} ${cardBg}`}>
          <h2 className={`text-xs font-semibold ${titleCol}`}>◈ Parâmetros GeoGebra</h2>
          <div className="grid grid-cols-2 gap-2.5">
            <ParamSlider
              id="alg-q0"
              label="q₀"
              value={model.q0}
              min={-2.0}
              max={2.0}
              step={0.05}
              accentColor="#FBBF24"
              onChange={(v) => onChangeModel({ ...model, q0: v })}
              isDark={isDark}
            />
            <ParamSlider
              id="alg-p0"
              label="p₀"
              value={model.p0}
              min={-2.0}
              max={2.0}
              step={0.05}
              accentColor="#FBBF24"
              onChange={(v) => onChangeModel({ ...model, p0: v })}
              isDark={isDark}
            />
            <ParamSlider
              id="alg-k"
              label="k"
              value={model.k}
              min={0.1}
              max={3.0}
              step={0.05}
              accentColor="#38BDF8"
              onChange={(v) => onChangeModel({ ...model, k: v })}
              isDark={isDark}
            />
            <ParamSlider
              id="alg-lambda"
              label="λ"
              value={model.lambda}
              min={-1.0}
              max={1.5}
              step={0.05}
              accentColor="#34D399"
              onChange={(v) => onChangeModel({ ...model, lambda: v })}
              isDark={isDark}
            />
            <ParamSlider
              id="alg-barrier"
              label="Barreira"
              value={model.barrier}
              min={0.0}
              max={1.2}
              step={0.04}
              accentColor="#C084FC"
              onChange={(v) => onChangeModel({ ...model, barrier: v })}
              isDark={isDark}
            />
            <ParamSlider
              id="alg-dt"
              label="Passo Δt"
              value={model.dt}
              min={0.005}
              max={0.14}
              step={0.005}
              precision={3}
              accentColor={model.dt > 0.06 ? '#F59E0B' : '#34D399'}
              onChange={(v) => onChangeModel({ ...model, dt: v })}
              isDark={isDark}
            />
          </div>
        </section>
      </aside>

      {/* Main Interactive Phase & Surface Workspace */}
      <div className="space-y-4 min-w-0">
        {/* Top Controls + 3-State Visibility Selector */}
        <div className={`rounded-lg border px-3.5 py-2.5 space-y-2 ${borderHairline} ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-2.5 font-mono-tabular">
              <span className={`font-semibold ${titleCol}`}>◈ {model.title}</span>
              <span className={mutedCol}>H₀ = {evaluation.initialEnergy.toFixed(3)}</span>
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-mono-tabular">
              <button
                type="button"
                onClick={() => setViewMode('fase')}
                className={`px-2 py-0.5 rounded border cursor-pointer ${
                  viewMode === 'fase'
                    ? isDark
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-stone-900 text-white border-stone-900'
                    : `${borderHairline} ${mutedCol}`
                }`}
              >
                ● Espaço de Fase (q,p)
              </button>
              <button
                type="button"
                onClick={() => setViewMode('superficie')}
                className={`px-2 py-0.5 rounded border cursor-pointer ${
                  viewMode === 'superficie'
                    ? isDark
                      ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                      : 'bg-stone-900 text-white border-stone-900'
                    : `${borderHairline} ${mutedCol}`
                }`}
              >
                ◇ Mergulho z(u,v)
              </button>
              <button
                type="button"
                onClick={() => setViewTransform({ zoom: 1, panX: 0, panY: 0 })}
                title="Resetar enquadramento (Ctrl 0)"
                className={`px-2 py-0.5 rounded border cursor-pointer ${borderHairline} ${mutedCol}`}
              >
                ↺ {Math.round(viewTransform.zoom * 100)}%
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-inherit text-[10px] font-mono-tabular">
            {(
              [
                { k: 'eulerCromer', label: 'Euler-Cromer' },
                { k: 'verlet', label: 'Verlet' },
                { k: 'explicitEuler', label: 'Euler Explícito' },
                { k: 'vectorField', label: 'Campo Vetorial' },
                { k: 'virtualProbe', label: 'Sonda ◇ γ_∂H' },
              ] as const
            ).map((item) => {
              const mode = visibility[item.k];
              return (
                <div
                  key={item.k}
                  className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 ${borderHairline} ${insetBg}`}
                >
                  <span className={mutedCol}>{item.label}</span>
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
                      onClick={() => onChangeVisibility(item.k, opt.m)}
                      className={`px-1 py-0.5 rounded cursor-pointer ${
                        mode === opt.m
                          ? isDark
                            ? 'bg-sky-500/25 text-sky-200'
                            : 'bg-stone-900 text-white'
                          : mutedCol
                      }`}
                    >
                      {opt.glyph}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        {/* Borderless Fading Interactive Phase Canvas (Draggable (q0,p0) + Pinch + Keyboard Pan/Zoom) */}
        <div
          className="relative overflow-hidden border-0"
          style={{
            maskImage: 'radial-gradient(ellipse 96% 94% at 50% 50%, black 70%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 96% 94% at 50% 50%, black 70%, transparent 100%)',
          }}
        >
          <canvas
            ref={canvasRef}
            data-testid="geogebra-phase-canvas"
            className="w-full h-[320px] sm:h-[360px] block cursor-crosshair touch-none"
            onPointerDown={handleCanvasPointerDown}
            onPointerMove={handleCanvasPointerMove}
            onPointerUp={() => {
              dragStateRef.current.mode = 'none';
            }}
            onPointerCancel={() => {
              dragStateRef.current.mode = 'none';
            }}
            onWheel={(e) => {
              if (!e.ctrlKey && !e.metaKey) return;
              e.preventDefault();
              setViewTransform((v) => ({
                ...v,
                zoom: Math.max(0.55, Math.min(2.4, Number((v.zoom - e.deltaY * 0.0015).toFixed(2)))),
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
                  zoom: Math.max(0.55, Math.min(2.4, Number((pinchRef.current.startZoom * ratio).toFixed(2)))),
                }));
              }
            }}
            onTouchEnd={() => {
              pinchRef.current.dist = null;
            }}
          />
          <div className={`pointer-events-none absolute bottom-2 right-3 text-[10px] font-mono-tabular ${mutedCol}`}>
            Arraste (q₀,p₀) · Shift+Setas: Translação · Ctrl+Roda/Pinch: Zoom
          </div>
        </div>

        {/* Real-Time Hypothesis Verification Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className={`rounded-lg border p-3 space-y-1 ${borderHairline} ${cardBg}`}>
            <div className={`font-mono-tabular text-[11px] ${mutedCol}`}>● Euler-Cromer (Simplético)</div>
            <div className={`font-mono-tabular text-base font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
              |ΔH|/H₀ = {evaluation.eulerCromerDriftPct.toFixed(3)}%
            </div>
            <div className={`text-[11px] ${mutedCol}`}>
              {evaluation.closedOrbit ? '✓ Órbita conservativa fechada' : '◇ Deriva moderada'}
            </div>
          </div>

          <div className={`rounded-lg border p-3 space-y-1 ${borderHairline} ${cardBg}`}>
            <div className={`font-mono-tabular text-[11px] ${mutedCol}`}>◈ Störmer-Verlet (2ª ordem)</div>
            <div className={`font-mono-tabular text-base font-semibold ${isDark ? 'text-sky-300' : 'text-blue-800'}`}>
              |ΔH|/H₀ = {evaluation.verletDriftPct.toFixed(3)}%
            </div>
            <div className={`text-[11px] ${mutedCol}`}>Referência simplética de base</div>
          </div>

          <div className={`rounded-lg border p-3 space-y-1 ${borderHairline} ${cardBg}`}>
            <div className={`font-mono-tabular text-[11px] ${mutedCol}`}>✕ Euler Explícito</div>
            <div className={`font-mono-tabular text-base font-semibold ${isDark ? 'text-rose-400' : 'text-rose-700'}`}>
              |ΔH|/H₀ = {evaluation.explicitEulerDriftPct.toFixed(2)}%
            </div>
            <div className={`text-[11px] ${mutedCol}`}>{model.hypothesisLabel}</div>
          </div>
        </div>

        {/* Collapsible Published Experimental Benchmarks */}
        <section className={`rounded-lg border p-3 space-y-2 ${borderHairline} ${cardBg}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`font-semibold ${titleCol}`}>
              ✓ Validação com Dados &amp; Benchmarks Publicados
            </span>
            <button
              type="button"
              onClick={() => setShowBenchmarksMore((v) => !v)}
              className={`text-[11px] font-mono-tabular underline cursor-pointer ${mutedCol}`}
            >
              {showBenchmarksMore ? 'Ocultar' : 'Ver mais'}
            </button>
          </div>
          {showBenchmarksMore && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px]">
              {benchmarks.map((b) => (
                <div key={b.id} className={`rounded border p-2 space-y-0.5 ${borderHairline} ${insetBg}`}>
                  <div className="flex justify-between font-semibold">
                    <span className={titleCol}>{b.domain}</span>
                    <span className={b.passed ? (isDark ? 'text-emerald-400' : 'text-emerald-800') : 'text-rose-500'}>
                      {b.passed ? '✓ PASS' : '✕ ALERTA'}
                    </span>
                  </div>
                  <div className={`font-mono-tabular ${mutedCol}`}>{b.reference}</div>
                  <div className={`font-mono-tabular ${titleCol}`}>{b.observedValue}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Collapsible Jupyter Notebook Segmentado */}
        <section className={`rounded-lg border p-3 space-y-2 ${borderHairline} ${cardBg}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className={`font-semibold ${titleCol}`}>
              λ Notebook Jupyter Segmentado (Manuscrito · Algoritmo · Computação)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDownloadNotebook}
                className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded border cursor-pointer ${borderHairline} ${titleCol}`}
              >
                ↓ .ipynb
              </button>
              <button
                type="button"
                onClick={() => setShowNotebookMore((v) => !v)}
                className={`text-[11px] font-mono-tabular underline cursor-pointer ${mutedCol}`}
              >
                {showNotebookMore ? 'Ocultar' : 'Ver mais'}
              </button>
            </div>
          </div>

          {showNotebookMore && (
            <div className="space-y-2">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    { id: 'manuscrito', label: '1. Manuscrito' },
                    { id: 'algoritmo', label: '2. Algoritmo' },
                    { id: 'computacao', label: '3. Computação' },
                  ] as const
                ).map((seg) => (
                  <button
                    key={seg.id}
                    type="button"
                    onClick={() => setNotebookSegment(seg.id)}
                    className={`px-2.5 py-1 text-[11px] font-mono-tabular rounded border cursor-pointer ${
                      notebookSegment === seg.id
                        ? isDark
                          ? 'bg-slate-800 border-sky-400 text-slate-100'
                          : 'bg-stone-900 border-stone-900 text-white'
                        : `${borderHairline} ${mutedCol}`
                    }`}
                  >
                    {seg.label}
                  </button>
                ))}
              </div>
              {currentCell && (
                <pre
                  className={`max-h-56 overflow-auto rounded border p-2.5 text-[11px] font-mono-tabular whitespace-pre-wrap ${borderHairline} ${insetBg} ${titleCol}`}
                >
                  {currentCell.source}
                </pre>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
