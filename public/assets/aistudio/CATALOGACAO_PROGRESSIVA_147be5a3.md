# Catalogação progressiva — rigor sem bloquear exploração

> **Status:** proposta
> **Criado:** 2026-11-21
> **Relação:** complementa `docs/DURABILIDADE_E_CATALOGACAO.md` (custódia de bytes)
> e `schema/schema.xsd` + `compiler/` (formato canônico). Não os substitui.

## 1. O problema real

O acervo do NEXUS tem dois modos de falha simétricos:

1. **Registro sem código, sem contrato** — tudo é exploratório, nada é recuperável
   daqui a seis meses, porque não há índice, âmbito nem estado epistémico.
2. **Formalização prematura** — exigir XML, decisão e teste antes de a ideia estar
   compreendida. O custo sobe tanto que a exploração pára.

O rigor de bibliotecário não resolve o primeiro problema impondo o segundo. Resolve-o
com **custódia progressiva**: acolher tudo, descrever ao nível agregado, promover
selectivamente. É a lógica do *More Product, Less Process* (MPLP) aplicada a ideias,
não a caixas.

## 2. Três estados, não três portas

| Estado | Pergunta | Custo | Onde vive | Validação |
|---|---|---|---|---|
| **Vestígio** | O que foi visto ou pensado? | 1 min | nota, sessão, `docs/registros/` | nenhuma |
| **Entrada** | O que afirma, em que âmbito, com que relações? | 5–15 min | `docs/registros/` ou XML | revisão humana |
| **Contrato** | O que fica decidido e como se verifica? | alto, só quando há dependência | `meta/decisions.yaml` + `compiler/` | automática |

A regra central: **não se promove por calendário; promove-se por uso.** Um vestígio
que ninguém consulta pode ficar vestígio para sempre. Isso é sucesso, não dívida.

## 3. Campos mínimos (independentes de domínio)

Um vestígio só precisa de sete campos. Nenhum exige conhecer a matéria:

- `id` — estável, legível (`reg-2026-11-21-dbus-fabric`)
- `data` — quando foi registado
- `origem` — conversa, ficheiro, URL, comando; quem
- `estado` — `vestigio | entrada | contrato`
- `epistemologia` — `quoted | inferred | hypothesis | formalized | experimentally_supported | accepted | inconclusive`
- `frase` — uma frase: o que isto afirma
- `âmbito` — onde se aplica **e onde não**

Opcionais que ajudam a promover: `evidência`, `termos`, `relações`, `próximo`.

Isto é deliberadamente agnóstico. O bibliotecário não precisa de ser especialista no
assunto para garantir custódia, identidade e proveniência; precisa apenas de saber
*quem* responde por cada entrada.

## 4. Regras de não-bloqueio

1. **Exploratório é um estado de primeira classe.** Não é um TODO nem uma dívida.
2. **Nenhum registo é rejeitado; é classificado.** O catálogo não julga valor, regista
   custódia.
3. **O compilador valida contratos, não vestígios.** Um vestígio nunca precisa de
   passar no `compiler/`.
4. **Inconclusivo é resposta válida.** `inconclusive` existe no schema por alguma razão.
5. **Uma ideia pode viver em Markdown até doer.** O XML é destino, não entrada.
6. **Ordem original preservada.** Não reorganizar o acervo por taxonomia antes de ele
   estabilizar; indexar, não arrumar.

## 5. Checklist de promoção

De vestígio para entrada, basta responder “sim” a três perguntas:

- [ ] Consigo dizer numa frase o que isto afirma?
- [ ] Sei onde se aplica e onde não se aplica?
- [ ] Sei que evidência o suporta ou o refuta?

De entrada para contrato, mais uma:

- [ ] Alguém — humano, código ou integração — **depende** disto para decidir?

Só então entram `authority`, `evidence`, `blocks` e a verificação automática. A
autoridade é o que distingue um contrato de uma opinião bem formatada.

## 6. Mapeamento para o que já existe

| Estado | Destino no `nexus-record` | Gate |
|---|---|---|
| Vestígio | `source_content` + `analyst_interpretation` | nenhum |
| Entrada | `terms_and_definitions` + `claims_hypotheses_conjectures` | revisão humana |
| Contrato | `authorized_decisions_tasks` + `meta/decisions.yaml` | `compiler/validate.py` |

`meta/decisions.yaml` continua reservado a decisões **transversais** — as que cruzam
repositórios. Uma decisão local de arquitetura pertence ao ADR do repositório dela.

## 7. Exemplo real (esta conversa)

```yaml
---
id: reg-2026-11-21-dbus-como-fabric
data: 2026-11-21
origem: conversa (OpenCode) + gdbus/dbus-monitor
estado: vestigio
epistemologia: hypothesis
frase: >
  D-Bus não é um barramento elétrico: é comutação de mensagens com registo de
  nomes e política, sem clock nem estado global.
âmbito: >
  IPC de userland. Não descreve o interior do processo do GNOME Shell, onde a
  extensão partilha o heap.
evidência: >
  Introspeção D-Bus (ListExtensions, GetExtensionInfo), ReloadExtension ausente,
  dbus-monitor; documentação do protocolo.
termos: [D-Bus, MCTP, full-duplex, fabric, autoridade-de-nomes]
próximo: >
  Promover a entrada se virar justificação de uma ADR sobre o link do Nexus.
---
```

Como **entrada**, os termos ganhariam definição e âmbito; a hipótese ganharia
falsificador (“se existir um bus com clock global e estado retido, a tese cai”).
Como **contrato**, apenas a parte que alguém usa para decidir — por exemplo, “o link
do Nexus usa duas vias separadas, sem TDM” — com autoridade e verificação.

## 8. Operação

- Um ficheiro por sessão ou por tema em `docs/registros/`, append-only.
- Um índice único `indices/catalogo.tsv` com: `id`, `data`, `estado`, `tema`, `caminho`.
- Revisão mensal: promover o que foi consultado; deixar o resto em paz.
- O fecho de sessão de `DURABILIDADE_E_CATALOGACAO.md` continua a valer para bytes;
  este protocolo cobre o que nunca foi byte de código.

## 9. O que isto não é

- Não é obrigar exploração a passar por XML.
- Não é substituir o inventário de bytes nem o compiler.
- Não é transformar cada pensamento numa decisão.
- Não é uma taxonomia definitiva. É um contrato de custódia mínimo que sobrevive ao autor.
