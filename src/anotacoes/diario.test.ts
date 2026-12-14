import { describe, expect, it } from 'vitest'
import { dataBr, modeloDeSessao, proximaSessao } from './diario'

describe('diário de sessão', () => {
  it('numera a partir do maior número já usado', () => {
    expect(proximaSessao([])).toBe(1)
    expect(proximaSessao(['Sessão 2 - 01/12/2026', 'Vilão', 'sessao 5'])).toBe(6)
  })
  it('formata a data e monta o modelo com os presentes citados', () => {
    expect(dataBr(new Date(2026, 11, 4))).toBe('04/12/2026')
    const m = modeloDeSessao({ numero: 3, data: '04/12/2026', presentes: ['Brogar', 'Lia'] })
    expect(m.titulo).toBe('Sessão 3 - 04/12/2026')
    expect(m.texto).toContain('**Presentes:** @Brogar, @Lia')
    expect(m.texto).toContain('## Resumo')
    expect(m.texto.length).toBeLessThan(500)
  })
})
