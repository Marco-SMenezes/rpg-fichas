import { describe, expect, it } from 'vitest'
import { tingir } from './tingir'

const pixels = (...v: number[]) => new Uint8ClampedArray(v)

describe('tingir pela máscara', () => {
  it('não mexe onde a máscara é preta', () => {
    const dia = pixels(90, 80, 70, 255)
    tingir(dia, pixels(0, 0, 0, 255), '#0000ff', '#00ff00')
    expect([...dia]).toEqual([90, 80, 70, 255])
  })

  it('pinta o telhado pelo vermelho e a parede pelo verde, guardando o claro e o escuro', () => {
    // Dois pixels de telhado (um na sombra) e um de parede.
    const dia = pixels(150, 60, 40, 255, 75, 30, 20, 255, 200, 190, 170, 200)
    const masc = pixels(255, 0, 0, 255, 255, 0, 0, 255, 0, 255, 0, 255)
    tingir(dia, masc, '#46688a', '#c2654a')
    const [claro, escuro, parede] = [dia.slice(0, 4), dia.slice(4, 8), dia.slice(8, 12)]
    expect(claro[2]).toBeGreaterThan(claro[0]!) // azul
    expect(escuro[2]).toBeLessThan(claro[2]!)
    // A parede, na claridade média dela, sai na própria cor escolhida, com o mesmo alfa.
    expect([...parede]).toEqual([0xc2, 0x65, 0x4a, 200])
  })

  it('sem cor para uma parte, ela fica como estava', () => {
    const dia = pixels(150, 60, 40, 255)
    tingir(dia, pixels(255, 0, 0, 255), undefined, '#00ff00')
    expect([...dia]).toEqual([150, 60, 40, 255])
  })

  it('na borda, mistura na proporção da máscara', () => {
    const dia = pixels(100, 100, 100, 255, 100, 100, 100, 255)
    tingir(dia, pixels(255, 0, 0, 255, 128, 0, 0, 255), '#c80000', undefined)
    expect(dia[0]).toBe(200)
    expect(dia[4]).toBe(150)
    expect(dia[5]).toBe(50)
  })
})
