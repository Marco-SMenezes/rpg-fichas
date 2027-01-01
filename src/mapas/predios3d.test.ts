import { describe, expect, it } from 'vitest'
import { giroDoModelo, quadroDo, temModelo } from './predios3d'
import type { Peca } from './cidade'

const taverna: Peca = { x: 100, y: 200, tipo: 'taverna', giro: 0, formato: 'sobrado', tamanho: 'm', nome: '', semente: 1 }

describe('construções em 3D', () => {
  it('usa a imagem do giro mais perto, também com giro negativo ou perto da volta inteira', () => {
    expect([0, 7, 8, -8, -28, 353, 360].map(giroDoModelo)).toEqual([0, 0, 15, 345, 330, 0, 0])
  })

  it('só troca a taverna alta sem cor escolhida; o resto continua desenhado', () => {
    expect(temModelo(taverna)).toBe(true)
    expect(temModelo({ ...taverna, formato: 'simples' })).toBe(true)
    expect(temModelo({ ...taverna, formato: 'puxado' })).toBe(false)
    expect(temModelo({ ...taverna, telhado: 2 })).toBe(false)
    expect(temModelo({ ...taverna, tipo: 'casa' })).toBe(false)
  })

  it('o quadro fica com a origem da peça no meio e acompanha o tamanho', () => {
    expect(quadroDo(taverna)).toEqual({ x: 19.5, y: 119.5, lado: 161 })
    expect(quadroDo({ ...taverna, tamanho: 'g' }).lado).toBeCloseTo(212.52)
  })
})
