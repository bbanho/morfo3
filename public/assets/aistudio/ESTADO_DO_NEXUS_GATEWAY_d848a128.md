# Estado do nexus-gateway — branches, PRs e edições recentes de código/docs

> **Data do levantamento:** 2026-11-17
> **Escopo:** apenas leitura (`git log --all`, `git for-each-ref`, `gh api`); nenhum merge, push ou checkout.
> **Complementa:** `ESTADO_DOS_REPOSITORIOS_NEXUS.md` (stack engine/MCP).
> **Conclusão:** o `main` do gateway (`87ff829`, 07/11) não contém o trabalho mais recente. Há
> código e documentação de 01–16/11 espalhados em 90 refs locais / 70 refs remotas e 29 PRs abertos.

## 1. Clones e base canônica

| Caminho | Branch / HEAD | Observação |
|---|---|---|
| `/var/home/bruno/_dev/repo/nexus-gateway` | `main` @ `87ff829` (07/11) | clone ativo; compose em `docker-compose.yml` (`container_name: nexus-gateway`, porta `8010`) |
| `/var/home/bruno/_dev/repo/_recuperados-20261113/nexus-gateway` | `feat/official-surface-sse-cache-scope` @ `6771e2c` (07/11) | restaurado do backup de 13/11; **70 refs remotos** — o mais completo para resgate |
| `/var/home/bruno/Workspace/etc/repos/nexus-gateway` | `chore/repair-worktrees-index` @ `13154ea` (**17/11**) | contém o único commit local não publicado |

`main` local == `origin/main` == `87ff829`. Não existe `.hive/` em **nenhuma** branch do gateway.

## 2. Edições recentes de código/documentação FORA do `main`

Varredura de todos os refs com `git log --all --since=2026-10-20`, classificando cada arquivo alterado.
`[main=SIM]` = já integrado; `[main=NAO]` = avanço escondido.

### 2.1 Recuperação de 13/11 (commits de 16/11) — prioridade

| Commit | PR | Tipo | Conteúdo |
|---|---|---|---|
| `e6a3572` | **#44** | código | worktree pendente (`fix-openai-stream-contract`): `routes.py`, `tests/test_openai_inbound.py` |
| `7a25615` | **#39** | código + docs | 16 arquivos: `model_rotation.py`, `upstream_service.py`, `response_format.py`, `transcoder.py`, adapters `google`/`interactions`/`openai`, 7 testes; docs `ADR-009`, `adr/0028` |
| `0bde790` | **#43** | docs + código | **docs esquecidos**: `ADR-046-STATIC-SEMANTIC-OBSERVER.md`, `ONBOARDING-CONTRIBUTOR.md`, `ONBOARDING-PRINCIPAL.md`, `ARTIGO_I_FORMALIZACAO.md`, `QUANTA-STATIC-SEMANTIC-MIGRATION.md`, `spec_laplacian_harness.md`, datasets `docs/research/tcc-adr027-028/` (CSV/JSON/métricas); `.mise.toml` |

Os três são filhos diretos de `87ff829` (1 commit à frente, 0 atrás). Todos os docs acima foram
confirmados como **ausentes do `main`** (`git cat-file -e main:<path>` falha).

### 2.2 Linha `backup/fix-openai-finish-reason-20261104` (04/11) — 11 commits, 14 à frente do main

Tip `da5c74c`. É a origem dos PRs **#19** (`da5c74c`) e **#37** (`3954a9a`) — head apagado no GitHub,
mas SHAs preservados localmente.

| Commit | Tipo | Conteúdo |
|---|---|---|
| `01ad567` | código | `opencode.jsonc` |
| `0f43ba8` | código + docs | `docker-compose.alt.yml` (sandbox `:8011`), `README.md` |
| `96410ab` | código | `scripts/test_mesa.py` |
| `93449f5` | código | `opencode.jsonc` (provider `-mesa` → `:8011`) |
| `dd50354` | código | `routes.py`, `tests/test_model_extraction.py` — preserva tag de modelo e honra provider no streaming |
| `979f8a9` | código | `docker-compose.alt.yml`, `server/app.py` — redireciona provider local por ambiente |
| `d3f8189` | código + docs | `scripts/test_any2any.py`, `README.md` |
| `ef614f5` | código | `domain/matrix.py`, `domain/transcoder.py` — wire/stream/provedor local no arquivo único (a variante real com Ollama é o blob `73d3e12d`, 19.116 B; ver `docs/MATRIX_BRANCHES_E_PRS.md`) |
| `1337771` | código | `tests/test_format_parity.py` — harness diferencial matriz vs adapters |
| `3954a9a` | docs | `ADR-017-SINGLE-FORMAT-FILE-WIRE-STREAM.md` (**ausente do main**) |
| `da5c74c` | código | `stream_codec.py`, `ollama_outbound.py`, `openai_inbound.py`, `routes.py` + 4 testes — `finish_reason` falso em streaming e header `X-Provider` |

### 2.3 Outros blocos fora do main

| Commit | Data | PR / branch | Tipo | Conteúdo |
|---|---|---|---|---|
| `a439910` | 01/11 | **#34** `wip/custom-providers-freeze` | código | `google_upstream.py`, `interactions_outbound.py`, `server/app.py`, `routes.py`, `tests/test_google_upstream.py` (287 linhas) — custom providers + freeze baselines D1/D2/D3/D5/D13 |
| `1eeecfb` | 02/11 | **#32** `refactor/structural-decomposition` | docs | `docs/REFACTOR-STRUCTURAL-PLAN.md` (323 linhas) — **plano único de decomposição estrutural engine+gateway**, ausente do main |
| `f89c436` | 05/11 | rescue `13-gateway-runtime-rotation` | docs | `docs/README.md` + gitlinks `.worktrees/fix-opencode-stream-contract`, `.worktrees/refactor-structural` |
| `13154ea` | **17/11** | `chore/repair-worktrees-index` (só local) | código | `.gitignore` + remoção de 7 gitlinks `.worktrees/*` — commit mais recente de toda a stack, **não existe em nenhum remoto nem nos outros clones** |

Já integrados no `main` (não são avanços): `ca7e965` (01/11, Transcoder ADR-014 Fase 2),
`0593686` (02/11, merge #17 rotation), `921fc75`, `c858bad` (02/11, `AGENTS.md`), `45c1c47`
(05/11), `d48152d`, `b6a6a78`, `b2076c3`, `9ab2711` (02/11), `f65f480` (06/11, duplex buffer),
`e2e84b2` (06/11), `2196c2d`/`6771e2c`/`87ff829` (07/11, official surface + SSE cache scope).

## 3. PRs abertos (29)

- **#44/#39/#43** — recuperação de 13/11 (§2.1). Fast-forward limpo a partir de `87ff829`.
- **#42/#40/#41** — três stashes de 14–15/10 (`recovery/…/stash-nexus-gateway-{0,1,2}`).
- **#38** `fix/openai-finish-reason-streaming-v2` (`b861434`, 04/11) e **#19** (`da5c74c`),
  **#37** (`3954a9a`) — head deletado no GitHub (`head.repo == null`); recuperar via patch do PR.
- **#32** `refactor/structural-decomposition` e **#34** `wip/custom-providers-freeze` (§2.3).
- **#24** `feat/gateway-observability-mcp-ollama` (35 commits à frente do main), **#25/#30/#21**
  linha `dev` (22 commits) — blocos grandes nunca integrados; revisar antes de descartar.
- Demais: PRs de recuperação/worktrees antigos (`wt/t_*`), sem conteúdo novo após 07/11.

## 4. Documentos/planos esquecidos — caminhos exatos

Todos ausentes do `main`, presentes em branches locais/remotas:

```
docs/REFACTOR-STRUCTURAL-PLAN.md                       (1eeecfb, refactor/structural-decomposition)
docs/ADR/ADR-017-SINGLE-FORMAT-FILE-WIRE-STREAM.md     (3954a9a, backup/fix-openai-finish-reason-20261104)
docs/ADR/ADR-046-STATIC-SEMANTIC-OBSERVER.md           (0bde790, recovery/…/nexus-gateway-untracked-docs)
docs/ONBOARDING-CONTRIBUTOR.md                         (0bde790)
docs/ONBOARDING-PRINCIPAL.md                           (0bde790)
docs/ARTIGO_I_FORMALIZACAO.md                          (0bde790)
docs/QUANTA-STATIC-SEMANTIC-MIGRATION.md               (0bde790)
docs/spec_laplacian_harness.md                         (0bde790)
docs/research/tcc-adr027-028/README.md                 (0bde790)
docs/research/tcc-adr027-028/VALIDATION-ADR-027-028.md (0bde790)
docs/research/tcc-adr027-028/exp-001/*                 (0bde790, CSV/JSON de validação ADR-027/028)
```

Não existe `.hive/` no gateway — o plano correspondente é `docs/REFACTOR-STRUCTURAL-PLAN.md`.

## 5. Ordem sugerida de incorporação (gateway)

1. `main` em `87ff829` permanece a base.
2. Aplicar **#44**, **#39**, **#43** (fast-forward limpo; resgata o estado de 13/11).
3. Cherry-pick seletivo da linha `backup/fix-openai-finish-reason-20261104` (§2.2), começando por
   `da5c74c` e `3954a9a` (recuperáveis também via patch dos PRs #19/#37).
4. Resgatar os docs de **#32** (`REFACTOR-STRUCTURAL-PLAN.md`) e **#34** (`a439910`).
5. Decidir sobre `13154ea` (commit local de 17/11) — hoje existe só em
   `~/Workspace/etc/repos/nexus-gateway`.
6. Revisar #24/#25/#30/#21 antes de descartar.

## 6. Como reproduzir

```sh
G=/var/home/bruno/_dev/repo/_recuperados-20261113/nexus-gateway
git -C "$G" for-each-ref --format='%(refname:short) %(objectname:short) %(creatordate:short)' refs/remotes/origin
git -C "$G" log --all --since=2026-10-20 --date=short --format='%ad %h %s' --name-only
git -C "$G" merge-base --is-ancestor <sha> main && echo INTEGRADO || echo FORA_DO_MAIN
gh api 'repos/bbanho/nexus-gateway/pulls?state=open&per_page=100' \
  --jq '.[] | "#\(.number) \(.head.ref) sha=\(.head.sha) repo=\(.head.repo)"'
```
