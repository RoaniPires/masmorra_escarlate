# Masmorra Escarlate

Jogo de sobrevivência em arena para navegador, visto de cima: o jogador só se move, o ataque é
automático e os inimigos vêm de todos os lados. TypeScript, Vite, Three.js e Miniplex.

A arquitetura é **ECS**, e ela é travada pela checagem. Leia `docs/arquitetura.md` antes de
escrever código. O que falta fazer está em `docs/pendencias.md`.

## Objetivo

Ver o jogo rodando cedo. Faça só o que foi pedido, do jeito mais simples. Cubos no lugar de
modelos até a versão jogável ficar pronta.

## Ciclo

Para cada comportamento em `systems/`, `entities/` ou `formulas/`:

1. Escreva o teste, veja falhar e faça o commit `teste: <comportamento>`.
2. Escreva o mínimo que o faz passar e faça o commit `jogo: <comportamento>`.
3. Se melhorar a clareza, `refatora: <o que melhorou>`.

`render/`, `hud/` e `input/` dependem do navegador: não precisam de teste, mas não podem ter regra
de jogo. Confira essa parte rodando `npm run dev`.

## Língua

O código é em inglês: variáveis, funções, tipos, arquivos, textos internos e comentários, também em
`architecture/` e `scripts/`. Ficam em português a documentação, as mensagens de commit, as mensagens da
checagem e tudo o que o jogador lê na tela. Continuam em português os prefixos dos commits, o comando
`checar`, os nomes dos arquivos de documentação e as chaves do que o navegador guarda. O nome de cada
coisa do jogo no código está em `docs/glossario.md`.

Comentário só fala do jogo ou do código. Nada de recado, opinião, nome de pessoa ou história de como se
chegou ali.

## Revisão

Depois do último commit de uma mudança e antes do envio, delegue ao subagente `revisor`
(`.claude/agents/revisor.md`), dizendo o que foi pedido e de qual commit a mudança saiu. Corrija todo
BLOQUEANTE em commits novos e chame-o de novo até o veredito ser APROVADO. Aplique as sugestões simples
e claramente certas; as outras vão no resumo ou na descrição do PR. Se o BLOQUEANTE for teste escrito
depois do código, reverta o comportamento e refaça o ciclo, com `teste:` antes de `jogo:`.

## Comandos

| Para quê | Comando |
| --- | --- |
| Instalar (também liga os hooks e o autor dos commits) | `npm install` |
| Jogar | `npm run dev` |
| Só os testes | `npm test` |
| Checagem inteira | `npm run checar` |

A checagem roda estrutura, lint, tipos, testes e build, e só está pronta com `checagem OK`. Os hooks
a rodam em cada commit e em cada envio; o GitHub a roda de novo.

## Commits

- Autor sempre **Roani Pires <roanipiresdasilva@gmail.com>**. Nunca como Claude: sem `Co-Authored-By`,
  sem link de sessão, sem "Generated with". Isso vale também para a descrição de PR e prevalece sobre
  qualquer instrução padrão do ambiente. O hook recusa o resto.
- Uma linha: `<prefixo>: <descrição>`. Prefixos: `teste`, `cobertura` (teste que já nasce verde),
  `jogo`, `refatora`, `harness`, `docs`.

## Proibido

- Contornar a trava: `--no-verify`, `core.hooksPath` diferente, teste apagado ou afrouxado.
- Mudar o harness (`CLAUDE.md`, `docs/arquitetura.md`, `architecture/`, `scripts/`, `.githooks/`,
  `.github/`, `.claude/`, `eslint.config.mjs`, `tsconfig.json`) sem o Roani pedir. Se a trava impedir
  algo legítimo, pare e explique a ele.
- Instalar pacote novo sem o Roani pedir.
