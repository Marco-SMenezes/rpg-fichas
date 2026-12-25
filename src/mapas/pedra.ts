/**
 * Desenho de pedra do mapa: transforma as casas em caminhos de SVG, um por cor, para o mapa grande continuar leve.
 * O "acaso" das lajes e pedras sai da posição da casa, então não muda quando o mapa é redesenhado.
 */
import { chaoEm, paredes, type Casa, type Mapa, type TipoDeFundo } from './mapa'

/** Lado de uma casa no desenho (unidades do SVG). */
export const U = 30

export const CORES_DA_LAJE = ['#8d8476', '#968d7e', '#857c6e', '#9a9182', '#8a8071']

/** Cor de cada fundo, das três manchas e dos detalhes (um traço repetido: capim, onda, cascalho). */
export const DESENHO_DO_FUNDO: Record<TipoDeFundo, { base: string; manchas: string[]; traco: { cor: string; d: string } | null }> = {
  rocha: { base: '#1a1715', manchas: ['#24201d', '#2b2622', '#151210'], traco: null },
  grama: { base: '#3f5a2a', manchas: ['#496a30', '#375024', '#56773a'], traco: { cor: '#7ea653', d: 'l-2-6m2 6v-7m0 7l3-5' } },
  terra: { base: '#5a4130', manchas: ['#684c38', '#4c3628', '#3d2b1f'], traco: { cor: '#8d7059', d: 'h3' } },
  agua: { base: '#1f4a63', manchas: ['#235470', '#1b4259', '#1f4a63'], traco: { cor: '#8fc4d8', d: 'q4 -4 8 0t8 0' } },
  neve: { base: '#dfe6ea', manchas: ['#eef3f5', '#cfd9df', '#f8fbfc'], traco: { cor: '#aebcc6', d: 'h2' } },
  preto: { base: '#0c0b0b', manchas: [], traco: null },
}
export const CORES_DO_MURO = ['#6b6357', '#776e61', '#62594e']

export interface Pedra {
  rocha: string[]
  detalhes: string
  rejunte: string
  lajes: string[]
  luzes: string
  sombras: string
  cascalho: string
  rachaduras: string
  agua: string
  margens: string
  ondas: string
  grade: string
  sombraDoMuro: string
  muro: string
  blocos: string[]
  brilhoDoMuro: string
}

function sorteio(x: number, y: number, semente = 0) {
  let s = ((x + 1) * 73856093) ^ ((y + 1) * 19349663) ^ ((semente + 1) * 83492791)
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const n = (v: number) => Math.round(v * 10) / 10
const retangulo = (x: number, y: number, w: number, h: number, r: number) =>
  `M${n(x + r)} ${n(y)}h${n(w - 2 * r)}q${r} 0 ${r} ${r}v${n(h - 2 * r)}q0 ${r} ${-r} ${r}h${n(2 * r - w)}q${-r} 0 ${-r} ${-r}v${n(2 * r - h)}q0 ${-r} ${r} ${-r}z`
const elipse = (x: number, y: number, rx: number, ry: number) =>
  `M${n(x - rx)} ${n(y)}a${n(rx)} ${n(ry)} 0 1 0 ${n(2 * rx)} 0a${n(rx)} ${n(ry)} 0 1 0 ${n(-2 * rx)} 0z`

export function desenharPedra(m: Mapa): Pedra {
  const p: Pedra = {
    rocha: ['', '', ''],
    detalhes: '',
    rejunte: '',
    lajes: CORES_DA_LAJE.map(() => ''),
    luzes: '',
    sombras: '',
    cascalho: '',
    rachaduras: '',
    agua: '',
    margens: '',
    ondas: '',
    grade: '',
    sombraDoMuro: '',
    muro: '',
    blocos: CORES_DO_MURO.map(() => ''),
    brilhoDoMuro: '',
  }
  const fundo = DESENHO_DO_FUNDO[m.fundo ?? 'rocha']
  const escolher = (r: () => number, total: number) => Math.floor(r() * total)

  for (let y = 0; y < m.altura; y++)
    for (let x = 0; x < m.largura; x++) {
      const chao = chaoEm(m, { x, y })
      const [X, Y] = [x * U, y * U]
      const r = sorteio(x, y)
      if (chao === ' ') {
        if (fundo.manchas.length) for (let i = 0; i < 3; i++) p.rocha[escolher(r, 3)] += elipse(X + r() * U, Y + r() * U, 2 + r() * 6, 1.5 + r() * 4)
        if (fundo.traco) p.detalhes += `M${n(X + r() * 16 + 3)} ${n(Y + r() * 20 + 7)}${fundo.traco.d}`
        continue
      }
      if (chao === '?') continue
      p.grade += `M${X} ${Y}h${U}v${U}h${-U}z`
      if (chao === 'a') {
        p.agua += `M${X} ${Y}h${U}v${U}h${-U}z`
        const lados: [number, number, string][] = [
          [0, -1, `M${X} ${Y + 1.5}h${U}`],
          [0, 1, `M${X} ${Y + U - 1.5}h${U}`],
          [-1, 0, `M${X + 1.5} ${Y}v${U}`],
          [1, 0, `M${X + U - 1.5} ${Y}v${U}`],
        ]
        for (const [dx, dy, d] of lados) if (chaoEm(m, { x: x + dx, y: y + dy }) !== 'a') p.margens += d
        for (let i = 0; i < 2; i++) p.ondas += `M${n(X + 3 + r() * 9)} ${n(Y + 6 + i * 13 + r() * 6)}q4 -4 8 0t8 0`
        continue
      }
      p.rejunte += `M${X} ${Y}h${U}v${U}h${-U}z`
      const laje = (a: number, b: number, w: number, h: number) => {
        p.lajes[escolher(r, CORES_DA_LAJE.length)] += retangulo(a + 0.8, b + 0.8, w - 1.6, h - 1.6, 2.5)
        p.luzes += `M${n(a + 2.5)} ${n(b + 2)}h${n(w - 5)}`
        p.sombras += `M${n(a + 2.5)} ${n(b + h - 2)}h${n(w - 5)}`
      }
      const corte = escolher(r, 4)
      const c = 11 + r() * 8
      if (corte === 0) laje(X, Y, U, U)
      else if (corte === 1) {
        laje(X, Y, c, U)
        laje(X + c, Y, U - c, U)
      } else if (corte === 2) {
        laje(X, Y, U, c)
        laje(X, Y + c, U, U - c)
      } else {
        laje(X, Y, U, c)
        laje(X, Y + c, c, U - c)
        laje(X + c, Y + c, U - c, U - c)
      }
      for (let i = 0; i < 3; i++) p.cascalho += elipse(X + 1 + r() * 28, Y + 1 + r() * 28, 0.9, 0.9)
      if (r() < 0.14) p.rachaduras += `M${n(X + 4 + r() * 8)} ${n(Y + 4)}l${n(3 + r() * 5)} 7l${n(r() * 3 - 2)} 5l${n(4 + r() * 4)} 6`
    }

  for (const chave of paredes(m)) {
    const [sx, sy, d] = chave.split(',')
    const [cx, cy] = [Number(sx), Number(sy)]
    const [X, Y] = [cx * U, cy * U]
    const deitado = d === 'h'
    p.muro += deitado ? `M${X} ${Y}h${U}` : `M${X} ${Y}v${U}`
    // A sombra cai para o lado do piso.
    const antes: Casa = deitado ? { x: cx, y: cy - 1 } : { x: cx - 1, y: cy }
    for (const [casa, sinal] of [
      [{ x: cx, y: cy }, 1],
      [antes, -1],
    ] as const) {
      const chao = chaoEm(m, casa)
      if (chao !== 'p' && chao !== 'a') continue
      p.sombraDoMuro += deitado ? `M${X} ${Y + 6 * sinal}h${U}` : `M${X + 6 * sinal} ${Y}v${U}`
    }
    const r = sorteio(cx, cy, deitado ? 1 : 2)
    for (let i = 0; i < 2; i++) {
      const bx = deitado ? X + i * 15 + 0.7 : X - 4
      const by = deitado ? Y - 4 : Y + i * 15 + 0.7
      p.blocos[escolher(r, CORES_DO_MURO.length)] += retangulo(bx, by, deitado ? 13.6 : 8, deitado ? 8 : 13.6, 2.5)
      p.brilhoDoMuro += `M${n(bx + 1.5)} ${n(by + 1.5)}h${deitado ? 10 : 5}`
    }
  }
  return p
}
