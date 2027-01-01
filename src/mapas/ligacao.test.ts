import { describe, expect, it } from 'vitest'
import { cidadeVazia, escondida, gerarCidade, normalizarCidade, type Peca } from './cidade'
import { AMPLIACAO } from './escala'
import { daCidade, daRegiao, ehSaida, naCidade, naRegiao } from './ligacao'
import { regiaoVazia, type Regiao } from './regiao'

const lugar = { x: 20, y: 26 }
const com = (mais: Partial<Regiao>): Regiao => ({ ...regiaoVazia(), ...mais })
/** Um rio de cima a baixo, uma casa à esquerda do lugar, e uma estrada que chega da direita. */
const regiao = com({
  rios: [[{ x: 19, y: 10 }, { x: 19, y: 40 }]],
  estradas: [[{ x: 35, y: 26 }, { x: 20, y: 26 }]],
})

describe('região e cidade ligadas', () => {
  it('a cidade recebe o pedaço em volta do lugar, ampliado', () => {
    const e = daRegiao(regiao, lugar)
    expect(e.rios).toHaveLength(1)
    for (const p of e.rios[0]!) expect(p.x).toBe(500 - AMPLIACAO)
    expect(ehSaida(cidadeVazia('pintado'), e.estradas[0]!)).toBe(true)
    expect(e.estradas[0]!.at(-1)).toEqual({ x: 500, y: 650 })
    expect(e.mar).toBeUndefined()
  })

  it('água de um lado vira o mar daquele lado', () => {
    const terreno = regiaoVazia().terreno.split('').map((t, i) => (i % 40 < 19 ? 'a' : t)).join('')
    expect(daRegiao(com({ terreno }), lugar).mar).toBe('esquerda')
  })

  it('só o que mudou na região atravessa para a cidade, sem tirar as ruas de dentro', () => {
    const dentro = [{ x: 300, y: 300 }, { x: 700, y: 300 }]
    const cidade = { ...cidadeVazia('pintado'), ruas: [dentro] }
    const antes = daRegiao(regiaoVazia(), lugar)
    expect(naCidade(cidade, antes, antes)).toBe(cidade)
    const depois = naCidade(cidade, antes, daRegiao(regiao, lugar))
    expect(depois.rios).toHaveLength(1)
    expect(depois.ruas).toHaveLength(2)
    expect(depois.ruas[0]).toBe(dentro)
    expect(depois.ligada).toBe(true)
  })

  it('o rio mudado na cidade muda na região, emendado no resto', () => {
    const cidade = { ...cidadeVazia('pintado'), ...daRegiao(regiao, lugar), ruas: [] }
    const antes = daCidade(cidade)
    // Leva o rio para a direita.
    const movido = { ...cidade, rios: [[{ x: 500, y: 0 }, { x: 700, y: 650 }, { x: 500, y: 1300 }]] }
    const r = naRegiao(regiao, lugar, antes, daCidade(movido))
    expect(r.rios).toHaveLength(1)
    const rio = r.rios[0]!
    // As pontas de fora continuam, e no meio ele passa à direita do lugar.
    expect([rio[0], rio.at(-1)]).toEqual([{ x: 19, y: 10 }, { x: 19, y: 40 }])
    expect(Math.max(...rio.map((p) => p.x))).toBeGreaterThan(20.5)
    expect(r.estradas).toBe(regiao.estradas)
  })

  it('o mar posto na cidade pinta a água na região, e tirado volta a ser campo', () => {
    const sem = daCidade(cidadeVazia('pintado'))
    const comMar = daCidade({ ...cidadeVazia('pintado'), mar: 'baixo' })
    const r = naRegiao(regiaoVazia(), lugar, sem, comMar)
    expect(daRegiao(r, lugar).mar).toBe('baixo')
    expect(naRegiao(r, lugar, comMar, sem).terreno).toBe(regiaoVazia().terreno)
  })

  it('a cidade nova nasce com o rio e as estradas do lugar', () => {
    const da = daRegiao(regiao, lugar)
    const c = gerarCidade({ tamanho: 'vila', muralha: false, rio: false, visao: 'pintado', da }, 7)
    expect(c.rios).toEqual(da.rios)
    expect(daCidade(c).estradas).toEqual(da.estradas)
    expect(normalizarCidade(JSON.parse(JSON.stringify(c))).ligada).toBe(true)
  })

  it('numa cidade ligada, a casa que o rio novo atravessa fica escondida', () => {
    const casa = { tipo: 'casa', x: 300, y: 650, tamanho: 'm' } as Peca
    const rios = daRegiao(regiao, lugar).rios
    expect(escondida({ ...cidadeVazia('pintado'), rios }, casa)).toBe(false)
    expect(escondida({ ...cidadeVazia('pintado'), rios, ligada: true }, casa)).toBe(true)
  })
})
