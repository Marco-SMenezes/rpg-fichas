import { describe, expect, it } from 'vitest'
import {
  apagarCaminho,
  apagarNaCidade,
  cidadeVazia,
  normalizarCidade,
  porPeca,
  tracarNaCidade,
  vistaDosJogadoresDaCidade,
  type Cidade,
} from './cidade'
import { mataVisivel, porMata, MAX_ARVORES_DA_MATA } from './floresta'

const faixa = [
  { x: 200, y: 600 },
  { x: 600, y: 600 },
]
const floresta = () => porMata(cidadeVazia('pintado'), faixa)

describe('floresta no mapa de cidade', () => {
  it('enche a área por onde o dedo passa, e repassar não planta de novo', () => {
    const c = floresta()
    expect(c.mata!.length).toBeGreaterThan(60)
    for (const a of c.mata!) expect(Math.abs(a.y - 600)).toBeLessThan(100)
    expect(porMata(c, faixa)).toBe(c)
  })
  it('um toque só planta um bosquezinho, e nada sai do mapa nem passa do limite', () => {
    const toque = porMata(cidadeVazia('pintado'), [{ x: 0, y: 0 }])
    expect(toque.mata!.length).toBeGreaterThan(2)
    expect(toque.mata!.every((a) => a.x >= 0 && a.y >= 0)).toBe(true)
    let c: Cidade = cidadeVazia('pintado')
    for (let y = 0; y <= 1300; y += 150)
      c = porMata(c, [
        { x: 0, y },
        { x: 1000, y },
      ])
    expect(c.mata!.length).toBe(MAX_ARVORES_DA_MATA)
  })
  it('algumas espalha poucas, muitas enche, e um toque de algumas já planta', () => {
    const poucas = porMata(cidadeVazia('pintado'), faixa, 'algumas')
    expect(poucas.mata!.length).toBeGreaterThan(8)
    expect(poucas.mata!.length).toBeLessThan(floresta().mata!.length / 3)
    expect(porMata(cidadeVazia('pintado'), [{ x: 500, y: 500 }], 'algumas').mata!.length).toBeGreaterThan(2)
  })
  it('guarda o modelo escolhido em cada árvore', () => {
    const c = porMata(porMata(cidadeVazia('pintado'), faixa, 'muitas', 'palmeira'), [{ x: 500, y: 1100 }])
    expect(c.mata!.filter((a) => a.m === 'palmeira').length).toBe(floresta().mata!.length)
    expect(c.mata!.some((a) => a.m === undefined)).toBe(true)
    expect(normalizarCidade(c).mata).toEqual(c.mata)
    expect(normalizarCidade({ ...c, mata: [{ x: 1, y: 1, m: 'xyz' }] }).mata).toEqual([{ x: 1, y: 1 }])
  })
  it('não mostra árvore em cima de rua, rio, construção, praça ou muralha, e ela volta se a coisa sair', () => {
    const c = floresta()
    const todas = mataVisivel(c).length
    const rua = tracarNaCidade(c, 'ruas', [
      { x: 400, y: 450 },
      { x: 400, y: 750 },
    ])
    const rio = tracarNaCidade(c, 'rios', [
      { x: 300, y: 450 },
      { x: 300, y: 750 },
    ])
    const muro = {
      ...c,
      muralhas: [
        [
          { x: 450, y: 450 },
          { x: 450, y: 750 },
        ],
      ],
    }
    const casa = porPeca(c, { x: 500, y: 600, tipo: 'casa' })
    const praca = porPeca(c, { x: 500, y: 600, tipo: 'praca' })
    for (const com of [rua, rio, muro, casa, praca]) {
      expect(mataVisivel(com).length).toBeLessThan(todas)
      expect(com.mata).toBe(c.mata)
    }
    expect(mataVisivel(rua).every((a) => Math.abs(a.x - 400) > 20)).toBe(true)
    expect(mataVisivel(casa).every((a) => Math.hypot(a.x - 500, a.y - 600) > 24)).toBe(true)
    expect(mataVisivel({ ...rua, ruas: [] }).length).toBe(todas)
  })
  it('não nasce no mar, e aparece se o mar sair', () => {
    const c = porMata(cidadeVazia('pintado'), [
      { x: 200, y: 1150 },
      { x: 600, y: 1150 },
    ])
    expect(mataVisivel({ ...c, mar: 'baixo' }).length).toBeLessThan(mataVisivel(c).length / 2)
  })
  it('a borracha tira só o pedaço tocado, arrastada ou não', () => {
    const c = floresta()
    const tocado = apagarNaCidade(c, { x: 400, y: 600 })
    expect(tocado.mata!.length).toBeLessThan(c.mata!.length)
    expect(tocado.mata!.length).toBeGreaterThan(c.mata!.length - 20)
    const riscado = apagarCaminho(c, [
      { x: 400, y: 450 },
      { x: 400, y: 750 },
    ])
    expect(riscado.mata!.some((a) => Math.abs(a.x - 400) < 20)).toBe(false)
    expect(riscado.mata!.some((a) => a.x < 300)).toBe(true)
  })
  it('apagar inteiro leva a floresta tocada e deixa a outra', () => {
    const duas = porMata(floresta(), [{ x: 500, y: 1100 }])
    const c = apagarNaCidade(duas, { x: 400, y: 600 }, true)
    expect(c.mata!.every((a) => a.y > 1000)).toBe(true)
    expect(c.mata!.length).toBeGreaterThan(0)
    expect(apagarNaCidade(c, { x: 500, y: 1100 }, true).mata).toBeUndefined()
  })
  it('fica guardada e vai para os jogadores', () => {
    const c = floresta()
    expect(normalizarCidade(c).mata).toEqual(c.mata)
    expect(normalizarCidade({ ...c, mata: [{ x: -5, y: 2 }, 'x'] }).mata).toBeUndefined()
    expect(vistaDosJogadoresDaCidade(c).mata).toEqual(c.mata)
  })
})
