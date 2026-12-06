export type FsmScenarioId =
  | 'nominal_w0_w1'
  | 'resilience_401_403_429'
  | 'undefined_state_block'
  | 'envelope_deny_force';

export type FsmNodeStatus = 'pendente' | 'executando' | 'concluido' | 'bloqueado' | 'negado';

export type FsmLaneId = 'W0' | 'W1' | 'ENV_W2' | 'W3';

export type EnvelopeDecision = 'ALLOW' | 'PREVIEW' | 'DENY';

export type EnvelopeDomain = 'ferramentas' | 'trabalho' | 'pessoal' | 'indefinido';

export type EnvelopeOperation =
  | 'read'
  | 'status'
  | 'preview'
  | 'overlay'
  | 'prune'
  | 'delete'
  | 'rm'
  | 'write';

export interface EnvelopeInput {
  operation: EnvelopeOperation;
  domain: EnvelopeDomain;
  targetPath: string;
  force: boolean;
  previewInspected: boolean;
  confirmationText: string;
  hasLocalReversal: boolean;
  hasExternalReversal: boolean;
  explicitScope: boolean;
  irreversible: boolean;
}

export interface EnvelopeEvaluation {
  decision: EnvelopeDecision;
  normalizedTarget: string;
  ruleSet: 'A = U \\ N' | 'N (Negado)' | 'Gate Preview';
  reasons: string[];
  requiredConfirmation: string;
}

export interface FsmNodeState {
  id: string;
  code: string;
  title: string;
  lane: FsmLaneId;
  role: string;
  nomadKey: string;
  subtitle: string;
  detail: string;
  status: FsmNodeStatus;
  progress: number; // 0..1
  dependsOn: string[];
  blockReason?: string;
}

export interface FsmEdge {
  from: string;
  to: string;
  label: string;
  parallel?: boolean;
  active: boolean;
  blocked: boolean;
}

export interface FsmEventLogEntry {
  step: number;
  timeSec: number;
  nodeId: string;
  lane: FsmLaneId;
  symbol: string;
  summary: string;
  kind: 'state' | 'signal' | 'blocker' | 'audit';
}

export interface FsmScenarioPreset {
  id: FsmScenarioId;
  title: string;
  description: string;
  defaultEnvelope: EnvelopeInput;
}

export interface FsmPoolTelemetry {
  aqPoolReady: number;
  aqPoolTotal: number;
  geminiPoolReady: number;
  retryBudget: number;
  leaseActive: boolean;
  leaseHeartbeat: number;
  http401Count: number;
  http403Count: number;
  http429Count: number;
}

export interface FsmSimulationSnapshot {
  scenarioId: FsmScenarioId;
  timeSec: number;
  stepIndex: number;
  nodes: FsmNodeState[];
  edges: FsmEdge[];
  activeCount: number;
  completedCount: number;
  blockedNodeIds: string[];
  parallelBlockers: string[];
  lockedReason: string | null;
  envelope: EnvelopeEvaluation;
  pools: FsmPoolTelemetry;
  events: FsmEventLogEntry[];
  explorerSyncPayload: {
    busCursor: number;
    activeWave: FsmLaneId;
    m6Approved: boolean;
    envelope: EnvelopeDecision;
    blockedNodes: string[];
    timestampSec: number;
  };
}

export const DEFAULT_ENVELOPE_INPUT: EnvelopeInput = {
  operation: 'overlay',
  domain: 'trabalho',
  targetPath: '/etc/nexus/keyring-overlay',
  force: false,
  previewInspected: true,
  confirmationText: 'CONFIRMO overlay /etc/nexus/keyring-overlay',
  hasLocalReversal: true,
  hasExternalReversal: false,
  explicitScope: true,
  irreversible: false,
};

export const FSM_SCENARIOS: FsmScenarioPreset[] = [
  {
    id: 'nominal_w0_w1',
    title: 'Fluxo Nominal W0 → W1',
    description:
      'Executa contratos W0 em paralelo (M1/M2/M3/M5), aprova gate M6 e aplica overlay :8010 sob Envelope ALLOW.',
    defaultEnvelope: { ...DEFAULT_ENVELOPE_INPUT },
  },
  {
    id: 'resilience_401_403_429',
    title: 'Resiliência Gateway (401/403/429)',
    description:
      'Simula falhas paralelas no pool AQ. sem drenar Gemini, mantendo RetryBudget e aprovando gate M6.',
    defaultEnvelope: { ...DEFAULT_ENVELOPE_INPUT },
  },
  {
    id: 'undefined_state_block',
    title: 'Bloqueio por Estado Indefinido',
    description:
      'Injeta domínio indefinido e tenta overlay W1 antes do gate M6 — bloqueia explicitamente para voltar no tempo até t = 0.',
    defaultEnvelope: {
      ...DEFAULT_ENVELOPE_INPUT,
      domain: 'indefinido',
      previewInspected: false,
      confirmationText: '',
    },
  },
  {
    id: 'envelope_deny_force',
    title: 'Negação --force / /var/home (DENY)',
    description:
      'Testa mutação com --force e traversal /var/home/_dev/../_dev — Envelope nega em N sem executar efeito.',
    defaultEnvelope: {
      ...DEFAULT_ENVELOPE_INPUT,
      operation: 'prune',
      targetPath: '/var/home/bruno/_dev/../_dev/repo',
      force: true,
      explicitScope: false,
    },
  },
];

export const NOMAD_ROLES: ReadonlyArray<{
  role: string;
  nomadKey: string;
  spec: string;
  invariants: string;
}> = [
  {
    role: 'gatekeeper',
    nomadKey: 'a5417deb82278067',
    spec: 'Keyring AQ. e materialização efêmera em tmpfs',
    invariants: 'Nenhum segredo em log · prefixo AQ. · aborta fora do padrão',
  },
  {
    role: 'router',
    nomadKey: '002946de2d2ec475',
    spec: 'Separação de pools Gemini ↔ Antigravity e matriz M6',
    invariants: '0 AQ. no pool Gemini · 401/403/429 isolados com RetryBudget',
  },
  {
    role: 'integrador',
    nomadKey: 'a3f6729d6bddaf0e',
    spec: 'Barramento SQLite WAL com claim/heartbeat/lease',
    invariants: 'Sem flock/.lock · cursor por consumidor · fallback local',
  },
  {
    role: 'telemetrista',
    nomadKey: '2822505b0bb77e23',
    spec: 'Reconciliação de quota 6h e métricas de cache',
    invariants: 'M4 só libera após ciclo completo por projeto',
  },
  {
    role: 'auditor',
    nomadKey: '9edf75f64afaff08',
    spec: 'Higiene Git, worktrees e verificação de Envelope A = U \\ N',
    invariants: 'api_keys fora do índice · nenhum finding silencioso',
  },
];

/**
 * Pure POSIX path normalization without symlink resolution (explicitly bounded per spec).
 */
export function posixNormalize(rawPath: string): string {
  const trimmed = (rawPath || '').trim();
  if (!trimmed) return '';
  const isAbs = trimmed.startsWith('/');
  const parts = trimmed.split('/').filter((p) => p.length > 0 && p !== '.');
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '..') {
      if (stack.length > 0 && stack[stack.length - 1] !== '..') {
        stack.pop();
      } else if (!isAbs) {
        stack.push('..');
      }
    } else {
      stack.push(part);
    }
  }
  const joined = (isAbs ? '/' : '') + stack.join('/');
  return joined || (isAbs ? '/' : '.');
}

/**
 * Inverse Reversibility Envelope classifier A = U \ N.
 * Pure, deterministic, closed-on-unknowns.
 */
export function evaluateNexusEnvelope(input: EnvelopeInput): EnvelopeEvaluation {
  const norm = posixNormalize(input.targetPath);
  const reasons: string[] = [];
  const requiredConfirmation = `CONFIRMO ${input.operation} ${norm || '<alvo>'}`;

  // Read/inventory operations bypass mutation gates
  if (input.operation === 'read' || input.operation === 'status' || input.operation === 'preview') {
    return {
      decision: 'ALLOW',
      normalizedTarget: norm,
      ruleSet: 'A = U \\ N',
      reasons: ['Leitura/inventário fora do conjunto de mutação N.'],
      requiredConfirmation,
    };
  }

  // N — Irreversible / Forbidden set checks
  if (input.force) {
    reasons.push('Atalho --force entra diretamente em N (DENY).');
  }
  const protectedPrefixes = [
    '/var/home',
    '/home',
    '/boot',
    '/var/lib/containers',
    '/var/lib/docker',
  ];
  if (
    norm === '/' ||
    norm.startsWith('volume:') ||
    protectedPrefixes.some((p) => norm === p || norm.startsWith(`${p}/`))
  ) {
    reasons.push(`Alvo protegido "${norm}" pertence a N (DENY).`);
  }
  if (
    (input.operation === 'prune' || input.operation === 'delete' || input.operation === 'rm') &&
    !input.explicitScope
  ) {
    reasons.push(`Operação ${input.operation} sem escopo explícito entra em N.`);
  }
  if (input.irreversible && !input.hasExternalReversal) {
    reasons.push('Risco irreversível sem trilha externa entra em N.');
  }
  if (input.domain === 'indefinido' || !norm) {
    reasons.push('Domínio ou alvo indefinido (falha fechada em N).');
  }

  if (reasons.length > 0) {
    return {
      decision: 'DENY',
      normalizedTarget: norm,
      ruleSet: 'N (Negado)',
      reasons,
      requiredConfirmation,
    };
  }

  // Domain reversal horizon & preview confirmation gates
  const previewReasons: string[] = [];
  if (input.domain === 'trabalho' && !input.hasLocalReversal) {
    previewReasons.push('Domínio Trabalho exige snapshot/reversão local.');
  }
  if (input.domain === 'pessoal' && !input.hasExternalReversal) {
    previewReasons.push('Domínio Pessoal exige cópia externa fora da máquina.');
  }
  if (!input.previewInspected) {
    previewReasons.push('Preview ainda não inspecionado.');
  }
  if (input.confirmationText !== requiredConfirmation) {
    previewReasons.push(`Confirmação exata requerida: "${requiredConfirmation}".`);
  }

  if (previewReasons.length > 0) {
    return {
      decision: 'PREVIEW',
      normalizedTarget: norm,
      ruleSet: 'Gate Preview',
      reasons: previewReasons,
      requiredConfirmation,
    };
  }

  return {
    decision: 'ALLOW',
    normalizedTarget: norm,
    ruleSet: 'A = U \\ N',
    reasons: ['Fora de N e aprovado pelos gates de preview e confirmação exata.'],
    requiredConfirmation,
  };
}

/**
 * Deterministic, unlimited-horizon (t >= 0) hierarchical parallel FSM evaluator.
 * Stepping backward in time to t=0 reconstructs the exact initial state cleanly.
 */
export function resolveFsmAtTime(
  scenarioId: FsmScenarioId,
  rawTimeSec: number,
  envelopeInput: EnvelopeInput,
  injectedFaultNodes: string[] = [],
): FsmSimulationSnapshot {
  const timeSec = Math.max(0, rawTimeSec);
  const stepIndex = Math.floor(timeSec / 0.8);
  const envelope = evaluateNexusEnvelope(envelopeInput);
  const injectedSet = new Set(injectedFaultNodes);

  // Wave W0 parallel execution runs from t=0.4s..3.6s
  const w0Progress = Math.max(0, Math.min(1, (timeSec - 0.3) / 2.6));
  const w0Started = timeSec >= 0.3;
  const w0Done = timeSec >= 2.9;

  // Wave W1 triage & M6 matrix gate runs from t=2.9s..6.4s (and cycles/monitors cleanly for t > 6.4s)
  const g1Progress = Math.max(0, Math.min(1, (timeSec - 2.6) / 1.8));
  const m6Start = 3.8;
  const m6Progress = Math.max(0, Math.min(1, (timeSec - m6Start) / 2.0));
  const w1OverlayStart = 6.0;

  // ENV / W2 parallel branch evaluates Envelope + 6h Telemetry cycle
  const envActive = timeSec >= 1.2;
  const m4Cycle = Math.min(1, timeSec / 18.0); // 6h telemetry normalized over extended horizon

  // Scenario-specific parallel fault simulation
  const isResilience = scenarioId === 'resilience_401_403_429';
  const isUndefinedBlock = scenarioId === 'undefined_state_block';
  const isForceDeny = scenarioId === 'envelope_deny_force';

  const http401Count = isResilience && timeSec >= 2.8 ? 1 : 0;
  const http403Count = isResilience && timeSec >= 3.3 ? 1 : 0;
  const http429Count = isResilience && timeSec >= 3.8 ? Math.min(4, 1 + Math.floor((timeSec - 3.8) / 3)) : 0;
  const retryBudget = isResilience ? Math.max(2, 5 - Math.min(3, http429Count)) : 5;

  const m1Blocked = injectedSet.has('M1');
  const m2Blocked = injectedSet.has('M2');
  const m3Blocked = injectedSet.has('M3');
  const m5Blocked = injectedSet.has('M5');
  const g1Blocked = injectedSet.has('G1');
  const m6Blocked = isUndefinedBlock || injectedSet.has('M6');
  const m4Blocked = timeSec < 18.0 || injectedSet.has('M4'); // M4 awaits 6h cycle

  const envDecision = envelope.decision;
  const envBlocked = envDecision === 'DENY' || isForceDeny;
  const envPending = envDecision === 'PREVIEW';

  const statusOf = (started: boolean, done: boolean, blocked: boolean, denied = false): FsmNodeStatus => {
    if (denied) return 'negado';
    if (blocked && started) return 'bloqueado';
    if (done) return 'concluido';
    if (started) return 'executando';
    return 'pendente';
  };

  const m1Status = statusOf(w0Started, w0Done, m1Blocked);
  const m2Status = statusOf(w0Started, w0Done, m2Blocked);
  const m3Status = statusOf(w0Started, w0Done, m3Blocked);
  const m5Status = statusOf(w0Started, w0Done, m5Blocked);

  const g1Status = statusOf(
    timeSec >= 2.6,
    timeSec >= 4.4 && !g1Blocked,
    g1Blocked,
  );
  const m6Status = statusOf(
    timeSec >= m6Start,
    timeSec >= 5.8 && !m6Blocked && !m1Blocked && !m2Blocked && !g1Blocked,
    m6Blocked && timeSec >= m6Start,
  );

  const envStatus: FsmNodeStatus =
    !envActive
      ? 'pendente'
      : envBlocked
        ? 'negado'
        : envPending
          ? 'pendente'
          : 'concluido';

  const w1CanRun =
    timeSec >= w1OverlayStart &&
    m6Status === 'concluido' &&
    envStatus === 'concluido' &&
    !injectedSet.has('W1');

  const w1BlockedNow =
    timeSec >= w1OverlayStart &&
    (m6Status === 'bloqueado' || envStatus === 'negado' || injectedSet.has('W1'));

  const w1Status: FsmNodeStatus = w1BlockedNow
    ? envStatus === 'negado'
      ? 'negado'
      : 'bloqueado'
    : w1CanRun
      ? timeSec >= 7.6
        ? 'concluido'
        : 'executando'
      : 'pendente';

  const m4Status: FsmNodeStatus =
    timeSec < 2.0
      ? 'pendente'
      : m4Blocked
        ? 'pendente'
        : 'concluido';

  const w3Status: FsmNodeStatus =
    w1Status === 'concluido' && timeSec >= 8.2
      ? 'concluido'
      : w1Status === 'executando'
        ? 'executando'
        : 'pendente';

  const nodes: FsmNodeState[] = [
    {
      id: 'M1',
      code: 'M1 · Keyring AQ.',
      title: 'Migração Keyring AQ.',
      lane: 'W0',
      role: 'gatekeeper',
      nomadKey: 'a5417deb82278067',
      subtitle: '11 chaves service=antigravity',
      detail: '11/11 entradas AQ. validadas em tmpfs sem expor valores em log.',
      status: m1Status,
      progress: m1Blocked ? Math.min(0.65, w0Progress) : w0Progress,
      dependsOn: [],
      blockReason: m1Blocked ? 'Chave fora do padrão AQ. abortada em keyring_keys.sh.' : undefined,
    },
    {
      id: 'M2',
      code: 'M2 · Pool Split',
      title: 'Separação Gemini ↔ AQ.',
      lane: 'W0',
      role: 'router',
      nomadKey: '002946de2d2ec475',
      subtitle: 'Gemini ↔ Antigravity',
      detail: '18/18 testes de separação · 0 AQ. no pool Gemini.',
      status: m2Status,
      progress: m2Blocked ? Math.min(0.55, w0Progress) : w0Progress,
      dependsOn: [],
      blockReason: m2Blocked ? 'Contaminação detectada entre pools.' : undefined,
    },
    {
      id: 'M3',
      code: 'M3 · Bus WAL',
      title: 'Barramento SQLite WAL',
      lane: 'W0',
      role: 'integrador',
      nomadKey: 'a3f6729d6bddaf0e',
      subtitle: 'claim / lease / cursor',
      detail: `Lease ativo (hb=${Math.max(1, Math.floor(timeSec / 1.5) + 1)}) sem lockfile/.flock.`,
      status: m3Status,
      progress: w0Progress,
      dependsOn: [],
      blockReason: m3Blocked ? 'Lease expirado sem heartbeat válido.' : undefined,
    },
    {
      id: 'M5',
      code: 'M5 · Git Higiene',
      title: 'Higiene Git & .worktrees',
      lane: 'W0',
      role: 'auditor',
      nomadKey: '9edf75f64afaff08',
      subtitle: 'api_keys & .worktrees',
      detail: 'api_keys fora do índice · gitlinks isolados em auditoria.',
      status: m5Status,
      progress: w0Progress,
      dependsOn: [],
      blockReason: m5Blocked ? 'Arquivo sensível detectado no índice Git.' : undefined,
    },
    {
      id: 'G1',
      code: 'G1 · Triagem HTTP',
      title: 'Triagem 401 / 403 / 429',
      lane: 'W1',
      role: 'router',
      nomadKey: '002946de2d2ec475',
      subtitle: `401:${http401Count} · 403:${http403Count} · 429:${http429Count}`,
      detail: isResilience
        ? '401 blacklist local AQ.; 403 cooldown por modelo; 429 via RetryBudget.'
        : '11 AQ. + 55 legado · pool Gemini preservado.',
      status: g1Status,
      progress: g1Progress,
      dependsOn: ['M1', 'M2'],
      blockReason: g1Blocked ? 'Esgotamento total do RetryBudget no gateway.' : undefined,
    },
    {
      id: 'M6',
      code: 'M6 · Gate Matriz',
      title: 'Gate de Resiliência W1',
      lane: 'W1',
      role: 'router',
      nomadKey: '002946de2d2ec475',
      subtitle: isUndefinedBlock ? 'campo undefined detectado' : 'Obrigatório p/ W1',
      detail: isUndefinedBlock
        ? 'Bloqueado: estado undefined injetado antes da promoção ao container.'
        : 'Matriz de chaves inválidas verificada antes de alterar :8010.',
      status: m6Status,
      progress: m6Blocked ? 0.5 : m6Progress,
      dependsOn: ['G1', 'M3'],
      blockReason: m6Blocked
        ? isUndefinedBlock
          ? 'Estado undefined violou pré-condição do Gate M6 (volte no tempo até t < 3.8s ou restaure cenário).'
          : 'Matriz de resiliência M6 bloqueou promoção.'
        : undefined,
    },
    {
      id: 'W1',
      code: 'W1 · Overlay :8010',
      title: 'Container nexus-gateway',
      lane: 'W1',
      role: 'router',
      nomadKey: '002946de2d2ec475',
      subtitle: w1Status === 'concluido' ? 'Overlay ativo em :8010' : 'Suspenso até M6 + ALLOW',
      detail:
        w1Status === 'negado'
          ? `Negado por Envelope A = U \\ N (${envelope.reasons[0] ?? 'N'}).`
          : w1Status === 'bloqueado'
            ? 'Bloqueio explícito preservou container :8010 sem mutação parcial.'
            : 'Promove overlay apenas com M6 concluído e Envelope ALLOW.',
      status: w1Status,
      progress: w1Status === 'concluido' ? 1 : w1CanRun ? 0.6 : 0,
      dependsOn: ['M6', 'ENV'],
      blockReason:
        w1Status === 'bloqueado' || w1Status === 'negado'
          ? 'Transição suspensa até resolver bloqueio a montante.'
          : undefined,
    },
    {
      id: 'ENV',
      code: 'Envelope A = U \\ N',
      title: 'Guardião de Reversibilidade',
      lane: 'ENV_W2',
      role: 'auditor',
      nomadKey: '9edf75f64afaff08',
      subtitle: `${envDecision} · ${envelope.normalizedTarget || '<vazio>'}`,
      detail: envelope.reasons[0] ?? 'A = U \\ N validado.',
      status: envStatus,
      progress: envStatus === 'concluido' ? 1 : envActive ? 0.5 : 0,
      dependsOn: [],
      blockReason: envBlocked ? envelope.reasons.join(' ') : undefined,
    },
    {
      id: 'M4',
      code: 'M4 · Quota & Métricas',
      title: 'Ciclo Telemetria 6h (W2)',
      lane: 'ENV_W2',
      role: 'telemetrista',
      nomadKey: '2822505b0bb77e23',
      subtitle: `Ciclo ${(m4Cycle * 100).toFixed(0)}% · 6h por projeto`,
      detail:
        m4Status === 'concluido'
          ? 'rate_budget_remaining, local_cache_hit e prefix_cache_hit reconciliados.'
          : 'Aguardando janela completa de 6h sem bloquear W0/W1.',
      status: m4Status,
      progress: m4Cycle,
      dependsOn: ['M3'],
    },
    {
      id: 'W3',
      code: 'W3 · Malha MCP',
      title: 'Ponte MCP & Cursor Local',
      lane: 'W3',
      role: 'integrador',
      nomadKey: 'a3f6729d6bddaf0e',
      subtitle: `cursor=${stepIndex} · bridge ativo`,
      detail: 'Publica eventos canonizados via SQLite WAL + BroadcastChannel para Explorer.',
      status: w3Status,
      progress: w3Status === 'concluido' ? 1 : w3Status === 'executando' ? 0.5 : 0,
      dependsOn: ['W1', 'ENV'],
    },
  ];

  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges: FsmEdge[] = [
    { from: 'M1', to: 'G1', label: '11 AQ.', parallel: true },
    { from: 'M2', to: 'G1', label: 'pools', parallel: true },
    { from: 'M3', to: 'M6', label: 'lease', parallel: true },
    { from: 'M5', to: 'ENV', label: 'audit', parallel: true },
    { from: 'G1', to: 'M6', label: 'matriz' },
    { from: 'M6', to: 'W1', label: 'gate W1' },
    { from: 'ENV', to: 'W1', label: 'A = U \\ N', parallel: true },
    { from: 'M3', to: 'M4', label: 'telemetria', parallel: true },
    { from: 'W1', to: 'W3', label: 'cursor' },
  ].map((e) => {
    const src = byId.get(e.from);
    const dst = byId.get(e.to);
    const blocked =
      src?.status === 'bloqueado' ||
      src?.status === 'negado' ||
      dst?.status === 'bloqueado' ||
      dst?.status === 'negado';
    const active =
      !blocked &&
      (src?.status === 'concluido' || src?.status === 'executando') &&
      dst?.status !== 'pendente';
    return { ...e, active, blocked };
  });

  const blockedNodes = nodes.filter((n) => n.status === 'bloqueado' || n.status === 'negado');
  const parallelBlockers = blockedNodes.map((n) => `${n.id}: ${n.blockReason ?? n.subtitle}`);
  const activeCount = nodes.filter((n) => n.status === 'executando' || n.status === 'concluido').length;
  const completedCount = nodes.filter((n) => n.status === 'concluido').length;

  const events: FsmEventLogEntry[] = [
    {
      step: 0,
      timeSec: 0,
      nodeId: 'W0',
      lane: 'W0',
      symbol: '↺',
      summary: 't = 0.0s · Estado inicial determinístico pronto para despacho paralelo.',
      kind: 'state',
    },
  ];
  if (timeSec >= 0.3) {
    events.push({
      step: 1,
      timeSec: 0.3,
      nodeId: 'M1..M5',
      lane: 'W0',
      symbol: '▸',
      summary: 'Onda W0 disparada em paralelo (gatekeeper, router, integrador, auditor).',
      kind: 'signal',
    });
  }
  if (envActive) {
    events.push({
      step: 2,
      timeSec: 1.2,
      nodeId: 'ENV',
      lane: 'ENV_W2',
      symbol: envBlocked ? '✕' : envPending ? '◇' : '✓',
      summary: `Envelope A = U \\ N avaliado em "${envelope.normalizedTarget}" → ${envDecision}.`,
      kind: envBlocked ? 'blocker' : 'audit',
    });
  }
  if (timeSec >= 2.6) {
    events.push({
      step: 3,
      timeSec: 2.6,
      nodeId: 'G1',
      lane: 'W1',
      symbol: isResilience ? '⇄' : '●',
      summary: isResilience
        ? `Triagem paralela Gateway: 401=${http401Count}, 403=${http403Count}, 429=${http429Count} (Gemini intacto).`
        : 'Triagem Gateway nominal (pool AQ. = 11, Gemini = 55).',
      kind: 'signal',
    });
  }
  if (timeSec >= m6Start) {
    events.push({
      step: 4,
      timeSec: m6Start,
      nodeId: 'M6',
      lane: 'W1',
      symbol: m6Blocked ? '✕' : '✓',
      summary: m6Blocked
        ? 'Bloqueio explícito em M6: campo undefined impede promoção W1.'
        : 'Gate M6 concluído: matriz de resiliência aprovada.',
      kind: m6Blocked ? 'blocker' : 'state',
    });
  }
  if (timeSec >= w1OverlayStart) {
    events.push({
      step: 5,
      timeSec: w1OverlayStart,
      nodeId: 'W1',
      lane: 'W1',
      symbol: w1Status === 'concluido' ? '✓' : w1BlockedNow ? '✕' : '◌',
      summary:
        w1Status === 'concluido'
          ? 'Overlay :8010 aplicado sob Envelope ALLOW e M6 verde.'
          : w1BlockedNow
            ? 'Overlay :8010 retido pelo guardião causal sem efeito colateral.'
            : 'Overlay :8010 aguardando confirmação PREVIEW.',
      kind: w1BlockedNow ? 'blocker' : 'state',
    });
  }

  return {
    scenarioId,
    timeSec,
    stepIndex,
    nodes,
    edges,
    activeCount,
    completedCount,
    blockedNodeIds: blockedNodes.map((n) => n.id),
    parallelBlockers,
    lockedReason:
      blockedNodes.length > 0
        ? `${blockedNodes.map((n) => n.id).join(' + ')}: ${blockedNodes[0].blockReason ?? blockedNodes[0].subtitle}`
        : null,
    envelope,
    pools: {
      aqPoolReady: m1Blocked ? 9 : 11,
      aqPoolTotal: 11,
      geminiPoolReady: 55,
      retryBudget,
      leaseActive: !m3Blocked && timeSec >= 0.3,
      leaseHeartbeat: Math.floor(timeSec / 1.5) + 1,
      http401Count,
      http403Count,
      http429Count,
    },
    events,
    explorerSyncPayload: {
      busCursor: stepIndex,
      activeWave: w3Status !== 'pendente' ? 'W3' : timeSec >= 2.6 ? 'W1' : 'W0',
      m6Approved: m6Status === 'concluido',
      envelope: envDecision,
      blockedNodes: blockedNodes.map((n) => n.id),
      timestampSec: Number(timeSec.toFixed(2)),
    },
  };
}
