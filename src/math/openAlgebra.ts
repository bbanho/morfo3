/**
 * Safe deterministic open-algebra recursive-descent parser & GeoGebra-style integrator
 * comparing Symplectic Euler-Cromer, Störmer-Verlet, and Explicit Euler in real time.
 * Zero eval() or dynamic Function() execution.
 */

export type AlgebraIntegratorMode = 'euler_cromer' | 'stormer_verlet' | 'explicit_euler';

export interface OpenAlgebraModel {
  title: string;
  /** Hamiltonian H(q, p) expression in variables q, p, k, lambda, barrier */
  hamiltonianExpr: string;
  /** dq/dt expression */
  qDotExpr: string;
  /** dp/dt expression */
  pDotExpr: string;
  /** Canonical surface embedding z(u, v) */
  surfaceExpr: string;
  q0: number;
  p0: number;
  k: number;
  lambda: number;
  barrier: number;
  dt: number;
  totalTimeSec: number;
  hypothesisLabel: string;
}

export interface AlgebraTrajectoryPoint {
  t: number;
  q: number;
  p: number;
  energy: number;
  verletQ: number;
  verletP: number;
  verletEnergy: number;
  eulerQ: number;
  eulerP: number;
  eulerEnergy: number;
}

export interface OpenAlgebraEvaluation {
  ok: boolean;
  parseError: string | null;
  initialEnergy: number;
  eulerCromerDriftPct: number;
  verletDriftPct: number;
  explicitEulerDriftPct: number;
  closedOrbit: boolean;
  trajectory: AlgebraTrajectoryPoint[];
  vectorField: Array<{ q: number; p: number; dq: number; dp: number }>;
}

export const DEFAULT_OPEN_ALGEBRA_MODEL: OpenAlgebraModel = {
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
  totalTimeSec: 18.0,
  hypothesisLabel: 'Hipótese: Euler-Cromer conserva energia limitada com deriva < 1.5% mesmo para k, λ anarmônicos.',
};

interface Token {
  type: 'num' | 'ident' | 'op' | 'lparen' | 'rparen' | 'comma';
  value: string;
}

function tokenizeMath(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const s = expr.trim();
  while (i < s.length) {
    const ch = s[i];
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let numStr = '';
      while (i < s.length && /[0-9.eE]/.test(s[i])) {
        if ((s[i] === 'e' || s[i] === 'E') && i + 1 < s.length && (s[i + 1] === '+' || s[i + 1] === '-')) {
          numStr += s[i] + s[i + 1];
          i += 2;
        } else {
          numStr += s[i];
          i++;
        }
      }
      tokens.push({ type: 'num', value: numStr });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = '';
      while (i < s.length && /[a-zA-Z0-9_]/.test(s[i])) {
        id += s[i];
        i++;
      }
      tokens.push({ type: 'ident', value: id });
      continue;
    }
    if (ch === '(') {
      tokens.push({ type: 'lparen', value: ch });
      i++;
      continue;
    }
    if (ch === ')') {
      tokens.push({ type: 'rparen', value: ch });
      i++;
      continue;
    }
    if (ch === ',') {
      tokens.push({ type: 'comma', value: ch });
      i++;
      continue;
    }
    if ('+-*/^'.includes(ch)) {
      tokens.push({ type: 'op', value: ch });
      i++;
      continue;
    }
    throw new Error(`Símbolo não suportado "${ch}" na expressão.`);
  }
  return tokens;
}

type ExprFn = (vars: Record<string, number>) => number;

export function compileMathExpression(expr: string): { fn: ExprFn | null; error: string | null } {
  try {
    const tokens = tokenizeMath(expr);
    if (tokens.length === 0) {
      return { fn: null, error: 'Expressão vazia.' };
    }
    let pos = 0;
    const peek = () => tokens[pos];
    const consume = () => tokens[pos++];

    const parseExpr = (): ExprFn => parseAddSub();

    const parseAddSub = (): ExprFn => {
      let left = parseMulDiv();
      while (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
        const op = consume()!.value;
        const right = parseMulDiv();
        const prevLeft = left;
        left = op === '+' ? (v) => prevLeft(v) + right(v) : (v) => prevLeft(v) - right(v);
      }
      return left;
    };

    const parseMulDiv = (): ExprFn => {
      let left = parseUnary();
      while (peek()?.type === 'op' && (peek()!.value === '*' || peek()!.value === '/')) {
        const op = consume()!.value;
        const right = parseUnary();
        const prevLeft = left;
        left =
          op === '*'
            ? (v) => prevLeft(v) * right(v)
            : (v) => {
                const denom = right(v);
                return Math.abs(denom) < 1e-9 ? prevLeft(v) / 1e-9 : prevLeft(v) / denom;
              };
      }
      return left;
    };

    const parseUnary = (): ExprFn => {
      if (peek()?.type === 'op' && (peek()!.value === '+' || peek()!.value === '-')) {
        const op = consume()!.value;
        const inner = parseUnary();
        return op === '-' ? (v) => -inner(v) : inner;
      }
      return parsePow();
    };

    const parsePow = (): ExprFn => {
      const base = parsePrimary();
      if (peek()?.type === 'op' && peek()!.value === '^') {
        consume();
        const exp = parseUnary();
        return (v) => {
          const b = base(v);
          const e = exp(v);
          const r = Math.pow(b, e);
          return Number.isFinite(r) ? r : 0;
        };
      }
      return base;
    };

    const parsePrimary = (): ExprFn => {
      const tok = peek();
      if (!tok) throw new Error('Fim inesperado da expressão.');

      if (tok.type === 'num') {
        consume();
        const n = Number(tok.value);
        if (!Number.isFinite(n)) throw new Error(`Número inválido: ${tok.value}`);
        return () => n;
      }

      if (tok.type === 'lparen') {
        consume();
        const inner = parseExpr();
        if (peek()?.type !== 'rparen') throw new Error('Parêntese ")" esperado.');
        consume();
        return inner;
      }

      if (tok.type === 'ident') {
        consume();
        const name = tok.value;
        if (peek()?.type === 'lparen') {
          consume();
          const args: ExprFn[] = [];
          if (peek()?.type !== 'rparen') {
            args.push(parseExpr());
            while (peek()?.type === 'comma') {
              consume();
              args.push(parseExpr());
            }
          }
          if (peek()?.type !== 'rparen') throw new Error(`Parêntese ")" esperado após ${name}(...).`);
          consume();

          const fnMap: Record<string, (...xs: number[]) => number> = {
            sin: Math.sin,
            cos: Math.cos,
            tan: Math.tan,
            tanh: Math.tanh,
            exp: Math.exp,
            log: (x) => Math.log(Math.max(1e-9, Math.abs(x))),
            ln: (x) => Math.log(Math.max(1e-9, Math.abs(x))),
            sqrt: (x) => Math.sqrt(Math.max(0, x)),
            abs: Math.abs,
            min: Math.min,
            max: Math.max,
            pow: Math.pow,
          };
          const impl = fnMap[name];
          if (!impl) throw new Error(`Função desconhecida "${name}".`);
          return (v) => {
            const evalArgs = args.map((a) => a(v));
            const r = impl(...evalArgs);
            return Number.isFinite(r) ? r : 0;
          };
        }

        if (name === 'pi') return () => Math.PI;
        if (name === 'e') return () => Math.E;
        return (v) => v[name] ?? 0;
      }

      throw new Error(`Token inesperado "${tok.value}".`);
    };

    const fn = parseExpr();
    if (pos < tokens.length) {
      throw new Error(`Trecho extra após expressão: "${tokens[pos].value}"`);
    }
    return { fn, error: null };
  } catch (err) {
    return {
      fn: null,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

export function evaluateOpenAlgebraModel(
  model: OpenAlgebraModel,
  maxPoints = 220,
): OpenAlgebraEvaluation {
  const hComp = compileMathExpression(model.hamiltonianExpr);
  const qComp = compileMathExpression(model.qDotExpr);
  const pComp = compileMathExpression(model.pDotExpr);
  const sComp = compileMathExpression(model.surfaceExpr);

  const err = hComp.error || qComp.error || pComp.error || sComp.error;
  if (err || !hComp.fn || !qComp.fn || !pComp.fn) {
    return {
      ok: false,
      parseError: err || 'Erro ao compilar expressão.',
      initialEnergy: 0,
      eulerCromerDriftPct: 0,
      verletDriftPct: 0,
      explicitEulerDriftPct: 0,
      closedOrbit: false,
      trajectory: [],
      vectorField: [],
    };
  }

  const dt = Math.max(0.005, Math.min(0.16, model.dt));
  const totalT = Math.max(2.0, Math.min(80.0, model.totalTimeSec));
  const steps = Math.max(40, Math.min(4000, Math.round(totalT / dt)));
  const stride = Math.max(1, Math.floor(steps / maxPoints));

  const evalVars = (q: number, p: number, t: number) => ({
    q,
    p,
    t,
    k: model.k,
    lambda: model.lambda,
    barrier: model.barrier,
  });

  const clampPhase = (val: number) =>
    Number.isFinite(val) ? Math.max(-8.0, Math.min(8.0, val)) : 8.0;

  let ecQ = model.q0;
  let ecP = model.p0;
  let vQ = model.q0;
  let vP = model.p0;
  let eeQ = model.q0;
  let eeP = model.p0;

  const initialEnergy = hComp.fn(evalVars(model.q0, model.p0, 0));
  const eNorm = Math.max(1e-6, Math.abs(initialEnergy));

  let maxEcDrift = 0;
  let maxVerletDrift = 0;
  let maxEeDrift = 0;

  const trajectory: AlgebraTrajectoryPoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const t = i * dt;
    const ecE = hComp.fn(evalVars(ecQ, ecP, t));
    const vE = hComp.fn(evalVars(vQ, vP, t));
    const eeE = hComp.fn(evalVars(eeQ, eeP, t));

    maxEcDrift = Math.max(maxEcDrift, Math.abs(ecE - initialEnergy) / eNorm);
    maxVerletDrift = Math.max(maxVerletDrift, Math.abs(vE - initialEnergy) / eNorm);
    maxEeDrift = Math.max(maxEeDrift, Math.abs(eeE - initialEnergy) / eNorm);

    if (i % stride === 0 || i === steps) {
      trajectory.push({
        t,
        q: ecQ,
        p: ecP,
        energy: ecE,
        verletQ: vQ,
        verletP: vP,
        verletEnergy: vE,
        eulerQ: eeQ,
        eulerP: eeP,
        eulerEnergy: eeE,
      });
    }

    // 1. Symplectic Euler-Cromer: p_{n+1} = p_n + dt * pDot(q_n, p_n); q_{n+1} = q_n + dt * qDot(q_n, p_{n+1})
    const ecDp = pComp.fn(evalVars(ecQ, ecP, t));
    ecP = clampPhase(ecP + dt * ecDp);
    const ecDq = qComp.fn(evalVars(ecQ, ecP, t));
    ecQ = clampPhase(ecQ + dt * ecDq);

    // 2. Störmer-Verlet
    const vDpHalf = pComp.fn(evalVars(vQ, vP, t));
    const vPHalf = clampPhase(vP + 0.5 * dt * vDpHalf);
    const vDq = qComp.fn(evalVars(vQ, vPHalf, t));
    vQ = clampPhase(vQ + dt * vDq);
    const vDpNext = pComp.fn(evalVars(vQ, vPHalf, t + dt));
    vP = clampPhase(vPHalf + 0.5 * dt * vDpNext);

    // 3. Explicit Euler
    const eeDq = qComp.fn(evalVars(eeQ, eeP, t));
    const eeDp = pComp.fn(evalVars(eeQ, eeP, t));
    eeQ = clampPhase(eeQ + dt * eeDq);
    eeP = clampPhase(eeP + dt * eeDp);
  }

  // Vector field grid on [-1.8, 1.8]^2
  const vectorField: Array<{ q: number; p: number; dq: number; dp: number }> = [];
  for (let iq = -3; iq <= 3; iq++) {
    for (let ip = -3; ip <= 3; ip++) {
      const q = iq * 0.55;
      const p = ip * 0.55;
      vectorField.push({
        q,
        p,
        dq: qComp.fn(evalVars(q, p, 0)),
        dp: pComp.fn(evalVars(q, p, 0)),
      });
    }
  }

  return {
    ok: true,
    parseError: null,
    initialEnergy,
    eulerCromerDriftPct: maxEcDrift * 100,
    verletDriftPct: maxVerletDrift * 100,
    explicitEulerDriftPct: maxEeDrift * 100,
    closedOrbit: maxEcDrift < 0.05 && maxVerletDrift < 0.05,
    trajectory,
    vectorField,
  };
}
