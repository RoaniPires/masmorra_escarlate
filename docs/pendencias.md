# Pendências

As regras do jogo estão em `docs/jogo.md`.

## Primeira versão jogável

1. [x] Página com um cubo na tela (`index.html`, `main.ts`, `render/`)
2. [x] O cubo anda com WASD
3. [x] Inimigos nascem nas bordas e perseguem o jogador
4. [x] Tiro automático no inimigo mais próximo
5. [x] Vida, pontuação e reiniciar ao morrer

## Segunda versão

1. [x] Níveis e melhorias
2. [x] Inimigos variados: um rápido e fraco, outro lento e resistente
3. [x] Impacto: sons, inimigo estourando, tela tremendo
4. [x] Chefe aos 2 minutos
5. [x] Modelos 3D no lugar dos cubos: o Guardião (chefe), o Penitente (comum), o Querubim (corredor), o Sino (bruto), o Arcanista (jogador), a Estrela Arcana (tiro), o Olho Arrancado (bala do chefe) e a Centelha (gema)

## Terceira versão

1. [x] Arena maior: o dobro, 48×48 casas, para começar (vai crescer mais)
2. [x] Inimigos nascem em volta do jogador: perto, logo fora da visão, e longe
3. [x] Depois do chefe: a partida segue sem fim, e o chefe volta 2 minutos depois de cair, mais forte
4. [x] O chefe vem para cima sem parar e, quando encosta no jogador, joga-o para longe, ferido
5. [x] Durante o duelo com o chefe nascem corredores, um a cada 0,6 s
6. [x] Corações: os perdidos ficam ocos no painel, a melhoria aumenta o máximo e, raramente, um monstro deixa um coração
7. [x] O chefe anda sempre no ritmo dele, sem acelerar com a partida (issue #1)
8. [x] O chefe ganha o redemoinho na segunda volta e ataca mais vezes a cada volta
9. [x] O Semeador, primeiro monstro novo depois da queda do chefe (issue #2)
10. [x] A Água-Viva Rubra, segundo monstro novo: veneno por perto e divisão ao morrer (issue #2)
11. [x] O Escaravelho Rubro, terceiro monstro novo: empurra e devolve os tiros com a pá (issue #2)
12. [x] O Lorde do Instante, chefe novo: golpe com eco e Coração da Tormenta (issue #2)
13. [x] O Escaravelho tomba de costas e vira cinza ao morrer
14. [x] Corações: pelo menos 20 s de partida entre um e outro
15. [x] Arena maior de novo: 96×96 casas
16. [x] A Tormenta recua da arena a cada chefe derrotado, com lajes rachadas, limo e poças (issue #3)
17. [x] Restos pelo chão: ossos, crânios, pedras, espadas e escudos quebrados, sujos de sangue até a arena ser limpa (issue #3)
18. [x] Paredes vivas: todas da mesma altura, pedra por pedra, pilares (alguns tombados), trechos desabados, tochas, correntes, estandartes e cristais da Tormenta; a parede da frente se abre onde esconderia o herói (issue #3)
19. [x] Ar da Tormenta: cinzas finas, brasas e névoa rasteira com clareira em volta do herói, que somem com a limpeza (issue #3)
20. [x] Arena limpa no estilo ruína ao ar livre (o estilo masmorra saiu do código) (issue #3)
21. [x] Adaga Mental: card que troca o tiro por adagas que paralisam e saltam para outro inimigo (issue #4)
22. [x] Sinal visual do monstro paralisado pela Adaga Mental: um círculo no chão que se esvazia até ele se soltar (issue #5)
23. [ ] Desafios obrigatórios da masmorra, escolhidos em lápides; o visual está em `docs/visuais/lapides.html` (issue #6)
24. [x] Cartas de melhoria de grimório: moldura dourada única, reaproveitada, e a Adaga Mental com arte própria (adaga fantasma em 3D)
25. [ ] Arte própria para as outras cartas (Dedo leve, Pés ligeiros, Coração extra, Mira dividida, Ímã, Ricochete, Golpe forte), uma por vez; hoje usam o símbolo padrão
26. [x] Pausa: o Esc alterna; trocar de aba, sair do navegador ou perder o foco pausa; tocar na tela retoma
27. [ ] Sinal visual da pausa: hoje o jogo só congela
28. [x] Tiro teleguiado: cada tiro vai num inimigo diferente e faz a curva até ele; a carta Leque virou Mira dividida
29. [x] Pulso Glacial: card que troca o tiro por uma nevasca em volta da arcanista, que esfria até congelar e fere aos poucos (issue #4)
30. [x] Pulso Glacial: cartas Nevasca maior e Frio cortante; outras, a combinar com o Roani
31. [ ] Pulso Glacial: o visual de gelo hoje só pega penitentes, querubins e sinos; faltam os outros monstros e os chefes
32. [ ] Pulso Glacial: arte própria da carta
33. [x] Fim do aspecto de plástico: piso de pedra irregular em relevo, luz por trás com sombras compridas, lanterna na arcanista e reflexo escuro no lugar do estúdio branco
34. [x] Arcanista refeita: rosto e cabelo no estilo anime 3D, corpo mais alto, andar elegante, capa bordada e cabelo que balançam
35. [x] Habilidades revistas: nenhuma carta piora mais a partida, com o Ricochete e o Golpe forte de novidade (issue #4)
36. [x] Chefes na medida do jogador: vida e ritmo dos ataques conforme a arma dele ao chegar, e o Coração da Tormenta sempre dá tempo de destruir
37. [x] Voo da arcanista: com duas cartas de Pés ligeiros ou mais, ela voa sentada de lado no cajado em vez de andar, e pousa ao parar
38. [x] Coroa Arcana para quando há tiros demais, tiro que fica ameaçador com o Golpe forte e Mira dividida saindo em roda (issue #4)
39. [x] Coração da Tormenta depois de todo chefe, com uma horda mais rápida e resistente enquanto ele bate
40. [x] Sons do zero: gravações de fantasia sombria, ambiente de caverna e música que muda com o chefe, com botão próprio (tecla N); os créditos exigidos pela licença estão em public/sounds/creditos.txt
41. [x] Som limpo na multidão: cada família de sons tem um limite de vozes e de ritmo, e o que se repete sai mais baixo
