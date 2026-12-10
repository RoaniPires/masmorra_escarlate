# Arquitetura: ECS

ECS quer dizer *Entity Component System*. São três peças:

| Peça | O que é | Exemplo |
| --- | --- | --- |
| Entidade | um objeto que só junta componentes | o jogador, um inimigo, um tiro |
| Componente | só dado, sem função | `posicao: { x, z }` |
| Sistema | só regra, sem dado guardado | mover tudo o que tem `posicao` e `velocidade` |

Um inimigo não "é" uma classe `Inimigo`: ele é uma entidade que tem `posicao`, `vida` e
`persegueJogador`. Para criar um inimigo que atira, some o componente de atirar.

## Um quadro do jogo

Isto se repete umas 60 vezes por segundo, no `main.ts`:

1. `entrada/` lê o teclado.
2. Cada sistema da `agenda.ts` roda, na ordem da lista, e altera os componentes.
3. `render/` e `hud/` leem o mundo e desenham.

Reiniciar a partida é criar um mundo novo.

## Camadas

| Pasta em `src` | O que mora aqui | Pode importar |
| --- | --- | --- |
| `componentes/` | tipos dos dados | nada |
| `mundo/` | o mundo do Miniplex e o formato do quadro | `componentes`, `miniplex` |
| `calculo/` | contas puras, como distância | `componentes` |
| `entidades/` | funções que montam jogador, inimigo, tiro | `componentes`, `mundo`, `calculo` |
| `sistemas/` | as regras do jogo | `componentes`, `mundo`, `calculo`, `entidades` |
| `entrada/` | teclado | `mundo` |
| `render/` | Three.js | `componentes`, `mundo` (só `MundoLeitura`), `calculo`, `three` |
| `hud/` | vida e pontos em HTML | `componentes`, `mundo` (só `MundoLeitura`) |
| `agenda.ts` | a ordem dos sistemas | tudo |
| `main.ts` | liga as peças e roda o quadro, em até 80 linhas | tudo |

Essa tabela existe em código em `arquitetura/camadas.mjs`, que é o que a trava lê.

## O que a trava recusa

**No lint** (`arquitetura/regras.mjs`), que também aparece no VSCode com a extensão ESLint:

- importar fora da tabela acima, inclusive só o tipo;
- um sistema importar outro: eles conversam pelos componentes;
- classe em qualquer lugar;
- componente com função ou código;
- sistema com estado, com mais de uma exportação ou com nome diferente do arquivo
  (`perseguir-jogador.ts` exporta `sistemaPerseguirJogador`);
- navegador, relógio ou `Math.random` nas camadas do jogo: use `quadro.dt` e `quadro.sortear()`;
- `any`, `@ts-ignore` e `eslint-disable`.

**Nos tipos** (`src/mundo/mundo.ts`):

- pôr ou trocar componente na mão: use `mundo.addComponent` e `mundo.removeComponent`;
- `render/` e `hud/` alterarem o mundo.

**Na estrutura** (`arquitetura/estrutura.mjs`):

- pasta que não é camada ou arquivo solto em `src`;
- sistema sem teste ou fora da agenda.

A trava tem os próprios testes: `arquitetura/trava.test.mjs` e `arquitetura/tipos.ts`.

## O que ela não pega

Fica por conta da atenção de quem escreve:

- multiplicar todo movimento por `quadro.dt`;
- pôr regra de jogo em `render/`, `hud/` ou `entrada/`.
