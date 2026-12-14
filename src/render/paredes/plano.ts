import { Euler, Matrix4, Quaternion, Vector3 } from "three";

/*
 * O desenho das paredes vivas, sorteado com semente fixa: todas da mesma altura, montadas pedra por
 * pedra, quebradas por pilares a intervalos irregulares (alguns tombados). Cada vão entre pilares tem
 * o seu caráter: tochas, correntes com grilhões, um estandarte, um trecho desabado, um ninho de
 * cristais da Tormenta, ou nada.
 */

const TEMAS = ["tochas", "correntes", "estandarte", "desabe", "cristais", "nada", "tochas", "correntes", "cristais"];

export const ALTURA = 2.6;

export type Peca = { m: Matrix4; tom: number };
export type Plano = {
  blocos: Peca[]; tochas: { pos: Vector3; rumo: number; acesa: boolean }[];
  correntes: Matrix4[]; panos: Matrix4[]; cristais: Matrix4[]; tufos: Matrix4[];
};

function sorteio(semente: number) {
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** As quatro paredes: onde cada uma começa e para onde aponta a face de dentro. */
function faces(M: number) {
  return [
    { rumo: 0, ponto: (a: number, d: number) => new Vector3(a, 0, -M + d) },
    { rumo: Math.PI, ponto: (a: number, d: number) => new Vector3(-a, 0, M - d) },
    { rumo: Math.PI / 2, ponto: (a: number, d: number) => new Vector3(-M + d, 0, -a) },
    { rumo: -Math.PI / 2, ponto: (a: number, d: number) => new Vector3(M - d, 0, a) },
  ];
}

/** Monta, com sorteio fixo, tudo o que vai nas paredes. A mesma semente dá sempre a mesma arena. */
export function planejarParedes(M: number, semente = 7): Plano {
  const r = sorteio(semente), plano: Plano = { blocos: [], tochas: [], correntes: [], panos: [], cristais: [], tufos: [] };
  const q = new Quaternion(), e = new Euler(), um = new Vector3(1, 1, 1);
  const por = (pos: Vector3, rumo: number, tam: Vector3, rx = 0, rz = 0) => new Matrix4().compose(pos, q.setFromEuler(e.set(rx, rumo, rz, "YXZ")), tam);

  for (const f of faces(M)) {
    const bloco = (a: number, y: number, d: number, l: number, h: number, p: number, tom = r(), tor = 0.03) =>
      plano.blocos.push({ m: por(f.ponto(a, d).setY(y), f.rumo + (r() - 0.5) * tor, new Vector3(l, h, p), (r() - 0.5) * tor, (r() - 0.5) * tor), tom });
    const entulho = (a: number, largura: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const t = 0.12 + r() * 0.35, ao = a + (r() - 0.5) * largura, d = 0.2 + r() * 1.6 * r();
        plano.blocos.push({ m: por(f.ponto(ao, d).setY(t * 0.4), f.rumo + r() * 6, new Vector3(t * (1.2 + r()), t, t * (1 + r())), (r() - 0.5) * 0.8, (r() - 0.5) * 0.8), tom: r() * 0.6 });
      }
    };

    // Pilares, a intervalos irregulares; um em cada quatro tombou pela metade.
    const pilares: { a: number; quebrado: boolean }[] = [];
    for (let a = -M + 5 + r() * 4; a < M - 4; a += 9 + r() * 6) pilares.push({ a, quebrado: r() < 0.25 });

    // O perfil do alto: onde a parede desabou, ela é mais baixa.
    const desabes: { a: number; meia: number; perde: number }[] = [];
    const vaos: { de: number; ate: number }[] = [];
    let antes = -M - 1;
    for (const p of [...pilares, { a: M + 1, quebrado: false }]) { vaos.push({ de: antes + 0.8, ate: p.a - 0.8 }); antes = p.a; }
    const temas = vaos.map(() => TEMAS[Math.floor(r() * TEMAS.length)] ?? "nada");
    vaos.forEach((v, i) => {
      if (temas[i] === "desabe" && v.ate - v.de > 4) desabes.push({ a: (v.de + v.ate) / 2 + (r() - 0.5) * 2, meia: 1.4 + r() * 1.6, perde: 0.9 + r() * 0.8 });
    });
    const topo = (a: number) => desabes.reduce((h, d) => Math.min(h, ALTURA - d.perde * Math.max(0, 1 - Math.abs(a - d.a) / d.meia) ** 0.7 - (Math.abs(a - d.a) < d.meia ? r() * 0.25 : 0)), ALTURA);
    const noPilar = (a: number) => pilares.some((p) => Math.abs(a - p.a) < 0.75);

    // A parede, fiada por fiada: cada pedra com comprimento, saliência e tom próprios.
    let y = 0;
    while (y < ALTURA - 0.05) {
      const h = Math.min(0.32 + r() * 0.2, ALTURA - y);
      let a = -M - 1.2 + r() * 0.5;
      while (a < M + 1.2) {
        const l = 0.5 + r() * 0.8, meio = a + l / 2;
        const alto = topo(meio);
        const falta = y + h > alto + 0.05 || (y + h >= ALTURA - 0.01 && r() < 0.08);
        if (!falta && !noPilar(meio)) bloco(meio, y + h / 2, -0.3 + (r() - 0.3) * 0.07, l - 0.035, h - 0.035, 0.9);
        a += l;
      }
      y += h;
    }
    for (const d of desabes) entulho(d.a, d.meia * 2, 14 + Math.floor(r() * 10));

    // Tufos de capim ao pé da parede (crescem quando a arena limpa), mais cerrados onde ela desabou.
    for (let a = -M; a < M; a += 0.35 + r() * 0.9) {
      const perto = desabes.some((d) => Math.abs(a - d.a) < d.meia + 1) ? 2 : 1;
      for (let k = 0; k < perto; k++) {
        const t = 0.5 + r() * 0.9;
        plano.tufos.push(por(f.ponto(a + (r() - 0.5) * 0.4, 0.25 + r() * 0.9 * r() * perto), r() * 6, new Vector3(t, t * (0.7 + r() * 0.6), t)));
      }
    }

    // Os pilares: base larga, tambores e capitel. Os quebrados terminam num toco irregular, com o resto no chão.
    for (const p of pilares) {
      const alto = p.quebrado ? 1.3 + r() * 0.9 : ALTURA + 0.6;
      bloco(p.a, 0.2, -0.25, 1.8, 0.4, 1.5, 0.3);
      let yy = 0.4;
      while (yy < alto - 0.05) {
        const h = Math.min(0.55 + r() * 0.25, alto - yy), torto = p.quebrado && yy + h >= alto - 0.01 ? 0.25 : 0.03;
        bloco(p.a, yy + h / 2, -0.3, 1.4, h - 0.04, 1.3, 0.2 + r() * 0.4, torto);
        yy += h;
      }
      if (p.quebrado) entulho(p.a + (r() - 0.5), 2.5, 6 + Math.floor(r() * 5));
      else bloco(p.a, alto + 0.14, -0.3, 1.75, 0.28, 1.55, 0.3);
      // Metade dos pilares inteiros sustenta uma tocha.
      if (!p.quebrado && r() < 0.55) plano.tochas.push({ pos: f.ponto(p.a, 0.4).setY(1.95), rumo: f.rumo, acesa: r() > 0.12 });
    }

    // O que vai em cada vão.
    vaos.forEach((v, i) => {
      const largura = v.ate - v.de, ao = (t: number) => v.de + largura * t;
      if (largura < 1.5) return;
      switch (temas[i]) {
        case "tochas": {
          const n = largura > 7 ? 2 : 1;
          for (let k = 0; k < n; k++) plano.tochas.push({ pos: f.ponto(ao((k + 0.5) / n + (r() - 0.5) * 0.15), 0.05).setY(1.55 + r() * 0.45), rumo: f.rumo, acesa: r() > 0.15 });
          break;
        }
        case "correntes": {
          // Correntes que descem retas de ganchos, cada uma de um comprimento, algumas com grilhão.
          const n = 2 + Math.floor(r() * 3);
          for (let k = 0; k < n; k++) {
            const a = ao(0.15 + 0.7 * r()), comp = 0.5 + r() * 1.4, topoC = 2.2 + r() * 0.25, elos = Math.floor(comp / 0.12);
            for (let j = 0; j < elos; j++) plano.correntes.push(por(f.ponto(a, 0.06).setY(topoC - j * 0.12), f.rumo, um, 0, 0).multiply(new Matrix4().makeRotationY(j % 2 ? Math.PI / 2 : 0)));
            if (r() < 0.6) plano.correntes.push(por(f.ponto(a, 0.08).setY(topoC - elos * 0.12 - 0.08), f.rumo, new Vector3(2.4, 2.4, 2.4), 0, Math.PI / 2));
          }
          // E às vezes um arco preso de um gancho ao outro.
          if (r() < 0.5) {
            const a0 = ao(0.1), a1 = ao(0.9), cai = (a1 - a0) * 0.15, n2 = Math.floor((a1 - a0) / 0.12);
            for (let j = 0; j <= n2; j++) {
              const t = j / n2, yy = 2.35 - cai * 4 * t * (1 - t), inclina = Math.atan(cai * 4 * (1 - 2 * t) / (a1 - a0));
              plano.correntes.push(por(f.ponto(a0 + (a1 - a0) * t, 0.07).setY(yy), f.rumo, um, j % 2 ? Math.PI / 2 : 0, Math.PI / 2 - inclina));
            }
          }
          break;
        }
        case "estandarte": {
          const larg = 0.9 + r() * 0.5, alto = 1.3 + r() * 0.7;
          plano.panos.push(por(f.ponto(ao(0.3 + r() * 0.4), 0.04).setY(2.4), f.rumo, new Vector3(larg, alto, 1), 0, (r() < 0.3 ? 1 : 0) * (r() - 0.5) * 0.6));
          break;
        }
        case "cristais": {
          // O ninho da Tormenta: cristais rubros brotando da base da parede e subindo por ela.
          const centro = ao(0.3 + r() * 0.4), n = 10 + Math.floor(r() * 10);
          for (let k = 0; k < n; k++) {
            const a = centro + (r() - 0.5) * Math.min(largura, 4) * r(), sobe = r() ** 2 * 1.8, d = 0.05 + r() * 0.5 * (1 - sobe / 2);
            const tam = 0.4 + r() * 0.9 * (1 - sobe / 2.5);
            plano.cristais.push(por(f.ponto(a, d).setY(sobe), f.rumo + (r() - 0.5) * 0.8, new Vector3(tam * 0.22, tam, tam * 0.22), 0.3 + r() * 0.8, (r() - 0.5) * 1.1));
          }
          break;
        }
      }
    });
  }
  return plano;
}

/** Onde a luz de cada tocha acesa cai no chão: um pouco para dentro da arena. */
export function luzesDasTochas(plano: Plano): { x: number; z: number }[] {
  const cima = new Vector3(0, 1, 0);
  return plano.tochas.filter((t) => t.acesa).map((t) => {
    const p = t.pos.clone().add(new Vector3(0, 0, 1.4).applyAxisAngle(cima, t.rumo));
    return { x: p.x, z: p.z };
  });
}
