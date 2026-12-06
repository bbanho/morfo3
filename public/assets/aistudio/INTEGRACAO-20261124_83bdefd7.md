# Integração única — 2026-11-24

> Decisão do operador em 24/11/2026: **uma branch, um PR, um merge**.
> Tronco canônico: `integracao/2026-11-24`.
> Destino final: `main`. Nada de merge duplo de conteúdo idêntico.

## O que foi absorvido

| Origem | PR | Commit de entrada na integração | Conteúdo |
|---|---|---|---|
| `feat/pdt-fundacao-celula-soberana` | #1 | base do tronco (`764ddc7`) | PDT, Célula Soberana, conductor FSM, resgate de branches |
| `emergency/2026-11-23-wip-push` | #2 | `0ff767a` (merge `--no-ff`) | snapshot WIP, ADR-048, auditoria de 23/11, `pytest.ini` |
| `feat/ram-guard-watchdog` | #3 | `9b80987` (merge `--no-ff`) | watchdog de RAM real, alerta modal, tese do clip como hiper-agente |
| decisões I1–I10 | — | `037a76e` + `b61922e` | fecho da auditoria, runner stdlib, hook isolado, rótulos de schema |

## Precedência de ferramentas (desempate I1)

1. **CI / fonte de verdade:** `pytest.ini` → `pytest -q`, Python 3.11 e 3.12.
2. **Local sem pytest:** `python3 scripts/run_tests_stdlib.py` → delega ao pytest se ele existir; senão usa shim mínimo.
3. **Hook de commit:** opt-in por worktree (`git config --worktree core.hooksPath .githooks`). Nunca global — `.git/hooks` é compartilhado com agentes ativos.

## Verificação antes do merge

```
python -m pytest -q                          → 69 passed, 1 skipped
python compiler/sources.py meta/sources.yaml --structure-only
python compiler/validate.py fixtures/valid/minimal-record.xml
```

CI do PR de integração deve mostrar `validate (3.11)` e `validate (3.12)` verdes.

## Depois do merge

Fechar #1, #2 e #3 com a mesma nota:
> Absorvido por `integracao/2026-11-24` → PR de integração. Histórico preservado via merge `--no-ff`; sem merge duplo.

## Pontos ainda em aberto (não bloqueiam o merge)

- I2: `indices/catalogo.tsv` como view derivada do índice global (decidido, não implementado).
- I4: regenerar `indices/autocomplete_global.jsonl` com coluna `evidence` — commit próprio, 46 MB.
- I3: espelhamento da fonte matemática externa (`docs/latex/` já é o espelho versionado).
- Clip/hiper-agente: decidir se vira track em `conductor/tracks.md` ou fica em `todo/` (`docs/CLIP_NEXUS_HIPER_AGENTE.md` §5).
