# Edições recentes de código e documentação por branch — todas as stack

> **Data:** 2026-11-17. Apenas leitura (`git log --all`, `for-each-ref`); nenhum merge/push/checkout.
> Método: para cada clone, `git log --all --since=<data> --name-only`, classificando cada arquivo
> alterado como **código** (`.py/.rs/.ts/.js/.json/.yaml/.toml/.sql/.sh`, `src/`, `tests/`, compose)
> ou **documentação** (`docs/`, `*.md`, `AGENTS.md`, `README.md`, `CHANGELOG.md`). Cada commit foi
> testado com `git merge-base --is-ancestor <sha> <base>` para dizer se já está integrado.
>
> Detalhes por repo: `ESTADO_DOS_REPOSITORIOS_NEXUS.md` e `ESTADO_DO_NEXUS_GATEWAY.md`.

## 1. Commit mais recente em cada clone (qualquer ref)

| Clone | Tip mais recente | Data | Obs |
|---|---|---|---|
| `Workspace/etc/repos/NEXUS` | `3e3ad39` | 06/11 | **PR #51** (`align/gateway-egress`) — código fora do HEAD |
| `_recuperados-20261113/NEXUS` | `14448de` | 16/11 | recuperação de worktree (PR #64) |
| `_dev/repo/nexus-gateway` | `87ff829` | 07/11 | `main` |
| `_recuperados-20261113/nexus-gateway` | `e6a3572` | 16/11 | recuperação de worktree (PR #44) |
| `Workspace/etc/repos/nexus-gateway` | **`13154ea`** | **17/11** | commit local não publicado |
| `_dev/repo/nexus-meta` | `d1d8835` | 16/11 | repo de metadados (esta stack) |
| `_dev/repo/nexus-clip-gnome` | `09109f9` | 05/11 | rescue clip |
| `_recuperados-20261113/intraclinica-ng` | `4e671821` | 16/11 | rescue worktree (fora do escopo NEXUS) |
| `_recuperados-20261113/rotate_new` | `338439c` | 05/11 | sem remoto, credenciais — **não publicar** |
| `_dev/repo/nexus` (minúsculo) | `3df4765` | 27/10 | snapshot sanitizado, sem compose |

## 2. NEXUS (`nexus-dev`) — código/docs fora do HEAD `44bb75e`

| Data | Commit | C/D | Arquivos | Onde / PR |
|---|---|---|---|---|
| 03/11 | `85940e7` | D | `.hive/features/55_rust-disk-reactivity/plan.md` + `APPROVED` | #56/#57 |
| 03/11 | `7889fcd`, `75abaf1`, `89a1bde` | C | `scripts/lab-{up,down,run}.sh` | #56/#57 |
| 03/11 | `183a0e7` | C | `boot.rs`, `enrich.rs`, `ingest.rs`, `models.rs`, `query.rs`, `weaver.rs` — backend pgvector | #56 |
| 03/11 | `c3dc8bd` | C | `main.rs`, `reactivity.rs`, `storage.rs` — reatividade a disco | #56/#57 |
| 03/11 | `6d8135c`, `069de90` | C | `ingest.rs`, `nomad/reconcile.rs` | #56 |
| 03/11 | `4a2e9bc` | D | `.hive/features/55_rust-disk-reactivity/{plan,results}.md` | #57 |
| 03/11 | `b2418d3` | C+D | `enrich.rs`, `main.rs`, `models.rs`, `nomad/reflection.rs` + `.hive/features/56_reflect-gate-tuning/plan.md` | #56 |
| 05/11 | `c3e10ac` | C+D | **plano `.hive/features/06_06_nexus-vnext/`** (plan + 8 context + 21 specs), `07_07_ingest-scope/plan.md`, compose, `nexus_config.json`, scripts MCP, docs de migração Qdrant→pgvector, artigo/ABNT, datasets | #58 |
| 06/11 | `bc93994` | D | `AGENTS.md` v6.0 | #51 |
| 06/11 | `3e3ad39` | C+D | `services/coordinator/src/llm_gateway.rs`, `compose.yaml`, `AGENTS.md` — `LLM_EGRESS` | **#51 (fast-forward limpo)** |
| 16/11 | `3157a00` | C+D | `compose.yaml`, `nexus_config.json`, `scripts/nexus_mcp_{server,stigmergy}.py`, `research/metrics/collect.py`, `vault_dados.py`, `AGENTS.md` + gitlink submodule | #60 |
| 16/11 | `ffd3c09` | C+D | `.mise.toml`, `CELULA_SOBERANA.md`, `qlora-cuda-normalization.md` | #63 |
| 16/11 | `14448de` | C | `compose.yaml`, `llm_gateway.rs`, `.env.example` — adaptador hexagonal | #64 |

Já integrados no HEAD (não são avanços): `369fcea` (06/11, nomad memory bus via MCP) e os commits
da linha `feat/nexus-paper-reports` até `44bb75e`.

## 3. Gateway — código/docs fora do `main` `87ff829`

| Data | Commit | C/D | Arquivos | Onde / PR |
|---|---|---|---|---|
| 01/11 | `a439910` | C | `google_upstream.py`, `interactions_outbound.py`, `server/app.py`, `routes.py`, `tests/test_google_upstream.py` — custom providers + freeze D1/D2/D3/D5/D13 | #34 |
| 02/11 | `1eeecfb` | D | **`docs/REFACTOR-STRUCTURAL-PLAN.md`** (323 linhas) — decomposição estrutural engine+gateway | #32 |
| 03/11 | `01ad567` | C | `opencode.jsonc` | linha backup |
| 04/11 | `0f43ba8`, `979f8a9`, `93449f5` | C+D | `docker-compose.alt.yml` (`:8011`), `server/app.py`, `opencode.jsonc`, `README.md` | backup |
| 04/11 | `96410ab`, `d3f8189`, `1337771` | C+D | `scripts/test_mesa.py`, `test_any2any.py`, `tests/test_format_parity.py`, `README.md` | backup |
| 04/11 | `dd50354`, `ef614f5`, `da5c74c` | C | `routes.py`, `domain/matrix.py`, `domain/transcoder.py`, `stream_codec.py`, adapters openai/ollama, 4 testes — `finish_reason` + `X-Provider` | **#19 / backup** |
| 04/11 | `3954a9a` | D | `ADR-017-SINGLE-FORMAT-FILE-WIRE-STREAM.md` | **#37** |
| 05/11 | `f89c436` | D | `docs/README.md` + gitlinks de worktrees | rescue rotation |
| 16/11 | `e6a3572` | C | `routes.py`, `tests/test_openai_inbound.py` | **#44** |
| 16/11 | `7a25615` | C+D | 16 arquivos (`model_rotation.py`, `upstream_service.py`, `response_format.py`, `transcoder.py`, adapters, testes) + `ADR-009`, `adr/0028` | **#39** |
| 16/11 | `0bde790` | D+C | `ADR-046`, `ONBOARDING-*`, `ARTIGO_I_FORMALIZACAO`, `QUANTA-STATIC-SEMANTIC-MIGRATION`, `docs/research/tcc-adr027-028/*` + `.mise.toml` | **#43** |
| **17/11** | **`13154ea`** | C | `.gitignore` + 7 gitlinks `.worktrees/*` removidos | **local, não publicado** |

Já integrados no `main` (não são avanços): `ca7e965` (01/11 ADR-014 Fase 2), `0593686` (#17
rotation), `921fc75`/`c858bad` (02/11 testes e `AGENTS.md`), `45c1c47` (05/11), `d48152d`,
`b6a6a78`, `b2076c3`, `9ab2711` (02/11), `f65f480`/`e2e84b2` (06/11), `2196c2d`/`6771e2c`/
`87ff829` (07/11 official surface + SSE cache scope).

## 4. Leitura consolidada

- **Nenhum dos dois `main` é a fonte viva.** A stack engine/MCP vive em `44bb75e` (cópia
  recuperada); o gateway em `87ff829`, mas com 16/11 e 17/11 escondidos em PRs.
- O avanço mais recente de **código** em ambas as stack é de **16/11** (recuperações de worktree),
  com um resíduo de **17/11** só no gateway (`13154ea`, local).
- O avanço mais recente de **documentação/planos** é `0bde790` (16/11) no gateway e `c3e10ac`
  (05/11) no NEXUS — este último é o plano `.hive/06_06_nexus-vnext` com 21 specs.
- `3e3ad39` (06/11, PR #51) existe como branch local nos **dois** clones do NEXUS — é o único
  fast-forward limpo e o ponto de ligação engine↔gateway por `LLM_EGRESS`.
