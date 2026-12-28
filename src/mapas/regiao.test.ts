import { describe, expect, it } from 'vitest'
import { COLUNAS, LINHAS, apagarEm, ehRegiao, normalizarRegiao, pintar, porLugar, regiaoVazia, simplificar, tracar } from './regiao'

const em = (t: string, x: number, y: number) => t[y * COLUNAS + x]

describe('mapa de região', () => {
  it('começa todo de campo e se distingue do mapa de batalha', () => {
    const r = regiaoVazia()
    expect(r.terreno).toBe('c'.repeat(COLUNAS * LINHAS))
    expect(ehRegiao(r)).toBe(true)
    expect(ehRegiao({ largura: 20, altura: 20, chao: '' })).toBe(false)
  })

  it('pinta um pincel redondo sem sair do mapa', () => {
    const r = pintar(regiaoVazia(), [{ x: 0.5, y: 0.5 }], 'm', 1.5)
    expect(em(r.terreno, 0, 0)).toBe('m')
    expect(em(r.terreno, 1, 0)).toBe('m')
    expect(em(r.terreno, 3, 0)).toBe('c')
    expect(r.terreno).toHaveLength(COLUNAS * LINHAS)
  })

  it('arrastar rápido não deixa buracos no traço', () => {
    const r = pintar(
      regiaoVazia(),
      [
        { x: 2.5, y: 2.5 },
        { x: 20.5, y: 2.5 },
      ],
      'a',
      1,
    )
    for (let x = 2; x <= 20; x++) expect(em(r.terreno, x, 2)).toBe('a')
  })

  it('pintar o que já está pintado devolve o mesmo mapa', () => {
    const r = regiaoVazia()
    expect(pintar(r, [{ x: 4, y: 4 }], 'c', 2)).toBe(r)
  })

  it('guarda rios e estradas só quando há um traço de verdade', () => {
    const r = regiaoVazia()
    expect(tracar(r, 'rios', [{ x: 1, y: 1 }])).toBe(r)
    expect(
      tracar(r, 'rios', [
        { x: 1, y: 1 },
        { x: 6, y: 4 },
      ]).rios,
    ).toHaveLength(1)
  })

  it('simplifica o traço do dedo mantendo as pontas e as curvas', () => {
    const reta = Array.from({ length: 30 }, (_, i) => ({ x: i / 3, y: 0 }))
    expect(simplificar(reta)).toEqual([reta[0], reta[29]])
    expect(
      simplificar([
        { x: 0, y: 0 },
        { x: 5, y: 5 },
        { x: 10, y: 0 },
      ]),
    ).toHaveLength(3)
  })

  it('apaga o que está mais perto do toque: primeiro o lugar, depois o traço', () => {
    let r = porLugar(regiaoVazia(), { x: 5, y: 5, tipo: 'vila', nome: 'Três Fontes' })
    r = tracar(r, 'estradas', [
      { x: 0, y: 5 },
      { x: 20, y: 5 },
    ])
    const semLugar = apagarEm(r, { x: 5.4, y: 5 })
    expect(semLugar.lugares).toHaveLength(0)
    expect(semLugar.estradas).toHaveLength(1)
    expect(apagarEm(semLugar, { x: 12, y: 5.5 }).estradas).toHaveLength(0)
    expect(apagarEm(r, { x: 30, y: 30 })).toBe(r)
  })

  it('conserta o que vier torto do banco', () => {
    const r = normalizarRegiao({
      regiao: 1,
      terreno: 'mXq',
      estilo: 'x',
      rios: [[{ x: 1, y: 1 }], 'a'],
      lugares: [
        { x: 999, y: 1, tipo: 'vila', nome: 'fora' },
        { x: 1, y: 1, tipo: 'nada' },
      ],
    })
    expect(r.terreno).toHaveLength(COLUNAS * LINHAS)
    expect(r.terreno.slice(0, 3)).toBe('mcc')
    expect(r.estilo).toBe('pintado')
    expect(r.rios).toEqual([])
    expect(r.lugares).toEqual([])
  })
})
