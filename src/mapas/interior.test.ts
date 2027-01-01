import { describe, expect, it } from 'vitest'
import { CONSTRUCOES, normalizarCidade, cidadeVazia, vistaDosJogadoresDaCidade, type Peca } from './cidade'
import { gerarInterior } from './interior'
import { casasDoObjeto, chaoEm, mapaVazio, normalizarMapa, paredes, miudo } from './mapa'

const vaziaDeCima = () => ({ ...cidadeVazia('pintado'), deCima: true })
describe('interior das construções', () => {
  for (const tipo of CONSTRUCOES)
    for (const formato of ['simples', 'redonda', 'puxado'] as const)
      it(`${tipo} ${formato}: peças dentro da casa, sem se montar nem atravessar parede`, () => {
        const m = gerarInterior({ tipo, formato })
        // O que se guarda volta igual: nada é cortado na leitura.
        const { chao, bordas, objetos } = m
        expect(normalizarMapa(m)).toMatchObject({ chao, bordas, objetos })
        const usadas = new Set<string>()
        const muros = new Set(paredes(m))
        for (const o of m.objetos.filter((o) => !miudo(o.tipo))) {
          const casas = casasDoObjeto(o)
          for (const c of casas) {
            expect(chaoEm(m, c), `${o.tipo} ${c.x},${c.y}`).toBe('p')
            const k = `${c.x},${c.y}`
            // O tapete é chão: outra peça pode ficar em cima.
            if (o.tipo !== 'tapete') {
              expect(usadas.has(k), `${o.tipo} em ${k}`).toBe(false)
              usadas.add(k)
            }
            if (casas.some((d) => d.x === c.x + 1 && d.y === c.y)) expect(muros.has(`${c.x + 1},${c.y},v`), `${o.tipo} ${k}`).toBe(false)
            if (casas.some((d) => d.y === c.y + 1 && d.x === c.x)) expect(muros.has(`${c.x},${c.y + 1},h`), `${o.tipo} ${k}`).toBe(false)
          }
        }
      })

  it('o puxado vira um cômodo a mais, e o vazio fica só com o contorno', () => {
    const simples = gerarInterior({ tipo: 'casa', formato: 'simples' })
    const puxado = gerarInterior({ tipo: 'casa', formato: 'puxado' })
    expect(puxado.largura).toBe(simples.largura + 3)
    const vazio = gerarInterior({ tipo: 'casa', formato: 'simples' }, true)
    expect(vazio.objetos).toEqual([])
    expect(vazio.chao).toBe(simples.chao)
    // Só a porta da rua.
    expect(Object.entries(vazio.bordas).filter(([, v]) => v === 'porta').map(([k]) => k)).toEqual(['3,8,h'])
  })

  const casa: Peca = { tipo: 'casa', x: 100, y: 100, giro: 0, formato: 'simples', tamanho: 'm', nome: '', semente: 1, interior: 'abc', semTeto: true }

  it('a cidade guarda o interior e o teto tirado', () => {
    const c = normalizarCidade({ ...vaziaDeCima(), pecas: [casa, { ...casa, x: 200, interior: undefined, semTeto: undefined }] })
    expect(c.pecas[0]).toMatchObject({ interior: 'abc', semTeto: true })
    expect(c.pecas[1]).not.toHaveProperty('interior')
  })

  it('os jogadores só recebem o interior de casa sem teto', () => {
    const interiores = { abc: mapaVazio(5, 5), fechada: mapaVazio(5, 5) }
    const c = { ...vaziaDeCima(), pecas: [casa, { ...casa, x: 200, interior: 'fechada', semTeto: undefined }] }
    const v = vistaDosJogadoresDaCidade(c, interiores)
    expect(Object.keys(v.interiores!)).toEqual(['abc'])
    expect(v.pecas[1]).not.toHaveProperty('interior')
    expect(Object.keys(normalizarCidade(v).interiores!)).toEqual(['abc'])
  })
})
