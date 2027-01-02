/**
 * O céu dos quadrinhos de Dia e Noite, ponto por ponto. As medidas são em frações do lado, com a origem no meio:
 * o sol é um disco claro com halo e raios suaves; a lua cheia é uma esfera iluminada, com mares e crateras.
 */
type Cor = [number, number, number]

const limitar = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v)
/** Passagem suave de 0 a 1 entre `a` e `b`. */
const suave = (a: number, b: number, v: number) => {
  const t = limitar((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
const mistura = (a: Cor, b: Cor, t: number): Cor => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

const sorte = (x: number, y: number) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
function ruido(x: number, y: number) {
  const [i, j] = [Math.floor(x), Math.floor(y)]
  const [u, v] = [suave(0, 1, x - i), suave(0, 1, y - j)]
  const cima = sorte(i, j) + (sorte(i + 1, j) - sorte(i, j)) * u
  const baixo = sorte(i, j + 1) + (sorte(i + 1, j + 1) - sorte(i, j + 1)) * u
  return cima + (baixo - cima) * v
}
/** Várias oitavas de ruído, de 0 a 1. */
const grao = (x: number, y: number) => (ruido(x, y) * 4 + ruido(x * 2.1, y * 2.1) * 2 + ruido(x * 4.3, y * 4.3)) / 7

function dia(x: number, y: number, ponto: number): Cor {
  const r = Math.hypot(x, y)
  let cor = mistura([62, 124, 190], [180, 216, 238], suave(-0.5, 0.5, y))
  // Halo: um clarão largo e outro junto do disco.
  cor = mistura(cor, [255, 240, 196], 0.75 * Math.exp(-(((r - 0.2) / 0.15) ** 2)) * suave(0.1, 0.2, r) + 0.28 * Math.exp(-r * 3.2))
  // Raios: feixes largos e de força desigual, que somem longe do sol.
  const angulo = Math.atan2(y, x)
  const feixe = Math.max(0, Math.cos(angulo * 10 + 0.4)) ** 3 * (0.65 + 0.35 * Math.cos(angulo * 3 + 1.7))
  cor = mistura(cor, [255, 246, 214], 0.6 * feixe * suave(0.19, 0.27, r) * (1 - suave(0.26, 0.52, r)))
  const disco = 0.205
  const dentro = limitar((disco - r) / ponto + 0.5)
  const borda = (r / disco) ** 3
  return mistura(cor, mistura([255, 254, 242], [255, 206, 92], limitar(borda)), dentro)
}

/** Crateras: centro e raio, em raios da lua. */
const CRATERAS = [
  [-0.12, 0.66, 0.17],
  [0.44, -0.42, 0.13],
  [-0.56, -0.3, 0.11],
  [0.58, 0.3, 0.15],
  [0.06, -0.7, 0.09],
  [-0.62, 0.34, 0.08],
  [0.22, 0.4, 0.07],
] as const
/** Os mares: as manchas escuras e largas. */
const MARES = [
  [-0.3, -0.34, 0.38],
  [0.18, -0.2, 0.3],
  [0.38, 0.06, 0.26],
  [-0.44, 0.08, 0.26],
  [-0.06, 0.14, 0.2],
] as const
const ESTRELAS = [
  [-0.4, -0.36, 1],
  [0.34, -0.42, 0.7],
  [0.43, -0.1, 0.45],
  [-0.43, 0.16, 0.5],
  [0.39, 0.38, 0.85],
  [-0.28, 0.42, 0.4],
  [0.06, -0.45, 0.35],
] as const

function noite(x: number, y: number, ponto: number): Cor {
  const r = Math.hypot(x, y)
  let cor = mistura([9, 13, 30], [34, 47, 78], suave(-0.5, 0.5, y))
  for (const [ex, ey, forca] of ESTRELAS) {
    const d = Math.hypot(x - ex, y - ey)
    cor = mistura(cor, [226, 234, 255], forca * Math.exp(-((d / (0.006 + 0.008 * forca)) ** 2)))
  }
  const disco = 0.34
  cor = mistura(cor, [168, 188, 226], 0.4 * Math.exp(-Math.max(0, r - disco) * 13) * suave(0, disco, r))
  const dentro = limitar((disco - r) / ponto + 0.5)
  if (!dentro) return cor
  const [u, v] = [x / disco, y / disco]
  const z = Math.sqrt(Math.max(0, 1 - u * u - v * v))
  // O terreno: o ruído entorta a beira dos mares e dá a textura miúda.
  const torto = (grao(u * 3.2 + 9, v * 3.2 + 4) - 0.5) * 0.42
  let mar = 0
  for (const [mx, my, raio] of MARES) mar = Math.max(mar, 1 - suave(raio * 0.55, raio * 1.15, Math.hypot(u - mx, v - my) + torto))
  let tom = 0.86 - 0.34 * mar + (grao(u * 7, v * 7) - 0.5) * 0.24 + (grao(u * 19 + 3, v * 19) - 0.5) * 0.12
  // Crateras: fundo um pouco escuro e a borda clara do lado da luz (de cima, à esquerda).
  for (const [cx, cy, raio] of CRATERAS) {
    const [dx, dy] = [u - cx, v - cy]
    const d = Math.hypot(dx, dy) / raio
    if (d > 1.7) continue
    const lado = d ? (dx * 0.65 + dy * 0.76) / (d * raio) : 0
    tom += Math.exp(-(((d - 1) / 0.25) ** 2)) * (0.04 - lado * 0.14) + (1 - suave(0.55, 1, d)) * (lado * 0.1 - 0.04)
  }
  // A cratera nova, embaixo, com os riscos claros que saem dela.
  const [tx, ty] = [u + 0.12, v - 0.66]
  const longe = Math.hypot(tx, ty)
  tom += 0.14 * Math.max(0, Math.cos(Math.atan2(ty, tx) * 9)) ** 6 * suave(0.17, 0.24, longe) * (1 - suave(0.35, 0.9, longe))
  // Lua quase cheia: a luz vem um pouco de cima e da esquerda, e a beirada oposta escurece.
  const luz = limitar(u * -0.38 + v * -0.34 + z * 0.86)
  const claro = limitar(tom) * (0.3 + 0.78 * luz ** 0.6)
  const lua: Cor = [236 * claro + 8, 233 * claro + 9, 224 * claro + 14]
  return mistura(cor, lua, dentro)
}

export function pintarCeu(pontos: Uint8ClampedArray, lado: number, lua: boolean) {
  const pintor = lua ? noite : dia
  const ponto = 1 / lado
  for (let j = 0; j < lado; j++)
    for (let i = 0; i < lado; i++) {
      const [r, g, b] = pintor((i + 0.5) * ponto - 0.5, (j + 0.5) * ponto - 0.5, ponto)
      // Um fio de ruído para o degradê não sair em faixas.
      const solto = sorte(i, j) * 2 - 1
      const k = (j * lado + i) * 4
      pontos[k] = r + solto
      pontos[k + 1] = g + solto
      pontos[k + 2] = b + solto
      pontos[k + 3] = 255
    }
}
