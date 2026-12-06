# Envelope de Reversibilidade

> **Status:** proposta registrada; classificador puro implementado em
> `scripts/nexus_envelope.py` com 19 testes em `tests/test_nexus_envelope.py`.
> **Integração no host:** não executada. Nenhum mount, prune, remoção, escrita
> em `/var/home` ou alteração em volume foi feita.
> **Origem:** carta do operador, 2026-11-25. O texto pessoal da carta não é
> reproduzido aqui; o que segue são apenas as restrições derivadas dela.

## 1. Definição inversa

Não definimos o envelope pelo que ele permite. Definimos pelo que ele **nega**
e tomamos o complemento.

Seja `U` o universo das operações consideradas e `N` o conjunto das operações
recusadas. O conjunto admitido é `A = U \ N`. A operação entra em `A` apenas
depois de passar pelos gates de preview e confirmação (§4). A única relação
afirmada é **complementaridade de conjuntos**; nenhuma outra relação entre
estruturas é afirmada aqui.

`N` é implementado por `negacoes_irreversiveis()`; os gates por
`gates_de_preview()`. `avaliar()` aplica um e depois o outro e devolve
`ALLOW`, `PREVIEW` ou `DENY`. `PREVIEW` não autoriza efeito algum.

Isto é uma **analogia** com o guardião descrito em `MCP-NEXUS-FORENSICS.md`:
os dois exigem preview, confirmação exata e recusa de alvos de dados. A
analogia quebra em um ponto importante — o guardião executa comandos via
`nexusfs_*`; este módulo não executa comando, não resolve symlink e não lê o
filesystem. Ele decide, apenas.

## 2. Domínios, tempo e risco

Três domínios, com exigências diferentes. A separação não é estética: ela
determina o que precisa existir antes de uma mutação ser admitida.

| Domínio | Pode ser reconstruído? | Reversão mínima | Horizonte mínimo |
|---|---|---|---|
| Ferramentas | sim, pelo reinstall/build | nenhuma | minutos |
| Trabalho | sim, por snapshot local | local | dias |
| Pessoal | não, se não houver cópia fora da máquina | externa | semanas |

Reversão é escalonada (`nenhuma` < `local` < `externa`) e horizonte também
(`minutos` < `dias` < `semanas`). Uma cópia local não satisfaz o domínio
pessoal: ela está no mesmo domínio de falha do original.

Risco é uma dimensão separada do domínio. `irreversivel` sem trilha de
reversão entra em `N`, qualquer que seja o domínio.

**Analogia com o uso distroless:** ferramentas descartáveis reduzem o que
precisa de reversão. A analogia quebra quando o "descartável" contém estado
de trabalho ou memória pessoal — aí o domínio muda e a exigência sobe.

## 3. O que entra em `N`

- `--force` ou qualquer atalho de força;
- alvo sob `/var/home`, `/home`, `/boot`, `/var/lib/containers`,
  `/var/lib/docker`, a raiz `/`, ou identificador `volume:*`;
- `prune`, `delete`, `nuke`, `rm` sem escopo explícito (incidente relatado
  pelo operador: botão de prune na GUI removeu tudo);
- risco `irreversivel` sem trilha de reversão;
- valor desconhecido em domínio, horizonte, reversão ou risco (falha fechada).

A normalização de caminho é textual (`posixpath.normpath`), suficiente para
`..`, insuficiente para symlinks. Isto é limite declarado, não garantia.

## 4. Gates de preview

Mesmo depois de fora de `N`, uma mutação exige:

1. preview gerado e inspecionado;
2. string de confirmação exata `CONFIRMO <kind> <target>`.

Leituras e operações de inventário não passam pelos gates: `read`, `status`,
`inventory`, `manifest`, `preview`. É por isso que consultar um arquivo em
`/var/home` é admitido, mas modificá-lo não é.

## 5. Estado atual e limites

**Implementado:** o classificador, seus testes e a exposição somente-leitura
como `nexusfs_envelope_eval` (plugin) e `nexus_envelope_eval` (MCP). O
adaptador `.opencode/plugins/nexus-forensics/lib/envelope.mjs` passa o JSON
como argumento único a `python3 -B`: sem shell interpolado e sem gravação de
`__pycache__`. A tool não executa a operação avaliada. Uso:

```sh
python3 scripts/nexus_envelope.py '{"kind":"prune","target":"/tmp/cache"}'
python3 scripts/run_tests_stdlib.py test_nexus_envelope
```

**Não implementado:** ligação com a GUI, com serviço systemd, com o gateway ou
com hook de git. O classificador não lê estado real de disco, não valida token
de preview expirável e não sabe se uma cópia externa existe de fato — essas
verificações pertencem a quem executar a operação.

**Não decidido:** integrar o NEXUS ao centro do sistema. O lembrete em
`todo/integracao_nexus.md` continua valendo: *"ainda não, mas me lembre
depois"*. Centralizar o NEXUS antes de evidência de eficácia e segurança
seria inverter a ordem que a própria carta pede.

## 6. Critérios de falsificação

- `read` em `/var/home/bruno/carta.md` → `ALLOW`, sem razões.
- Mutação com preview e confirmação exatos → `ALLOW`.
- Sem preview, ou com confirmação divergente (inclusive caixa diferente) →
  `PREVIEW`, nunca `ALLOW`.
- `force=true` com preview e confirmação válidos → `DENY`.
- `/var/home/bruno/_dev/../_dev/repo` → `DENY`, apesar do `..`.
- `prune` com `escopo_explicito=false` → `DENY`.
- Trabalho sem reversão local → `PREVIEW`; trabalho com reversão local →
  `ALLOW`.
- Pessoal com reversão local → `PREVIEW` com exigência de cópia externa;
  pessoal com reversão externa e horizonte `semanas` → `ALLOW`.
- Valor de enum desconhecido → `DENY`.

## 7. Memória útil e capital intelectual

A carta é tratada como memória protegida e útil, não como credencial. Não foi
fornecido nenhum segredo entre parênteses; nenhum segredo foi inventado,
gravado em texto claro, enviado a KV central ou transmitido a broadcast. Se
houver um valor real a guardar em chaveiro, ele precisa ser fornecido de forma
explícita e destinado a um cofre apropriado — não a este repositório.

O conjunto de decisões, limites e critérios acima é registrado como ativo de
engenharia: verificável por teste, datado e com proveniência declarada.
Hipótese continua hipótese até virar decisão com autoridade, conforme
`charter.md`. Nenhuma afirmação sobre pessoas é convertida em regra de
sistema; limites interpessoais ficam fora do código.
