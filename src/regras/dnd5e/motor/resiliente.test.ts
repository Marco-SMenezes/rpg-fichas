import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { descarregarLivro, registrarLivro } from '../registroDeLivros'
import { problemaNasEscolhasDoTalento } from './progressao'

beforeAll(() => {
  registrarLivro('phb24', {
    talentos: [{ id: 'resiliente-24', nome: 'Resiliente', pagina: 207, resumo: 'Salvaguarda nova.', aumento: ['for', 'con'], mecanicas: [{ resistencias: ['escolha:atributo'] }] }],
  } as never)
})
afterAll(() => descarregarLivro('phb24'))

describe('Resiliente de 2024', () => {
  it('não aceita um atributo em que já há proficiência na salvaguarda', () => {
    const talento = (atributo: string) => ({ id: 'resiliente-24', escolhas: { atributo } })
    expect(problemaNasEscolhasDoTalento(talento('for'), undefined, ['for', 'des'])).toContain('ainda não tem proficiência')
    expect(problemaNasEscolhasDoTalento(talento('con'), undefined, ['for', 'des'])).toBeNull()
  })
})
