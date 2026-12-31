# Arquitetura: ECS

ECS quer dizer *Entity Component System*. São três peças:

| Peça | O que é | Exemplo |
| --- | --- | --- |
| Entidade | um objeto que só junta componentes | o jogador, um inimigo, um tiro |
| Componente | só dado, sem função | `position: { x, z }` |
| Sistema | só regra, sem dado guardado | mover tudo o que tem `position` e `velocity` |

Um inimigo não "é" uma classe `Inimigo`: ele é uma entidade que tem `position`, `health` e
`chase`. Para criar um inimigo que atira, some o componente de atirar.

## Um quadro do jogo

Isto se repete umas 60 vezes por segundo, no `main.ts`:

1. `input/` lê o teclado.
2. Cada sistema da `schedule.ts` roda, na ordem da lista, e altera os componentes.
3. `render/` e `hud/` leem o mundo e desenham.

Reiniciar a partida é criar um mundo novo.

## Camadas

| Pasta em `src` | O que mora aqui | Pode importar |
| --- | --- | --- |
| `components/` | tipos dos dados | nada |
| `world/` | o mundo do Miniplex e o formato do quadro | `components`, `miniplex` |
| `formulas/` | contas puras, como distância | `components` |
| `entities/` | funções que montam jogador, inimigo, tiro | `components`, `world`, `formulas` |
| `systems/` | as regras do jogo | `components`, `world`, `formulas`, `entities` |
| `input/` | teclado | `world` |
| `render/` | Three.js | `components`, `world` (só `ReadonlyWorld`), `formulas`, `three` |
| `hud/` | vida e pontos em HTML | `components`, `world` (só `ReadonlyWorld`) |
| `schedule.ts` | a ordem dos sistemas | tudo |
| `main.ts` | liga as peças e roda o quadro, em até 80 linhas | tudo |

Essa tabela existe em código em `architecture/layers.mjs`, que é o que a trava lê.

## O que a trava recusa

**No lint** (`architecture/rules.mjs`), que também aparece no VSCode com a extensão ESLint:

- importar fora da tabela acima, inclusive só o tipo;
- um sistema importar outro: eles conversam pelos componentes;
- classe em qualquer lugar;
- componente com função ou código;
- sistema com estado, com mais de uma exportação ou com nome diferente do arquivo
  (`chase-player.ts` exporta `chasePlayerSystem`);
- navegador, relógio ou `Math.random` nas camadas do jogo: use `frame.dt` e `frame.random()`;
- `any`, `@ts-ignore` e `eslint-disable`.

**Nos tipos** (`src/world/world.ts`):

- pôr ou trocar componente na mão: use `world.addComponent` e `world.removeComponent`;
- `render/` e `hud/` alterarem o mundo.

**Na estrutura** (`architecture/structure.mjs`):

- pasta que não é camada ou arquivo solto em `src`;
- sistema sem teste ou fora da agenda.

A trava tem os próprios testes: `architecture/guard.test.mjs` e `architecture/types.ts`.

## O que ela não pega

Fica por conta da atenção de quem escreve:

- multiplicar todo movimento por `frame.dt`;
- pôr regra de jogo em `render/`, `hud/` ou `input/`.
