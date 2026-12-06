import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import {
  AlertTriangle,
  ArrowUp,
  Layers,
  Lightbulb,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RefreshCw,
  X,
} from 'lucide-react';
import {
  computeCanoeKinematics,
  computeNexusBranchGeometry,
  evaluateHomotopy,
  evaluateManifold0,
  evaluateManifold1,
  vecAdd,
  vecCross,
  vecDot,
  vecNormalize,
  vecScale,
  vecSub,
} from '../math/manifoldHomotopy';
import {
  CameraPresetKey,
  VirtualParticleResult,
} from '../math/causalValidation';
import { AESTHETIC_PALETTES } from '../math/storyboard';
import {
  ActId,
  AestheticDirectorConfig,
  CanoeKinematics,
  CuriosityTip,
  HamiltonianResult,
  ManifoldParams,
  NexusContextState,
  SimulationIntegrityStatus,
  SparseCorpusResult,
  TensorAnalysisResult,
  ThreeBodyResult,
  Vec3,
} from '../math/types';
import {
  detectWebGLCapability,
  WebGLManifoldRenderer,
} from './WebGLManifoldRenderer';

export interface GeometricStageHandle {
  exportPng: () => void;
  toggleVideoRecording: () => boolean;
}

export interface LiveStageSnapshot {
  params: ManifoldParams;
  tensor: TensorAnalysisResult;
  sparse: SparseCorpusResult;
  hamiltonian: HamiltonianResult;
  threeBody: ThreeBodyResult;
  integrity: SimulationIntegrityStatus;
  virtualParticle?: VirtualParticleResult;
  canoe: CanoeKinematics;
  nexus: NexusContextState;
  focusedSignalId: string | null;
  wavePhase: number;
  playbackTimeSec?: number;
  activeActId: ActId;
  actProgress: number;
}

export interface StageCameraSnapshot {
  yawDeg: number;
  pitchDeg: number;
  zoom: number;
  panX: number;
  panY: number;
}

interface GeometricStageProps {
  liveSnapshotRef: React.MutableRefObject<LiveStageSnapshot>;
  aesthetic: AestheticDirectorConfig;
  isPlaying: boolean;
  onFrameTick?: (dt: number) => void;
  onRecordingStateChange?: (recording: boolean) => void;
  renderVersion: number;
  activeCuriosity?: CuriosityTip | null;
  onDismissCuriosity?: () => void;
  onResampleThreeBody?: () => void;
  onRestoreStability?: () => void;
  cameraCommand?: { preset: CameraPresetKey; nonce: number } | null;
  activeMetricBanner?: { label: string; intuition: string } | null;
  onCameraChange?: (cam: StageCameraSnapshot) => void;
  mouseControlsEnabled?: boolean;
  onToggleMouseControls?: (enabled: boolean) => void;
  isDesktopViewport?: boolean;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
  isPip?: boolean;
  onExitPip?: () => void;
  onReturnToTop?: () => void;
  onTogglePlay?: () => void;
  onChangeAesthetic?: (next: AestheticDirectorConfig) => void;
}

interface CameraState {
  yaw: number;
  pitch: number;
  zoom: number;
  panX: number;
  panY: number;
}

const DEFAULT_CAMERA: CameraState = {
  yaw: -0.68,
  pitch: 0.48,
  zoom: 1.0,
  panX: 0,
  panY: 0,
};

const CANOE_TOP_INCLINED_CAMERA: CameraState = {
  yaw: -0.72,
  pitch: 0.74,
  zoom: 1.06,
  panX: 0,
  panY: 0,
};

function projectPoint(
  p: Vec3,
  cam: CameraState,
  width: number,
  height: number,
): { sx: number; sy: number; depth: number } {
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);

  const x1 = p.x * cosY - p.y * sinY;
  const y1 = p.x * sinY + p.y * cosY;
  const z1 = p.z;

  const y2 = y1 * cosP - z1 * sinP;
  const z2 = y1 * sinP + z1 * cosP;

  const fov = 5.4;
  const dist = fov + y2;
  const scale = Math.min(width, height) * 0.34 * cam.zoom * (fov / Math.max(1.2, dist));

  return {
    sx: width * 0.5 + cam.panX + x1 * scale,
    sy: height * 0.52 + cam.panY - z2 * scale,
    depth: y2,
  };
}

function drawArrow3D(
  ctx: CanvasRenderingContext2D,
  from: Vec3,
  to: Vec3,
  cam: CameraState,
  w: number,
  h: number,
  color: string,
  width: number,
  label: string | undefined,
  showLabel: boolean,
  haloColor: string,
) {
  const p0 = projectPoint(from, cam, w, h);
  const p1 = projectPoint(to, cam, w, h);
  const dx = p1.sx - p0.sx;
  const dy = p1.sy - p0.sy;
  const len = Math.hypot(dx, dy);
  if (len < 2) return;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(p0.sx, p0.sy);
  ctx.lineTo(p1.sx, p1.sy);
  ctx.stroke();

  const angle = Math.atan2(dy, dx);
  const headLen = Math.min(11, Math.max(6, len * 0.22));
  ctx.beginPath();
  ctx.moveTo(p1.sx, p1.sy);
  ctx.lineTo(
    p1.sx - headLen * Math.cos(angle - Math.PI / 7),
    p1.sy - headLen * Math.sin(angle - Math.PI / 7),
  );
  ctx.lineTo(
    p1.sx - headLen * Math.cos(angle + Math.PI / 7),
    p1.sy - headLen * Math.sin(angle + Math.PI / 7),
  );
  ctx.closePath();
  ctx.fill();

  if (label && showLabel) {
    ctx.font = '600 12px "IBM Plex Mono", monospace';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = haloColor;
    ctx.strokeText(label, p1.sx + 6, p1.sy - 4);
    ctx.fillText(label, p1.sx + 6, p1.sy - 4);
  }
  ctx.restore();
}

function drawFallbackSurfaceMesh2D(
  ctx: CanvasRenderingContext2D,
  evalFn: (u: number, v: number) => Vec3,
  gridN: number,
  cam: CameraState,
  w: number,
  h: number,
  strokeColor: string,
  fillRgba: string,
  realism: number,
  strokeWidth: number,
  revealFrac = 1,
  dashed = false,
) {
  const uMin = -1.45;
  const uMax = 1.45;
  const pts: Vec3[][] = [];
  const proj: { sx: number; sy: number; depth: number }[][] = [];

  for (let i = 0; i <= gridN; i++) {
    const u = uMin + ((uMax - uMin) * i) / gridN;
    const row3: Vec3[] = [];
    const rowP: { sx: number; sy: number; depth: number }[] = [];
    for (let j = 0; j <= gridN; j++) {
      const v = uMin + ((uMax - uMin) * j) / gridN;
      const p = evalFn(u, v);
      row3.push(p);
      rowP.push(projectPoint(p, cam, w, h));
    }
    pts.push(row3);
    proj.push(rowP);
  }

  const lightDir = vecNormalize({ x: 0.45, y: -0.55, z: 0.72 });
  const quads: { i: number; j: number; depth: number; shade: number }[] = [];
  const maxI = Math.max(1, Math.round(gridN * Math.min(1, revealFrac)));

  for (let i = 0; i < maxI; i++) {
    for (let j = 0; j < gridN; j++) {
      const p00 = pts[i][j];
      const p10 = pts[i + 1][j];
      const p01 = pts[i][j + 1];
      const normal = vecNormalize(vecCross(vecSub(p10, p00), vecSub(p01, p00)));
      const lambert = Math.max(0.18, Math.abs(vecDot(normal, lightDir)));
      const depth =
        0.25 *
        (proj[i][j].depth +
          proj[i + 1][j].depth +
          proj[i][j + 1].depth +
          proj[i + 1][j + 1].depth);
      quads.push({ i, j, depth, shade: lambert });
    }
  }
  quads.sort((a, b) => b.depth - a.depth);

  ctx.save();
  if (dashed) ctx.setLineDash([4, 4]);
  for (const q of quads) {
    const a = proj[q.i][q.j];
    const b = proj[q.i + 1][q.j];
    const c = proj[q.i + 1][q.j + 1];
    const d = proj[q.i][q.j + 1];

    ctx.beginPath();
    ctx.moveTo(a.sx, a.sy);
    ctx.lineTo(b.sx, b.sy);
    ctx.lineTo(c.sx, c.sy);
    ctx.lineTo(d.sx, d.sy);
    ctx.closePath();

    if (realism > 0.04) {
      ctx.globalAlpha = 0.22 + realism * 0.55 * q.shade;
      ctx.fillStyle = fillRgba;
      ctx.fill();
    }
    ctx.globalAlpha = dashed ? 0.55 : 0.85 - realism * 0.25;
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = strokeWidth;
    ctx.stroke();
  }
  ctx.restore();
}

export const GeometricStage = forwardRef<GeometricStageHandle, GeometricStageProps>(
  function GeometricStage(
    {
      liveSnapshotRef,
      aesthetic,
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
      onCameraChange,
      mouseControlsEnabled = false,
      onToggleMouseControls,
      isDesktopViewport = true,
      isFullscreen = false,
      onToggleFullscreen,
      isPip = false,
      onExitPip,
      onReturnToTop,
      onTogglePlay,
      onChangeAesthetic,
    },
    ref,
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const glCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const exportCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const glRendererRef = useRef<WebGLManifoldRenderer | null>(null);

    const initialPair = liveSnapshotRef.current.params.pairId;
    const [camera, setCamera] = useState<CameraState>(
      initialPair === 'transverse_wave_canoe' ? CANOE_TOP_INCLINED_CAMERA : DEFAULT_CAMERA,
    );
    const [gpuLabel, setGpuLabel] = useState<string>('WebGL2 GPU');
    const [plotMenuOpen, setPlotMenuOpen] = useState<boolean>(false);
    const prevPairRef = useRef(initialPair);

    useEffect(() => {
      const pair = liveSnapshotRef.current.params.pairId;
      if (pair !== prevPairRef.current) {
        prevPairRef.current = pair;
        setCamera(pair === 'transverse_wave_canoe' ? CANOE_TOP_INCLINED_CAMERA : DEFAULT_CAMERA);
      }
    }, [renderVersion, liveSnapshotRef]);

    useEffect(() => {
      if (!cameraCommand) return;
      const presetMap: Record<CameraPresetKey, CameraState> = {
        nexus: CANOE_TOP_INCLINED_CAMERA,
        iso: DEFAULT_CAMERA,
        topo: { yaw: 0, pitch: 1.48, zoom: 1.0, panX: 0, panY: 0 },
        perfil_dh: { yaw: -1.45, pitch: 0.14, zoom: 1.05, panX: 0, panY: 0 },
      };
      setCamera(presetMap[cameraCommand.preset]);
    }, [cameraCommand]);

    const cameraRef = useRef<CameraState>(camera);
    cameraRef.current = camera;
    const onCameraChangeRef = useRef(onCameraChange);
    onCameraChangeRef.current = onCameraChange;

    useEffect(() => {
      onCameraChangeRef.current?.({
        yawDeg: (camera.yaw * 180) / Math.PI,
        pitchDeg: (camera.pitch * 180) / Math.PI,
        zoom: camera.zoom,
        panX: camera.panX,
        panY: camera.panY,
      });
    }, [camera]);

    const aestheticRef = useRef<AestheticDirectorConfig>(aesthetic);
    aestheticRef.current = aesthetic;
    const onFrameTickRef = useRef(onFrameTick);
    onFrameTickRef.current = onFrameTick;

    const dragRef = useRef<{ active: boolean; x: number; y: number; mode: 'rotate' | 'pan' }>({
      active: false,
      x: 0,
      y: 0,
      mode: 'rotate',
    });
    const [shiftHeld, setShiftHeld] = useState(false);

    const pinchRef = useRef<{ dist: number | null; startZoom: number }>({
      dist: null,
      startZoom: 1,
    });

    useEffect(() => {
      const onKeyChange = (e: KeyboardEvent) => {
        setShiftHeld(e.shiftKey);
        if (e.type !== 'keydown') return;
        const tag = (e.target as HTMLElement | null)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
        if (e.ctrlKey && (e.key === '=' || e.key === '+')) {
          e.preventDefault();
          setCamera((prev) => ({ ...prev, zoom: Math.min(2.2, prev.zoom + 0.14) }));
        } else if (e.ctrlKey && e.key === '-') {
          e.preventDefault();
          setCamera((prev) => ({ ...prev, zoom: Math.max(0.55, prev.zoom - 0.14) }));
        } else if (e.ctrlKey && e.key === '0') {
          e.preventDefault();
          setCamera((prev) => ({ ...prev, zoom: 1, panX: 0, panY: 0 }));
        } else if (
          e.shiftKey &&
          (e.key === 'ArrowLeft' ||
            e.key === 'ArrowRight' ||
            e.key === 'ArrowUp' ||
            e.key === 'ArrowDown')
        ) {
          e.preventDefault();
          const step = 22;
          setCamera((prev) => ({
            ...prev,
            panX:
              e.key === 'ArrowLeft'
                ? Math.min(280, prev.panX + step)
                : e.key === 'ArrowRight'
                  ? Math.max(-280, prev.panX - step)
                  : prev.panX,
            panY:
              e.key === 'ArrowUp'
                ? Math.min(220, prev.panY + step)
                : e.key === 'ArrowDown'
                  ? Math.max(-220, prev.panY - step)
                  : prev.panY,
          }));
        }
      };
      window.addEventListener('keydown', onKeyChange);
      window.addEventListener('keyup', onKeyChange);
      return () => {
        window.removeEventListener('keydown', onKeyChange);
        window.removeEventListener('keyup', onKeyChange);
      };
    }, []);
    const phaseClockRef = useRef<number>(0);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);
    const recordedChunksRef = useRef<Blob[]>([]);
    const sizeRef = useRef<{ cssW: number; cssH: number; dpr: number }>({
      cssW: 800,
      cssH: 500,
      dpr: 1,
    });

    const drawFrame = useCallback(() => {
      const overlay = overlayCanvasRef.current;
      const glCanvas = glCanvasRef.current;
      if (!overlay) return;
      const ctx = overlay.getContext('2d');
      if (!ctx) return;

      const { cssW: w, cssH: h, dpr } = sizeRef.current;
      const snap = liveSnapshotRef.current;
      const aes = aestheticRef.current;
      const cam = cameraRef.current;
      const palette = AESTHETIC_PALETTES[aes.preset];

      const {
        params,
        tensor,
        sparse,
        hamiltonian,
        threeBody,
        integrity,
        canoe,
        nexus,
        focusedSignalId,
        wavePhase,
        activeActId,
        actProgress,
      } = snap;
      const reveal = activeActId === 'homotopy' ? Math.max(0.25, actProgress) : 1;

      const n = tensor.hyperplaneNormal;
      const refVec: Vec3 = Math.abs(n.z) < 0.85 ? { x: 0, y: 0, z: 1 } : { x: 1, y: 0, z: 0 };
      const t1 = vecNormalize(vecCross(n, refVec));
      const t2 = vecNormalize(vecCross(n, t1));
      const centerOnPlane = vecScale(n, -params.hyperplaneOffset);
      const halfSpan = 1.25;
      const hpQuad: [Vec3, Vec3, Vec3, Vec3] = [
        vecAdd(centerOnPlane, vecAdd(vecScale(t1, -halfSpan), vecScale(t2, -halfSpan))),
        vecAdd(centerOnPlane, vecAdd(vecScale(t1, halfSpan), vecScale(t2, -halfSpan))),
        vecAdd(centerOnPlane, vecAdd(vecScale(t1, halfSpan), vecScale(t2, halfSpan))),
        vecAdd(centerOnPlane, vecAdd(vecScale(t1, -halfSpan), vecScale(t2, halfSpan))),
      ];

      const glRenderer = glRendererRef.current;
      const usingGpu = Boolean(glRenderer && glCanvas);

      if (glRenderer && glCanvas) {
        glRenderer.render(
          glCanvas.width,
          glCanvas.height,
          w,
          h,
          params,
          aes,
          palette,
          cam,
          reveal,
          wavePhase,
          canoe,
          hpQuad,
        );
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      if (usingGpu) {
        ctx.clearRect(0, 0, w, h);
      } else {
        ctx.fillStyle = palette.canvasBg;
        ctx.fillRect(0, 0, w, h);
        const coarseN = Math.max(8, Math.round(aes.meshDensity * 0.7));
        if (aes.layers.showM0) {
          drawFallbackSurfaceMesh2D(
            ctx,
            (u, v) => evaluateManifold0(u, v, params.pairId, params.curvatureM0),
            coarseN,
            cam,
            w,
            h,
            palette.m0Stroke,
            palette.m0Fill,
            aes.realism * 0.45,
            aes.strokeWidth * 0.72,
            1,
            true,
          );
        }
        if (aes.layers.showM1) {
          drawFallbackSurfaceMesh2D(
            ctx,
            (u, v) =>
              evaluateManifold1(
                u,
                v,
                params.pairId,
                params.curvatureM1,
                params.waveAmplitude,
                params.waveFrequencyX,
                params.waveFrequencyY,
                wavePhase,
              ),
            coarseN,
            cam,
            w,
            h,
            palette.m1Stroke,
            palette.m1Fill,
            aes.realism * 0.45,
            aes.strokeWidth * 0.72,
            1,
            true,
          );
        }
        if (aes.layers.showHomotopy) {
          drawFallbackSurfaceMesh2D(
            ctx,
            (u, v) => evaluateHomotopy(u, v, params, wavePhase),
            aes.meshDensity,
            cam,
            w,
            h,
            palette.homotopyStroke,
            palette.homotopyFill,
            aes.realism,
            aes.strokeWidth,
            reveal,
            false,
          );
        }
      }

      if (aes.showGrid) {
        ctx.save();
        ctx.strokeStyle = palette.canvasGrid;
        ctx.lineWidth = 1;
        for (let g = -1.5; g <= 1.501; g += 0.5) {
          const a1 = projectPoint({ x: -1.5, y: g, z: -0.75 }, cam, w, h);
          const a2 = projectPoint({ x: 1.5, y: g, z: -0.75 }, cam, w, h);
          ctx.beginPath();
          ctx.moveTo(a1.sx, a1.sy);
          ctx.lineTo(a2.sx, a2.sy);
          ctx.stroke();

          const b1 = projectPoint({ x: g, y: -1.5, z: -0.75 }, cam, w, h);
          const b2 = projectPoint({ x: g, y: 1.5, z: -0.75 }, cam, w, h);
          ctx.beginPath();
          ctx.moveTo(b1.sx, b1.sy);
          ctx.lineTo(b2.sx, b2.sy);
          ctx.stroke();
        }

        const triadOrigin = { x: -1.55, y: -1.55, z: -0.75 };
        const axisCol = palette.canvasGrid.replace(/0\.\d+\)/, '0.72)');
        drawArrow3D(ctx, triadOrigin, { x: -0.95, y: -1.55, z: -0.75 }, cam, w, h, axisCol, 1.2, 'u', aes.showLabels, palette.canvasBg);
        drawArrow3D(ctx, triadOrigin, { x: -1.55, y: -0.95, z: -0.75 }, cam, w, h, axisCol, 1.2, 'v', aes.showLabels, palette.canvasBg);
        drawArrow3D(ctx, triadOrigin, { x: -1.55, y: -1.55, z: -0.15 }, cam, w, h, axisCol, 1.2, 'z', aes.showLabels, palette.canvasBg);
        ctx.restore();
      }

      // Hyperplane wireframe border, projection dashed line & characteristic vector n_c
      if (aes.layers.showHyperplane) {
        const corners = hpQuad.map((pt) => projectPoint(pt, cam, w, h));
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(corners[0].sx, corners[0].sy);
        for (let i = 1; i < 4; i++) ctx.lineTo(corners[i].sx, corners[i].sy);
        ctx.closePath();
        if (!usingGpu) {
          ctx.fillStyle = palette.hyperplaneFill;
          ctx.fill();
        }
        ctx.strokeStyle = palette.hyperplaneStroke;
        ctx.lineWidth = aes.strokeWidth;
        ctx.stroke();

        const projP0 = projectPoint(tensor.originPoint, cam, w, h);
        const projHP = projectPoint(tensor.hyperplaneProjPoint, cam, w, h);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = palette.normalVecColor;
        ctx.beginPath();
        ctx.moveTo(projP0.sx, projP0.sy);
        ctx.lineTo(projHP.sx, projHP.sy);
        ctx.stroke();
        ctx.setLineDash([]);

        drawArrow3D(
          ctx,
          tensor.hyperplaneProjPoint,
          vecAdd(tensor.hyperplaneProjPoint, vecScale(tensor.hyperplaneNormal, 0.85)),
          cam,
          w,
          h,
          palette.normalVecColor,
          aes.strokeWidth * 1.6,
          'n_c',
          aes.showLabels,
          palette.canvasBg,
        );
        ctx.restore();
      }

      // NEXUS Contextual Signals, States & Branching Attributes around p0
      if (aes.layers.showNexusBranches && nexus && nexus.signals.length > 0) {
        const branchNodes = computeNexusBranchGeometry(params, nexus, tensor, wavePhase);
        ctx.save();

        const c0Box = projectPoint(tensor.originPoint, cam, w, h);
        const placedBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [
          { x1: c0Box.sx - 65, y1: c0Box.sy + 4, x2: c0Box.sx + 75, y2: c0Box.sy + 28 },
        ];

        for (const node of branchNodes) {
          const pFrom = projectPoint(node.parentPoint, cam, w, h);
          const pTo = projectPoint(node.point, cam, w, h);
          const midWorld: Vec3 = {
            x: 0.5 * (node.parentPoint.x + node.point.x),
            y: 0.5 * (node.parentPoint.y + node.point.y),
            z: Math.max(node.parentPoint.z, node.point.z) + 0.14,
          };
          const pMid = projectPoint(midWorld, cam, w, h);

          const isFocused = focusedSignalId === node.id;
          const nodeCol =
            node.status === 'critico'
              ? palette.hyperplaneStroke
              : node.status === 'latente'
                ? palette.sparseColor
                : node.kind === 'signal'
                  ? palette.m0Stroke
                  : palette.homotopyStroke;

          ctx.strokeStyle = nodeCol;
          ctx.lineWidth = isFocused ? aes.strokeWidth * 2.1 : aes.strokeWidth * 1.25;
          ctx.globalAlpha = node.status === 'latente' ? 0.65 : 0.92;
          if (node.kind !== 'signal') ctx.setLineDash([4, 3]);
          else ctx.setLineDash([]);

          ctx.beginPath();
          ctx.moveTo(pFrom.sx, pFrom.sy);
          ctx.quadraticCurveTo(pMid.sx, pMid.sy, pTo.sx, pTo.sy);
          ctx.stroke();
          ctx.setLineDash([]);

          // Node glyph by kind & focus ring
          const rNode = isFocused ? 6.5 : node.kind === 'signal' ? 4.8 : 4.0;
          if (isFocused) {
            ctx.beginPath();
            ctx.arc(pTo.sx, pTo.sy, 10.5, 0, Math.PI * 2);
            ctx.strokeStyle = palette.originColor;
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }

          ctx.fillStyle = nodeCol;
          ctx.beginPath();
          if (node.kind === 'state') {
            ctx.moveTo(pTo.sx, pTo.sy - rNode - 1);
            ctx.lineTo(pTo.sx + rNode + 1, pTo.sy);
            ctx.lineTo(pTo.sx, pTo.sy + rNode + 1);
            ctx.lineTo(pTo.sx - rNode - 1, pTo.sy);
            ctx.closePath();
          } else {
            ctx.arc(pTo.sx, pTo.sy, rNode, 0, Math.PI * 2);
          }
          ctx.fill();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = palette.canvasBg;
          ctx.stroke();

          if (aes.showLabels) {
            ctx.font = `${isFocused ? '700' : '500'} 10.5px "IBM Plex Mono", monospace`;
            const shortLabel = `${node.label} (${node.hyperplaneSide})`;
            const textW = ctx.measureText(shortLabel).width + 8;
            const textH = 15;
            const candidates: Array<[number, number]> = [
              [pTo.sx + 8, pTo.sy - 8],
              [pTo.sx + 8, pTo.sy + 14],
              [pTo.sx - textW - 6, pTo.sy - 8],
              [pTo.sx - textW - 6, pTo.sy + 14],
              [pTo.sx + 8, pTo.sy - 24],
              [pTo.sx + 8, pTo.sy + 30],
            ];
            let chosen = candidates[0];
            for (const cand of candidates) {
              const bx1 = cand[0] - 2;
              const by1 = cand[1] - 11;
              const bx2 = bx1 + textW;
              const by2 = by1 + textH;
              const overlaps = placedBoxes.some(
                (b) => !(bx2 < b.x1 || bx1 > b.x2 || by2 < b.y1 || by1 > b.y2),
              );
              if (!overlaps) {
                chosen = cand;
                break;
              }
            }
            placedBoxes.push({
              x1: chosen[0] - 2,
              y1: chosen[1] - 11,
              x2: chosen[0] - 2 + textW,
              y2: chosen[1] - 11 + textH,
            });

            ctx.globalAlpha = 0.82;
            ctx.fillStyle = palette.canvasBg;
            ctx.fillRect(chosen[0] - 3, chosen[1] - 11, textW, textH);
            ctx.globalAlpha = 0.96;
            ctx.fillStyle = nodeCol;
            ctx.fillText(shortLabel, chosen[0], chosen[1]);
          }
        }
        ctx.restore();
      }

      // Wooden Canoe 3 Strategic Anchor Points (graphic example mode only)
      if (params.pairId === 'transverse_wave_canoe' && aes.layers.showCanoe) {
        const liveCanoe = canoe ?? computeCanoeKinematics(params, wavePhase);
        const pBow = projectPoint(liveCanoe.bow, cam, w, h);
        const pMid = projectPoint(liveCanoe.center, cam, w, h);
        const pStern = projectPoint(liveCanoe.stern, cam, w, h);

        ctx.save();
        ctx.strokeStyle = '#FDE68A';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(pStern.sx, pStern.sy);
        ctx.lineTo(pMid.sx, pMid.sy);
        ctx.lineTo(pBow.sx, pBow.sy);
        ctx.stroke();

        drawArrow3D(
          ctx,
          liveCanoe.center,
          vecAdd(liveCanoe.center, { x: 0, y: 0, z: 0.56 + 0.14 * liveCanoe.buoyancyLift }),
          cam,
          w,
          h,
          '#38BDF8',
          1.9,
          'Empuxo',
          aes.showLabels,
          palette.canvasBg,
        );

        const anchors = [
          { pt: pBow, label: 'Proa', col: '#FBBF24', dx: 8, dy: -8 },
          { pt: pMid, label: 'p₀', col: '#FFFFFF', dx: 7, dy: 14 },
          { pt: pStern, label: 'Popa', col: '#FB923C', dx: -32, dy: 14 },
        ];
        for (const a of anchors) {
          ctx.beginPath();
          ctx.arc(a.pt.sx, a.pt.sy, 4.8, 0, Math.PI * 2);
          ctx.fillStyle = a.col;
          ctx.fill();
          ctx.lineWidth = 1.6;
          ctx.strokeStyle = '#451A03';
          ctx.stroke();

          if (aes.showLabels) {
            ctx.font = '600 11px "IBM Plex Mono", monospace';
            ctx.lineJoin = 'round';
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = palette.canvasBg;
            ctx.strokeText(a.label, a.pt.sx + a.dx, a.pt.sy + a.dy);
            ctx.fillStyle = a.col;
            ctx.fillText(a.label, a.pt.sx + a.dx, a.pt.sy + a.dy);
          }
        }
        ctx.restore();
      }

      // Common Origin Tangent Plane T_p0 & Inverse Tensor Basis
      if (aes.layers.showTangentPlane) {
        const p0 = tensor.originPoint;
        const eu = vecScale(vecNormalize(tensor.tangentU), 0.65);
        const ev = vecScale(vecNormalize(tensor.tangentV), 0.65);

        const tpCorners = [
          vecAdd(p0, vecAdd(vecScale(eu, -1), vecScale(ev, -1))),
          vecAdd(p0, vecAdd(eu, vecScale(ev, -1))),
          vecAdd(p0, vecAdd(eu, ev)),
          vecAdd(p0, vecAdd(vecScale(eu, -1), ev)),
        ].map((pt) => projectPoint(pt, cam, w, h));

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(tpCorners[0].sx, tpCorners[0].sy);
        for (let i = 1; i < 4; i++) ctx.lineTo(tpCorners[i].sx, tpCorners[i].sy);
        ctx.closePath();
        ctx.fillStyle = palette.tangentPlaneFill;
        ctx.fill();
        ctx.strokeStyle = palette.tangentPlaneStroke;
        ctx.lineWidth = aes.strokeWidth * 1.1;
        ctx.stroke();

        drawArrow3D(ctx, p0, vecAdd(p0, vecScale(vecNormalize(tensor.tangentU), 0.62)), cam, w, h, palette.m0Stroke, aes.strokeWidth * 1.4, 'e_u', aes.showLabels, palette.canvasBg);
        drawArrow3D(ctx, p0, vecAdd(p0, vecScale(vecNormalize(tensor.tangentV), 0.62)), cam, w, h, palette.m1Stroke, aes.strokeWidth * 1.4, 'e_v', aes.showLabels, palette.canvasBg);
        drawArrow3D(ctx, p0, vecAdd(p0, vecScale(tensor.normalM, 0.7)), cam, w, h, palette.homotopyStroke, aes.strokeWidth * 1.4, 'n_M', aes.showLabels, palette.canvasBg);

        const c0 = projectPoint(p0, cam, w, h);
        ctx.beginPath();
        ctx.arc(c0.sx, c0.sy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = palette.originColor;
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = palette.homotopyStroke;
        ctx.stroke();

        if (aes.showLabels && params.pairId !== 'transverse_wave_canoe') {
          ctx.font = '600 12px "IBM Plex Mono", monospace';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 4;
          ctx.strokeStyle = palette.canvasBg;
          ctx.strokeText('p₀ (Origem Comum)', c0.sx - 56, c0.sy + 20);
          ctx.fillStyle = palette.originColor;
          ctx.fillText('p₀ (Origem Comum)', c0.sx - 56, c0.sy + 20);
        }
        ctx.restore();
      }

      // Sparse Corpus Fibers
      if (aes.layers.showSparseFibers && sparse.spyEntries.length > 0) {
        ctx.save();
        const p0 = tensor.originPoint;
        const eu = vecNormalize(tensor.tangentU);
        const ev = vecNormalize(tensor.tangentV);
        const count = Math.min(24, sparse.spyEntries.length);

        const timeClock = snap.playbackTimeSec ?? phaseClockRef.current;

        for (let i = 0; i < count; i++) {
          const entry = sparse.spyEntries[i];
          const angle = (i / count) * Math.PI * 2 + timeClock * 0.25;
          const radius = 0.35 + Math.abs(entry.logPullback) * 1.1;
          const tip = vecAdd(
            p0,
            vecAdd(
              vecScale(eu, Math.cos(angle) * radius),
              vecAdd(vecScale(ev, Math.sin(angle) * radius), vecScale(tensor.normalM, entry.value * 0.4)),
            ),
          );
          const a = projectPoint(p0, cam, w, h);
          const b = projectPoint(tip, cam, w, h);

          ctx.strokeStyle = palette.sparseColor;
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(a.sx, a.sy);
          ctx.lineTo(b.sx, b.sy);
          ctx.stroke();

          ctx.globalAlpha = 0.9;
          ctx.fillStyle = palette.sparseColor;
          ctx.beginPath();
          ctx.arc(b.sx, b.sy, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // 3-Body Gravitational Trajectories & Live Animated Motion
      if (params.pairId === 'three_body_chaotic' && aes.layers.showThreeBodies && threeBody) {
        ctx.save();
        const showExtraOverlays =
          aes.layers.showTangentPlane || aes.layers.showHyperplane || aes.layers.showSparseFibers;
        const bodyColors = palette.isDark
          ? ['#38BDF8', '#FBBF24', '#34D399']
          : ['#1D4ED8', '#C2410C', '#047857'];

        const timeClock = snap.playbackTimeSec ?? phaseClockRef.current;
        const uCycle = integrity.broken ? 1 : (((timeClock % 26) + 26) % 26) / 26;

        const animatedWorldPos = threeBody.bodies.map((b) => {
          const trail = b.trail;
          if (trail.length === 0) return b.pos;
          if (trail.length === 1 || integrity.broken) return trail[trail.length - 1];
          const fIdx = uCycle * (trail.length - 1);
          const i0 = Math.floor(fIdx);
          const i1 = Math.min(trail.length - 1, i0 + 1);
          const frac = fIdx - i0;
          return {
            x: trail[i0].x + (trail[i1].x - trail[i0].x) * frac,
            y: trail[i0].y + (trail[i1].y - trail[i0].y) * frac,
            z: trail[i0].z + (trail[i1].z - trail[i0].z) * frac,
          };
        });

        const bPosProj = animatedWorldPos.map((pos) => projectPoint(pos, cam, w, h));
        const bodyBoxes: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];

        // Pairwise gravitational interaction lines only when tangent/hyperplane/sparse metrics are enabled
        if (showExtraOverlays) {
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.05;
          ctx.strokeStyle = palette.isDark
            ? 'rgba(248, 250, 252, 0.28)'
            : 'rgba(30, 41, 59, 0.22)';
          for (let i = 0; i < 3; i++) {
            for (let j = i + 1; j < 3; j++) {
              ctx.beginPath();
              ctx.moveTo(bPosProj[i].sx, bPosProj[i].sy);
              ctx.lineTo(bPosProj[j].sx, bPosProj[j].sy);
              ctx.stroke();
            }
          }
          ctx.setLineDash([]);
        }

        for (let idx = 0; idx < threeBody.bodies.length; idx++) {
          const body = threeBody.bodies[idx];
          const bCol = bodyColors[idx] ?? body.color;
          const trail = body.trail;

          if (trail.length > 1) {
            // Subtle guide of full computed orbit
            ctx.strokeStyle = bCol;
            ctx.lineWidth = 1.0;
            ctx.globalAlpha = 0.2;
            ctx.setLineDash([3, 4]);
            ctx.beginPath();
            for (let k = 0; k < trail.length; k++) {
              const pt = projectPoint(trail[k], cam, w, h);
              if (k === 0) ctx.moveTo(pt.sx, pt.sy);
              else ctx.lineTo(pt.sx, pt.sy);
            }
            ctx.stroke();
            ctx.setLineDash([]);

            // Active solid motion trail up to current position
            const headIdx = integrity.broken
              ? trail.length - 1
              : Math.max(1, Math.floor(uCycle * (trail.length - 1)));
            const tailStart = Math.max(0, headIdx - Math.floor(trail.length * 0.65));

            ctx.strokeStyle = bCol;
            ctx.lineWidth = aes.strokeWidth * 1.75;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.globalAlpha = 0.9;
            ctx.beginPath();
            for (let k = tailStart; k <= headIdx; k++) {
              const pt = projectPoint(trail[k], cam, w, h);
              if (k === tailStart) ctx.moveTo(pt.sx, pt.sy);
              else ctx.lineTo(pt.sx, pt.sy);
            }
            ctx.lineTo(bPosProj[idx].sx, bPosProj[idx].sy);
            ctx.stroke();
          }

          if (showExtraOverlays && threeBody.isInitialUndefined && trail.length > 0) {
            const pInit = projectPoint(trail[0], cam, w, h);
            const sigmaR = 7 + Math.min(18, params.threeBody.uncertaintySigma * 12);
            ctx.globalAlpha = 0.38;
            ctx.setLineDash([3, 3]);
            ctx.strokeStyle = bCol;
            ctx.lineWidth = 1.05;
            ctx.beginPath();
            ctx.arc(pInit.sx, pInit.sy, sigmaR, 0, Math.PI * 2);
            ctx.stroke();
            ctx.setLineDash([]);
          }

          const ptNow = bPosProj[idx];
          const rad = 5.5 + body.mass * 2.1;

          // Subtle motion halo around active mass
          ctx.globalAlpha = 0.16;
          ctx.fillStyle = bCol;
          ctx.beginPath();
          ctx.arc(ptNow.sx, ptNow.sy, rad + 4.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = 1;
          ctx.fillStyle = bCol;
          ctx.beginPath();
          ctx.arc(ptNow.sx, ptNow.sy, rad, 0, Math.PI * 2);
          ctx.fill();
          ctx.lineWidth = 1.8;
          ctx.strokeStyle = palette.canvasBg;
          ctx.stroke();

          if (aes.showLabels) {
            const lbl = showExtraOverlays
              ? `${body.label} (${body.mass.toFixed(2)})`
              : body.label;
            ctx.font = '600 11px "IBM Plex Mono", monospace';
            const tw = ctx.measureText(lbl).width + 6;
            const th = 14;
            const cands: Array<[number, number]> = [
              [ptNow.sx + rad + 6, ptNow.sy - 6],
              [ptNow.sx - tw - rad - 4, ptNow.sy - 6],
              [ptNow.sx + rad + 6, ptNow.sy + 14],
              [ptNow.sx - tw - rad - 4, ptNow.sy + 14],
              [ptNow.sx - tw * 0.5, ptNow.sy - rad - 10],
            ];
            let chosen = cands[0];
            for (const c of cands) {
              const bx1 = c[0];
              const by1 = c[1] - 11;
              const overlap = bodyBoxes.some(
                (b) => !(bx1 + tw < b.x1 || bx1 > b.x2 || by1 + th < b.y1 || by1 > b.y2),
              );
              if (!overlap) {
                chosen = c;
                break;
              }
            }
            bodyBoxes.push({
              x1: chosen[0],
              y1: chosen[1] - 11,
              x2: chosen[0] + tw,
              y2: chosen[1] - 11 + th,
            });
            ctx.lineJoin = 'round';
            ctx.lineWidth = 3.5;
            ctx.strokeStyle = palette.canvasBg;
            ctx.strokeText(lbl, chosen[0], chosen[1]);
            ctx.fillStyle = bCol;
            ctx.fillText(lbl, chosen[0], chosen[1]);
          }
        }
        ctx.restore();
      }

      // Closed Conservative Symplectic Hamiltonian Orbit
      if (aes.layers.showHamiltonianOrbit && hamiltonian.manifoldLoop3D.length > 2) {
        ctx.save();
        const loop = hamiltonian.manifoldLoop3D;
        ctx.strokeStyle = integrity.broken ? '#F43F5E' : palette.hamiltonianColor;
        ctx.lineWidth = aes.strokeWidth * 1.75;
        if (integrity.broken) ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i < loop.length; i++) {
          const pt = projectPoint(loop[i], cam, w, h);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const timeClock = snap.playbackTimeSec ?? phaseClockRef.current;
        const idx = Math.floor((((timeClock * 16) % loop.length) + loop.length) % loop.length);
        const particle = projectPoint(loop[idx], cam, w, h);
        ctx.fillStyle = integrity.broken ? '#F43F5E' : palette.hamiltonianColor;
        ctx.beginPath();
        ctx.arc(particle.sx, particle.sy, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = palette.originColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        if (aes.showLabels) {
          ctx.font = '500 11px "IBM Plex Mono", monospace';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = palette.canvasBg;
          ctx.strokeText('Órbita H(q,p)', particle.sx + 10, particle.sy - 10);
          ctx.fillStyle = integrity.broken ? '#F43F5E' : palette.hamiltonianColor;
          ctx.fillText('Órbita H(q,p)', particle.sx + 10, particle.sy - 10);
        }
        ctx.restore();
      }

      // Latent / Virtual Off-Shell Perturbation Particle (ψ_virt) probing between p0 and ∂H
      if (
        aes.layers.showVirtualParticle &&
        snap.virtualParticle &&
        snap.virtualParticle.virtualPath3D.length > 2
      ) {
        ctx.save();
        const vp = snap.virtualParticle;
        const vPath = vp.virtualPath3D;
        const virtCol = palette.isDark ? '#C084FC' : '#7C3AED';

        ctx.strokeStyle = virtCol;
        ctx.lineWidth = aes.strokeWidth * 1.45;
        ctx.globalAlpha = Math.max(0.45, Math.min(0.95, 0.35 + vp.evanescentFactor * 0.65));
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        for (let i = 0; i < vPath.length; i++) {
          const pt = projectPoint(vPath[i], cam, w, h);
          if (i === 0) ctx.moveTo(pt.sx, pt.sy);
          else ctx.lineTo(pt.sx, pt.sy);
        }
        ctx.stroke();
        ctx.setLineDash([]);

        const timeClock = snap.playbackTimeSec ?? phaseClockRef.current;
        const vIdx = Math.floor((((timeClock * 24) % vPath.length) + vPath.length) % vPath.length);
        const pVirt = projectPoint(vPath[vIdx], cam, w, h);

        // Hollow diamond marker for off-shell virtual perturbation
        const radV = 6;
        ctx.fillStyle = palette.canvasBg;
        ctx.strokeStyle = virtCol;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(pVirt.sx, pVirt.sy - radV);
        ctx.lineTo(pVirt.sx + radV, pVirt.sy);
        ctx.lineTo(pVirt.sx, pVirt.sy + radV);
        ctx.lineTo(pVirt.sx - radV, pVirt.sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (aes.showLabels) {
          const labelV = vp.blockedByChannel
            ? `γ_∂H (bloq. ${vp.blockedByChannel.split('_')[0]})`
            : `γ_∂H (τ=${vp.lifetimeTau.toFixed(2)})`;
          ctx.font = '600 10.5px "IBM Plex Mono", monospace';
          ctx.lineJoin = 'round';
          ctx.lineWidth = 3.5;
          ctx.strokeStyle = palette.canvasBg;
          ctx.strokeText(labelV, pVirt.sx + 9, pVirt.sy - 8);
          ctx.fillStyle = virtCol;
          ctx.fillText(labelV, pVirt.sx + 9, pVirt.sy - 8);
        }
        ctx.restore();
      }

      // Rupture Marker whenever simulation breaks (p < 5%)
      if (integrity.broken) {
        const bp = projectPoint(integrity.breakPoint ?? tensor.originPoint, cam, w, h);
        ctx.save();
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(bp.sx, bp.sy, 16, 0, Math.PI * 2);
        ctx.stroke();

        ctx.setLineDash([3, 3]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(bp.sx, bp.sy, 25, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        const xSz = 7;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.moveTo(bp.sx - xSz, bp.sy - xSz);
        ctx.lineTo(bp.sx + xSz, bp.sy + xSz);
        ctx.moveTo(bp.sx + xSz, bp.sy - xSz);
        ctx.lineTo(bp.sx - xSz, bp.sy + xSz);
        ctx.stroke();

        const tag = `✕ RUPTURA p=${integrity.pPercent.toFixed(1)}% < 5%`;
        ctx.font = '700 11.5px "IBM Plex Mono", monospace';
        ctx.lineJoin = 'round';
        ctx.lineWidth = 4;
        ctx.strokeStyle = palette.canvasBg;
        ctx.strokeText(tag, bp.sx + 20, bp.sy + 4);
        ctx.fillStyle = '#FB7185';
        ctx.fillText(tag, bp.sx + 20, bp.sy + 4);
        ctx.restore();
      }

      const exp = exportCanvasRef.current;
      if (exp && mediaRecorderRef.current?.state === 'recording') {
        const ectx = exp.getContext('2d');
        if (ectx && glCanvas) {
          ectx.drawImage(glCanvas, 0, 0, exp.width, exp.height);
          ectx.drawImage(overlay, 0, 0, exp.width, exp.height);
        }
      }

      ctx.restore();
    }, [liveSnapshotRef]);

    useEffect(() => {
      const cap = detectWebGLCapability();
      const glCanvas = glCanvasRef.current;
      const overlay = overlayCanvasRef.current;
      const container = containerRef.current;
      if (!glCanvas || !overlay || !container) return;

      let renderer: WebGLManifoldRenderer | null = null;
      if (cap.supported) {
        try {
          renderer = new WebGLManifoldRenderer(glCanvas, cap.isSoftwareGl);
          glRendererRef.current = renderer;
          setGpuLabel(cap.isSoftwareGl ? 'WebGL2 Software' : 'WebGL2 GPU');
        } catch {
          setGpuLabel('Canvas 2D');
        }
      } else {
        setGpuLabel('Canvas 2D');
      }

      const syncSize = () => {
        const rect = container.getBoundingClientRect();
        const dpr = renderer?.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2);
        const cssW = Math.max(220, Math.floor(rect.width));
        const cssH = Math.max(150, Math.floor(rect.height));
        const pxW = Math.floor(cssW * dpr);
        const pxH = Math.floor(cssH * dpr);

        sizeRef.current = { cssW, cssH, dpr };
        if (glCanvas.width !== pxW || glCanvas.height !== pxH) {
          glCanvas.width = pxW;
          glCanvas.height = pxH;
        }
        if (overlay.width !== pxW || overlay.height !== pxH) {
          overlay.width = pxW;
          overlay.height = pxH;
        }
        drawFrame();
      };

      const handleContextLost = (ev: Event) => {
        ev.preventDefault();
        renderer?.dispose();
        renderer = null;
        glRendererRef.current = null;
        setGpuLabel('Canvas 2D (Fallback)');
      };

      const handleContextRestored = () => {
        const restoredCap = detectWebGLCapability();
        if (restoredCap.supported) {
          try {
            renderer = new WebGLManifoldRenderer(glCanvas, restoredCap.isSoftwareGl);
            glRendererRef.current = renderer;
            setGpuLabel(restoredCap.isSoftwareGl ? 'WebGL2 Software' : 'WebGL2 GPU');
            drawFrame();
          } catch {
            setGpuLabel('Canvas 2D');
          }
        }
      };

      glCanvas.addEventListener('webglcontextlost', handleContextLost);
      glCanvas.addEventListener('webglcontextrestored', handleContextRestored);

      syncSize();
      const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(syncSize) : null;
      ro?.observe(container);
      window.addEventListener('resize', syncSize);
      return () => {
        ro?.disconnect();
        window.removeEventListener('resize', syncSize);
        glCanvas.removeEventListener('webglcontextlost', handleContextLost);
        glCanvas.removeEventListener('webglcontextrestored', handleContextRestored);
        renderer?.dispose();
        glRendererRef.current = null;
      };
    }, [drawFrame]);

    useEffect(() => {
      if (!isPlaying) {
        drawFrame();
      }
    }, [isPlaying, camera, aesthetic, renderVersion, drawFrame]);

    useEffect(() => {
      if (!isPlaying) return;
      let active = true;
      let frameId = 0;
      let timerId = 0;
      let last = performance.now();

      const tick = () => {
        if (!active) return;
        const now = performance.now();
        const dt = Math.min(0.05, (now - last) / 1000);
        last = now;

        phaseClockRef.current += dt;
        onFrameTickRef.current?.(dt);
        drawFrame();

        const glRenderer = glRendererRef.current;
        if (glRenderer && glRenderer.isSoftwareGl) {
          timerId = glRenderer.afterDraw(tick);
        } else {
          frameId = requestAnimationFrame(tick);
        }
      };

      frameId = requestAnimationFrame(tick);
      return () => {
        active = false;
        cancelAnimationFrame(frameId);
        clearTimeout(timerId);
      };
    }, [isPlaying, drawFrame]);

    useImperativeHandle(ref, () => ({
      exportPng: () => {
        const glCanvas = glCanvasRef.current;
        const overlay = overlayCanvasRef.current;
        if (!overlay) return;
        drawFrame();

        const exp = document.createElement('canvas');
        exp.width = overlay.width;
        exp.height = overlay.height;
        const ectx = exp.getContext('2d');
        if (!ectx) return;
        if (glCanvas && glRendererRef.current) {
          ectx.drawImage(glCanvas, 0, 0);
        }
        ectx.drawImage(overlay, 0, 0);

        const link = document.createElement('a');
        link.download = `homotopia-tensor-${Date.now()}.png`;
        link.href = exp.toDataURL('image/png');
        link.click();
      },
      toggleVideoRecording: () => {
        const overlay = overlayCanvasRef.current;
        if (!overlay) return false;

        if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
          mediaRecorderRef.current.stop();
          onRecordingStateChange?.(false);
          return false;
        }

        const exp = document.createElement('canvas');
        exp.width = overlay.width;
        exp.height = overlay.height;
        exportCanvasRef.current = exp;

        if (typeof exp.captureStream !== 'function' || typeof MediaRecorder === 'undefined') {
          return false;
        }

        const stream = exp.captureStream(30);
        const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        recordedChunksRef.current = [];

        recorder.ondataavailable = (ev) => {
          if (ev.data.size > 0) recordedChunksRef.current.push(ev.data);
        };
        recorder.onstop = () => {
          const blob = new Blob(recordedChunksRef.current, { type: 'video/webm' });
          const url = URL.createObjectURL(blob);
          const a = document.createElement('a');
          a.href = url;
          a.download = `roteiro-manim-${Date.now()}.webm`;
          a.click();
          URL.revokeObjectURL(url);
          exportCanvasRef.current = null;
          onRecordingStateChange?.(false);
        };

        mediaRecorderRef.current = recorder;
        recorder.start();
        onRecordingStateChange?.(true);
        return true;
      },
    }));

    const palette = AESTHETIC_PALETTES[aesthetic.preset];
    const snap = liveSnapshotRef.current;
    const originPt = snap.tensor.originPoint;

    const millimeterBgStyle =
      !palette.isDark && aesthetic.showGrid
        ? {
            backgroundColor: palette.canvasBg,
            backgroundImage:
              'linear-gradient(to right, rgba(29, 78, 216, 0.065) 1px, transparent 1px), linear-gradient(to bottom, rgba(29, 78, 216, 0.065) 1px, transparent 1px), linear-gradient(to right, rgba(29, 78, 216, 0.13) 1px, transparent 1px), linear-gradient(to bottom, rgba(29, 78, 216, 0.13) 1px, transparent 1px)',
            backgroundSize: '8px 8px, 8px 8px, 40px 40px, 40px 40px',
          }
        : { background: palette.canvasBg };

    const effectiveMouseEnabled = isDesktopViewport && mouseControlsEnabled;

    const plotComponentItems: Array<{
      key: keyof AestheticDirectorConfig['layers'];
      label: string;
      color: string;
    }> = [
      { key: 'showM0', label: 'Variedade M₀', color: palette.m0Stroke },
      { key: 'showM1', label: 'Variedade M₁', color: palette.m1Stroke },
      { key: 'showHomotopy', label: 'Homotopia H(t)', color: palette.homotopyStroke },
      { key: 'showTangentPlane', label: 'Plano T_p₀', color: palette.tangentPlaneStroke },
      { key: 'showHyperplane', label: 'Hiperplano ∂H', color: palette.hyperplaneStroke },
      { key: 'showSparseFibers', label: 'Fibras CSR', color: palette.sparseColor },
      { key: 'showHamiltonianOrbit', label: 'Órbita H(q,p)', color: palette.hamiltonianColor },
      { key: 'showVirtualParticle', label: 'Sonda γ_∂H', color: palette.isDark ? '#C084FC' : '#7C3AED' },
      { key: 'showNexusBranches', label: 'Ramos NEXUS', color: palette.m0Stroke },
      { key: 'showThreeBodies', label: '3 Corpos', color: palette.m1Stroke },
      { key: 'showPaperMap', label: 'Mapa Deformável', color: palette.homotopyStroke },
      { key: 'showCanoe', label: 'Canoa 3D', color: palette.isDark ? '#F59E0B' : '#C2410C' },
    ];

    const activeComponentCount =
      plotComponentItems.filter((item) => aesthetic.layers[item.key]).length +
      (aesthetic.showGrid ? 1 : 0) +
      (aesthetic.showLabels ? 1 : 0);

    const togglePlotLayer = (key: keyof AestheticDirectorConfig['layers']) => {
      if (!onChangeAesthetic) return;
      onChangeAesthetic({
        ...aesthetic,
        layers: {
          ...aesthetic.layers,
          [key]: !aesthetic.layers[key],
        },
      });
    };

    const fadeMask =
      isFullscreen || isPip
        ? undefined
        : {
            maskImage: 'radial-gradient(ellipse 96% 94% at 50% 50%, black 72%, transparent 100%)',
            WebkitMaskImage:
              'radial-gradient(ellipse 96% 94% at 50% 50%, black 72%, transparent 100%)',
          };

    return (
      <div
        ref={containerRef}
        data-testid="geometric-stage-root"
        data-pip={isPip ? 'true' : 'false'}
        data-fullscreen={isFullscreen ? 'true' : 'false'}
        data-mouse-enabled={effectiveMouseEnabled ? 'true' : 'false'}
        className={`relative w-full select-none overflow-hidden transform-gpu will-change-transform border-0 ${
          isFullscreen
            ? 'h-full w-full'
            : isPip
              ? 'h-full w-full'
              : 'h-[340px] sm:h-[430px] lg:h-[520px]'
        }`}
        style={{ ...millimeterBgStyle, ...fadeMask }}
        onTouchStart={(e) => {
          if (e.touches.length === 2) {
            const d = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY,
            );
            pinchRef.current = { dist: d, startZoom: cameraRef.current.zoom };
          }
        }}
        onTouchMove={(e) => {
          if (e.touches.length === 2 && pinchRef.current.dist) {
            const d = Math.hypot(
              e.touches[0].clientX - e.touches[1].clientX,
              e.touches[0].clientY - e.touches[1].clientY,
            );
            const ratio = d / pinchRef.current.dist;
            setCamera((prev) => ({
              ...prev,
              zoom: Math.max(0.55, Math.min(2.2, pinchRef.current.startZoom * ratio)),
            }));
          }
        }}
        onTouchEnd={() => {
          pinchRef.current.dist = null;
        }}
      >
        <canvas
          ref={glCanvasRef}
          data-testid="geometric-webgl-canvas"
          className="absolute inset-0 w-full h-full block pointer-events-none"
        />

        <canvas
          ref={overlayCanvasRef}
          data-testid="geometric-manifold-canvas"
          className={`absolute inset-0 w-full h-full block ${
            effectiveMouseEnabled
              ? shiftHeld
                ? 'cursor-move'
                : 'cursor-grab active:cursor-grabbing'
              : 'pointer-events-none'
          }`}
          onPointerDown={
            effectiveMouseEnabled
              ? (e) => {
                  const isPan = e.shiftKey || e.button === 1;
                  dragRef.current = {
                    active: true,
                    x: e.clientX,
                    y: e.clientY,
                    mode: isPan ? 'pan' : 'rotate',
                  };
                  try {
                    (e.currentTarget as HTMLCanvasElement).setPointerCapture(e.pointerId);
                  } catch {
                    // Synthetic or detached pointer events may not have an active pointerId
                  }
                }
              : undefined
          }
          onPointerMove={
            effectiveMouseEnabled
              ? (e) => {
                  if (!dragRef.current.active) return;
                  const dx = e.clientX - dragRef.current.x;
                  const dy = e.clientY - dragRef.current.y;
                  dragRef.current.x = e.clientX;
                  dragRef.current.y = e.clientY;
                  const usePan = e.shiftKey || (!e.ctrlKey && dragRef.current.mode === 'pan');
                  if (usePan) {
                    setCamera((prev) => ({
                      ...prev,
                      panX: Math.max(-280, Math.min(280, prev.panX + dx)),
                      panY: Math.max(-220, Math.min(220, prev.panY + dy)),
                    }));
                  } else {
                    setCamera((prev) => ({
                      ...prev,
                      yaw: prev.yaw + dx * 0.008,
                      pitch: Math.max(-1.35, Math.min(1.45, prev.pitch + dy * 0.008)),
                    }));
                  }
                }
              : undefined
          }
          onPointerUp={
            effectiveMouseEnabled
              ? (e) => {
                  dragRef.current.active = false;
                  try {
                    if ((e.currentTarget as HTMLCanvasElement).hasPointerCapture(e.pointerId)) {
                      (e.currentTarget as HTMLCanvasElement).releasePointerCapture(e.pointerId);
                    }
                  } catch {
                    // Ignore synthetic pointer cleanup
                  }
                }
              : undefined
          }
          onPointerCancel={
            effectiveMouseEnabled
              ? () => {
                  dragRef.current.active = false;
                }
              : undefined
          }
          onWheel={
            effectiveMouseEnabled
              ? (e) => {
                  e.preventDefault();
                  setCamera((prev) => ({
                    ...prev,
                    zoom: Math.max(0.55, Math.min(2.1, prev.zoom - e.deltaY * 0.001)),
                  }));
                }
              : undefined
          }
        />

        {/* Compact PiP Top Bar when docked at top-right */}
        {isPip ? (
          <div
            data-testid="pip-stage-toolbar"
            className={`pointer-events-auto absolute top-2 left-2 right-2 flex items-center justify-between gap-1.5 rounded-md border px-2 py-1 text-[11px] backdrop-blur-xs ${
              palette.isDark
                ? 'bg-slate-950/85 border-slate-700 text-slate-100'
                : 'bg-[#FAF8F2]/95 border-stone-300 text-stone-950'
            }`}
          >
            <div className="flex items-center gap-1.5 min-w-0 font-mono-tabular">
              <span
                className={
                  snap.integrity.broken
                    ? 'text-rose-500 font-semibold'
                    : palette.isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-800'
                }
              >
                {snap.integrity.broken
                  ? `✕ p=${snap.integrity.pPercent.toFixed(0)}%`
                  : `● p=${snap.integrity.pPercent.toFixed(0)}%`}
              </span>
              <span className="truncate opacity-80">3D PiP</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              {onTogglePlay && (
                <button
                  type="button"
                  aria-label={isPlaying ? 'Pausar' : 'Reproduzir'}
                  onClick={onTogglePlay}
                  className={`p-1 rounded border cursor-pointer ${
                    palette.isDark
                      ? 'border-slate-700 hover:bg-slate-800'
                      : 'border-stone-300 bg-white hover:bg-stone-100'
                  }`}
                >
                  {isPlaying ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                </button>
              )}
              {onToggleFullscreen && (
                <button
                  type="button"
                  aria-label="Tela cheia 3D"
                  onClick={onToggleFullscreen}
                  className={`p-1 rounded border cursor-pointer ${
                    palette.isDark
                      ? 'border-slate-700 hover:bg-slate-800'
                      : 'border-stone-300 bg-white hover:bg-stone-100'
                  }`}
                >
                  <Maximize2 className="w-3 h-3" />
                </button>
              )}
              {onReturnToTop && (
                <button
                  type="button"
                  data-testid="pip-return-top-btn"
                  onClick={onReturnToTop}
                  title="Voltar ao palco 3D principal"
                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded border font-medium cursor-pointer whitespace-nowrap ${
                    palette.isDark
                      ? 'border-sky-500/60 bg-sky-500/20 text-sky-200 hover:bg-sky-500/30'
                      : 'border-blue-800/60 bg-blue-50 text-blue-950 hover:bg-blue-100'
                  }`}
                >
                  <ArrowUp className="w-3 h-3" />
                  <span>Topo</span>
                </button>
              )}
              {onExitPip && (
                <button
                  type="button"
                  data-testid="pip-dismiss-btn"
                  aria-label="Fechar janela flutuante"
                  onClick={onExitPip}
                  className={`p-1 rounded border cursor-pointer ${
                    palette.isDark
                      ? 'border-slate-700 hover:bg-slate-800'
                      : 'border-stone-300 bg-white hover:bg-stone-100'
                  }`}
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Standard / Fullscreen Top HUD */
          <div className="pointer-events-none absolute top-2.5 left-3 right-3 flex flex-wrap items-start justify-between gap-2">
            <div
              className={`pointer-events-auto flex flex-wrap items-center gap-2 sm:gap-3 text-xs font-mono-tabular font-medium ${
                palette.isDark ? 'text-slate-200' : 'text-stone-950'
              }`}
            >
              {aesthetic.layers.showM0 && <span style={{ color: palette.m0Stroke }}>— M₀</span>}
              {aesthetic.layers.showM1 && <span style={{ color: palette.m1Stroke }}>— M₁</span>}
              {aesthetic.layers.showHomotopy && (
                <span style={{ color: palette.homotopyStroke }}>
                  — H(t){aesthetic.layers.showPaperMap ? ' · Carta' : ''}
                </span>
              )}
              {aesthetic.layers.showTangentPlane && (
                <span style={{ color: palette.tangentPlaneStroke }}>□ T_p₀</span>
              )}
              {aesthetic.layers.showHyperplane && (
                <span style={{ color: palette.normalVecColor }}>→ n / ∂H</span>
              )}
              {aesthetic.layers.showSparseFibers && (
                <span style={{ color: palette.sparseColor }}>● CSR</span>
              )}
              {aesthetic.layers.showHamiltonianOrbit && (
                <span style={{ color: palette.hamiltonianColor }}>● H(q,p)</span>
              )}
              {aesthetic.layers.showVirtualParticle && (
                <span style={{ color: palette.isDark ? '#C084FC' : '#7C3AED' }}>
                  ◇ γ_∂H
                </span>
              )}
              {aesthetic.layers.showNexusBranches && snap.nexus?.signals.length > 0 && (
                <span style={{ color: palette.m0Stroke }}>
                  ◆ NEXUS ({snap.nexus.signals.length})
                </span>
              )}
              {snap.params.pairId === 'three_body_chaotic' && aesthetic.layers.showThreeBodies && (
                <span style={{ color: palette.m0Stroke }}>
                  ● 3 Corpos ({snap.threeBody.isInitialUndefined ? 'indefinido' : snap.threeBody.initMode})
                </span>
              )}
              {snap.params.pairId === 'transverse_wave_canoe' && aesthetic.layers.showCanoe && (
                <span className={palette.isDark ? 'text-amber-400' : 'text-orange-800'}>
                  ● Canoa: α={snap.canoe.pitchAngleDeg.toFixed(1)}°
                </span>
              )}
              <span
                data-testid="stage-integrity-indicator"
                className={
                  snap.integrity.broken
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : palette.isDark
                      ? 'text-emerald-400'
                      : 'text-emerald-800'
                }
              >
                {snap.integrity.broken
                  ? `✕ QUEBRADA · p=${snap.integrity.pPercent.toFixed(1)}% < 5%`
                  : `● p=${snap.integrity.pPercent.toFixed(1)}%`}
              </span>
            </div>

            <div className="pointer-events-auto flex flex-wrap items-center justify-end gap-1.5">
              {/* Desktop-only Mouse Control Bullet/Radio Selector (hidden & disabled on small screens) */}
              {onToggleMouseControls && (
                <fieldset
                  data-testid="mouse-controls-radio-group"
                  aria-label="Controle do mouse na cena 3D"
                  className={`hidden md:flex items-center gap-2 px-2 py-1 rounded border text-[11px] font-medium ${
                    palette.isDark
                      ? 'bg-slate-900/90 border-slate-700 text-slate-200'
                      : 'bg-[#FAF8F2]/95 border-stone-300 text-stone-900'
                  }`}
                >
                  <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                    <input
                      type="radio"
                      name="stage-mouse-mode"
                      checked={!mouseControlsEnabled}
                      onChange={() => onToggleMouseControls(false)}
                      data-testid="mouse-mode-off"
                      className="cursor-pointer accent-blue-700"
                    />
                    <span>Sem mouse</span>
                  </label>
                  <label className="inline-flex items-center gap-1 cursor-pointer whitespace-nowrap">
                    <input
                      type="radio"
                      name="stage-mouse-mode"
                      checked={mouseControlsEnabled}
                      onChange={() => onToggleMouseControls(true)}
                      data-testid="mouse-mode-on"
                      className="cursor-pointer accent-blue-700"
                    />
                    <span>Com mouse</span>
                  </label>
                </fieldset>
              )}

              {/* Inline Plot Component Toggles */}
              {onChangeAesthetic && (
                <div className="relative">
                  <button
                    type="button"
                    data-testid="plot-components-toggle-btn"
                    onClick={() => setPlotMenuOpen((v) => !v)}
                    aria-expanded={plotMenuOpen}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      plotMenuOpen
                        ? palette.isDark
                          ? 'bg-sky-500/25 border-sky-400 text-sky-200'
                          : 'bg-blue-50 border-blue-800 text-blue-950'
                        : palette.isDark
                          ? 'bg-slate-900/90 border-slate-700 text-slate-200 hover:bg-slate-800'
                          : 'bg-[#FAF8F2]/95 border-stone-300 text-stone-900 hover:bg-stone-100'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Plot ({activeComponentCount})</span>
                  </button>

                  {plotMenuOpen && (
                    <div
                      data-testid="plot-components-popover"
                      className={`absolute right-0 mt-1.5 z-50 w-64 rounded-lg border p-2.5 shadow-xl space-y-2 text-xs ${
                        palette.isDark
                          ? 'bg-slate-950/95 border-slate-700 text-slate-100'
                          : 'bg-[#FAF8F2] border-stone-400 text-stone-950'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-inherit">
                        <span className="font-semibold text-[11px]">Componentes do Plot 3D</span>
                        <button
                          type="button"
                          aria-label="Fechar componentes do plot"
                          onClick={() => setPlotMenuOpen(false)}
                          className="p-0.5 rounded opacity-75 hover:opacity-100 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px]">
                        {plotComponentItems.map((item) => (
                          <label
                            key={item.key}
                            className={`flex items-center gap-1.5 rounded border px-1.5 py-1 cursor-pointer ${
                              palette.isDark
                                ? 'border-slate-800 hover:border-slate-700'
                                : 'border-stone-300 bg-white hover:border-stone-400'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={aesthetic.layers[item.key]}
                              onChange={() => togglePlotLayer(item.key)}
                              style={{ accentColor: item.color }}
                              className="cursor-pointer shrink-0"
                            />
                            <span
                              className="w-2 h-1 rounded-xs shrink-0"
                              style={{ background: item.color }}
                            />
                            <span className="truncate">{item.label}</span>
                          </label>
                        ))}
                      </div>
                      <div className="flex items-center gap-3 pt-1 border-t border-inherit text-[11px]">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={aesthetic.showGrid}
                            onChange={() =>
                              onChangeAesthetic({ ...aesthetic, showGrid: !aesthetic.showGrid })
                            }
                          />
                          <span>Grade</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={aesthetic.showLabels}
                            onChange={() =>
                              onChangeAesthetic({ ...aesthetic, showLabels: !aesthetic.showLabels })
                            }
                          />
                          <span>Rótulos</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(camera.panX !== 0 || camera.panY !== 0) && (
                <button
                  type="button"
                  data-testid="reset-pan-btn"
                  onClick={() => setCamera((prev) => ({ ...prev, panX: 0, panY: 0 }))}
                  className={`px-2 py-1 text-[11px] font-mono-tabular rounded border cursor-pointer whitespace-nowrap ${
                    palette.isDark
                      ? 'bg-sky-500/20 border-sky-400/60 text-sky-200 hover:bg-sky-500/30'
                      : 'bg-blue-50 border-blue-800/60 text-blue-950 hover:bg-blue-100'
                  }`}
                >
                  Centralizar
                </button>
              )}

              {(
                [
                  {
                    label:
                      snap.params.pairId === 'transverse_wave_canoe'
                        ? 'Canoa'
                        : snap.params.pairId === 'three_body_chaotic'
                          ? '3 Corpos'
                          : 'NEXUS',
                    cam: CANOE_TOP_INCLINED_CAMERA,
                  },
                  { label: 'Iso', cam: DEFAULT_CAMERA },
                  { label: 'Topo', cam: { yaw: 0, pitch: 1.48, zoom: 1.0, panX: 0, panY: 0 } },
                  { label: 'Perfil ∂H', cam: { yaw: -1.45, pitch: 0.14, zoom: 1.05, panX: 0, panY: 0 } },
                ] as const
              ).map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => setCamera(preset.cam)}
                  className={`hidden sm:inline-flex px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    palette.isDark
                      ? 'bg-slate-900/90 border-slate-700 text-slate-200 hover:bg-slate-800'
                      : 'bg-[#FAF8F2]/95 border-stone-300 text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  {preset.label}
                </button>
              ))}

              {/* 3D Fullscreen Toggle */}
              {onToggleFullscreen && (
                <button
                  type="button"
                  data-testid="stage-fullscreen-btn"
                  onClick={() => {
                    onToggleFullscreen();
                    const el = containerRef.current;
                    if (!isFullscreen && el && typeof el.requestFullscreen === 'function') {
                      el.requestFullscreen().catch(() => {
                        // CSS fixed fullscreen fallback remains active automatically
                      });
                    } else if (isFullscreen && document.fullscreenElement) {
                      document.exitFullscreen().catch(() => {});
                    }
                  }}
                  title={isFullscreen ? 'Sair da tela cheia 3D' : 'Tela cheia 3D'}
                  aria-label={isFullscreen ? 'Sair da tela cheia 3D' : 'Tela cheia 3D'}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isFullscreen
                      ? palette.isDark
                        ? 'bg-sky-500 text-slate-950 border-sky-400'
                        : 'bg-stone-950 text-white border-stone-950'
                      : palette.isDark
                        ? 'bg-slate-900/90 border-slate-700 text-slate-200 hover:bg-slate-800'
                        : 'bg-[#FAF8F2]/95 border-stone-300 text-stone-900 hover:bg-stone-100'
                  }`}
                >
                  {isFullscreen ? (
                    <Minimize2 className="w-3.5 h-3.5" />
                  ) : (
                    <Maximize2 className="w-3.5 h-3.5" />
                  )}
                  <span className="hidden sm:inline">
                    {isFullscreen ? 'Sair 3D' : 'Tela cheia'}
                  </span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Simulation Rupture Banner when p < 5% */}
        {snap.integrity.broken && !isPip && (
          <div
            data-testid="simulation-rupture-banner"
            role="alert"
            className={`pointer-events-auto absolute top-12 right-3 w-[min(92%,430px)] rounded-lg border px-3.5 py-2.5 shadow-md ${
              palette.isDark
                ? 'bg-rose-950/95 border-rose-500/80 text-rose-100'
                : 'bg-rose-50 border-rose-500 text-rose-950'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-0.5 min-w-0">
                  <div className="text-xs font-semibold font-mono-tabular">
                    SIMULAÇÃO QUEBRADA · p = {snap.integrity.pPercent.toFixed(2)}% (&lt; 5.0%)
                  </div>
                  <p className="text-[11px] leading-snug opacity-90">
                    {snap.integrity.breakReason ??
                      'Integridade abaixo do limiar mínimo de 5%: integração interrompida.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-col items-end gap-1.5 shrink-0">
                {onRestoreStability && (
                  <button
                    type="button"
                    data-testid="restore-stability-btn"
                    onClick={onRestoreStability}
                    className="px-2.5 py-1 text-[11px] font-semibold rounded border border-rose-400/70 bg-rose-600 text-white hover:bg-rose-500 cursor-pointer whitespace-nowrap"
                  >
                    Restaurar p ≥ 5%
                  </button>
                )}
                {snap.params.pairId === 'three_body_chaotic' && onResampleThreeBody && (
                  <button
                    type="button"
                    onClick={onResampleThreeBody}
                    className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer whitespace-nowrap ${
                      palette.isDark
                        ? 'border-rose-400/50 bg-rose-900/60 text-rose-100 hover:bg-rose-900'
                        : 'border-rose-300 bg-white text-rose-900 hover:bg-rose-100'
                    }`}
                  >
                    <RefreshCw className="w-3 h-3" />
                    <span>Sortear Inicial</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Active Metric Intuition Focus Caption */}
        {activeMetricBanner && !isPip && (
          <div
            data-testid="active-metric-intuition-banner"
            className={`pointer-events-none absolute top-11 left-3 max-w-[440px] rounded-md border px-2.5 py-1.5 text-[11px] ${
              palette.isDark
                ? 'bg-slate-900/95 border-sky-500/60 text-slate-100'
                : 'bg-white/95 border-blue-800/40 text-stone-950'
            }`}
          >
            <div className="font-semibold">{activeMetricBanner.label}</div>
            <div className={palette.isDark ? 'text-slate-300' : 'text-stone-700'}>
              {activeMetricBanner.intuition}
            </div>
          </div>
        )}

        {/* Intuitive Curiosity Balloon (Bottom-Left) */}
        {activeCuriosity && !isPip && (
          <div
            data-testid="curiosity-balloon"
            className={`pointer-events-auto absolute bottom-2.5 left-3 max-w-[290px] sm:max-w-[310px] rounded-lg border px-2.5 py-2 text-xs shadow-sm ${
              palette.isDark
                ? 'bg-slate-900/95 border-slate-700 text-slate-200'
                : 'bg-white border-stone-300 text-stone-900'
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold text-xs">
                <Lightbulb className={`w-3.5 h-3.5 shrink-0 ${palette.isDark ? 'text-amber-300' : 'text-amber-700'}`} />
                <span>{activeCuriosity.title}</span>
              </div>
              {onDismissCuriosity && (
                <button
                  type="button"
                  aria-label="Fechar curiosidade"
                  onClick={onDismissCuriosity}
                  className="p-0.5 rounded opacity-70 hover:opacity-100 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
            <p className={`mt-1 leading-relaxed ${palette.isDark ? 'text-slate-300' : 'text-stone-700'}`}>
              {activeCuriosity.body}
            </p>
            <div className={`mt-1.5 font-mono-tabular text-[11px] ${palette.isDark ? 'text-sky-300' : 'text-blue-800'}`}>
              Variável em foco: {activeCuriosity.variableTag}
            </div>
          </div>
        )}

        {/* Bottom-right live projection, Shift/Ctrl controls & GPU status */}
        {!isPip && (
          <div
            data-testid="stage-controls-hint"
            className={`pointer-events-none absolute bottom-2.5 right-3 text-right text-[11px] font-mono-tabular ${
              palette.isDark ? 'text-slate-400' : 'text-stone-700'
            }`}
          >
            {effectiveMouseEnabled && (
              <div className="hidden md:block">
                Arraste: Rotação · Shift+Arraste: Translação · Scroll: Zoom
              </div>
            )}
            <div>
              {gpuLabel}
              {(aesthetic.layers.showHomotopy || aesthetic.layers.showTangentPlane) &&
                ` · p₀=(${originPt.x.toFixed(2)}, ${originPt.y.toFixed(2)}, ${originPt.z.toFixed(2)})`}
            </div>
          </div>
        )}
      </div>
    );
  },
);
