# Clip como hiper-agente sobre gateway + MCP + NEXUS

> **Status:** ideia registrada para o AGORA. Não implementada, não testada, sem promessa de prazo.
> **Proveniência:** ditada pelo operador em 2026-11-23 — "o clip funcionaria usando o
> gateway+mcp+codegraph, ast-grep.. o próprio NEXUS sob um hiper agente, mapeando os
> endereços dos super"; registrada para dar momentum às ideias e aos documentos.
> **Complementa:** `todo/nexus_clipboard.md` (Nexus-Clip Engine),
> `docs/ESTADO_DO_NEXUS_GATEWAY.md` (gateway), ADR-039 (barramento MCP por nomad).
> **Não confundir:** este documento é intenção arquitetural, não projeto aprovado.

## 1. Contexto

O `todo/nexus_clipboard.md` já descreve o **Nexus-Core / Nexus-Clip Engine** como
daemon de captura + motor de deltas + grafo local + binário Cosmopolitan. A tese
ali é de **tubo de contexto**: o clipboard entra, é fatiado, vira nós e alimenta o
KV cache do LLM.

A camada que faltava ser nomeada é a do **agente que decide**. Em vez de um clip
que apenas entrega contexto, pensa-se num clip que *opera*: um hiper-agente que
recebe o payload, consulta NEXUS para saber onde aquilo mora, usa o gateway para
rotear modelo, e devolve não só texto, mas uma ação ancorada em código.

## 2. Tese

> O clip deixa de ser um pipe e passa a ser o **ponto de entrada de um hiper-agente**
> que compõe, sobre o mesmo payload, quatro capacidades já existentes no ecossistema:
> MCP (navegação), codegraph/ast-grep (prova estrutural), gateway (roteamento de modelo)
> e NEXUS (memória e identidade endurecidas).

Nenhuma dessas peças precisa ser reinventada. O trabalho novo é a **composição** e
o **contrato entre elas** — exatamente a fraqueza apontada pelo fecho de sessão
de 2026-11-23: duas propostas de índice convivendo sem ponte declarado.

## 3. Camadas da composição

| Camada | Papel no hiper-agente | Já existe? |
|---|---|---|
| Captura (clip) | evento de clipboard/stream → payload + deltas | protótipo em `todo/nexus_clipboard.md` |
| MCP (`nexus_query` / `nexus_map`) | teleporte semântico e mapa estrutural | sim, via `nexus-mcp` |
| codegraph + ast-grep | âncora AST antes de virar hipótese | sim, ADR-033/ADR-039 |
| gateway | roteamento de modelo, format registry, transporte | sim, `nexus-gateway` |
| NEXUS | grafo T4, memória por nomad, `nomad_key` | sim, ADR-039 |
| Hiper-agente | orquestra as cinco camadas e assina a saída | **não — é a ideia** |

A regra de ouro herdada da ADR-039: navegação em camadas. `nexus_map` delimita o
domínio, `nexus_query` recupera evidência, AST/ast-grep ancora a análise, e só
então uma relação é cristalizada. O hiper-agente não pula essa ordem.

## 4. Mapeando os endereços dos "super"

"Super" é lido aqui como **super-agente / nomad**. O endereço estável não é o
nome em linguagem natural, mas derivado do contrato:

```
nomad_key = SHA-256(canonical(role, spec, invariants))
```

Sobre isso, `nexus_address` projeta labels mutáveis (`kind = agent`, `state`,
`relation`) sobre UUIDs imutáveis. O hiper-agente, ao receber um payload do clip,
deveria conseguir responder três perguntas sem ambiguidade:

1. **Quem sou eu agora?** → `nomad_key` do papel ativo.
2. **Onde mora este conhecimento?** → `entity_uuid` + label via `nexus_address`.
3. **Qual é a trilha até aqui?** → arestas `nexus_link` / `nexus_adjacent`.

É esse endereçamento — e não o texto do prompt — que permite trocar de modelo ou
de sessão sem perder identidade. Assim como o watchdog de RAM usa `MemAvailable`
como métrica honesta, o hiper-agente precisa de `nomad_key` como identidade honesta:
derivada, auditável, não negociável por timestamp de conversa.

## 5. O que é AGORA

O pedido explícito foi **não sair do agora**: dar momentum às ideias e aos
documentos. Então o que vale hoje é pequeno e verificável:

- [x] nomear a tese e seus limites neste documento;
- [x] ligá-la a `todo/nexus_clipboard.md`, ADR-039 e ao estado do gateway;
- [ ] decidir se o hiper-agente é um **track** em `conductor/tracks.md` ou segue
      apenas como ideia em `todo/`;
- [ ] escrever o contrato mínimo entre clip → MCP → gateway → NEXUS
      (um payload de exemplo, com `nomad_key`, `entity_uuid` e `criteria`).

## 6. Não fazer ainda

- Nenhuma integração real com as stacks NEXUS/gateway sem confirmação nova.
- Nenhum merge, push ou alteração nos clones recuperados.
- Nenhum "ingest" maciço: o índice global já existe
  (`indices/autocomplete_global.jsonl`); dois índices competindo foram o erro de 23/11.
- Nenhuma promessa de que o binário Cosmopolitan do Milestone 3 conversa com MCP —
  isso é hipótese, não fato verificado.

## 7. Referências

- `todo/nexus_clipboard.md` — milestones do Nexus-Clip Engine.
- `docs/ESTADO_DO_NEXUS_GATEWAY.md` — branches/PRs do gateway.
- `docs/ESTADO_DOS_REPOSITORIOS_NEXUS.md` — stack engine/MCP.
- ADR-039 — `mcp-nomad-memory-bus-ast-anchored-navigation` (via NEXUS MCP).
- ADR-033 — `ast-layer-and-dependency-integrity` (via NEXUS MCP).
- `docs/RAM_GUARD.md` — o watchdog que motivou a conversa; é o exemplo de ideia
  que virou artefato pequeno e verificável no AGORA.
