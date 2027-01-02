import { describe, expect, it } from 'vitest'
import { apagarCaminho, cidadeVazia, porPeca, tracarNaCidade, type Cidade } from './cidade'
import { mataVisivel } from './floresta'

const vazia = () => cidadeVazia('pintado')
const rua = (c: Cidade, ...p: [number, number][]) =>
  tracarNaCidade(
    c,
    'ruas',
    p.map(([x, y]) => ({ x, y })),
  )
const taverna = () => porPeca(vazia(), { x: 500, y: 600, tipo: 'taverna', semente: 1 })
const arvore = (c: Cidade, x: number, y: number) => porPeca(c, { x, y, tipo: 'arvore', semente: 2 })

describe('árvore e construção', () => {
  it('não vai por cima da planta, nem logo à frente, mas vai ao lado e atrás', () => {
    const c = taverna()
    for (const [x, y] of [
      [500, 600],
      [548, 590],
      [500, 645],
    ] as const)
      expect(arvore(c, x, y), `${x} ${y}`).toBe(c)
    expect(arvore(c, 580, 600).pecas).toHaveLength(2)
    expect(arvore(c, 500, 540).pecas).toHaveLength(2)
  })

  it('a floresta não aparece no canto da taverna, e a árvore já salva continua guardada', () => {
    const c = { ...taverna(), mata: [{ x: 547, y: 572 }] }
    expect(mataVisivel(c)).toHaveLength(0)
    expect(c.mata).toHaveLength(1)
  })
})

describe('rua em cima de rua', () => {
  const base = () => rua(vazia(), [100, 300], [500, 300])

  it('o mesmo trecho não se repete, nem de volta', () => {
    const c = base()
    expect(rua(c, [100, 300], [500, 300])).toBe(c)
    expect(rua(c, [450, 306], [150, 296])).toBe(c)
  })

  it('o que passa da ponta entra, emendado na rua que já havia', () => {
    const c = rua(base(), [300, 300], [700, 300])
    expect(c.ruas).toHaveLength(2)
    expect(c.ruas[1]![0]!.x).toBeGreaterThanOrEqual(490)
    expect(c.ruas[1]!.at(-1)).toEqual({ x: 700, y: 300 })
  })

  it('cruzar, encostar em T e correr ao lado continuam valendo', () => {
    expect(rua(base(), [300, 100], [300, 500]).ruas[1]).toHaveLength(2)
    expect(rua(base(), [200, 200], [420, 400]).ruas).toHaveLength(2)
    expect(rua(base(), [300, 300], [300, 500]).ruas[1]![0]).toEqual({ x: 300, y: 300 })
    expect(rua(base(), [100, 360], [500, 360]).ruas).toHaveLength(2)
  })

  it('no quadriculado, só as casas novas viram rua', () => {
    const c = rua({ ...vazia(), grade: true }, [125, 325], [375, 325])
    expect(rua(c, [125, 325], [375, 325])).toBe(c)
    const d = rua(c, [225, 325], [575, 325])
    expect(d.ruas).toHaveLength(2)
    expect(d.ruas[1]!.every((p) => p.x >= 375)).toBe(true)
  })

  it('o rio continua como era', () => {
    const traco = [
      { x: 100, y: 300 },
      { x: 500, y: 300 },
    ]
    expect(tracarNaCidade(tracarNaCidade(vazia(), 'rios', traco), 'rios', traco).rios).toHaveLength(2)
  })
})

describe('apagar por traço', () => {
  it('leva construção, árvore, poste e rua por onde passa, e deixa o resto', () => {
    let c = rua(taverna(), [100, 800], [900, 800])
    c = arvore(c, 700, 600)
    c = porPeca(c, { x: 300, y: 600, tipo: 'poste', semente: 3 })
    c = porPeca(c, { x: 500, y: 1000, tipo: 'casa', semente: 4 })
    const depois = apagarCaminho(c, [
      { x: 250, y: 600 },
      { x: 750, y: 600 },
      { x: 750, y: 850 },
    ])
    expect(depois.pecas.map((p) => p.tipo)).toEqual(['casa'])
    expect(depois.ruas).toHaveLength(2)
  })
})
