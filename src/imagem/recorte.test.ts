import { describe, expect, it } from 'vitest'
import { centroDaRegiao, regiaoDoRecorte } from './recorte'

describe('recorte de imagem', () => {
  it('zoom 1: o maior retângulo do formato que cabe, centralizado', () => {
    // Foto larga (4000x3000), formato quadrado: um quadrado de 3000 no meio.
    expect(regiaoDoRecorte(4000, 3000, 1, 1, 2000, 1500)).toEqual({ x: 500, y: 0, w: 3000, h: 3000 })
    // Foto em pé (1000x2000), formato 3:4: toma a largura toda.
    const r = regiaoDoRecorte(1000, 2000, 3 / 4, 1, 500, 1000)
    expect(r.w).toBe(1000)
    expect(r.h).toBeCloseTo(1333.33, 1)
    expect(r.y).toBeCloseTo(333.33, 1)
  })
  it('mais zoom, região menor (e o centro continua onde estava)', () => {
    const r = regiaoDoRecorte(4000, 3000, 1, 2, 2000, 1500)
    expect(r).toEqual({ x: 1250, y: 750, w: 1500, h: 1500 })
    expect(centroDaRegiao(r)).toEqual({ cx: 2000, cy: 1500 })
  })
  it('nunca sai da imagem, por mais que o centro peça', () => {
    const r = regiaoDoRecorte(4000, 3000, 1, 2, -500, 99999)
    expect(r.x).toBe(0)
    expect(r.y + r.h).toBe(3000)
    const s = regiaoDoRecorte(4000, 3000, 1, 2, 99999, -10)
    expect(s.x + s.w).toBe(4000)
    expect(s.y).toBe(0)
  })
  it('zoom fora do limite é ajustado; imagem vazia dá região vazia', () => {
    expect(regiaoDoRecorte(100, 100, 1, 0.2, 50, 50).w).toBe(100)
    expect(regiaoDoRecorte(100, 100, 1, 99, 50, 50).w).toBe(25)
    expect(regiaoDoRecorte(0, 100, 1, 1, 0, 0)).toEqual({ x: 0, y: 0, w: 0, h: 0 })
  })
})
