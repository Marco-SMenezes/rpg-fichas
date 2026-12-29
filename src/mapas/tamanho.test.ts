import { describe, expect, it } from 'vitest'
import { cidadeVazia, gerarCidade, normalizarCidade, redimensionarCidade, tamanhoDaCidade, tracarNaCidade } from './cidade'
import { normalizarRegiao, redimensionarRegiao, regiaoVazia, tamanhoDaRegiao, type Regiao } from './regiao'
import { recortar } from './tamanho'

const vila = { x: 5, y: 7, tipo: 'vila' as const, nome: 'Vau' }

describe('tamanho do mapa de região', () => {
  const r: Regiao = {
    ...regiaoVazia(),
    terreno: 'a' + regiaoVazia().terreno.slice(1),
    lugares: [vila],
    rios: [
      [
        { x: 0, y: 10 },
        { x: 40, y: 10 },
      ],
    ],
  }

  it('cresce pela direita sem mexer no desenho', () => {
    const { regiao, perdeu } = redimensionarRegiao(r, { l: 30, a: 26 }, 'direita', 'baixo')
    expect(perdeu).toBe(false)
    expect(tamanhoDaRegiao(regiao)).toEqual({ l: 30, a: 26 })
    expect(regiao.terreno).toHaveLength(60 * 52)
    expect(regiao.terreno[0]).toBe('a')
    expect(regiao.lugares[0]).toMatchObject({ x: 5, y: 7 })
    expect(normalizarRegiao(regiao)).toEqual(regiao)
  })
  it('cresce por cima e pela esquerda, e o desenho anda junto', () => {
    const { regiao } = redimensionarRegiao(r, { l: 25, a: 32 }, 'esquerda', 'cima')
    expect(regiao.lugares[0]).toMatchObject({ x: 15, y: 19 })
    expect(regiao.terreno[12 * 50 + 10]).toBe('a')
    expect(regiao.rios[0]![0]).toEqual({ x: 0, y: 22 })
  })
  it('diminuir avisa o que sai e corta o rio na beira', () => {
    const { regiao, perdeu } = redimensionarRegiao(r, { l: 10, a: 26 }, 'direita', 'baixo')
    expect(perdeu).toBe(true)
    expect(regiao.rios[0]!.at(-1)).toEqual({ x: 20, y: 10 })
    expect(redimensionarRegiao(r, { l: 20, a: 13 }, 'esquerda', 'cima').regiao.lugares).toEqual([])
  })
  it('voltar ao tamanho de sempre tira os campos', () => {
    const grande = redimensionarRegiao({ ...r, rios: [] }, { l: 40, a: 52 }, 'direita', 'baixo').regiao
    expect(redimensionarRegiao(grande, { l: 20, a: 26 }, 'direita', 'baixo')).toEqual({ regiao: { ...r, rios: [] }, perdeu: false })
  })
})

describe('tamanho do mapa de cidade', () => {
  it('cresce, guarda o tamanho e aceita construir na área nova', () => {
    const grande = redimensionarCidade(cidadeVazia('pintado'), { l: 40, a: 52 }, 'direita', 'baixo').cidade
    const com = tracarNaCidade(grande, 'ruas', [
      { x: 1200, y: 1500 },
      { x: 1900, y: 2400 },
    ])
    expect(com.ruas).toHaveLength(1)
    expect(normalizarCidade(com)).toEqual(com)
  })
  it('cresce pela esquerda e leva a cidade junto, sem perder nada', () => {
    const c = gerarCidade({ tamanho: 'vila', muralha: true, rio: true, visao: 'pintado' }, 7)
    const { cidade, perdeu } = redimensionarCidade(c, { l: 30, a: 32 }, 'esquerda', 'cima')
    expect(perdeu).toBe(false)
    expect(cidade.pecas).toHaveLength(c.pecas.length)
    expect(cidade.pecas[0]).toMatchObject({ x: c.pecas[0]!.x + 500, y: c.pecas[0]!.y + 300 })
    const volta = redimensionarCidade(cidade, tamanhoDaCidade(c), 'esquerda', 'cima')
    expect(volta.cidade.pecas).toEqual(c.pecas)
  })
})

describe('recortar', () => {
  it('o trecho que atravessa a beira termina nela', () => {
    expect(
      recortar(
        [
          { x: 1, y: 1 },
          { x: 21, y: 1 },
        ],
        10,
        10,
      ),
    ).toEqual([
      [
        { x: 1, y: 1 },
        { x: 10, y: 1 },
      ],
    ])
  })
  it('sair e voltar vira dois pedaços', () => {
    const l = [
      { x: 2, y: 2 },
      { x: 20, y: 2 },
      { x: 20, y: 8 },
      { x: 2, y: 8 },
    ]
    expect(recortar(l, 10, 10)).toHaveLength(2)
  })
})

describe('o que ia até a beira continua', () => {
  it('rio e mar da região acompanham o mapa que cresce', () => {
    const vazia = regiaoVazia()
    const r: Regiao = {
      ...vazia,
      terreno: 'c'.repeat(39) + 'a' + vazia.terreno.slice(40),
      rios: [
        [
          { x: 10, y: 10 },
          { x: 40, y: 10 },
        ],
      ],
    }
    const { regiao } = redimensionarRegiao(r, { l: 30, a: 26 }, 'direita', 'baixo')
    expect(regiao.rios[0]!.at(-1)).toEqual({ x: 60, y: 10 })
    expect(regiao.rios[0]![0]).toEqual({ x: 10, y: 10 })
    expect(regiao.terreno.slice(0, 60)).toBe('c'.repeat(39) + 'a'.repeat(21))
  })
  it('a rua da cidade vai até a beira nova e a muralha não', () => {
    const rua = [
      { x: 500, y: 500 },
      { x: 1000, y: 500 },
    ]
    const c = { ...cidadeVazia('pintado'), ruas: [rua], muralhas: [rua] }
    const { cidade } = redimensionarCidade(c, { l: 30, a: 26 }, 'direita', 'baixo')
    expect(cidade.ruas[0]!.at(-1)).toEqual({ x: 1500, y: 500 })
    expect(cidade.muralhas[0]).toEqual(rua)
  })
})
