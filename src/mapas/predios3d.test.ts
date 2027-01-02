import { describe, expect, it } from 'vitest'
import { coresDa, giroDoModelo, lampiaoDo, passoSolto, quadroDo, temModelo } from './predios3d'
import { formatosDe, type Peca } from './cidade'

const taverna: Peca = { x: 100, y: 200, tipo: 'taverna', giro: 0, formato: 'sobrado', tamanho: 'm', nome: '', semente: 1 }

describe('construções em 3D', () => {
  it('usa a imagem do giro mais perto, também com giro negativo ou perto da volta inteira', () => {
    expect([0, 7, 8, -8, -28, 353, 360].map((g) => giroDoModelo(g))).toEqual([0, 0, 15, 345, 330, 0, 0])
  })

  it('só troca a taverna alta, com ou sem cor escolhida; o resto continua desenhado', () => {
    expect(temModelo(taverna)).toBe(true)
    expect(temModelo({ ...taverna, formato: 'simples' })).toBe(true)
    expect(temModelo({ ...taverna, formato: 'puxado' })).toBe(false)
    expect(temModelo({ ...taverna, telhado: 2, parede: '#123456' })).toBe(true)
    expect(temModelo({ ...taverna, tipo: 'casa' })).toBe(false)
  })

  it('a cor escolhida vale para quem tem máscara: a da lista ou a montada', () => {
    expect(coresDa(taverna)).toBeNull()
    expect(coresDa({ ...taverna, telhado: 4 })).toEqual({ telhado: '#46688a', parede: undefined })
    expect(coresDa({ ...taverna, parede: '#123456' })).toEqual({ telhado: undefined, parede: '#123456' })
    expect(coresDa({ ...taverna, tipo: 'poste', telhado: 4 })).toBeNull()
    // As paredes claras do menu puxam mais para a própria cor, para não saírem quase iguais.
    expect(coresDa({ ...taverna, parede: 2 })?.parede).toBe('#e8928c')
    expect(coresDa({ ...taverna, parede: 6 })?.parede).toBe('#c2654a')
  })

  it('o quadro fica com a origem da peça no meio e acompanha o tamanho', () => {
    expect(quadroDo(taverna)).toEqual({ x: 19.5, y: 119.5, lado: 161 })
    expect(quadroDo({ ...taverna, tamanho: 'g' }).lado).toBeCloseTo(212.52)
  })

  it('o templo em capela vem em 3D, com cor, em oito giros também fora do quadriculado', () => {
    const capela: Peca = { ...taverna, tipo: 'templo', formato: 'simples' }
    expect(formatosDe('templo')[0]).toEqual({ tipo: 'simples', nome: 'Capela' })
    expect([temModelo(capela), temModelo({ ...capela, formato: 'sobrado' })]).toEqual([true, true])
    expect([temModelo({ ...capela, formato: 'puxado' }), temModelo({ ...capela, formato: 'redonda' })]).toEqual([false, false])
    expect(coresDa({ ...capela, telhado: 4 })?.telhado).toBe('#46688a')
    expect([passoSolto(capela), passoSolto({ ...capela, formato: 'redonda' }), passoSolto(taverna)]).toEqual([45, 15, 15])
    expect([15, 30, 350].map((g) => giroDoModelo(g, 45))).toEqual([0, 45, 0])
    expect(quadroDo(capela).lado).toBeCloseTo(231)
  })

  const poste: Peca = { ...taverna, tipo: 'poste', formato: 'simples' }

  it('o poste é sempre em 3D, na escala da taverna, e muda pouco de tamanho', () => {
    expect(temModelo(poste)).toBe(true)
    expect(quadroDo(poste).lado).toBeCloseTo(89.6)
    expect(quadroDo({ ...poste, tamanho: 'g' }).lado).toBeCloseTo(100.352)
  })

  it('o lampião acompanha o giro do braço', () => {
    expect(lampiaoDo(poste, true).chama).toEqual({ x: 106.72, y: 200 })
    const virado = lampiaoDo({ ...poste, giro: 180 }, false)
    expect(virado.chao.x).toBeCloseTo(93.28)
    expect(virado.chama.y).toBeCloseTo(200 - 26.6 * 0.7 * Math.cos((37 * Math.PI) / 180))
  })
})
