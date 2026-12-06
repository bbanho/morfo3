import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  GitBranch,
  Loader2,
  Play,
  RefreshCw,
  Send,
  ShieldAlert,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { analyzeOralityDisambiguation } from '../math/spectralAnalysis';
import {
  AestheticDirectorConfig,
  CuriosityTip,
  GeneratedManimResult,
  ManifoldPairId,
  ManifoldParams,
  NexusBranchStatus,
  NexusContextState,
  NexusNodeKind,
  NexusSignalBranch,
  StoryboardAct,
} from '../math/types';
import {
  AnchoredSceneState,
  extractFromColabNotebook,
  extractFromSparseJson,
  getXmlAutocompleteSuggestions,
  nexusSignalsToSparseSamples,
  parseXmlToScene,
  serializeSceneToXml,
  XmlSuggestion,
} from '../math/xmlSchema';

type WorkbenchSubTab = 'pipeline' | 'nexus' | 'xml';

interface XmlAiWorkbenchProps {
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

interface AiExplainResponse {
  answer: string;
  curiosityTitle: string;
  variableFocus: string;
  exampleLabel: string;
  suggestedParams: Partial<ManifoldParams>;
}

interface EnrichInputResponse {
  contextTitle: string;
  contextSummary: string;
  activeStateLabel: string;
  enrichedIntent: string;
  signals: Array<{
    id: string;
    label: string;
    kind: string;
    parentId?: string;
    azimuthDeg: number;
    weight: number;
    radius: number;
    status: string;
    attributeNote: string;
  }>;
  suggestedParams?: Partial<ManifoldParams>;
}

interface EnrichXmlResponse {
  enrichedXml: string;
  enrichmentNotes: string[];
}

const VALID_KINDS: NexusNodeKind[] = ['signal', 'attribute', 'state'];
const VALID_STATUSES: NexusBranchStatus[] = ['ativo', 'ramificando', 'latente', 'critico'];
const VALID_PAIRS: ManifoldPairId[] = [
  'nexus_state_field',
  'three_body_chaotic',
  'gaussian_hyperbolic',
  'torus_paraboloid',
  'wave_saddle',
  'transverse_wave_canoe',
];

function sanitizeSignals(
  rawSignals: EnrichInputResponse['signals'] | undefined,
): NexusSignalBranch[] {
  if (!Array.isArray(rawSignals)) return [];
  return rawSignals
    .filter((s) => s && typeof s.id === 'string' && typeof s.label === 'string')
    .map((s, idx) => ({
      id: s.id.trim() || `sig_${idx + 1}`,
      label: s.label.trim().slice(0, 48),
      kind: VALID_KINDS.includes(s.kind as NexusNodeKind)
        ? (s.kind as NexusNodeKind)
        : 'attribute',
      parentId: typeof s.parentId === 'string' && s.parentId.trim() ? s.parentId.trim() : undefined,
      azimuthDeg:
        typeof s.azimuthDeg === 'number' && Number.isFinite(s.azimuthDeg)
          ? ((s.azimuthDeg % 360) + 360) % 360
          : (idx * 55) % 360,
      weight:
        typeof s.weight === 'number' && Number.isFinite(s.weight)
          ? Math.max(-1, Math.min(1, s.weight))
          : 0.45,
      radius:
        typeof s.radius === 'number' && Number.isFinite(s.radius)
          ? Math.max(0.15, Math.min(1.35, s.radius))
          : 0.75,
      status: VALID_STATUSES.includes(s.status as NexusBranchStatus)
        ? (s.status as NexusBranchStatus)
        : 'ativo',
      attributeNote: typeof s.attributeNote === 'string' ? s.attributeNote : '',
    }));
}

function normalizeActsFromAi(
  baseActs: StoryboardAct[],
  incoming: GeneratedManimResult['acts'] | undefined,
): StoryboardAct[] {
  if (!Array.isArray(incoming) || incoming.length === 0) return baseActs;
  return baseActs.map((act, idx) => {
    const found = incoming.find((a) => a.id === act.id) ?? incoming[idx];
    if (!found) return act;
    return {
      ...act,
      title: typeof found.title === 'string' && found.title.trim() ? found.title : act.title,
      subtitle:
        typeof found.subtitle === 'string' && found.subtitle.trim() ? found.subtitle : act.subtitle,
      caption:
        typeof found.caption === 'string' && found.caption.trim() ? found.caption : act.caption,
      durationSec:
        typeof found.durationSec === 'number' && Number.isFinite(found.durationSec)
          ? Math.max(2, Math.min(12, Math.round(found.durationSec)))
          : act.durationSec,
      targetHomotopyT:
        typeof found.targetHomotopyT === 'number' && Number.isFinite(found.targetHomotopyT)
          ? Math.max(0, Math.min(1, found.targetHomotopyT))
          : act.targetHomotopyT,
    };
  });
}

function applyNaturalLanguageAdjustments(
  rawInput: string,
  baseParams: ManifoldParams,
): ManifoldParams {
  const text = rawInput.toLowerCase();
  const next = { ...baseParams, threeBody: { ...baseParams.threeBody } };

  if (/3\s*corpos|tr[eê]s corpos|gravit|planeta|figura\s*8/.test(text)) {
    next.pairId = 'three_body_chaotic';
    if (/figura\s*8/.test(text)) next.threeBody.initMode = 'figura8';
    else if (/lagrange/.test(text)) next.threeBody.initMode = 'lagrange';
    else if (/colis/.test(text)) next.threeBody.initMode = 'colisao_critica';
  } else if (/onda|canoa|barco|transvers/.test(text)) {
    next.pairId = 'transverse_wave_canoe';
  } else if (/nexus|ramo|estado|campo sem[aâ]ntico/.test(text)) {
    next.pairId = 'nexus_state_field';
  }

  if (/precis|fino|suave|menor erro|passo curto/.test(text)) {
    next.hamiltonianStep = Math.min(next.hamiltonianStep, 0.025);
  } else if (/ca[oó]tic|forte|inst[aá]vel|extremo/.test(text)) {
    next.nonlinearity = Math.max(next.nonlinearity, 0.78);
  }
  if (/longo|v[aá]rios ciclos|dura[cç][aã]o maior/.test(text)) {
    next.simulationDurationSec = 20.0;
  }
  if (/quebra|ruptura|p\s*<\s*5/.test(text)) {
    next.pFactorPercent = 4.2;
  }

  return next;
}

export function XmlAiWorkbench({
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
}: XmlAiWorkbenchProps) {
  const [workbenchTab, setWorkbenchTab] = useState<WorkbenchSubTab>('pipeline');
  const [isModeling, setIsModeling] = useState<'improve' | 'retry' | null>(null);
  const [backgroundSyncing, setBackgroundSyncing] = useState<boolean>(false);
  const [lastSaltUsed, setLastSaltUsed] = useState<string | null>(null);
  const [enrichmentNotes, setEnrichmentNotes] = useState<string[]>([]);

  const disambiguation = useMemo(
    () => analyzeOralityDisambiguation(nexusContext.userRawInput, params),
    [nexusContext.userRawInput, params],
  );

  const [xmlText, setXmlText] = useState<string>(() =>
    serializeSceneToXml({ params, aesthetic, acts, nexus: nexusContext }),
  );
  const [xmlErrors, setXmlErrors] = useState<Array<{ line: number; message: string }>>([]);
  const [statusNote, setStatusNote] = useState<string>('');
  const [cursorOffset, setCursorOffset] = useState<number>(0);
  const [suggestions, setSuggestions] = useState<XmlSuggestion[]>(() =>
    getXmlAutocompleteSuggestions('', 0),
  );
  const [isAiSuggesting, setIsAiSuggesting] = useState<boolean>(false);

  const [aiError, setAiError] = useState<string | null>(null);
  const [generatedScript, setGeneratedScript] = useState<GeneratedManimResult | null>(null);
  const [copiedScript, setCopiedScript] = useState<boolean>(false);

  const [question, setQuestion] = useState<string>('');
  const [isAsking, setIsAsking] = useState<boolean>(false);
  const [explainReply, setExplainReply] = useState<AiExplainResponse | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const lastInternalXmlRef = useRef<string>(xmlText);
  const bgAbortRef = useRef<AbortController | null>(null);

  // Sync XML from slider/control/NEXUS changes when editor matches last clean serialized snapshot
  // and continuously validate XML schema in background
  useEffect(() => {
    const fresh = serializeSceneToXml({ params, aesthetic, acts, nexus: nexusContext });
    if (xmlText === lastInternalXmlRef.current) {
      lastInternalXmlRef.current = fresh;
      setXmlText(fresh);
      setXmlErrors([]);
    } else {
      const check = parseXmlToScene(xmlText, { params, aesthetic, acts, nexus: nexusContext });
      setXmlErrors(check.errors);
    }
  }, [params, aesthetic, acts, nexusContext, xmlText]);

  const schemaValid = xmlErrors.length === 0;

  const borderCol = isDark ? 'border-slate-800' : 'border-stone-300';
  const mutedText = isDark ? 'text-slate-400' : 'text-stone-700';
  const headingText = isDark ? 'text-slate-100' : 'text-stone-950';
  const cardBg = isDark ? 'border-slate-800 bg-slate-950/70' : 'border-stone-300 bg-[#FAF8F2]';

  const orderedSignals = useMemo(() => {
    const ids = new Set(nexusContext.signals.map((s) => s.id));
    const roots = nexusContext.signals.filter((s) => !s.parentId || !ids.has(s.parentId));
    const childrenMap = new Map<string, NexusSignalBranch[]>();
    for (const s of nexusContext.signals) {
      if (s.parentId && ids.has(s.parentId)) {
        const list = childrenMap.get(s.parentId) ?? [];
        list.push(s);
        childrenMap.set(s.parentId, list);
      }
    }
    const flat: Array<{ signal: NexusSignalBranch; depth: number }> = [];
    const visit = (sig: NexusSignalBranch, depth: number) => {
      flat.push({ signal: sig, depth });
      if (depth < 4) {
        for (const ch of childrenMap.get(sig.id) ?? []) {
          visit(ch, depth + 1);
        }
      }
    };
    for (const r of roots) visit(r, 0);
    return flat;
  }, [nexusContext.signals]);

  const commitSceneAndXml = (scene: AnchoredSceneState, note?: string) => {
    const freshXml = serializeSceneToXml(scene);
    const check = parseXmlToScene(freshXml, scene);
    setXmlErrors(check.errors);
    lastInternalXmlRef.current = freshXml;
    setXmlText(freshXml);
    onApplyScene(scene);
    if (note) setStatusNote(note);
  };

  // Silent non-blocking inter-stage XML enrichment & schema validation in background
  const runBackgroundEnrichment = async (scene: AnchoredSceneState, serializedXml: string) => {
    bgAbortRef.current?.abort();
    const controller = new AbortController();
    bgAbortRef.current = controller;
    setBackgroundSyncing(true);
    try {
      const res = await fetch('/api/ai/enrich-xml', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          xml: serializedXml,
          enrichedIntent: scene.nexus?.enrichedIntent || scene.nexus?.userRawInput,
        }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as EnrichXmlResponse;
      if (controller.signal.aborted) return;
      const parsed = parseXmlToScene(data.enrichedXml, scene);
      if (parsed.ok && parsed.scene) {
        const cleanXml = serializeSceneToXml(parsed.scene);
        lastInternalXmlRef.current = cleanXml;
        setXmlText(cleanXml);
        setXmlErrors([]);
        if (Array.isArray(data.enrichmentNotes) && data.enrichmentNotes.length > 0) {
          setEnrichmentNotes(data.enrichmentNotes.slice(0, 3));
        }
      }
    } catch {
      // Silent background enrichment never interrupts the user workflow
    } finally {
      if (!controller.signal.aborted) {
        setBackgroundSyncing(false);
      }
    }
  };

  useEffect(() => {
    return () => bgAbortRef.current?.abort();
  }, []);

  // Unified AI action: "Modelar / Melhorar" or "Tentar Novamente" (with arbitrary salt)
  const handleModelAndImprove = async (mode: 'improve' | 'retry') => {
    setIsModeling(mode);
    setAiError(null);
    const t0 = performance.now();
    const salt =
      mode === 'retry'
        ? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
        : undefined;
    if (salt) setLastSaltUsed(salt);

    try {
      // 1. Instant local physical-system adjustment (LngNatural + ajuste) + XML schema validation
      const adjustedLocalParams = applyNaturalLanguageAdjustments(
        nexusContext.userRawInput,
        params,
      );
      const localScene: AnchoredSceneState = {
        params: {
          ...adjustedLocalParams,
          customSparseSamples: nexusSignalsToSparseSamples(nexusContext.signals),
        },
        aesthetic,
        acts,
        nexus: nexusContext,
      };
      const localXml = serializeSceneToXml(localScene);
      const preCheck = parseXmlToScene(localXml, localScene);
      setXmlErrors(preCheck.errors);
      commitSceneAndXml(localScene);

      // 2. Consolidated Gemini modeling & improvement call
      const res = await fetch('/api/ai/nexus-fast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userInput: nexusContext.userRawInput,
          currentXml: localXml,
          currentSignals: nexusContext.signals,
          tone: aesthetic.tone,
          salt,
        }),
      });
      const data = (await res.json()) as EnrichInputResponse &
        EnrichXmlResponse &
        GeneratedManimResult & { latencyMs?: number; engine?: string; error?: string };
      if (!res.ok) throw new Error(data.error || 'Falha ao modelar sistema no motor NEXUS.');

      const sanitized = sanitizeSignals(data.signals);
      const nextSignals = sanitized.length > 0 ? sanitized : nexusContext.signals;
      const nextNexus: NexusContextState = {
        ...nexusContext,
        contextTitle: data.contextTitle || nexusContext.contextTitle,
        contextSummary: data.contextSummary || nexusContext.contextSummary,
        activeStateLabel: data.activeStateLabel || nexusContext.activeStateLabel,
        enrichedIntent: data.enrichedIntent || nexusContext.enrichedIntent,
        signals: nextSignals,
      };

      const sp = data.suggestedParams ?? {};
      const nextPair =
        sp.pairId && VALID_PAIRS.includes(sp.pairId) ? sp.pairId : adjustedLocalParams.pairId;
      const nextParams: ManifoldParams = {
        ...adjustedLocalParams,
        pairId: nextPair,
        homotopyT:
          typeof sp.homotopyT === 'number'
            ? Math.max(0, Math.min(1, sp.homotopyT))
            : adjustedLocalParams.homotopyT,
        nonlinearity:
          typeof sp.nonlinearity === 'number'
            ? Math.max(-1.2, Math.min(1.2, sp.nonlinearity))
            : adjustedLocalParams.nonlinearity,
        hyperplaneAngle:
          typeof sp.hyperplaneAngle === 'number'
            ? Math.max(0, Math.min(360, sp.hyperplaneAngle))
            : adjustedLocalParams.hyperplaneAngle,
        hyperplaneTilt:
          typeof sp.hyperplaneTilt === 'number'
            ? Math.max(15, Math.min(85, sp.hyperplaneTilt))
            : adjustedLocalParams.hyperplaneTilt,
        hamiltonianCoupling:
          typeof sp.hamiltonianCoupling === 'number'
            ? Math.max(0.25, Math.min(2.0, sp.hamiltonianCoupling))
            : adjustedLocalParams.hamiltonianCoupling,
        hamiltonianBarrier:
          typeof sp.hamiltonianBarrier === 'number'
            ? Math.max(0, Math.min(0.8, sp.hamiltonianBarrier))
            : adjustedLocalParams.hamiltonianBarrier,
        hamiltonianStep:
          typeof sp.hamiltonianStep === 'number'
            ? Math.max(0.005, Math.min(0.16, sp.hamiltonianStep))
            : adjustedLocalParams.hamiltonianStep,
        simulationDurationSec:
          typeof sp.simulationDurationSec === 'number'
            ? Math.max(3.0, Math.min(30.0, sp.simulationDurationSec))
            : adjustedLocalParams.simulationDurationSec,
        seriesOrder:
          typeof sp.seriesOrder === 'number'
            ? Math.max(1, Math.min(6, Math.round(sp.seriesOrder)))
            : adjustedLocalParams.seriesOrder,
        customSparseSamples: nexusSignalsToSparseSamples(nextSignals),
      };

      const nextActs = normalizeActsFromAi(acts, data.acts);
      const finalResult: GeneratedManimResult = {
        summary: data.summary,
        acts: nextActs,
        pythonScript: data.pythonScript,
        curiosities: data.curiosities ?? [],
      };

      const nextScene: AnchoredSceneState = {
        params: nextParams,
        aesthetic,
        acts: nextActs,
        nexus: nextNexus,
      };
      onChangeNexusContext(nextNexus);
      commitSceneAndXml(nextScene);
      setEnrichmentNotes(Array.isArray(data.enrichmentNotes) ? data.enrichmentNotes : []);
      setGeneratedScript(finalResult);
      onApplyAiResult(finalResult);

      const totalSec = ((performance.now() - t0) / 1000).toFixed(2);
      setStatusNote(
        salt
          ? `Nova tentativa (${salt}) concluída em ${totalSec}s · schema XML validado.`
          : `Modelagem concluída em ${totalSec}s · ${nextSignals.length} nós validados.`,
      );

      // 3. Fire silent non-blocking inter-stage enrichment in background
      void runBackgroundEnrichment(nextScene, serializeSceneToXml(nextScene));
    } catch (err) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsModeling(null);
    }
  };

  // Add a deterministic branch node directly from NEXUS Explorer tree -> immediate 3D update
  const handleBranchAttribute = () => {
    const parent =
      nexusContext.signals.find((s) => s.id === focusedSignalId) ?? nexusContext.signals[0];
    const nextIdx = nexusContext.signals.length + 1;
    const baseAz = parent ? parent.azimuthDeg : 30;
    const newBranch: NexusSignalBranch = {
      id: `attr_ramo_${nextIdx}`,
      label: `Ramo ${nextIdx} (${parent?.label.split(' ')[0] ?? 'p₀'})`,
      kind: nextIdx % 3 === 0 ? 'state' : 'attribute',
      parentId: parent?.id,
      azimuthDeg: Math.round((baseAz + 26 + nextIdx * 11) % 360),
      weight: Number((((nextIdx % 2 === 0 ? 1 : -1) * (0.38 + (nextIdx % 4) * 0.11))).toFixed(2)),
      radius: Number(Math.min(1.26, (parent?.radius ?? 0.65) + 0.34).toFixed(2)),
      status: 'ramificando',
      attributeNote: parent
        ? `Atributo derivado de "${parent.label}"`
        : 'Ramo contextual em T_p₀',
    };

    const nextNexus: NexusContextState = {
      ...nexusContext,
      signals: [...nexusContext.signals, newBranch],
    };
    const nextParams: ManifoldParams = {
      ...params,
      pairId: params.pairId === 'transverse_wave_canoe' ? 'nexus_state_field' : params.pairId,
      customSparseSamples: nexusSignalsToSparseSamples(nextNexus.signals),
    };

    onChangeNexusContext(nextNexus);
    onFocusSignalId(newBranch.id);
    commitSceneAndXml(
      { params: nextParams, aesthetic, acts, nexus: nextNexus },
      `Novo ramo "${newBranch.label}" ancorado ao XML e renderizado em 3D.`,
    );
  };

  const handleRemoveBranch = (id: string) => {
    if (nexusContext.signals.length <= 1) return;
    const nextSignals = nexusContext.signals
      .filter((s) => s.id !== id)
      .map((s) => (s.parentId === id ? { ...s, parentId: undefined } : s));
    const nextNexus: NexusContextState = { ...nexusContext, signals: nextSignals };
    const nextParams: ManifoldParams = {
      ...params,
      customSparseSamples: nexusSignalsToSparseSamples(nextSignals),
    };
    if (focusedSignalId === id) onFocusSignalId(null);
    onChangeNexusContext(nextNexus);
    commitSceneAndXml({ params: nextParams, aesthetic, acts, nexus: nextNexus });
  };

  const handleXmlChange = (next: string, pos: number) => {
    setXmlText(next);
    setCursorOffset(pos);
    setSuggestions(getXmlAutocompleteSuggestions(next, pos));
    const parsed = parseXmlToScene(next, { params, aesthetic, acts, nexus: nexusContext });
    setXmlErrors(parsed.errors);
  };

  const applyXmlNow = (sourceXml = xmlText) => {
    const parsed = parseXmlToScene(sourceXml, { params, aesthetic, acts, nexus: nexusContext });
    setXmlErrors(parsed.errors);
    if (parsed.ok && parsed.scene) {
      commitSceneAndXml(parsed.scene, 'XML ancorado aplicado à renderização 3D.');
    }
  };

  const insertSuggestion = (s: XmlSuggestion) => {
    const el = textareaRef.current;
    const pos = el ? el.selectionStart : cursorOffset;
    const before = xmlText.slice(0, pos);
    const after = xmlText.slice(pos);
    const next = `${before}${s.insertText}${after}`;
    handleXmlChange(next, pos + s.insertText.length);
    window.setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.setSelectionRange(pos + s.insertText.length, pos + s.insertText.length);
      }
    }, 0);
  };

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setStatusNote('');
    setAiError(null);
    try {
      const content = await file.text();
      const name = file.name.toLowerCase();
      const baseScene: AnchoredSceneState = { params, aesthetic, acts, nexus: nexusContext };
      if (name.endsWith('.ipynb')) {
        const res = extractFromColabNotebook(content, baseScene);
        commitSceneAndXml(res.scene, res.note);
      } else if (name.endsWith('.json')) {
        const res = extractFromSparseJson(content, baseScene);
        commitSceneAndXml(res.scene, res.note);
      } else {
        const parsed = parseXmlToScene(content, baseScene);
        setXmlText(content);
        setXmlErrors(parsed.errors);
        if (parsed.ok && parsed.scene) {
          commitSceneAndXml(parsed.scene, `Arquivo XML "${file.name}" carregado e ancorado.`);
        }
      }
    } catch (err) {
      setXmlErrors([
        {
          line: 1,
          message: `Erro ao ler "${file.name}": ${err instanceof Error ? err.message : String(err)}`,
        },
      ]);
    }
  };

  const handleFetchAiAutocomplete = async () => {
    setIsAiSuggesting(true);
    setAiError(null);
    try {
      const context = xmlText.slice(Math.max(0, cursorOffset - 80), cursorOffset + 40);
      const res = await fetch('/api/ai/autocomplete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xmlSnippet: xmlText, cursorContext: context }),
      });
      const data = (await res.json()) as { suggestions?: XmlSuggestion[]; error?: string };
      if (!res.ok) throw new Error(data.error || 'Erro no autocomplete IA');
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAiSuggesting(false);
    }
  };

  const handleAskQuestion = async () => {
    if (!question.trim()) return;
    setIsAsking(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/explain', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ xml: xmlText, question }),
      });
      const data = (await res.json()) as AiExplainResponse & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Erro ao responder pergunta');
      setExplainReply(data);
      onShowCuriosity({
        id: `qa-${Date.now()}`,
        title: data.curiosityTitle || 'Intuição Matemática',
        body: data.answer,
        variableTag: data.variableFocus || 'homotopyT',
      });
    } catch (err) {
      setAiError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsAsking(false);
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const isBusy = isModeling !== null;
  const blockedByDomain = !disambiguation.supported || !disambiguation.readyFor3D;

  return (
    <div className="space-y-3.5">
      {/* Sub-tabs inside XML & IA */}
      <div
        role="tablist"
        aria-label="Sub-abas XML e IA"
        className={`grid grid-cols-3 rounded-lg border p-0.5 ${
          isDark ? 'border-slate-800 bg-slate-950' : 'border-stone-300 bg-[#ECE8DE]'
        }`}
      >
        {(
          [
            { id: 'pipeline', label: 'Modelagem IA' },
            { id: 'nexus', label: 'Árvore NEXUS' },
            { id: 'xml', label: 'XML & Manim' },
          ] as Array<{ id: WorkbenchSubTab; label: string }>
        ).map((tab) => {
          const active = workbenchTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`xml-subtab-${tab.id}`}
              onClick={() => setWorkbenchTab(tab.id)}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors cursor-pointer truncate ${
                active
                  ? isDark
                    ? 'bg-slate-800 text-sky-300'
                    : 'bg-white text-stone-950 shadow-xs'
                  : isDark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-stone-700 hover:text-stone-950'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {workbenchTab === 'pipeline' && (
        <section className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className={`text-sm font-semibold ${headingText}`}>
              01. Modelagem &amp; Ajuste (LngNatural)
            </h2>
            <span
              data-testid="xml-schema-badge"
              className={`font-mono-tabular text-[10px] font-semibold ${
                schemaValid
                  ? isDark
                    ? 'text-emerald-400'
                    : 'text-emerald-800'
                  : 'text-rose-600'
              }`}
            >
              {backgroundSyncing
                ? 'Enriquecendo…'
                : schemaValid
                  ? 'Schema XML válido'
                  : 'Erro XML'}
            </span>
          </div>

          {/* Raw User Context / Natural Language Physical System Input */}
          <div className="space-y-1.5">
            <label htmlFor="nexus-user-input" className={`block text-xs ${mutedText}`}>
              Sistema físico com oralidade e termos imprecisos (linguagem natural + ajuste automático)
            </label>
            <textarea
              id="nexus-user-input"
              rows={3}
              placeholder="Ex: sistema com 3 corpos quase colidindo, passo fino e horizonte longo..."
              value={nexusContext.userRawInput}
              onChange={(e) => {
                onChangeNexusContext({ ...nexusContext, userRawInput: e.target.value });
              }}
              className={`w-full rounded-lg border px-2.5 py-2 text-xs leading-relaxed outline-none resize-none ${
                isDark
                  ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-sky-500'
                  : 'bg-white border-stone-300 text-stone-950 focus:border-blue-800'
              }`}
            />
          </div>

          {/* Pre-Flight: Orality -> XML -> Disambiguation & 3D Gate */}
          <div
            data-testid="disambiguation-gate-card"
            className={`rounded-lg border p-2.5 space-y-2 ${
              blockedByDomain
                ? isDark
                  ? 'border-rose-500/60 bg-rose-950/25'
                  : 'border-rose-400 bg-rose-50'
                : cardBg
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`text-[11px] font-semibold ${headingText}`}>
                Validação de Domínio &amp; Schema XML
              </span>
              <span
                className={`font-mono-tabular text-[10px] font-semibold ${
                  blockedByDomain
                    ? isDark
                      ? 'text-rose-300'
                      : 'text-rose-700'
                    : isDark
                      ? 'text-emerald-300'
                      : 'text-emerald-800'
                }`}
              >
                {disambiguation.readyFor3D ? 'Pronto p/ 3D' : 'Bloqueado (Sem Solver)'}
              </span>
            </div>

            <div className={`text-[11px] font-medium ${mutedText}`}>
              Domínio: <span className={headingText}>{disambiguation.detectedDomain}</span>
            </div>

            {blockedByDomain && disambiguation.refusalReason && (
              <div
                role="alert"
                data-testid="disambiguation-refusal-alert"
                className={`rounded border px-2 py-1.5 text-[11px] leading-snug flex items-start gap-2 ${
                  isDark
                    ? 'border-rose-500/50 bg-rose-950/60 text-rose-200'
                    : 'border-rose-300 bg-white text-rose-900'
                }`}
              >
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{disambiguation.refusalReason}</span>
              </div>
            )}

            <pre
              className={`rounded border p-2 font-mono-tabular text-[10px] leading-relaxed overflow-x-auto ${
                isDark
                  ? 'border-slate-800 bg-slate-950 text-sky-200'
                  : 'border-stone-300 bg-white text-stone-900'
              }`}
            >
              {disambiguation.xmlTagsPreview.join('\n')}
            </pre>

            <div className="space-y-1">
              {disambiguation.ambiguities.map((amb, idx) => (
                <div
                  key={idx}
                  className={`rounded border px-2 py-1 text-[10px] leading-snug ${
                    isDark ? 'border-slate-800/80 bg-slate-950/50' : 'border-stone-300 bg-white'
                  }`}
                >
                  <div className={`font-semibold ${headingText}`}>
                    {amb.term} →{' '}
                    <span
                      className={`font-mono-tabular ${
                        blockedByDomain
                          ? isDark
                            ? 'text-rose-300'
                            : 'text-rose-700'
                          : isDark
                            ? 'text-sky-300'
                            : 'text-blue-800'
                      }`}
                    >
                      {amb.resolvedValue}
                    </span>
                  </div>
                  <div className={mutedText}>{amb.clarification}</div>
                </div>
              ))}
            </div>
          </div>

          {/* ONLY Two Primary Actions: "Modelar / Melhorar" & "Tentar Novamente" (arbitrary salt) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" data-testid="ai-primary-actions">
            <button
              type="button"
              data-testid="run-model-improve-btn"
              onClick={() => void handleModelAndImprove('improve')}
              disabled={isBusy || blockedByDomain}
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer transition-colors whitespace-nowrap disabled:cursor-not-allowed ${
                isDark
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300 disabled:opacity-45'
                  : 'bg-blue-800 text-white hover:bg-blue-900 disabled:opacity-45'
              }`}
            >
              {isModeling === 'improve' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Modelando…</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {blockedByDomain ? 'Recusado (Sem Solver)' : 'Modelar / Melhorar'}
                  </span>
                </>
              )}
            </button>

            <button
              type="button"
              data-testid="retry-with-salt-btn"
              onClick={() => void handleModelAndImprove('retry')}
              disabled={isBusy || blockedByDomain}
              title="Reexecutar modelagem acrescentando um salt arbitrário para explorar outra parametrização"
              className={`inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors whitespace-nowrap disabled:cursor-not-allowed ${
                isDark
                  ? 'border-slate-700 bg-slate-900 text-sky-300 hover:bg-slate-800 disabled:opacity-45'
                  : 'border-stone-400 bg-white text-stone-950 hover:bg-stone-100 disabled:opacity-45'
              }`}
            >
              {isModeling === 'retry' ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Tentando…</span>
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Tentar Novamente</span>
                </>
              )}
            </button>
          </div>

          {lastSaltUsed && (
            <div className={`text-[10px] font-mono-tabular ${mutedText}`}>
              Salt ativo na última variação: <span className={headingText}>{lastSaltUsed}</span>
            </div>
          )}

          {/* Proposal Summary & Background Enrichment Notes */}
          {generatedScript && (
            <div className={`rounded-md border p-2.5 text-xs space-y-1 ${cardBg}`}>
              <div className={`font-semibold ${headingText}`}>Proposta da IA aplicada ao 3D</div>
              <p className={`text-[11px] leading-relaxed ${mutedText}`}>{generatedScript.summary}</p>
            </div>
          )}

          {enrichmentNotes.length > 0 && (
            <div className={`rounded-md border p-2 text-[11px] space-y-1 ${cardBg}`}>
              <div className={`font-semibold ${headingText}`}>Ajustes &amp; enriquecimento em background</div>
              {enrichmentNotes.map((note, idx) => (
                <div key={idx} className={mutedText}>
                  · {note}
                </div>
              ))}
            </div>
          )}

          {statusNote && !aiError && (
            <div
              className={`text-[11px] font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}
            >
              {statusNote}
            </div>
          )}

          {aiError && (
            <div
              role="alert"
              className="rounded-md border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-500"
            >
              {aiError}
            </div>
          )}
        </section>
      )}

      {workbenchTab === 'nexus' && (
        <>
          {/* 2. NEXUS Context Visibility & Signal Branching Tree */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className={`text-sm font-semibold ${headingText}`}>
                02. Visão NEXUS &amp; Ramificações
              </h2>
          <button
            type="button"
            onClick={handleBranchAttribute}
            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border cursor-pointer whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-sky-500/50 text-sky-300 hover:bg-sky-500/10'
                : 'border-blue-600/40 text-blue-700 hover:bg-blue-50'
            }`}
          >
            <GitBranch className="w-3 h-3" />
            <span>+ Ramificar Atributo</span>
          </button>
        </div>

        <div className={`rounded-lg border p-2.5 space-y-1 ${cardBg}`}>
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className={`font-semibold truncate ${headingText}`}>
              ◆ {nexusContext.activeStateLabel}
            </span>
            <span className={`font-mono-tabular text-[11px] shrink-0 ${mutedText}`}>
              {nexusContext.signals.length} nós
            </span>
          </div>
          <p className={`text-[11px] leading-snug ${mutedText}`}>{nexusContext.enrichedIntent}</p>
        </div>

        <div className="space-y-1">
          {orderedSignals.map(({ signal, depth }) => {
            const focused = focusedSignalId === signal.id;
            const kindGlyph =
              signal.kind === 'state' ? '◆' : signal.kind === 'attribute' ? '◇' : '●';
            const statusTone =
              signal.status === 'critico'
                ? isDark
                  ? 'text-rose-400'
                  : 'text-rose-700'
                : signal.status === 'ramificando'
                  ? isDark
                    ? 'text-amber-300'
                    : 'text-amber-700'
                  : isDark
                    ? 'text-sky-300'
                    : 'text-blue-700';

            return (
              <div
                key={signal.id}
                style={{ marginLeft: `${depth * 12}px` }}
                className={`flex items-center justify-between gap-1.5 rounded border px-2 py-1.5 text-[11px] transition-colors ${
                  focused
                    ? isDark
                      ? 'border-amber-400/70 bg-amber-400/10'
                      : 'border-amber-600/70 bg-amber-50'
                    : isDark
                      ? 'border-slate-800 bg-slate-950/50 hover:border-slate-700'
                      : 'border-stone-200 bg-white hover:border-stone-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onFocusSignalId(focused ? null : signal.id)}
                  className="flex-1 min-w-0 text-left cursor-pointer"
                  title={signal.attributeNote || signal.label}
                >
                  <div className="flex items-center gap-1.5 truncate">
                    <span className={`shrink-0 ${statusTone}`} aria-hidden="true">
                      {depth > 0 ? '↳ ' : ''}
                      {kindGlyph}
                    </span>
                    <span className={`font-medium truncate ${headingText}`}>{signal.label}</span>
                  </div>
                  <div className={`font-mono-tabular text-[10px] truncate ${mutedText}`}>
                    w={signal.weight >= 0 ? '+' : ''}
                    {signal.weight.toFixed(2)} · {Math.round(signal.azimuthDeg)}° · {signal.status}
                  </div>
                </button>
                {nexusContext.signals.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Remover ramo ${signal.label}`}
                    onClick={() => handleRemoveBranch(signal.id)}
                    className={`p-1 rounded hover:opacity-80 cursor-pointer shrink-0 ${mutedText}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      <div className={`border-t ${borderCol}`} />

      {/* 4. Interactive Q&A + Numerical Examples */}
      <section className="space-y-2">
        <h2 className={`text-sm font-semibold ${headingText}`}>
          04. Perguntar &amp; Testar Exemplo
        </h2>
        <div className="flex gap-1.5">
          <input
            type="text"
            aria-label="Pergunta sobre o estado NEXUS ou equações"
            placeholder="Ex: Por que esse ramo cruzou ∂H?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') void handleAskQuestion();
            }}
            className={`flex-1 rounded-lg border px-2.5 py-1.5 text-xs outline-none ${
              isDark
                ? 'bg-slate-950 border-slate-800 text-slate-100 focus:border-sky-500'
                : 'bg-stone-50 border-stone-200 text-stone-900 focus:border-blue-600'
            }`}
          />
          <button
            type="button"
            aria-label="Enviar pergunta"
            onClick={() => void handleAskQuestion()}
            disabled={isAsking || !question.trim()}
            className={`px-2.5 py-1.5 rounded-lg border cursor-pointer disabled:opacity-50 ${
              isDark
                ? 'border-slate-700 bg-slate-800 text-slate-100 hover:bg-slate-700'
                : 'border-stone-300 bg-stone-100 text-stone-900 hover:bg-stone-200'
            }`}
          >
            {isAsking ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          </button>
        </div>

        {explainReply && (
          <div className={`rounded-lg border p-2.5 space-y-2 text-xs ${cardBg}`}>
            <div className={`font-semibold ${headingText}`}>{explainReply.curiosityTitle}</div>
            <p className={`leading-relaxed ${mutedText}`}>{explainReply.answer}</p>
            <button
              type="button"
              onClick={() => {
                const merged: ManifoldParams = {
                  ...params,
                  ...Object.fromEntries(
                    Object.entries(explainReply.suggestedParams || {}).filter(
                      ([, v]) => typeof v === 'number' && Number.isFinite(v),
                    ),
                  ),
                };
                commitSceneAndXml({ params: merged, aesthetic, acts, nexus: nexusContext });
              }}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer ${
                isDark
                  ? 'border-sky-500/60 text-sky-300 hover:bg-sky-500/10'
                  : 'border-blue-600/50 text-blue-700 hover:bg-blue-50'
              }`}
            >
              <Play className="w-3 h-3" />
              <span>Aplicar Exemplo: {explainReply.exampleLabel}</span>
            </button>
          </div>
        )}
      </section>
        </>
      )}

      {workbenchTab === 'xml' && (
      /* 3. Anchored XML Editor + Tab Autocomplete + Generated Manim Script */
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h2 className={`text-sm font-semibold whitespace-nowrap ${headingText}`}>
            03. XML Ancorado &amp; Roteiro Manim
          </h2>
          <div className="flex items-center gap-1.5 shrink-0">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xml,.ipynb,.json"
              className="hidden"
              onChange={(e) => {
                void handleFileUpload(e.target.files?.[0]);
                e.currentTarget.value = '';
              }}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded border cursor-pointer whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar</span>
            </button>
          </div>
        </div>
        <p className={`text-xs ${mutedText}`}>
          Pressione <kbd className="font-mono-tabular px-1 border rounded">Tab</kbd> no editor para autocompletar tags &lt;signal&gt;, hiperplano ou equações.
        </p>

        <textarea
          ref={textareaRef}
          aria-label="Editor XML de parâmetros e equações"
          rows={8}
          spellCheck={false}
          value={xmlText}
          onChange={(e) => handleXmlChange(e.target.value, e.target.selectionStart)}
          onClick={(e) => handleXmlChange(xmlText, e.currentTarget.selectionStart)}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              if (suggestions.length > 0) insertSuggestion(suggestions[0]);
            }
          }}
          className={`w-full rounded-lg border p-2.5 font-mono-tabular text-[11px] leading-relaxed outline-none resize-y ${
            isDark
              ? 'bg-slate-950 border-slate-800 text-slate-200 focus:border-sky-500'
              : 'bg-stone-50 border-stone-200 text-stone-900 focus:border-blue-600'
          }`}
        />

        <div className="flex flex-wrap items-center gap-1.5">
          {suggestions.map((s) => (
            <button
              key={s.label}
              type="button"
              onClick={() => insertSuggestion(s)}
              title={s.detail}
              className={`px-2 py-1 text-[11px] font-mono-tabular rounded border cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                isDark
                  ? 'bg-slate-950 border-slate-800 text-sky-300 hover:border-sky-500'
                  : 'bg-white border-stone-200 text-blue-700 hover:border-blue-500'
              }`}
            >
              + {s.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => void handleFetchAiAutocomplete()}
            disabled={isAiSuggesting}
            className={`px-2 py-1 text-[11px] font-medium rounded border cursor-pointer whitespace-nowrap shrink-0 ${
              isDark
                ? 'border-slate-700 text-amber-300 hover:bg-slate-800'
                : 'border-stone-200 text-amber-700 hover:bg-stone-100'
            }`}
          >
            {isAiSuggesting ? 'Sugerindo…' : 'Sugestões IA'}
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => applyXmlNow()}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer whitespace-nowrap shrink-0 ${
                isDark
                  ? 'bg-sky-500 text-slate-950 hover:bg-sky-400'
                  : 'bg-stone-900 text-white hover:bg-stone-800'
              }`}
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Aplicar XML ao 3D</span>
            </button>
            <button
              type="button"
              onClick={() => downloadFile('cena-nexus-homotopia.xml', xmlText, 'application/xml')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap shrink-0 ${
                isDark
                  ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                  : 'border-stone-200 text-stone-700 hover:bg-stone-100'
              }`}
            >
              <Download className="w-3.5 h-3.5" />
              <span>Baixar XML</span>
            </button>
          </div>
          {statusNote && (
            <span className={`text-[11px] ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
              {statusNote}
            </span>
          )}
        </div>

        {xmlErrors.length > 0 && (
          <div
            role="alert"
            className="rounded-md border border-rose-500/40 bg-rose-500/10 p-2 text-xs text-rose-400 space-y-1"
          >
            {xmlErrors.map((err, i) => (
              <div key={i}>
                Linha {err.line}: {err.message}
              </div>
            ))}
          </div>
        )}

        {generatedScript && (
          <div className={`rounded-lg border p-2.5 space-y-2 ${cardBg}`}>
            <div className="flex items-center justify-between gap-2">
              <span className={`inline-flex items-center gap-1.5 text-xs font-semibold ${headingText}`}>
                <FileCode2 className="w-3.5 h-3.5" />
                <span>scene_manim.py</span>
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(generatedScript.pythonScript);
                    setCopiedScript(true);
                    window.setTimeout(() => setCopiedScript(false), 1800);
                  }}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border cursor-pointer ${
                    isDark ? 'border-slate-700 text-slate-300' : 'border-stone-300 text-stone-700'
                  }`}
                >
                  <Copy className="w-3 h-3" />
                  <span>{copiedScript ? 'Copiado' : 'Copiar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    downloadFile('scene_manim.py', generatedScript.pythonScript, 'text/x-python')
                  }
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] rounded border cursor-pointer ${
                    isDark ? 'border-slate-700 text-slate-300' : 'border-stone-300 text-stone-700'
                  }`}
                >
                  <Download className="w-3 h-3" />
                  <span>.py</span>
                </button>
              </div>
            </div>
            <p className={`text-xs leading-snug ${mutedText}`}>{generatedScript.summary}</p>
            <pre
              className={`max-h-40 overflow-auto rounded p-2 font-mono-tabular text-[10px] leading-relaxed ${
                isDark ? 'bg-slate-900 text-sky-200' : 'bg-white text-stone-800 border border-stone-200'
              }`}
            >
              {generatedScript.pythonScript}
            </pre>
          </div>
        )}
      </section>
      )}
    </div>
  );
}
