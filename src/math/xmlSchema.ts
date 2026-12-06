import {
  AestheticDirectorConfig,
  AestheticPresetId,
  DirectorToneId,
  DrawStyleId,
  ManifoldPairId,
  ManifoldParams,
  NexusBranchStatus,
  NexusContextState,
  NexusNodeKind,
  NexusSignalBranch,
  StoryboardAct,
  ThreeBodyInitMode,
} from './types';

export interface AnchoredSceneState {
  params: ManifoldParams;
  aesthetic: AestheticDirectorConfig;
  acts: StoryboardAct[];
  nexus?: NexusContextState;
}

export interface XmlParseResult {
  ok: boolean;
  scene?: AnchoredSceneState;
  errors: Array<{ line: number; message: string }>;
}

export interface XmlSuggestion {
  insertText: string;
  label: string;
  detail: string;
}

const VALID_PAIRS: ManifoldPairId[] = [
  'nexus_state_field',
  'three_body_chaotic',
  'gaussian_hyperbolic',
  'torus_paraboloid',
  'wave_saddle',
  'transverse_wave_canoe',
];

const VALID_THREE_BODY_MODES: ThreeBodyInitMode[] = [
  'indefinido',
  'figura8',
  'lagrange',
  'colisao_critica',
];

const VALID_SIGNAL_KINDS: NexusNodeKind[] = ['signal', 'attribute', 'state'];
const VALID_SIGNAL_STATUSES: NexusBranchStatus[] = ['ativo', 'ramificando', 'latente', 'critico'];

export function nexusSignalsToSparseSamples(signals: NexusSignalBranch[]): number[] {
  const vals = signals
    .map((s) => Math.max(-0.85, Math.min(0.85, Number(s.weight))))
    .filter((n) => Number.isFinite(n));
  return vals.length > 0 ? vals.slice(0, 64) : [0.28, -0.14, 0.32, -0.19];
}

const VALID_PRESETS: AestheticPresetId[] = ['manim', 'editorial', 'blueprint', 'realistic'];
const VALID_DRAW_STYLES: DrawStyleId[] = ['vector', 'chalk', 'calligraphic'];
const VALID_TONES: DirectorToneId[] = ['contemplativo', 'didatico', 'rigoroso'];

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function unescapeXml(str: string): string {
  return str
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, '>')
    .replace(/&lt;/g, '<')
    .replace(/&amp;/g, '&');
}

export function serializeSceneToXml(state: AnchoredSceneState): string {
  const { params, aesthetic, acts, nexus } = state;
  const samplesAttr =
    params.customSparseSamples && params.customSparseSamples.length > 0
      ? ` samples="${params.customSparseSamples.map((n) => n.toFixed(4)).join(',')}"`
      : '';

  const nexusXml = nexus
    ? `  <nexus_context title="${escapeXml(nexus.contextTitle)}" active_state="${escapeXml(nexus.activeStateLabel)}" summary="${escapeXml(nexus.contextSummary)}">\n${nexus.signals
        .map((s) => {
          const parentAttr = s.parentId ? ` parent="${escapeXml(s.parentId)}"` : '';
          return `    <signal id="${escapeXml(s.id)}" kind="${s.kind}"${parentAttr} status="${s.status}" azimuth_deg="${Math.round(s.azimuthDeg)}" weight="${s.weight.toFixed(2)}" radius="${s.radius.toFixed(2)}" note="${escapeXml(s.attributeNote)}">${escapeXml(s.label)}</signal>`;
        })
        .join('\n')}\n  </nexus_context>\n`
    : '';

  const actsXml = acts
    .map(
      (a) =>
        `    <act id="${a.id}" enabled="${a.enabled}" duration="${a.durationSec.toFixed(1)}" target_t="${a.targetHomotopyT.toFixed(2)}">${escapeXml(a.caption)}</act>`,
    )
    .join('\n');

  const threeBodySection =
    params.pairId === 'three_body_chaotic'
      ? `  <three_body init_mode="${params.threeBody.initMode}" initial_state="${params.threeBody.initialPositions === undefined ? 'undefined' : 'explicit'}" masses="${params.threeBody.masses.map((m) => m.toFixed(2)).join(',')}" uncertainty="${params.threeBody.uncertaintySigma.toFixed(2)}" softening="${params.threeBody.softening.toFixed(2)}" seed="${params.threeBody.seed}" p_percent="${params.pFactorPercent.toFixed(1)}" />\n`
      : '';

  const canoeSection =
    params.pairId === 'transverse_wave_canoe'
      ? `  <entities>\n    <wooden_canoe length="${params.canoeLength.toFixed(2)}" radius="${params.canoeRadius.toFixed(2)}" anchor_points="proa,p0,popa" />\n  </entities>\n`
      : '';

  return `<simulation_scene version="1.1">
${nexusXml}  <manifold pair="${params.pairId}" homotopy_t="${params.homotopyT.toFixed(3)}" nonlinearity="${params.nonlinearity.toFixed(3)}" curvature_m0="${params.curvatureM0.toFixed(2)}" curvature_m1="${params.curvatureM1.toFixed(2)}">
    <origin u="${params.originU.toFixed(3)}" v="${params.originV.toFixed(3)}" />
    <transverse_wave amplitude="${params.waveAmplitude.toFixed(2)}" freq_x="${params.waveFrequencyX.toFixed(2)}" freq_y="${params.waveFrequencyY.toFixed(2)}" phase_speed="${params.wavePhaseSpeed.toFixed(2)}" />
  </manifold>
${threeBodySection}${canoeSection}  <hyperplane angle_deg="${params.hyperplaneAngle.toFixed(0)}" tilt_deg="${params.hyperplaneTilt.toFixed(0)}" offset="${params.hyperplaneOffset.toFixed(2)}" />
  <sparse_corpus dimension="${params.corpusDim}" sparsity="${params.sparsity.toFixed(3)}" series_order="${params.seriesOrder}"${samplesAttr} />
  <hamiltonian coupling="${params.hamiltonianCoupling.toFixed(2)}" quartic="${params.hamiltonianQuartic.toFixed(2)}" barrier="${params.hamiltonianBarrier.toFixed(2)}" step_dt="${params.hamiltonianStep.toFixed(3)}" total_time="${(params.simulationDurationSec ?? 12.8).toFixed(2)}" p_percent="${params.pFactorPercent.toFixed(1)}" />
  <director preset="${aesthetic.preset}" realism="${aesthetic.realism.toFixed(2)}" draw_style="${aesthetic.drawStyle}" tone="${aesthetic.tone}" stroke_width="${aesthetic.strokeWidth.toFixed(2)}" mesh_density="${aesthetic.meshDensity}">
    <layers m0="${aesthetic.layers.showM0}" m1="${aesthetic.layers.showM1}" homotopy="${aesthetic.layers.showHomotopy}" tangent="${aesthetic.layers.showTangentPlane}" hyperplane="${aesthetic.layers.showHyperplane}" sparse="${aesthetic.layers.showSparseFibers}" hamiltonian="${aesthetic.layers.showHamiltonianOrbit}" nexus="${aesthetic.layers.showNexusBranches}" three_body="${aesthetic.layers.showThreeBodies}" canoe="${aesthetic.layers.showCanoe}" virtual_particle="${aesthetic.layers.showVirtualParticle}" paper_map="${aesthetic.layers.showPaperMap}" />
${actsXml}
  </director>
</simulation_scene>`;
}

interface ParsedTag {
  name: string;
  attrs: Record<string, string>;
  text: string;
  line: number;
}

function parseAttributes(raw: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  const attrRe = /([a-zA-Z0-9_:-]+)\s*=\s*"([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = attrRe.exec(raw)) !== null) {
    attrs[m[1]] = unescapeXml(m[2]);
  }
  return attrs;
}

function lineNumberAt(source: string, index: number): number {
  let line = 1;
  for (let i = 0; i < index && i < source.length; i++) {
    if (source.charCodeAt(i) === 10) line++;
  }
  return line;
}

function readNum(
  attrs: Record<string, string>,
  key: string,
  fallback: number,
  min: number,
  max: number,
  line: number,
  errors: Array<{ line: number; message: string }>,
): number {
  if (!(key in attrs)) return fallback;
  const n = Number(attrs[key]);
  if (!Number.isFinite(n)) {
    errors.push({ line, message: `Atributo "${key}" deve ser numérico (recebeu "${attrs[key]}").` });
    return fallback;
  }
  return Math.max(min, Math.min(max, n));
}

function readBool(attrs: Record<string, string>, key: string, fallback: boolean): boolean {
  if (!(key in attrs)) return fallback;
  return attrs[key].toLowerCase() === 'true';
}

export function parseXmlToScene(xmlText: string, base: AnchoredSceneState): XmlParseResult {
  const errors: Array<{ line: number; message: string }> = [];
  const trimmed = xmlText.trim();
  if (!trimmed.startsWith('<simulation_scene') || !trimmed.endsWith('</simulation_scene>')) {
    errors.push({
      line: 1,
      message: 'Documento deve abrir com <simulation_scene> e fechar com </simulation_scene>.',
    });
    return { ok: false, errors };
  }

  // Validate tag balance and collect leaf/nested tags
  const stack: Array<{ name: string; line: number }> = [];
  const tags: ParsedTag[] = [];
  const tagRe = /<(\/?)([a-zA-Z0-9_:-]+)([^>]*?)(\/?)>/g;
  let match: RegExpExecArray | null;

  while ((match = tagRe.exec(xmlText)) !== null) {
    const isClose = match[1] === '/';
    const name = match[2];
    const attrRaw = match[3];
    const isSelfClose = match[4] === '/';
    const line = lineNumberAt(xmlText, match.index);

    if (isClose) {
      const top = stack.pop();
      if (!top || top.name !== name) {
        errors.push({
          line,
          message: `Tag de fechamento </${name}> sem abertura correspondente.`,
        });
        return { ok: false, errors };
      }
      if (name === 'act' || name === 'signal') {
        const openEnd = xmlText.lastIndexOf('>', match.index - 1) + 1;
        const inner = xmlText.slice(openEnd, match.index);
        const lastTag = [...tags].reverse().find((t) => t.name === name);
        if (lastTag) lastTag.text = unescapeXml(inner.trim());
      }
    } else {
      tags.push({
        name,
        attrs: parseAttributes(attrRaw),
        text: '',
        line,
      });
      if (!isSelfClose) {
        stack.push({ name, line });
      }
    }
  }

  if (stack.length > 0) {
    const unclosed = stack[stack.length - 1];
    errors.push({
      line: unclosed.line,
      message: `Tag <${unclosed.name}> aberta na linha ${unclosed.line} não foi fechada.`,
    });
    return { ok: false, errors };
  }

  const nextParams: ManifoldParams = {
    ...base.params,
    threeBody: {
      ...base.params.threeBody,
      masses: [...base.params.threeBody.masses] as [number, number, number],
    },
  };
  const nextAesthetic: AestheticDirectorConfig = {
    ...base.aesthetic,
    layers: { ...base.aesthetic.layers },
  };
  const nextActs: StoryboardAct[] = base.acts.map((a) => ({ ...a }));
  const nextNexus: NexusContextState | undefined = base.nexus
    ? {
        ...base.nexus,
        signals: base.nexus.signals.map((s) => ({ ...s })),
      }
    : undefined;
  const parsedSignals: NexusSignalBranch[] = [];
  let explicitSamplesSet = false;

  for (const tag of tags) {
    if (tag.name === 'nexus_context' && nextNexus) {
      if (tag.attrs.title) nextNexus.contextTitle = tag.attrs.title;
      if (tag.attrs.active_state) nextNexus.activeStateLabel = tag.attrs.active_state;
      if (tag.attrs.summary) nextNexus.contextSummary = tag.attrs.summary;
    } else if (tag.name === 'signal') {
      const kind = (tag.attrs.kind as NexusNodeKind | undefined) ?? 'signal';
      const status = (tag.attrs.status as NexusBranchStatus | undefined) ?? 'ativo';
      parsedSignals.push({
        id: tag.attrs.id || `sig_${parsedSignals.length + 1}`,
        label: tag.text || tag.attrs.label || tag.attrs.id || `Sinal ${parsedSignals.length + 1}`,
        kind: VALID_SIGNAL_KINDS.includes(kind) ? kind : 'signal',
        parentId: tag.attrs.parent || undefined,
        azimuthDeg: readNum(tag.attrs, 'azimuth_deg', 45 * parsedSignals.length, 0, 360, tag.line, errors),
        weight: readNum(tag.attrs, 'weight', 0.5, -1, 1, tag.line, errors),
        radius: readNum(tag.attrs, 'radius', 0.72, 0.2, 1.35, tag.line, errors),
        status: VALID_SIGNAL_STATUSES.includes(status) ? status : 'ativo',
        attributeNote: tag.attrs.note || '',
      });
    } else if (tag.name === 'manifold') {
      const pair = tag.attrs.pair as ManifoldPairId | undefined;
      if (pair) {
        if (VALID_PAIRS.includes(pair)) nextParams.pairId = pair;
        else errors.push({ line: tag.line, message: `Par inválido "${pair}".` });
      }
      nextParams.homotopyT = readNum(tag.attrs, 'homotopy_t', nextParams.homotopyT, 0, 1, tag.line, errors);
      nextParams.nonlinearity = readNum(tag.attrs, 'nonlinearity', nextParams.nonlinearity, -1.2, 1.2, tag.line, errors);
      nextParams.curvatureM0 = readNum(tag.attrs, 'curvature_m0', nextParams.curvatureM0, 0.3, 1.8, tag.line, errors);
      nextParams.curvatureM1 = readNum(tag.attrs, 'curvature_m1', nextParams.curvatureM1, 0.3, 1.8, tag.line, errors);
    } else if (tag.name === 'origin') {
      nextParams.originU = readNum(tag.attrs, 'u', nextParams.originU, -1.1, 1.1, tag.line, errors);
      nextParams.originV = readNum(tag.attrs, 'v', nextParams.originV, -1.1, 1.1, tag.line, errors);
    } else if (tag.name === 'transverse_wave') {
      nextParams.waveAmplitude = readNum(tag.attrs, 'amplitude', nextParams.waveAmplitude, 0.1, 0.85, tag.line, errors);
      nextParams.waveFrequencyX = readNum(tag.attrs, 'freq_x', nextParams.waveFrequencyX, 1.0, 4.0, tag.line, errors);
      nextParams.waveFrequencyY = readNum(tag.attrs, 'freq_y', nextParams.waveFrequencyY, 0.4, 2.5, tag.line, errors);
      nextParams.wavePhaseSpeed = readNum(tag.attrs, 'phase_speed', nextParams.wavePhaseSpeed, 0.2, 3.0, tag.line, errors);
    } else if (tag.name === 'wooden_canoe') {
      nextParams.canoeLength = readNum(tag.attrs, 'length', nextParams.canoeLength, 0.5, 1.4, tag.line, errors);
      nextParams.canoeRadius = readNum(tag.attrs, 'radius', nextParams.canoeRadius, 0.08, 0.24, tag.line, errors);
    } else if (tag.name === 'hyperplane') {
      nextParams.hyperplaneAngle = readNum(tag.attrs, 'angle_deg', nextParams.hyperplaneAngle, 0, 360, tag.line, errors);
      nextParams.hyperplaneTilt = readNum(tag.attrs, 'tilt_deg', nextParams.hyperplaneTilt, 15, 85, tag.line, errors);
      nextParams.hyperplaneOffset = readNum(tag.attrs, 'offset', nextParams.hyperplaneOffset, -1.0, 1.0, tag.line, errors);
    } else if (tag.name === 'sparse_corpus') {
      nextParams.corpusDim = Math.round(readNum(tag.attrs, 'dimension', nextParams.corpusDim, 64, 4096, tag.line, errors));
      nextParams.sparsity = readNum(tag.attrs, 'sparsity', nextParams.sparsity, 0.75, 0.99, tag.line, errors);
      nextParams.seriesOrder = Math.round(readNum(tag.attrs, 'series_order', nextParams.seriesOrder, 1, 6, tag.line, errors));
      if (tag.attrs.samples) {
        const parsedSamples = tag.attrs.samples
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n));
        if (parsedSamples.length > 0) {
          nextParams.customSparseSamples = parsedSamples;
          explicitSamplesSet = true;
        }
      }
    } else if (tag.name === 'three_body') {
      const mode = tag.attrs.init_mode as ThreeBodyInitMode | undefined;
      if (mode && VALID_THREE_BODY_MODES.includes(mode)) {
        nextParams.threeBody.initMode = mode;
      }
      if (tag.attrs.initial_state === 'undefined') {
        nextParams.threeBody.initialPositions = undefined;
        nextParams.threeBody.initialVelocities = undefined;
      }
      if (tag.attrs.masses) {
        const ms = tag.attrs.masses
          .split(',')
          .map((s) => Number(s.trim()))
          .filter((n) => Number.isFinite(n));
        if (ms.length >= 3) {
          nextParams.threeBody.masses = [
            Math.max(0.25, Math.min(2.5, ms[0])),
            Math.max(0.25, Math.min(2.5, ms[1])),
            Math.max(0.25, Math.min(2.5, ms[2])),
          ];
        }
      }
      nextParams.threeBody.uncertaintySigma = readNum(
        tag.attrs,
        'uncertainty',
        nextParams.threeBody.uncertaintySigma,
        0.02,
        1.5,
        tag.line,
        errors,
      );
      nextParams.threeBody.softening = readNum(
        tag.attrs,
        'softening',
        nextParams.threeBody.softening,
        0.02,
        0.35,
        tag.line,
        errors,
      );
      nextParams.threeBody.seed = Math.round(
        readNum(tag.attrs, 'seed', nextParams.threeBody.seed, 1, 99999, tag.line, errors),
      );
      if ('p_percent' in tag.attrs) {
        nextParams.pFactorPercent = readNum(
          tag.attrs,
          'p_percent',
          nextParams.pFactorPercent,
          0,
          100,
          tag.line,
          errors,
        );
      }
    } else if (tag.name === 'hamiltonian') {
      nextParams.hamiltonianCoupling = readNum(tag.attrs, 'coupling', nextParams.hamiltonianCoupling, 0.2, 2.0, tag.line, errors);
      nextParams.hamiltonianQuartic = readNum(tag.attrs, 'quartic', nextParams.hamiltonianQuartic, 0, 0.6, tag.line, errors);
      nextParams.hamiltonianBarrier = readNum(tag.attrs, 'barrier', nextParams.hamiltonianBarrier, 0, 0.8, tag.line, errors);
      nextParams.hamiltonianStep = readNum(tag.attrs, 'step_dt', nextParams.hamiltonianStep, 0.005, 0.16, tag.line, errors);
      if ('total_time' in tag.attrs) {
        nextParams.simulationDurationSec = readNum(
          tag.attrs,
          'total_time',
          nextParams.simulationDurationSec ?? 12.8,
          2.0,
          40.0,
          tag.line,
          errors,
        );
      }
      if ('p_percent' in tag.attrs) {
        nextParams.pFactorPercent = readNum(
          tag.attrs,
          'p_percent',
          nextParams.pFactorPercent,
          0,
          100,
          tag.line,
          errors,
        );
      }
    } else if (tag.name === 'director') {
      const preset = tag.attrs.preset as AestheticPresetId | undefined;
      if (preset && VALID_PRESETS.includes(preset)) nextAesthetic.preset = preset;
      const drawStyle = tag.attrs.draw_style as DrawStyleId | undefined;
      if (drawStyle && VALID_DRAW_STYLES.includes(drawStyle)) nextAesthetic.drawStyle = drawStyle;
      const tone = tag.attrs.tone as DirectorToneId | undefined;
      if (tone && VALID_TONES.includes(tone)) nextAesthetic.tone = tone;
      nextAesthetic.realism = readNum(tag.attrs, 'realism', nextAesthetic.realism, 0, 1, tag.line, errors);
      nextAesthetic.strokeWidth = readNum(tag.attrs, 'stroke_width', nextAesthetic.strokeWidth, 0.7, 2.4, tag.line, errors);
      nextAesthetic.meshDensity = Math.round(readNum(tag.attrs, 'mesh_density', nextAesthetic.meshDensity, 10, 26, tag.line, errors));
    } else if (tag.name === 'layers') {
      nextAesthetic.layers.showM0 = readBool(tag.attrs, 'm0', nextAesthetic.layers.showM0);
      nextAesthetic.layers.showM1 = readBool(tag.attrs, 'm1', nextAesthetic.layers.showM1);
      nextAesthetic.layers.showHomotopy = readBool(tag.attrs, 'homotopy', nextAesthetic.layers.showHomotopy);
      nextAesthetic.layers.showTangentPlane = readBool(tag.attrs, 'tangent', nextAesthetic.layers.showTangentPlane);
      nextAesthetic.layers.showHyperplane = readBool(tag.attrs, 'hyperplane', nextAesthetic.layers.showHyperplane);
      nextAesthetic.layers.showSparseFibers = readBool(tag.attrs, 'sparse', nextAesthetic.layers.showSparseFibers);
      nextAesthetic.layers.showHamiltonianOrbit = readBool(tag.attrs, 'hamiltonian', nextAesthetic.layers.showHamiltonianOrbit);
      nextAesthetic.layers.showNexusBranches = readBool(tag.attrs, 'nexus', nextAesthetic.layers.showNexusBranches);
      nextAesthetic.layers.showThreeBodies = readBool(tag.attrs, 'three_body', nextAesthetic.layers.showThreeBodies);
      nextAesthetic.layers.showCanoe = readBool(tag.attrs, 'canoe', nextAesthetic.layers.showCanoe);
      nextAesthetic.layers.showVirtualParticle = readBool(tag.attrs, 'virtual_particle', nextAesthetic.layers.showVirtualParticle);
      nextAesthetic.layers.showPaperMap = readBool(tag.attrs, 'paper_map', nextAesthetic.layers.showPaperMap);
    } else if (tag.name === 'act') {
      const idx = nextActs.findIndex((a) => a.id === tag.attrs.id);
      if (idx >= 0) {
        nextActs[idx].enabled = readBool(tag.attrs, 'enabled', nextActs[idx].enabled);
        nextActs[idx].durationSec = readNum(tag.attrs, 'duration', nextActs[idx].durationSec, 2, 12, tag.line, errors);
        nextActs[idx].targetHomotopyT = readNum(tag.attrs, 'target_t', nextActs[idx].targetHomotopyT, 0, 1, tag.line, errors);
        if (tag.text) nextActs[idx].caption = tag.text;
      }
    }
  }

  if (parsedSignals.length > 0) {
    if (nextNexus) {
      nextNexus.signals = parsedSignals;
    }
    if (!explicitSamplesSet) {
      nextParams.customSparseSamples = nexusSignalsToSparseSamples(parsedSignals);
    }
  }

  return {
    ok: errors.length === 0,
    scene: { params: nextParams, aesthetic: nextAesthetic, acts: nextActs, nexus: nextNexus },
    errors,
  };
}

/**
 * Extracts anchored XML or sparse tensor vector samples from a local Colab (.ipynb) notebook.
 */
export function extractFromColabNotebook(
  rawJson: string,
  base: AnchoredSceneState,
): { scene: AnchoredSceneState; note: string } {
  const nb = JSON.parse(rawJson) as {
    cells?: Array<{ source?: string[] | string }>;
  };
  const cells = Array.isArray(nb.cells) ? nb.cells : [];
  const fullText = cells
    .map((c) => (Array.isArray(c.source) ? c.source.join('') : String(c.source ?? '')))
    .join('\n');

  // 1. Direct <simulation_scene> XML inside a notebook cell
  const xmlMatch = fullText.match(/<simulation_scene[\s\S]*?<\/simulation_scene>/);
  if (xmlMatch) {
    const parsed = parseXmlToScene(xmlMatch[0], base);
    if (parsed.ok && parsed.scene) {
      return { scene: parsed.scene, note: 'Cena <simulation_scene> importada do notebook Colab.' };
    }
  }

  // 2. Otherwise extract sparse numerical array / CSR values & parameters from Python cells
  const nextParams: ManifoldParams = { ...base.params };
  const arrMatch = fullText.match(/\[(\s*-?\d+(?:\.\d+)?(?:\s*,\s*-?\d+(?:\.\d+)?){3,}\s*)\]/);
  if (arrMatch) {
    const vals = arrMatch[1]
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n))
      .map((n) => Math.max(-0.85, Math.min(0.85, n)));
    if (vals.length >= 4) {
      nextParams.customSparseSamples = vals.slice(0, 64);
    }
  }
  const ampMatch = fullText.match(/wave_amplitude\s*=\s*([0-9.]+)/);
  if (ampMatch) nextParams.waveAmplitude = Math.max(0.1, Math.min(0.85, Number(ampMatch[1])));
  const dtMatch = fullText.match(/(?:dt|step_dt)\s*=\s*([0-9.]+)/);
  if (dtMatch) nextParams.hamiltonianStep = Math.max(0.005, Math.min(0.16, Number(dtMatch[1])));

  return {
    scene: { ...base, params: nextParams },
    note: nextParams.customSparseSamples
      ? `Extraídos ${nextParams.customSparseSamples.length} pesos esparsos do notebook Colab.`
      : 'Parâmetros numéricos importados do notebook Colab.',
  };
}

/**
 * Extracts sparse tensor entries or parameter overrides from a local .json dataset file.
 */
export function extractFromSparseJson(
  rawJson: string,
  base: AnchoredSceneState,
): { scene: AnchoredSceneState; note: string } {
  const data = JSON.parse(rawJson) as {
    dimension?: number;
    sparsity?: number;
    values?: number[];
    samples?: number[];
    seriesOrder?: number;
    hamiltonianCoupling?: number;
    hamiltonianQuartic?: number;
    hamiltonianBarrier?: number;
  };
  const nextParams: ManifoldParams = { ...base.params };
  const rawArr = Array.isArray(data.values)
    ? data.values
    : Array.isArray(data.samples)
      ? data.samples
      : Array.isArray(data)
        ? (data as unknown as number[])
        : undefined;

  if (rawArr && rawArr.length > 0) {
    nextParams.customSparseSamples = rawArr
      .map((n) => Number(n))
      .filter((n) => Number.isFinite(n))
      .map((n) => Math.max(-0.85, Math.min(0.85, n)))
      .slice(0, 128);
  }
  if (typeof data.dimension === 'number' && Number.isFinite(data.dimension)) {
    nextParams.corpusDim = Math.max(64, Math.min(4096, Math.round(data.dimension)));
  }
  if (typeof data.sparsity === 'number' && Number.isFinite(data.sparsity)) {
    nextParams.sparsity = Math.max(0.75, Math.min(0.99, data.sparsity));
  }
  if (typeof data.seriesOrder === 'number' && Number.isFinite(data.seriesOrder)) {
    nextParams.seriesOrder = Math.max(1, Math.min(6, Math.round(data.seriesOrder)));
  }
  if (typeof data.hamiltonianCoupling === 'number') {
    nextParams.hamiltonianCoupling = Math.max(0.2, Math.min(2.0, data.hamiltonianCoupling));
  }
  if (typeof data.hamiltonianQuartic === 'number') {
    nextParams.hamiltonianQuartic = Math.max(0, Math.min(0.6, data.hamiltonianQuartic));
  }
  if (typeof data.hamiltonianBarrier === 'number') {
    nextParams.hamiltonianBarrier = Math.max(0, Math.min(0.8, data.hamiltonianBarrier));
  }

  return {
    scene: { ...base, params: nextParams },
    note: nextParams.customSparseSamples
      ? `Corpus JSON carregado com ${nextParams.customSparseSamples.length} entradas não nulas.`
      : 'Configuração JSON aplicada à simulação.',
  };
}

const STATIC_XML_CATALOG: XmlSuggestion[] = [
  { insertText: 'pair="three_body_chaotic"', label: 'pair="three_body_chaotic"', detail: 'Problema dos 3 Corpos com valor inicial indefinido' },
  { insertText: '<three_body init_mode="indefinido" initial_state="undefined" masses="1.00,0.92,1.14" uncertainty="0.34" softening="0.14" seed="7" p_percent="100.0" />', label: '<three_body />', detail: 'Configurar 3 corpos com inicial indefinido e quebra p<5%' },
  { insertText: 'p_percent="4.2"', label: 'p_percent="4.2"', detail: 'Simular ruptura garantida (p < 5%)' },
  { insertText: 'pair="nexus_state_field"', label: 'pair="nexus_state_field"', detail: 'Campo NEXUS de estados e ramificações' },
  { insertText: '<signal id="sig_novo" kind="attribute" parent="sig_coerencia" status="ramificando" azimuth_deg="75" weight="0.58" radius="0.92" note="Ramo contextual">Novo Atributo</signal>', label: '<signal />', detail: 'Ramificar sinal/atributo no contexto NEXUS' },
  { insertText: 'homotopy_t="0.500"', label: 'homotopy_t', detail: 'Progresso da homotopia (0..1)' },
  { insertText: '<hyperplane angle_deg="35" tilt_deg="62" offset="0.10" />', label: '<hyperplane />', detail: 'Fronteira separadora ∂H e vetor n_c' },
  { insertText: '<hamiltonian coupling="0.95" quartic="0.14" barrier="0.22" step_dt="0.080" p_percent="100.0" />', label: '<hamiltonian />', detail: 'Potencial conservativo V(q) e limiar p' },
];

export function getXmlAutocompleteSuggestions(xmlText: string, cursorOffset: number): XmlSuggestion[] {
  const before = xmlText.slice(0, Math.max(0, cursorOffset));
  const tokenMatch = before.match(/([<a-zA-Z0-9_="-]*)$/);
  const token = (tokenMatch?.[1] ?? '').toLowerCase();
  if (!token) return STATIC_XML_CATALOG.slice(0, 4);
  const matches = STATIC_XML_CATALOG.filter(
    (s) =>
      s.label.toLowerCase().includes(token) ||
      s.insertText.toLowerCase().includes(token) ||
      s.detail.toLowerCase().includes(token),
  );
  return (matches.length > 0 ? matches : STATIC_XML_CATALOG).slice(0, 4);
}
