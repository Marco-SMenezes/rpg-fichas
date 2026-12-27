import { describe, expect, it } from 'vitest'
import { desenharMapa, ombreiras } from './desenho'
import { normalizarMapa, type TipoDeBorda } from './mapa'

/** Piso de 6 por 4 casas, todo cercado pelas paredes do contorno. */
const mapa = (bordas: Record<string, TipoDeBorda>) => normalizarMapa({ largura: 6, altura: 4, chao: 'p'.repeat(24), bordas })
const trecho = (bordas: Record<string, TipoDeBorda>, chave: string) => desenharMapa(mapa(bordas)).muros.find((t) => t.chave === chave)!

const folgado = { folga: 6, junto: 'batente' }
const noPoste = { folga: 0, junto: 'poste' }

describe('encontro da porta com as paredes', () => {
  const emLinha: Record<string, TipoDeBorda> = { '1,2,h': 'parede', '2,2,h': 'porta', '3,2,h': 'parede' }

  it('no meio de uma parede reta, o vão avança 6 sobre os trechos vizinhos, até os batentes', () => {
    expect(ombreiras(mapa(emLinha), '2,2,h')).toEqual([folgado, folgado])
    expect(trecho(emLinha, '1,2,h').cortes).toEqual([{ de: 9, ate: 23, meia: expect.any(Number) }])
    expect(trecho(emLinha, '3,2,h').cortes).toEqual([{ de: -23, ate: -9, meia: expect.any(Number) }])
  })

  it('com parede atravessada na ponta, o vão para nela, sem cortá-la, e o poste faz de batente', () => {
    const emT: Record<string, TipoDeBorda> = { ...emLinha, '2,2,v': 'parede', '2,1,v': 'parede' }
    expect(ombreiras(mapa(emT), '2,2,h')).toEqual([noPoste, folgado])
    for (const chave of ['1,2,h', '2,2,v', '2,1,v']) expect(trecho(emT, chave).cortes).toEqual([])
    expect(desenharMapa(mapa(emT)).postes).toContainEqual(expect.objectContaining({ x: 60, y: 60 }))
  })

  it('ganha o poste também quando a parede atravessada passa reto pela ponta', () => {
    const passando: Record<string, TipoDeBorda> = { '2,2,h': 'porta', '2,2,v': 'parede', '2,1,v': 'parede' }
    expect(desenharMapa(mapa(passando)).postes).toContainEqual(expect.objectContaining({ x: 60, y: 60 }))
  })

  it('duas portas seguidas dividem o mesmo batente, sem uma entrar na outra', () => {
    const m = mapa({ '1,2,h': 'porta', '2,2,h': 'porta' })
    expect(ombreiras(m, '1,2,h')).toEqual([folgado, { folga: 0, junto: 'batente' }])
    expect(ombreiras(m, '2,2,h')).toEqual([{ folga: 0, junto: 'batente' }, folgado])
  })

  it('a janela corta só o miolo do próprio trecho e não mexe na parede atravessada', () => {
    const bordas: Record<string, TipoDeBorda> = { '2,2,h': 'janela', '2,2,v': 'parede' }
    const [corte] = trecho(bordas, '2,2,h').cortes
    expect(corte).toMatchObject({ de: -15, ate: 21 })
    expect(corte!.meia).toBeLessThan(4)
    expect(trecho(bordas, '2,2,v').cortes).toEqual([])
  })
})
