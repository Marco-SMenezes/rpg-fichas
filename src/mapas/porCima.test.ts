import { describe, expect, it } from 'vitest'
import { COLUNAS, normalizarRegiao, porCimaEm, porPorCima, regiaoVazia, vistaDosJogadores } from './regiao'

const risco = [{ x: 10.5, y: 10.5 }]
const casa = 10 * COLUNAS + 10

describe('enfeites por cima do terreno', () => {
  it('juntam na mesma casa e não trocam o terreno', () => {
    const r = porPorCima(porPorCima(regiaoVazia(), risco, 'arvores', 1), risco, 'picos', 1)
    expect(porCimaEm(r.porCima!, casa)).toBe(1 | 32)
    expect(r.terreno).toBe(regiaoVazia().terreno)
    expect(normalizarRegiao(r).porCima).toBe(r.porCima)
    expect(vistaDosJogadores(r).porCima).toBe(r.porCima)
  })

  it('tirar o último deixa o mapa sem o campo', () => {
    const r = porPorCima(porPorCima(regiaoVazia(), risco, 'pedras', 1), risco, 'limpar', 1)
    expect(r.porCima).toBeUndefined()
  })

  it('não muda o mapa quando não há o que mudar', () => {
    const r = regiaoVazia()
    expect(porPorCima(r, risco, 'limpar', 1)).toBe(r)
  })
})
