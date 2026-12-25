/**
 * Desenho de pedra do mapa: transforma as casas em caminhos de SVG, um por cor, para o mapa grande continuar leve.
 * O "acaso" das lajes e pedras sai da posição da casa, então não muda quando o mapa é redesenhado.
 */
import { andavel, chaoEm, materialEm, paredes, type Casa, type Mapa, type Material, type TipoDeFundo, type TipoDeParede } from './mapa'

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

/** Um caminho de SVG com o seu jeito; `z` é a ordem (0 base, 1 corpo, 2 detalhe). */
export interface Camada {
  z: number
  d: string
  cor?: string
  traco?: string
  grossura?: number
  opacidade?: number
}

export interface Pedra {
  rocha: string[]
  detalhes: string
  /** Chão e líquidos, na ordem de desenhar. */
  chao: Camada[]
  margens: string
  grade: string
  sombraDoMuro: string
  muro: string
  blocos: Camada[]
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

/** Junta num caminho só tudo o que tem o mesmo jeito, para o mapa grande continuar leve. */
function pincel() {
  const camadas = new Map<string, Camada>()
  return {
    pintar(d: string, jeito: Omit<Camada, 'd'>) {
      const chave = `${jeito.z}|${jeito.cor}|${jeito.traco}|${jeito.grossura}|${jeito.opacidade}`
      const c = camadas.get(chave)
      if (c) c.d += d
      else camadas.set(chave, { ...jeito, d })
    },
    camadas: () => [...camadas.values()].sort((a, b) => a.z - b.z),
  }
}
type Pintar = ReturnType<typeof pincel>['pintar']
type Acaso = () => number

const um = <T>(r: Acaso, lista: readonly T[]) => lista[Math.floor(r() * lista.length)]!
const quadrado = (x: number, y: number) => `M${x} ${y}h${U}v${U}h${-U}z`
/** Manchas que não passam da casa. */
function manchas(pintar: Pintar, r: Acaso, X: number, Y: number, quantas: number, cores: string[], raio: number, extra: number) {
  for (let i = 0; i < quantas; i++) {
    const rx = raio + r() * extra
    const ry = rx * (0.6 + r() * 0.3)
    pintar(elipse(X + rx + r() * (U - 2 * rx), Y + ry + r() * (U - 2 * ry), rx, ry), { z: 1, cor: um(r, cores) })
  }
}
function ondas(pintar: Pintar, r: Acaso, X: number, Y: number, cor: string) {
  for (let i = 0; i < 2; i++) pintar(`M${n(X + 3 + r() * 9)} ${n(Y + 6 + i * 13 + r() * 6)}q4 -4 8 0t8 0`, { z: 2, traco: cor, opacidade: 0.55 })
}
function bolhas(pintar: Pintar, r: Acaso, X: number, Y: number, cor: string) {
  if (r() < 0.45) return
  const a = 2 + r() * 3
  const [x, y] = [X + a + r() * (U - 2 * a), Y + a + r() * (U - 2 * a)]
  pintar(elipse(x, y, a, a), { z: 3, cor })
  pintar(elipse(x - a / 3, y - a / 3, a / 4, a / 4), { z: 4, cor: '#ffffff', opacidade: 0.6 })
}

/** O desenho de uma casa de cada material. */
const MATERIAIS: Record<Material, (pintar: Pintar, r: Acaso, X: number, Y: number) => void> = {
  p(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#4a4339' })
    const laje = (a: number, b: number, w: number, h: number) => {
      pintar(retangulo(a + 0.8, b + 0.8, w - 1.6, h - 1.6, 2.5), { z: 1, cor: um(r, CORES_DA_LAJE) })
      pintar(`M${n(a + 2.5)} ${n(b + 2)}h${n(w - 5)}`, { z: 2, traco: '#ffffff', opacidade: 0.18 })
      pintar(`M${n(a + 2.5)} ${n(b + h - 2)}h${n(w - 5)}`, { z: 2, traco: '#000000', opacidade: 0.28 })
    }
    const corte = Math.floor(r() * 4)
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
    for (let i = 0; i < 3; i++) pintar(elipse(X + 1 + r() * 28, Y + 1 + r() * 28, 0.9, 0.9), { z: 3, cor: '#000000', opacidade: 0.25 })
    if (r() < 0.14)
      pintar(`M${n(X + 4 + r() * 8)} ${n(Y + 4)}l${n(3 + r() * 5)} 7l${n(r() * 3 - 2)} 5l${n(4 + r() * 4)} 6`, { z: 4, traco: '#3c352c' })
  },
  // Três tábuas por casa, com uma emenda sorteada.
  m(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#3f2712' })
    for (let i = 0; i < 3; i++) {
      const y = Y + i * 10
      const tabua = (x: number, w: number) =>
        pintar(`M${n(x)} ${n(y + 0.6)}h${n(w)}v8.8h${n(-w)}z`, { z: 1, cor: um(r, ['#8a5a30', '#95653a', '#7e5029', '#9c6c3f']) })
      const corte = r() < 0.6 ? 6 + r() * 18 : 0
      if (corte) {
        tabua(X, corte - 0.6)
        tabua(X + corte + 0.6, U - corte - 0.6)
        pintar(elipse(X + corte + 2.5, y + 5, 0.9, 0.9), { z: 2, cor: '#2e1c0d' })
      } else tabua(X, U)
      pintar(`M${n(X + 3 + r() * 6)} ${n(y + 3 + r() * 4)}h${n(8 + r() * 10)}`, { z: 2, traco: '#5d3a1c', grossura: 0.6 })
    }
  },
  t(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#8a6a4a' })
    manchas(pintar, r, X, Y, 4, ['#7a5c3f', '#967654', '#9d7d5b'], 2, 6)
    for (let i = 0; i < 4; i++) pintar(elipse(X + 2 + r() * 26, Y + 2 + r() * 26, 1.2, 1), { z: 2, cor: um(r, ['#5e4631', '#b39a7c']) })
  },
  r(pintar, r, X, Y) {
    const escuro = (X / U + Y / U) % 2 === 1
    pintar(quadrado(X, Y), { z: 0, cor: escuro ? '#8f9598' : '#dcdedb' })
    pintar(quadrado(X, Y), { z: 1, traco: '#6f7476', grossura: 0.8 })
    pintar(`M${n(X + r() * 10)} ${Y}q${n(r() * 14)} ${n(8 + r() * 8)} ${n(6 + r() * 12)} ${U}`, {
      z: 2,
      traco: escuro ? '#b9bfc1' : '#a9adab',
      grossura: 0.8,
    })
  },
  e(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#d3b57c' })
    for (let i = 0; i < 9; i++) pintar(elipse(X + 1 + r() * 28, Y + 1 + r() * 28, 1, 0.8), { z: 1, cor: um(r, ['#c4a468', '#e0c692', '#b79758']) })
    if (r() < 0.5) pintar(`M${n(X + 2 + r() * 4)} ${n(Y + 6 + r() * 20)}q6 -3 12 0t12 0`, { z: 2, traco: '#bd9c60' })
  },
  g(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#4d6b32' })
    manchas(pintar, r, X, Y, 3, ['#587a39', '#44602c', '#638540'], 3, 6)
    for (let i = 0; i < 3; i++) pintar(`M${n(X + 4 + r() * 20)} ${n(Y + 9 + r() * 18)}l-2-5m2 5v-6m0 6l3-4`, { z: 2, traco: '#8db35e' })
  },
  a(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#35697c' })
    ondas(pintar, r, X, Y, '#bfe6ee')
  },
  c(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#7ea81e' })
    ondas(pintar, r, X, Y, '#e4f58a')
    bolhas(pintar, r, X, Y, '#c6e64a')
  },
  v(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#4e2a63' })
    ondas(pintar, r, X, Y, '#b98ad0')
    bolhas(pintar, r, X, Y, '#8fd14f')
  },
  l(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#c2410c' })
    manchas(pintar, r, X, Y, 3, ['#f97316', '#fbbf24', '#f97316'], 4, 7)
    manchas(pintar, r, X, Y, 1, ['#3b1a10', '#52241a'], 3, 6)
    pintar(elipse(X + 2 + r() * 26, Y + 2 + r() * 26, 1.4, 1), { z: 2, cor: '#fde68a' })
  },
  s(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#6e1111' })
    ondas(pintar, r, X, Y, '#c65a5a')
    bolhas(pintar, r, X, Y, '#9b1c1c')
  },
  b(pintar, r, X, Y) {
    pintar(quadrado(X, Y), { z: 0, cor: '#54412c' })
    manchas(pintar, r, X, Y, 3, ['#47361f', '#604b33'], 3, 7)
    bolhas(pintar, r, X, Y, '#6e573c')
  },
}

/** Um bloco do muro: cada meia borda desenha um. `deitado` diz se o muro segue na horizontal. */
const MUROS: Record<TipoDeParede, (pintar: Pintar, r: Acaso, x: number, y: number, deitado: boolean) => void> = {
  pedra(pintar, r, x, y, deitado) {
    pintar(retangulo(x, y, deitado ? 13.6 : 8, deitado ? 8 : 13.6, 2.5), { z: 1, cor: um(r, CORES_DO_MURO) })
    pintar(`M${n(x + 1.5)} ${n(y + 1.5)}h${deitado ? 10 : 5}`, { z: 2, traco: '#ffffff', opacidade: 0.22 })
  },
  tijolo(pintar, r, x, y, deitado) {
    const tijolo = (dx: number, dy: number, w: number, h: number) =>
      pintar(retangulo(x + dx, y + dy, deitado ? w : h, deitado ? h : w, 0.8), { z: 1, cor: um(r, ['#a4432f', '#b65038', '#933a29']) })
    tijolo(0, 0, 6.4, 3.6)
    tijolo(deitado ? 7.2 : 0, deitado ? 0 : 7.2, 6.4, 3.6)
    tijolo(deitado ? 3.4 : 4.4, deitado ? 4.4 : 3.4, 8, 3.6)
  },
  // Troncos fincados, vistos de cima.
  madeira(pintar, r, x, y, deitado) {
    for (let i = 0; i < 2; i++) {
      const [cx, cy] = deitado ? [x + 3.4 + i * 6.8, y + 4] : [x + 4, y + 3.4 + i * 6.8]
      pintar(elipse(cx, cy, 4.3, 4.3), { z: 1, cor: um(r, ['#8a5a30', '#9c6c3f']) })
      pintar(elipse(cx, cy, 4.3, 4.3), { z: 2, traco: '#2e1c0d' })
      pintar(elipse(cx, cy, 2, 2), { z: 2, traco: '#5d3a1c' })
    }
  },
  caverna(pintar, r, x, y, deitado) {
    for (let i = 0; i < 3; i++) {
      const [cx, cy] = [x + r() * (deitado ? 14 : 8), y + r() * (deitado ? 8 : 14)]
      const rocha = elipse(cx, cy, 3.5 + r() * 3, 3 + r() * 3)
      pintar(rocha, { z: 1, cor: um(r, ['#4a3f35', '#5a4d40', '#6a5b4b']) })
      pintar(rocha, { z: 1, traco: '#1d1813', grossura: 0.8 })
    }
  },
  sebe(pintar, r, x, y, deitado) {
    for (let i = 0; i < 8; i++)
      pintar(elipse(x + r() * (deitado ? 14 : 8), y + r() * (deitado ? 8 : 14), 2.2 + r() * 2.2, 2.2 + r() * 2.2), {
        z: 1,
        cor: um(r, ['#2f5a27', '#3f7233', '#558c42']),
      })
  },
}

/** Um quadrado de um material, para o menu. */
export function amostraDoChao(material: Material): Camada[] {
  const { pintar, camadas } = pincel()
  MATERIAIS[material](pintar, sorteio(2, 5), 0, 0)
  return camadas()
}

/** Um trecho de parede no meio de um quadrado, para o menu. */
export function amostraDoMuro(tipo: TipoDeParede): Camada[] {
  const { pintar, camadas } = pincel()
  pintar('M0 15h30', { z: 0, traco: '#15110e', grossura: 14 })
  const r = sorteio(3, 1)
  for (let i = 0; i < 2; i++) MUROS[tipo](pintar, r, i * 15 + 0.7, 11, true)
  return camadas()
}

export function desenharPedra(m: Mapa): Pedra {
  const chao = pincel()
  const muro = pincel()
  const p: Pedra = { rocha: ['', '', ''], detalhes: '', chao: [], margens: '', grade: '', sombraDoMuro: '', muro: '', blocos: [] }
  const fundo = DESENHO_DO_FUNDO[m.fundo ?? 'rocha']

  for (let y = 0; y < m.altura; y++)
    for (let x = 0; x < m.largura; x++) {
      const material = materialEm(m, { x, y })
      const [X, Y] = [x * U, y * U]
      const r = sorteio(x, y)
      if (material === ' ') {
        if (fundo.manchas.length)
          for (let i = 0; i < 3; i++) p.rocha[Math.floor(r() * 3)] += elipse(X + r() * U, Y + r() * U, 2 + r() * 6, 1.5 + r() * 4)
        if (fundo.traco) p.detalhes += `M${n(X + r() * 16 + 3)} ${n(Y + r() * 20 + 7)}${fundo.traco.d}`
        continue
      }
      if (material === '?') continue
      p.grade += quadrado(X, Y)
      MATERIAIS[material](chao.pintar, r, X, Y)
      if (chaoEm(m, { x, y }) !== 'a') continue
      // Margem onde o líquido encosta em outra coisa.
      const lados: [number, number, string][] = [
        [0, -1, `M${X} ${Y + 1.5}h${U}`],
        [0, 1, `M${X} ${Y + U - 1.5}h${U}`],
        [-1, 0, `M${X + 1.5} ${Y}v${U}`],
        [1, 0, `M${X + U - 1.5} ${Y}v${U}`],
      ]
      for (const [dx, dy, d] of lados) if (materialEm(m, { x: x + dx, y: y + dy }) !== material) p.margens += d
    }

  const tipo = m.muro ?? 'pedra'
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
      if (!andavel(m, casa)) continue
      p.sombraDoMuro += deitado ? `M${X} ${Y + 6 * sinal}h${U}` : `M${X + 6 * sinal} ${Y}v${U}`
    }
    const r = sorteio(cx, cy, deitado ? 1 : 2)
    for (let i = 0; i < 2; i++) MUROS[tipo](muro.pintar, r, deitado ? X + i * 15 + 0.7 : X - 4, deitado ? Y - 4 : Y + i * 15 + 0.7, deitado)
  }
  p.chao = chao.camadas()
  p.blocos = muro.camadas()
  return p
}
