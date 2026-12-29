import { describe, expect, it } from 'vitest'
import { ligar } from './ligar'
import { COLUNAS, distanciaAoTraco, pintar, regiaoVazia, type Ponto } from './regiao'

const a = { x: 5, y: 20 }
const b = { x: 35, y: 20 }
const vazia = regiaoVazia()
const passaEm = (r: ReturnType<typeof regiaoVazia>, l: Ponto[], letra: string) =>
  l.slice(1).some((q, i) =>
    Array.from({ length: 41 }, (_, j) => j / 40).some((t) => {
      const p = l[i]!
      return r.terreno[Math.floor(p.y + (q.y - p.y) * t) * COLUNAS + Math.floor(p.x + (q.x - p.x) * t)] === letra
    }),
  )

describe('ligar dois lugares', () => {
  it('reta são só as duas pontas', () => expect(ligar(vazia, a, b, 'reta')).toEqual([a, b]))
  it('com curvas sai da linha e chega nas duas pontas', () => {
    const l = ligar(vazia, a, b, 'curvas')
    expect([l[0], l.at(-1)]).toEqual([a, b])
    expect(l.some((p) => Math.abs(p.y - 20) > 1)).toBe(true)
  })
  it('pelo terreno, em campo aberto, vai quase reto', () => {
    const l = ligar(vazia, a, b, 'terreno')
    expect(l.every((p) => distanciaAoTraco(p, [a, b]) < 1)).toBe(true)
  })
  it('pelo terreno contorna montanha e mar', () => {
    for (const letra of ['s', 'a'] as const) {
      const r = pintar(
        vazia,
        [
          { x: 20, y: 12 },
          { x: 20, y: 28 },
        ],
        letra,
        3,
      )
      expect(passaEm(r, ligar(r, a, b, 'reta'), letra)).toBe(true)
      expect(passaEm(r, ligar(r, a, b, 'terreno'), letra)).toBe(false)
    }
  })
  it('atravessa o mar quando não há outro jeito', () => {
    const r = pintar(
      vazia,
      [
        { x: 20, y: 0 },
        { x: 20, y: 52 },
      ],
      'a',
      3,
    )
    expect(ligar(r, a, b, 'terreno').at(-1)).toEqual(b)
  })
  it('pelo terreno, junto de uma estrada que já existe, usa a mesma estrada', () => {
    const primeira = ligar(vazia, a, b, 'terreno')
    const r = { ...vazia, estradas: [primeira] }
    const nova = ligar(r, { x: 5, y: 21 }, b, 'terreno')
    const meio = nova.filter((p) => p.x > 12 && p.x < 30)
    expect(meio.every((p) => distanciaAoTraco(p, primeira) < 0.5)).toBe(true)
  })
  it('lugares colados não ganham estrada', () => expect(ligar(vazia, a, a, 'terreno')).toEqual([]))
})
