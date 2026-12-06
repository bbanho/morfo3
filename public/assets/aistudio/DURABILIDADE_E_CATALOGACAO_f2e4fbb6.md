# Durabilidade e catalogação — por que duas semanas "desapareceram"

## 1. Tese

O SSD não apagou duas semanas de trabalho. Ele apagou **a ilusão de que trabalho visível no editor estava preservado**. O material sobreviveu em nove esconderijos que o fluxo normal (`git commit` → `push`) não enxerga; o que faltou foi **biblioteconomia**: um índice que dissesse onde cada pedaço vive, de onde veio e se já foi integrado.

Prova direta: os 100 itens de `resgate/indice.tsv` têm hashes válidos (0 divergentes), mas **não cobrem vários objetos com valor real** que ainda hoje existem nos checkouts. O resgate foi seletivo por tipo de arquivo e por ref, não por "tudo que mudou na janela".

## 2. Taxonomia dos nove esconderijos

| # | Esconderijo | Evidência | Preservado em PR? | No `indice.tsv`? |
|---|---|---|---|---|
| 1 | **Working tree sujo** | gateway: 17 arquivos alterados (`7a25615`, PR #39); NEXUS: 8 (`3157a00`, PR #60) | Sim | Não — só alguns docs derivados |
| 2 | **Untracked com valor** | gateway: 23 docs (`0bde790`, PR #43) + **4 scripts Python**; NEXUS: 2 docs (`ffd3c09`, PR #63) | Parcial | Parcial — os 23 docs sim; os 4 scripts e os 2 docs NEXUS **não** |
| 3 | **Stashes** | gateway 3 (`7d4e1d5f`, `cb175fd`, `94715d6` → PRs #40/#41/#42); NEXUS 2 (`b12b306`, `9ee5f26` → PRs #61/#62) | Sim | Não |
| 4 | **Worktrees / gitlinks** | 7 diretórios em `.worktrees/` no gateway + 1 em NEXUS; só 2 viraram PRs de pendência (#44, #64) | Parcial | Não |
| 5 | **Staged não commitado** | `src/nexus_gateway/domain/matrix.py` + `tests/test_matrix.py` no clone ativo | Sim | Sim (4 blobs) |
| 6 | **Commit local sem remoto** | `13154ea` (17/11) existe só em `~/Workspace/etc/repos/nexus-gateway` | Não | Não |
| 7 | **Branches sem upstream / divergentes** | 85 branches locais no checkout do gateway, 32 em NEXUS; `nexus-dev` #51/#58 provam que branch viva fora do `main` é regra, não exceção | Parcial | Mapa parcial em `docs/MATRIX_BRANCHES_E_PRS.md` |
| 8 | **Submodule sujo** | `services/nexus-gateway` aponta `b861434…-dirty` e `services/nexus-rotate` `-dirty`; `.gitmodules` não mapeia esses caminhos | Não | Não |
| 9 | **Objetos inalcançáveis** | centenas de commits/trees/blobs em `git fsck --no-reflogs --unreachable` nos clones recuperados | Não | Não |

Nota sobre o item 9: nenhum commit inalcançável nos clones recuperados tem data entre 01/11 e 17/11. Ou seja, **objetos órfãos não são a origem das duas semanas** — são risco latente, não o buraco.

## 3. Lacunas concretas do resgate atual

Aqui estão os objetos que o índice de 100 entradas não cobre e que ainda existem nos checkouts em `~/Workspace/etc/repos/`:

1. **Scripts de validação do gateway (4 arquivos, untracked):**
   - `scripts/tcc_adr028_bound_check.py`
   - `scripts/tcc_spectral_analysis.py`
   - `scripts/tcc_validation_adr027_028.py`
   - `scripts/unsloth_semantic_translator_service.py`
   - Não aparecem em `resgate/indice.tsv` e não entraram no commit de preservação `0bde790` (que pegou só `docs/`). São os **callers** dos datasets `tcc-adr027-028/*` que *sim* foram resgatados — o dado sem o código que o produziu.

2. **Dois docs NEXUS untracked:** `docs/20_Arquitetura/CELULA_SOBERANA.md` e `docs/30_Ciencia_e_Topologia/exploratorio/qlora-cuda-normalization.md`. Estão no commit `ffd3c09` (PR #63), mas **fora do índice**. O primeiro é justamente o conceito que originou a branch atual do `nexus-meta`.

3. **`.hive/active-feature` sujo:** o checkout real aponta `06_06_nexus-vnext`; o commit canônico aponta `06_nexus-vnext`. A mudança não entrou em `3157a00` (PR #60) e não está indexada. É uma linha que decide qual plano está ativo — exatamente o tipo de estado que some sem deixar rastro.

4. **Conteúdo dos stashes não indexado:** o stash do NEXUS de 15/10 toca `services/coordinator/src/models.rs`, `query.rs` e `walk.rs` (código Rust real); o stash do gateway de 15/10 toca `docs/adr/0029-unsloth-semantic-translator.md` e dois adapters. Eles sobrevivem como PRs #61/#62 e #40–#42, mas não têm linha no índice nem classifier de categoria.

5. **Dados de runtime deliberadamente fora:** 352 arquivos em `axio_data/qdrant/`, 6 em `axio_data/ollama/`, um `.safetensors` em `docs/10_Fundacao/` e `ddagent-install.log`. Não devem entrar no resgate de código, mas precisam ser **declarados como excluídos** — hoje a exclusão é implícita, o que é indistinguível de esquecimento.

6. **Ponteiros de submodule sujos** (`-dirty`) não são representáveis como diff de conteúdo; precisam de registro explícito de commit + sujeira.

## 4. Por que a auditoria anterior não viu isso

O critério do resgate foi: *refs selecionadas → arquivos de documento/plano/dataset → hash + proveniência*. Isso é bom para reconstruir ideias, mas responde à pergunta errada para o incidente. A pergunta correta é: **"todo byte que mudou na janela, onde está hoje?"**

Consequência prática: o resgate diz "0 ausentes, 0 hashes divergentes" e, mesmo assim, os scripts que executam os datasets validados estão ausentes. As duas afirmações são compatíveis — e é exatamente por isso que um índice precisa de **categoria** e **status de integração**, não só de hash.

## 5. Protocolo de catalogação proposto (não executado)

### 5.1 Regra de ouro

> Nenhuma alteração com valor vive apenas em working tree, stash, worktree ou commit local.
> Ou ela tem branch com remote, ou tem linha no índice com blob/hash e destino materializado.

### 5.2 Fecho de sessão — cinco comandos, sempre

```bash
git status --porcelain=v1                         # sujo + untracked
git stash list --date=short --format='%gd|%ad|%gs'
git worktree list --porcelain
git log --branches --not --remotes --since=<data>
git fsck --no-reflogs --unreachable --no-progress
```

A saída vai para `estado/YYYY-MM-DD.md` no `nexus-meta`, com repo, branch, HEAD e datas. É o "fecho de caixa" do acervo.

### 5.3 Índice único com duas colunas novas

`resgate/indice.tsv` hoje tem: coleção, repo, branch, sha, data, bytes, gitblob, sha256_12, origem, destino. Faltam:

- `categoria`: `doc | code | data | stash | worktree | untracked | local-only | submodule`
- `integrado`: `nao | parcial | sim` + PR/commit de destino

Sem essas duas colunas, "resgatado" significa "copiado", não "rastreável até decisão de integração".

### 5.4 Regras de exclusão explícita

Declarar no índice, com motivo, o que fica fora: `axio_data/`, `unsloth_compiled_cache/`, `certs/`, `rotate_new/`, `.env*`, `ddagent-install.log`, gitlinks `.worktrees/*`. Hoje `certs/private.key` (3272 bytes) existe na linha #37/#19 fora de qualquer controle — isso é risco de credencial, não só de catalogação.

### 5.5 Critério de "existência"

- Branch sem remote **não existe** para fins de recuperação.
- Worktree sem linha no índice **não existe**.
- Stash sem PR ou patch materializado **não existe**.
- Submodule `-dirty` sem ponteiro registrado **não existe**.

## 6. Relação com a recuperação das duas semanas

Este protocolo não substitui o inventário — ele explica por que o inventário foi necessário. A ordem continua a mesma:

1. preservar gateway `87ff829` + instrumentar cache/pool;
2. decidir egress #51 (gateway-first) vs #64 (Ollama-first);
3. recuperar linha 03–04/11 da matriz sem `certs/`;
4. **fechar as lacunas da §3** (scripts, docs NEXUS, `.hive/active-feature`, stashes) com materialização e hash;
5. só então integrar estado sujo de 13/11.

A camada teórica (mecânica clássica, termodinâmica, topologia aplicadas ao enriquecimento) continua parkada até o gateway voltar a funcionar. Ela não é a causa do buraco e não é pré-requisito para fechá-lo.

## 7. Fontes consultadas

- Checkouts reais: `/var/home/bruno/Workspace/etc/repos/NEXUS` (32 branches, 16 dirty, 363 untracked) e `/var/home/bruno/Workspace/etc/repos/nexus-gateway` (85 branches, 30 dirty, 56 untracked).
- Cópias saneadas: `/var/home/bruno/_dev/repo/_recuperados-20261113/NEXUS` e `.../nexus-gateway` (`git fsck`, `git diff`, stashes).
- `resgate/indice.tsv`, `docs/INVENTARIO_COMPARATIVO_2_SEMANAS.md`, `todo/integracao_nexus.md`.
- PRs #39/#40/#41/#42/#43/#44/#60/#61/#62/#63/#64 e heads `7a25615`, `7d4e1d5f`, `cb175fd`, `94715d6`, `3157a00`, `b12b306`, `9ee5f26`, `ffd3c09`, `14448de`.
