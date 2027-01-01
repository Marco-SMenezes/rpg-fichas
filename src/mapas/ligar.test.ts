import { describe, expect, it } from 'vitest'
import { aMao, ligar } from './ligar'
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
  it('à mão, as pontas riscadas perto dos lugares chegam até eles', () => {
    const risco = [
      { x: 7, y: 21 },
      { x: 7.5, y: 21 },
      { x: 20, y: 30 },
      { x: 33, y: 21 },
    ]
    const l = aMao(risco, [a, b])
    expect([l[0], l.at(-1)]).toEqual([a, b])
    expect(l).toContainEqual({ x: 20, y: 30 })
  })
  it('à mão, longe de qualquer lugar o risco fica como está', () => {
    const risco = [
      { x: 20, y: 40 },
      { x: 25, y: 45 },
    ]
    expect(aMao(risco, [a, b])).toEqual(risco)
  })
  it('lugares colados não ganham estrada', () => expect(ligar(vazia, a, a, 'terreno')).toEqual([]))
})

describe('estrada ligada em outra', () => {
  it('a ponta riscada ao lado de uma estrada encosta nela', () => {
    const r = { ...regiaoVazia(), estradas: [[{ x: 2, y: 10 }, { x: 18, y: 10 }]] }
    const l = aMao([{ x: 10, y: 20 }, { x: 10, y: 15 }, { x: 10, y: 11.4 }], [], r)
    expect(l.at(-1)!.y).toBeCloseTo(10, 1)
    expect(l[0]).toEqual({ x: 10, y: 20 })
  })
})
