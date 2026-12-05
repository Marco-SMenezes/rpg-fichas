import { describe, expect, it } from 'vitest'
import { encerrarLiberacao, gastarLiberacao, somarLiberacao, temLiberacao } from './liberacoes'

describe('liberações do mestre (qualquer sistema)', () => {
  const vazia: { nome: string; liberacoes?: Record<string, number> } = { nome: 'x' }
  it('somar duas e gastar uma deixa uma', () => {
    const f = gastarLiberacao(somarLiberacao(somarLiberacao(vazia, 'a'), 'a'), 'a')
    expect(f.liberacoes).toEqual({ a: 1 })
    expect(temLiberacao(f, 'a')).toBe(true)
    expect(temLiberacao(f, 'b')).toBe(false)
  })
  it('encerrar zera e gastar sem saldo não fica negativo', () => {
    expect(temLiberacao(encerrarLiberacao(somarLiberacao(vazia, 'a'), 'a'), 'a')).toBe(false)
    expect(gastarLiberacao(vazia, 'a').liberacoes?.a ?? 0).toBe(0)
  })
})
