/** Lugar no chão da arena. x cresce para a direita; z cresce para baixo na tela. */
export interface Posicao {
  x: number;
  z: number;
}

/** Quantas casas anda por segundo em cada eixo. */
export interface Velocidade {
  x: number;
  z: number;
}

export interface Jogador {
  /** Casas por segundo. */
  rapidez: number;
}

/** Lugar de onde saem inimigos. Os dois tempos são em segundos. */
export interface Ninho {
  /** Quanto falta para o próximo inimigo. */
  falta: number;
  /** Espera entre um inimigo e outro; diminui a cada um. */
  intervalo: number;
  /** Quantas vezes já chamou um inimigo, mesmo que a arena estivesse cheia. Dita a força deles. */
  chamados: number;
}

/** Quem tem arma atira sozinho. Os dois tempos são em segundos. */
export interface Arma {
  /** Quanto falta para poder atirar de novo. */
  falta: number;
  /** Espera entre um tiro e outro. */
  intervalo: number;
  /** Quantos tiros saem de uma vez, em leque. */
  tiros: number;
  /** Atira adagas mentais em vez de estrelas. */
  adaga?: boolean;
  /** Quantas vezes cada tiro ricocheteia para outro inimigo, com o Ricochete. */
  saltos?: number;
  /** Quantas vezes o dano normal o ataque tira, com o Golpe forte. */
  dano?: number;
  /** Não atira: a nevasca do Pulso Glacial ataca. A espera conta o tique do dano dela. */
  pulso?: boolean;
  /** Raio da nevasca, em casas, quando cresceu com a Nevasca maior. */
  raioDoPulso?: number;
  /** Segundos até congelar, quando encurtou com o Frio cortante. */
  ateCongelar?: number;
}

export interface Vida {
  /** Quantos golpes ainda aguenta. */
  resta: number;
  /** Segundos em que nenhum golpe fere. */
  protecao: number;
  /** Só no jogador: quantos corações cabem. */
  maximo?: number;
}

export interface Placar {
  /** Quantos inimigos já morreram nesta partida. */
  mortos: number;
}

/** Quem coleta puxa as gemas que estão por perto. */
export interface Coleta {
  /** Distância, em casas, em que a gema começa a vir. */
  alcance: number;
}

export interface Experiencia {
  nivel: number;
  /** Gemas juntadas desde o último nível. */
  pontos: number;
  /** Quantas gemas faltam juntar, no total, para o próximo nível. */
  meta: number;
}

export type Melhoria = "cadencia" | "rapidez" | "vida" | "tiros" | "ima" | "adaga" | "pulso" | "area" | "frio" | "salto" | "forca";

/** Quem tem isto subiu de nível e ainda não escolheu. Enquanto existir, o jogo fica parado. */
export interface Escolha {
  opcoes: Melhoria[];
}

export interface Chefe {
  /** Quantos tiros ele aguentava ao chegar. */
  total: number;
}

/** Quem cospe solta uma roda de balas de tempos em tempos. Os dois tempos são em segundos. */
export type Ataque = "roda" | "redemoinho";

export interface Cuspe {
  falta: number;
  intervalo: number;
  /** Os ataques que o chefe usa, em revezamento. Sem lista, só a roda. */
  ataques?: readonly Ataque[];
  /** Quantos ataques já fez: diz qual vem agora. */
  vez?: number;
}

/** Um ataque em andamento, que solta balas aos poucos. */
export interface Rajada {
  /** Quantas levas faltam. */
  resta: number;
  /** Segundos até a próxima leva. */
  falta: number;
  /** Para onde aponta o primeiro braço agora. */
  angulo: number;
}

/** A bala do redemoinho: se afasta do centro e gira em volta dele. */
export interface Espiral {
  x: number;
  z: number;
  /** Casas por segundo para fora. */
  afasta: number;
  /** Casas por segundo de lado, girando. */
  gira: number;
}

export interface Relogio {
  /** Segundos de partida, sem contar as pausas. */
  segundos: number;
  /** Quantos chefes já foram chamados e quantos caíram. */
  chefes: number;
  derrotados: number;
  /** Em que segundo vem o próximo chefe. Infinito enquanto o atual não cair. */
  proximoChefe: number;
  /** Em que segundo caiu o último coração, se já caiu algum. */
  ultimoCoracao?: number;
}

/** Algo que acabou de acontecer, para o render e o som reagirem. Dura um quadro só. */
export interface Evento {
  tipo: "tiro" | "acerto" | "morte" | "dor" | "gema" | "nivel" | "fim" | "chefe" | "cuspe" | "vitoria" | "repulsa" | "cura" | "semear" | "respingo" | "mitose" | "reflexo" | "corte" | "renascer";
  /** Com que cara era quem morreu. */
  quem?: Componentes["aparencia"] | undefined;
}

/** Catálogo de tudo o que uma entidade pode ter. Componente novo entra aqui. */
export interface Componentes {
  posicao: Posicao;
  velocidade: Velocidade;
  /** Marca quem é controlado pelo teclado ou pelo toque. */
  jogador: Jogador;
  /** Marca quem corre atrás do jogador. O número é a rapidez, em casas por segundo. */
  persegue: number;
  /** Do centro do inimigo até a borda, em casas. */
  raio: number;
  /** Quantas gemas o inimigo deixa ao morrer. */
  recompensa: number;
  ninho: Ninho;
  arma: Arma;
  vida: Vida;
  placar: Placar;
  /** Marca a experiência que o inimigo deixa no chão. */
  gema: true;
  /** A gema que o Ímã puxou: vem para o jogador de qualquer distância. */
  puxada: true;
  /** Coração caído de um monstro: devolve 1 de vida. */
  coracao: true;
  coleta: Coleta;
  experiencia: Experiencia;
  escolha: Escolha;
  evento: Evento;
  chefe: Chefe;
  cuspe: Cuspe;
  /** Quem não vem direto: gira em volta do jogador, a esta distância em casas. */
  orbita: { distancia: number };
  /** Quem cospe bolotas que caem em arco: segundos até a próxima e entre uma e outra. */
  semeia: { falta: number; intervalo: number };
  /** Uma bolota no ar, a caminho do chão: de onde saiu, quanto falta e quanto dura o voo. A posição é onde vai cair. */
  bolota: { x: number; z: number; falta: number; total: number };
  /** Uma poça de matéria vermelha no chão: fere quem pisa, enquanto durar. */
  poca: { raio: number; resta: number };
  /** A água-viva: de que tamanho é (0, a maior) e quanto a maior aguentava, para dividir entre as filhas. */
  aguaViva: { tamanho: number; forca: number };
  /** A água-viva que morreu e está se dividindo: segundos até virar duas. */
  mitose: { resta: number };
  /** No jogador: segundos seguidos perto de uma água-viva, segundos longe de todas e o aviso no coração (0 nada, 1 pisca, 2 pela metade). */
  veneno: { tempo: number; fora: number; estagio: number };
  /** O escaravelho: para onde está virado (ângulo no chão; a frente é seno e cosseno dele). */
  escaravelho: { rumo: number };
  /** A pá do escaravelho: quantos tiros ainda devolve, e quantos aguentava. */
  pa: { resta: number; total: number };
  /** O tiro que bateu na pá e voltou: não acerta mais escaravelho nenhum. */
  refletido: true;
  /** O Lorde do Instante: em que volta dos chefes ele veio. */
  lorde: { volta: number };
  /** Quem golpeia de tempos em tempos: segundos até o próximo golpe e entre um e outro. */
  golpe: { falta: number; intervalo: number };
  /** Um corte das foices descendo: para onde aponta, segundos até acertar e se é o eco. A posição é de onde sai. */
  corte: { angulo: number; falta: number; eco: boolean };
  /** O Coração da Tormenta: segundos até o Lorde voltar, a vida cheia do Lorde e a volta dele. */
  coracaoTormenta: { resta: number; total: number; volta: number };
  /** Corpo sólido: não deixa o jogador passar por dentro. */
  solido: true;
  rajada: Rajada;
  espiral: Espiral;
  /** Segundos que faltam para o chefe terminar de chegar. Enquanto existir, o jogo fica parado. */
  chegando: { falta: number };
  /** Marca o que fere o jogador ao encostar e some. */
  bala: true;
  relogio: Relogio;
  /** No relógio: a partida está pausada pelo jogador. Enquanto existir, o jogo fica parado. */
  pausado: true;
  /** Impulso, em casas por segundo, que joga o jogador para trás; some aos poucos. */
  empurrao: { x: number; z: number };
  /** Marca o que fere um inimigo ao encostar. */
  tiro: true;
  /** O tiro teleguiado: o inimigo que ele persegue e há quantos segundos voa. */
  guiado: { alvo: Partial<Componentes>; idade: number };
  /** O tiro é uma Adaga Mental: paralisa quem aguenta. */
  adaga: true;
  /** Quanto de vida o tiro tira, quando não é 1. */
  dano: number;
  /** O tiro que ricocheteia: quantos saltos faltam e quem ele já feriu, para não voltar neles. */
  salto: { resta: number; feridos: Partial<Componentes>[] };
  /** Paralisado pela Adaga Mental ou congelado pelo Pulso Glacial: não anda nem ataca. Segundos que faltam. */
  paralisado: { resta: number };
  /** Quanto a nevasca do Pulso Glacial esfriou o monstro: de 0 (normal) a 1 (congelado). */
  frio: { nivel: number };
  /** Com que cara o render desenha a entidade. */
  aparencia: "heroi" | "comum" | "corredor" | "bruto" | "tiro" | "adaga" | "gema" | "chefe" | "bala" | "coracao" | "semeador" | "viva" | "escaravelho" | "lorde" | "coracaoTormenta";
}
