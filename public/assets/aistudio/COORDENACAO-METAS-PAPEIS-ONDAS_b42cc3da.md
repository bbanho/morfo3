# Coordenação formal: metas, papéis, ondas, prompts e broadcasting

Data: 2026-11-24. Contexto: repo sempre quente, 48 worktrees inventariadas,
17 com sujeira. `nexus-mcp` esteve em `ECONNREFUSED` no início da sessão e
voltou durante o trabalho (`nexus://health` → `status: ok`, `db` com 4 shards;
`engine` e `ollama` ainda `unreachable`). Lockfiles e worktrees não são
mecanismos de sincronização.

## Princípio

| Camada | Dono da verdade | O que não fazer |
|---|---|---|
| Código/artefato | Git (commit/PR) | deixar valor só em worktree, stash ou commit local |
| Estado de coordenação | SQLite WAL (`scripts/nexus-state-bus.py`) | `flock`, `.lock`, arquivos de estado compartilhados |
| Memória de longo prazo | NEXUS MCP (`nexus_memory`, `nexus_link`) | depender dela sem fallback local |
| Notificação | eventos do barramento + cursor por consumidor | polling de diretório |

**Unir worktrees não resolve sincronização**: apenas remove o isolamento e
move o conflito para o índice do Git. Worktree é escopo de execução; o estado
vive no barramento e é materializado no repo quando vira artefato.

**"Ingerir tudo" com cuidado**: DB é índice derivado + estado de coordenação;
se o DB virar fonte única de código, o repo sofre drift. Cada evento carrega
`artifact_ref` (commit/PR), não conteúdo de código.

## Metas (M)

| ID | Meta | Dono (papel) | Critério de saída | Estado |
|---|---|---|---|---|
| M1 | Encerrar a migração das 11 chaves `AQ.` | gatekeeper | 11 entradas `service=antigravity`, ponte gera 11 linhas, overlay validado | **feito** |
| M2 | Corrigir atribuição prefixo↔modelo no gateway | router | `test_key_pool_separation.py` 18/18; nenhuma `AQ.` no pool Gemini | **feito** |
| M3 | Substituir lockfiles por barramento com lease | integrador | eventos + cursores + lease com heartbeat funcionando sem MCP | **feito (fallback local)** |
| M4 | Reconciliar modelo de quota e emitir métricas | telemetrista | `rate_budget_remaining`, `local_cache_hit`, `prefix_cache_hit` com fonte por projeto | **bloqueado por telemetria** |
| M5 | Fechar higiene de Git dos pools antigos | auditor | `api_keys.txt` fora do índice nos 2 clones; `.gitignore` cobrindo segredos | **estagiado; commit pendente** |
| M6 | Resiliência com chaves inválidas no pool | router (auditor verifica) | matriz abaixo verde com chave inválida deliberada em cada pool | **novo — decorre da decisão do dono** |

M4 não é "implementar três contadores": é primeiro decidir qual modelo de quota
é autoritativo (ver `docs/DECISOES-20261124-II1-II5.md`, II4).

### M6 — matriz de resiliência com chave inválida

A chave inválida é um caso de teste **deliberado**, não um segredo: usa-se
placeholder com prefixo `AQ.` (ex.: `AQ.INVALID-FOR-TEST`) e nenhuma chave real.
Base existente: `tests/test_resilience_integration.py` (fake `KeyManager` já
rastreia `_blacklisted_keys`), `tests/test_key_pool_separation.py` e a taxonomia
429 em `tests/test_upstream_429_taxonomy.py`.

| Cenário | Expectativa |
|---|---|
| `401 API_KEY_INVALID` | blacklist permanente da chave; pool remanescente continua servindo; sem loop infinito |
| `403` de região/modelo | cooldown por chave×modelo, **não** blacklist global da chave |
| `429` | cooldown transiente + `RetryBudget`; nada é permanentemente blacklistado |
| chave inválida no pool `antigravity` | falha isolada: não drena nem consome chave do pool Gemini |
| todas as chaves inválidas | erro classificado e determinístico, com `attempt_count` limitado |
| keyring com valor fora do padrão `AQ.` | `scripts/keyring_keys.sh generate` aborta **antes** de escrever o arquivo |

M6 é gate da W1: sem essa matriz verde, o overlay de keyring não é aplicado ao
container vivo.

Achado estrutural (não corrigido): em `/var/home/bruno/Workspace/etc/repos/nexus-gateway`
os caminhos `.worktrees/*` são **gitlinks** (`160000`) no índice, sem `.git/modules`
e com gitfiles apontando para `/var/home/bruno/repos/nexus-gateway` (inexistente).
`git status` falha com `gitfile não aponta para um repositório válido`.
`git worktree prune` removeu o registro órfão, mas não os gitlinks. Removê-los é
mudança de histórico/estrutura e deve ser decisão explícita — não foi feita.

## Papéis (nomads)

`nomad_key = SHA-256(canonical(role, spec, invariants))`, conforme ADR-0039.
Chaves abaixo são prefixos de 16 hex da canonização em JSON compacto ordenado.

| Papel | `nomad_key` | Especificação | Invariantes |
|---|---|---|---|
| `gatekeeper` | `a5417deb82278067` | keyring e materialização efêmera das chaves | nenhum valor em log/`inspect`; prefixo `AQ.`; tmpfs |
| `router` | `002946de2d2ec475` | separação de pools Gemini/Antigravity | nenhuma `AQ.` no pool Gemini; fallback legado preservado |
| `telemetrista` | `2822505b0bb77e23` | modelo de quota e métricas | três métricas só após reconciliação |
| `integrador` | `a3f6729d6bddaf0e` | sincronização de worktrees e PRs | nada só em worktree/stash; PR ou patch materializado |
| `auditor` | `9edf75f64afaff08` | higiene de segredos e Git | nenhum segredo impresso; `.env` preservado; blob rastreado sinalizado |

Cada nomad declara-se com `declare --name <role> --role <role>` e renova o lease
da meta com `heartbeat` enquanto trabalha. Não existe "dono informal".

## Ondas

| Onda | Conteúdo | Gate de entrada | Gate de saída | Rollback |
|---|---|---|---|---|
| W0 — reparo | M1, M2, M5 | baseline de testes medido | testes verdes + keyring rotulado + Git estagiado | `scripts/keyring_keys.sh purge`; desfazer patch via Git |
| W1 — integração | aplicar overlay ao container | W0 verde e janelas de consumo agendadas | `/admin/metrics` mostra pool `antigravity=11`, Gemini inalterado | remover overlay, `docker compose up -d` com compose base |
| W2 — telemetria | M4 | 1 ciclo de 6h de dados por projeto | métricas com semântica documentada e teste de sample | desligar emissão por flag |
| W3 — malha | ligar NEXUS MCP/Postgres/túnel ao barramento local | MCP responde `nexus://health` | ingestão bidirecional de eventos sem perda de cursor | manter fallback local, desligar ponte MCP |

W1 **não** foi executada: o container vivo continua com o pool legado de 55.
Isso é decisão de janela de consumo, não pendência técnica.

## Prompts gerais

Regras comuns a todo prompt (validar sempre antes de reportar conclusão):

1. Nunca imprimir valor de segredo; nunca `secret-tool search --all`.
2. Nunca apagar `.env`; nunca importar chaves legadas para o keyring.
3. Toda afirmação de conclusão deve vir com comando + saída ou conteúdo de arquivo.
4. Toda mudança em mais de um arquivo passa por teste; se o teste não roda, dizer por quê e mostrar o bloqueio.
5. Estado compartilhado vai no barramento; nada de `.lock`/`flock` para coordenação.
6. Worktree sem PR/patch materializado não conta como entregue.

### Prompt de onda

> Você é o coordenador da onda `<W>`. Leia `docs/COORDENACAO-METAS-PAPEIS-ONDAS.md`.
> Declare-se no barramento, verifique o gate de entrada, executa apenas as metas
> `<M...>`, usa `claim/heartbeat/release` para cada meta, publica `broadcast`
> com `artifact_ref` e resumo redactado ao final. Se o gate falhar, pare e
> publique `kind=blocker` — não avance "por analogia".

### Prompt de nomad

> Você é o nomad `<papel>` (`nomad_key=<...>`). Respeite seus invariantes.
> Antes de agir, `subscribe --consumer <papel>`; depois de agir, `publish` no
> tópico da meta com `{"goal","status","artifact_ref","verify"}`. Nunca escreva
> valores de chaves, tokens ou DSNs no payload. Renove o heartbeat ou libere o
> lease; não deixe posse órfã.

### Prompt de auditoria

> Audite o diff contra os invariantes do seu papel. Procure: segredos impressos,
> `.env` tocado, `search --all`, lockfile novo, teste removido/fraco, worktree
> sem PR, métrica prometida sem código. Reporte `kind=audit` com `findings[]`.
> Não corrija silenciosamente: cada finding vira evento e, se bloqueante, meta nova.

## Broadcasting

Evento canônico (JSON, sem segredos):

```json
{"goal":"M2","status":"done","artifact_ref":"commit:13154ea","verify":"18 passed"}
```

- Tópicos: `broadcast` (todos), `goal:M1..M5`, `wave:W0..W3`, `audit`.
- `kind`: `state`, `signal`, `blocker`, `audit`.
- `subscribe` usa cursor por consumidor: entrega exatamente uma vez por consumidor,
  mesmo com múltiplos workers; não há fila global a ser travada.
- `claim` é atômico via `BEGIN IMMEDIATE`; posse expira por TTL e só é renovada
  com `nonce`. Carlos órfãos são recuperados por expiração, não por `rm .lock`.
- `nexus-mcp` voltou e os 5 eventos de estado (M1..M5) foram publicados com
  `nexus_signal(action="emit")`, lidos de volta com `action="list"`. O cursor
  local continua sendo o checkpoint — nenhuma mensagem é reenviada.
- `cloudflared` está rodando, mas não publica `:7474`; túnel **não** é barramento
  hoje. Não desenhar dependência de túnel sem health check.

Comandos (fallback local, funciona com MCP fora do ar):

```bash
S=/var/home/bruno/_dev/repo/nexus-meta/scripts/nexus-state-bus.py
$S init
$S broadcast --publisher gatekeeper --payload '{"goal":"M1","status":"done"}'
$S subscribe --consumer router --topic broadcast
$S claim --name M3 --owner integrador --ttl 120
$S heartbeat --name M3 --owner integrador --nonce <nonce>
$S nodes
```

## Resposta direta às perguntas

- **Unir worktrees?** Não. Reduziria 48 escopos a um índice conflitante sem
  resolver estado, cursor ou autoria.
- **Ingerir tudo no banco?** Sim, mas só estado/índice derivado, com
  `artifact_ref` para o Git. Código continua versionado.
- **Workers se comunicando via banco/barramento/túnel?** Sim, nessa ordem de
  confiabilidade: SQLite local (disponível agora) → NEXUS MCP (quando voltar) →
  túnel (somente com health check). Nunca o contrário.
