# Estado dos repositórios NEXUS — clones, branches e PRs escondidos

> **Data do levantamento:** 2026-11-17
> **Escopo:** apenas leitura (`gh api`, `git log`, `git diff`); nenhum merge, push ou checkout foi feito.
> **Conclusão:** o `main` do GitHub não é a fonte viva da stack. A cópia recuperada de 13/11 é a
> versão mais avançada do engine/MCP, e parte do trabalho só existe em PRs abertos.

## 1. Clones locais do NEXUS (maiúsculo)

| Caminho | Origem | Branch / HEAD | Estado |
|---|---|---|---|
| `/var/home/bruno/Workspace/etc/repos/NEXUS` | `git@github.com:bbanho/nexus-dev.git` | `feat/nexus-paper-reports` @ `44bb75e` (06/11) | clone original; 16 entradas sujas |
| `/var/home/bruno/_dev/repo/_recuperados-20261113/NEXUS` | `git@github.com:bbanho/nexus-dev.git` | `feat/nexus-paper-reports` @ `44bb75e` (06/11) | restaurado do backup de 13/11; 15 entradas sujas |

Os dois estão no **mesmo commit**. O caminho antigo `/var/home/bruno/repos/NEXUS`, usado nos
binds do compose, não existe mais (foi perdido na reinstalação de 15/11 — ver
`_recuperados-20261113/README.md`).

O `~/repo/nexus` (minúsculo) é **outro repositório**: `bbanho/nexus`, snapshot sanitizado, sem
compose. Não é a fonte da stack.

**Decisão:** usar a cópia recuperada como canônica. Ela está **60 commits à frente / 5 atrás** de
`origin/main` (`3a9172d`, 27/10). O `main` do `nexus-dev` só teve docs e dependabot depois de
27/09 — último commit de código: `e6acd65 feat/compose-unification-and-hooks`.

## 2. PRs abertos que contêm avanços reais

### `bbanho/nexus-dev` — 20 PRs abertos

| PR | Head | Tip | Diferença vs. cópia recuperada | Conteúdo |
|---|---|---|---|---|
| **#53** | `feat/nexus-paper-reports` | 06/11 | é o próprio HEAD local | os 60 commits da stack enxuta: saída do Qdrant, observer, grafana, tuning do Ollama, isolamento de disco |
| **#51** | `align/gateway-egress` | 06/11 | **2 commits à frente, 0 atrás** | `services/coordinator/src/llm_gateway.rs` + `compose.yaml`: roteia chat pelo `nexus-gateway` via `LLM_EGRESS`. É o único caso de fast-forward limpo |
| **#56** | `lab/reflect-gate-tuning` | 03/11 | 10 à frente / 5 atrás | features 55+56: backend de escrita pgvector, reatividade a eventos de disco, `lab-up/down/run`, knobs de reflection gate (`threshold skip`, `queue yield`) |
| **#57** | `lab/rust-disk-reactivity` | 03/11 | 9 à frente / 5 atrás | subconjunto do #56 (feature 55) |
| **#58** | `rescue/feat/nexus-paper-reports_20261105_231443` | 05/11 | 1 à frente / 5 atrás | plano `.hive/features/06_06_nexus-vnext/` (keepalive, batch, concorrência, ingest local) |
| **#60** | `recovery/…/NEXUS-uncommitted` | 16/11 | 1 à frente, 0 atrás | alterações não commitadas de 13/11: `compose.yaml`, `nexus_config.json`, scripts MCP, ponteiro do submodule `services/nexus-gateway` |
| **#61/#62** | `recovery/…/stash-NEXUS-0/1` | 15/10 e 02/09 | divergentes | stashes antigos; #0 tem variante de compose/Dockerfiles, #1 tem reestruturação de migrations e docs |
| **#63** | `recovery/…/NEXUS-untracked-docs` | 16/11 | 1 à frente, 0 atrás | `.mise.toml`, `CELULA_SOBERANA.md`, `qlora-cuda-normalization.md` |
| **#64** | `recovery/…/wt-gateway-hexagonal` | 16/11 | 1 à frente / 6 atrás | pending worktree: `.env.example`, `llm_gateway.rs`, `compose.yaml`, docs |

Atenção: #56/#57/#64 **divergiram antes** do HEAD de 06/11. O `git diff HEAD..branch` mostra
exclusões de arquivos que a cópia recuperada já tem (`GATEWAY_TOPOLOGY.md`, ADR-0039,
monitoring, migrations 013–015). Não devem ser mergeados cegamente — só cherry-pick dos commits
próprios.

PRs antigos **#42, #43, #45** (`docs/adr-0032`, `feat/ingest-l0-ast-tree-sitter`,
`preserve/preexisting-context`) têm o tip já ancorado no HEAD recuperado: o conteúdo entrou, o PR
ficou aberto. Podem ser fechados após conferência. Demais branches remotas com commits fora do
HEAD são linhas históricas divergentes (`stable` 28/126, `feat/hallucination-detection` 61/250,
`feature/distributed-inference-architecture-final` 39/108 etc.), não avanços.

### `bbanho/nexus-gateway` — 29 PRs abertos

`main` local em `87ff829` (07/11) é o mais recente. 23 PRs são da recuperação de 13/11; os demais
são antigos.

Avanços ainda fora do `main`:

- **#44** `recovery/…/wt-gateway-stream-contract` (16/11) — worktree pendente: `transcoder.py`,
  `session_cache.py`, `upstream_service.py`, `google_upstream.py`, compose e ADR-047.
- **#39** `recovery/…/nexus-gateway-uncommitted` (16/11) — 17 arquivos: `model_rotation.py`,
  `upstream_service.py`, `response_format.py`, adapters OpenAI/Interactions, testes.
- **#43** `recovery/…/nexus-gateway-untracked-docs` (16/11) — ADR-046, docs de onboarding,
  artigo de formalização e datasets de validação ADR-027/028.
- **#42, #40, #41** — três stashes de 14–15/10.
- **#37** `recovery/…/feat-antigravity-isolated-pipeline`, **#38** `fix/openai-finish-reason-streaming-v2`,
  **#19** `fix/openai-finish-reason-streaming` — head deletado após a abertura do PR (`head.repo` é
  nulo), mas os SHAs continuam no GitHub (`3954a9a`, `b861434`, `da5c74c`). Recuperar via patch do PR.
- **#32** `refactor/structural-decomposition` (02/11) e **#34** `wip/custom-providers-freeze` (01/11).
- **#24** `feat/gateway-observability-mcp-ollama` (35 commits), **#25/#30/#21** linha `dev`
  (22 commits) — grandes blocos nunca integrados; revisar antes de descartar.

### Outros repos

- `bbanho/nexus` (sanitizado): 1 PR, **#3** `docs/wiki-and-neutral-gateway` (27/10) — só docs.
- `bbanho/nexus-meta`: 1 PR, **#1** `feat/pdt-fundacao-celula-soberana` (17/11) — PDT/Célula Soberana.
- `bbanho/nexus-rotate`: 0 PRs. A pasta local `rotate_new/` não tem remoto e contém credenciais —
  **não publicar**.
- `bbanho/pipepusher` (nexus-canvas): 10 PRs, 8 dependabot + 2 de recuperação (#12/#13).

## 3. Ordem sugerida de incorporação

1. Manter a cópia recuperada como base da stack (`compose.yaml` de 06–13/11).
2. Aplicar **#51** (`align/gateway-egress`) — é fast-forward limpo e liga o gateway ao engine.
3. Cherry-pick seletivo de **#56** (features 55+56) e **#58** (plano vnext), com atenção aos arquivos
   removidos por divergência.
4. Incorporar **#60/#63/#64** (estado sujo de 13/11) e, no gateway, **#44/#39/#43** — são o que
   sobrou do trabalho perdido em 15/11.
5. Recuperar **#19/#37/#38** pelo patch do PR, já que as branches foram apagadas.
6. Fechar #42/#43/#45 do `nexus-dev` após confirmar que o conteúdo já está no HEAD.

## 4. Como reproduzir o levantamento

```sh
B=/var/home/bruno/_dev/repo/_recuperados-20261113/NEXUS
git -C "$B" rev-list --count HEAD..origin/main          # 5
git -C "$B" rev-list --count origin/main..HEAD          # 60
git -C "$B" for-each-ref --sort=-creatordate \
  --format='%(refname:short) %(objectname:short) %(creatordate:short)' refs/remotes/origin
gh api 'repos/bbanho/nexus-dev/pulls?state=open&per_page=100' \
  --jq '.[] | "#\(.number) \(.head.ref) \(.title)"'
gh api 'repos/bbanho/nexus-gateway/pulls?state=open&per_page=100' \
  --jq '.[] | "#\(.number) \(.head.ref) \(.title)"'
```

## 5. Pendência de proveniência

`meta/sources.yaml` ainda aponta para `/var/home/bruno/repos/NEXUS` e
`/var/home/bruno/repos/nexus-gateway` — caminhos que não existem mais após a reinstalação de
15/11. Atualizar para os clones recuperados é o próximo passo de saneamento deste repo.
