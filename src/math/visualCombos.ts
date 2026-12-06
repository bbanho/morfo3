import { DEFAULT_AESTHETIC_CONFIG } from './storyboard';
import {
  AestheticDirectorConfig,
  AestheticPresetId,
  DirectorToneId,
  DrawStyleId,
  ManifoldParams,
  NexusContextState,
  SimulationIntegrityStatus,
  StoryboardAct,
  ThreeBodyResult,
} from './types';
import {
  NexusSyncGoal,
  SpectralDistributionResult,
} from './spectralAnalysis';

export type VisualComboId =
  | 'manim_noturno'
  | 'papel_cientifico'
  | 'blueprint_ciano'
  | 'estudio_ambar'
  | 'giz_quadro';

export interface GroundedVisualCombo {
  id: VisualComboId;
  label: string;
  subtitle: string;
  preset: AestheticPresetId;
  drawStyle: DrawStyleId;
  tone: DirectorToneId;
  realism: number;
  strokeWidth: number;
  meshDensity: number;
  swatches: [string, string, string];
}

export const DEFAULT_USER_EMAIL = 'bruno@axio.eng.br';

export const GROUNDED_VISUAL_COMBOS: GroundedVisualCombo[] = [
  {
    id: 'papel_cientifico',
    label: 'Papel Milimetrado',
    subtitle: 'Prancha clara de papel milimetrado, cobalto e grafite',
    preset: 'editorial',
    drawStyle: 'vector',
    tone: 'didatico',
    realism: 0.38,
    strokeWidth: 1.35,
    meshDensity: 18,
    swatches: ['#F8F6F0', '#1D4ED8', '#0F766E'],
  },
  {
    id: 'manim_noturno',
    label: 'Manim Noturno (Dark)',
    subtitle: 'Obsidiana profunda com vetores ciano e dourado',
    preset: 'manim',
    drawStyle: 'vector',
    tone: 'contemplativo',
    realism: 0.42,
    strokeWidth: 1.3,
    meshDensity: 18,
    swatches: ['#0B0F17', '#58C4DD', '#F4D03F'],
  },
  {
    id: 'blueprint_ciano',
    label: 'Blueprint Ciano',
    subtitle: 'Engenharia técnica em azul cobalto e malha pura',
    preset: 'blueprint',
    drawStyle: 'vector',
    tone: 'rigoroso',
    realism: 0.15,
    strokeWidth: 1.1,
    meshDensity: 20,
    swatches: ['#091D34', '#38BDF8', '#FDE047'],
  },
  {
    id: 'estudio_ambar',
    label: 'Estúdio Âmbar',
    subtitle: 'Iluminação Phong contínua e traço caligráfico',
    preset: 'realistic',
    drawStyle: 'calligraphic',
    tone: 'contemplativo',
    realism: 0.85,
    strokeWidth: 1.4,
    meshDensity: 22,
    swatches: ['#10131C', '#60A5FA', '#F59E0B'],
  },
  {
    id: 'giz_quadro',
    label: 'Quadro & Giz',
    subtitle: 'Contraste de quadro-negro com textura orgânica',
    preset: 'manim',
    drawStyle: 'chalk',
    tone: 'didatico',
    realism: 0.22,
    strokeWidth: 1.6,
    meshDensity: 14,
    swatches: ['#0B0F17', '#5CD0B3', '#FC6255'],
  },
];

export function applyVisualCombo(
  current: AestheticDirectorConfig,
  comboId: VisualComboId,
): AestheticDirectorConfig {
  const found =
    GROUNDED_VISUAL_COMBOS.find((c) => c.id === comboId) ?? GROUNDED_VISUAL_COMBOS[0];
  return {
    ...current,
    preset: found.preset,
    drawStyle: found.drawStyle,
    tone: found.tone,
    realism: found.realism,
    strokeWidth: found.strokeWidth,
    meshDensity: found.meshDensity,
  };
}

export function detectActiveComboId(aesthetic: AestheticDirectorConfig): VisualComboId | 'custom' {
  const exact = GROUNDED_VISUAL_COMBOS.find(
    (c) =>
      c.preset === aesthetic.preset &&
      c.drawStyle === aesthetic.drawStyle &&
      c.tone === aesthetic.tone,
  );
  return exact ? exact.id : 'custom';
}

export function remixVisualCombo(
  current: AestheticDirectorConfig,
  stepSeed: number,
): { combo: GroundedVisualCombo; aesthetic: AestheticDirectorConfig } {
  const activeIdx = GROUNDED_VISUAL_COMBOS.findIndex(
    (c) => c.preset === current.preset && c.drawStyle === current.drawStyle,
  );
  const nextIdx =
    activeIdx >= 0
      ? (activeIdx + 1) % GROUNDED_VISUAL_COMBOS.length
      : Math.abs(stepSeed) % GROUNDED_VISUAL_COMBOS.length;
  const combo = GROUNDED_VISUAL_COMBOS[nextIdx];
  const jitter = ((stepSeed % 3) - 1) * 0.05;
  return {
    combo,
    aesthetic: {
      ...current,
      preset: combo.preset,
      drawStyle: combo.drawStyle,
      tone: combo.tone,
      realism: Math.max(0.1, Math.min(0.95, combo.realism + jitter)),
      strokeWidth: combo.strokeWidth,
      meshDensity: combo.meshDensity,
    },
  };
}

export function resetVisualCombo(): {
  combo: GroundedVisualCombo;
  aesthetic: AestheticDirectorConfig;
} {
  return {
    combo: GROUNDED_VISUAL_COMBOS[0],
    aesthetic: {
      ...DEFAULT_AESTHETIC_CONFIG,
      layers: { ...DEFAULT_AESTHETIC_CONFIG.layers },
    },
  };
}

export interface SessionExportPayload {
  schemaVersion: 'nexus-homotopy-session/v1';
  exportedAt: string;
  userEmail: string;
  activeVisualCombo: VisualComboId | 'custom';
  params: ManifoldParams;
  aesthetic: AestheticDirectorConfig;
  acts: StoryboardAct[];
  nexusContext: NexusContextState;
  integrityStatus: SimulationIntegrityStatus;
  spectralDistribution: SpectralDistributionResult;
  threeBodySummary: Pick<
    ThreeBodyResult,
    'initMode' | 'isInitialUndefined' | 'minPairDistance' | 'lyapunovExponent' | 'pPercent' | 'broken'
  >;
  nexusGovernanceGoals: NexusSyncGoal[];
  anchoredXml: string;
}

export function buildSessionExportPackage(input: {
  userEmail: string;
  params: ManifoldParams;
  aesthetic: AestheticDirectorConfig;
  acts: StoryboardAct[];
  nexusContext: NexusContextState;
  integrity: SimulationIntegrityStatus;
  spectrum: SpectralDistributionResult;
  threeBody: ThreeBodyResult;
  nexusGoals: NexusSyncGoal[];
  anchoredXml: string;
}): SessionExportPayload {
  return {
    schemaVersion: 'nexus-homotopy-session/v1',
    exportedAt: new Date().toISOString(),
    userEmail: input.userEmail.trim() || DEFAULT_USER_EMAIL,
    activeVisualCombo: detectActiveComboId(input.aesthetic),
    params: input.params,
    aesthetic: input.aesthetic,
    acts: input.acts,
    nexusContext: input.nexusContext,
    integrityStatus: input.integrity,
    spectralDistribution: input.spectrum,
    threeBodySummary: {
      initMode: input.threeBody.initMode,
      isInitialUndefined: input.threeBody.isInitialUndefined,
      minPairDistance: input.threeBody.minPairDistance,
      lyapunovExponent: input.threeBody.lyapunovExponent,
      pPercent: input.threeBody.pPercent,
      broken: input.threeBody.broken,
    },
    nexusGovernanceGoals: input.nexusGoals,
    anchoredXml: input.anchoredXml,
  };
}

export function triggerSessionPackageDownload(payload: SessionExportPayload): string {
  const safeUser = payload.userEmail.replace(/[^a-zA-Z0-9._-]/g, '_');
  const filename = `homotopia-nexus-${safeUser}-${Date.now()}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  return filename;
}
