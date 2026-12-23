import { describe, expect, it } from 'vitest'
import { combinarModo, desvantagensPara, modoDeD20, vantagensDaFicha, vantagensPara } from './vantagens'

const lista = vantagensDaFicha([
  { nome: 'Serenidade', vantagens: [{ em: 'resistencia', contra: 'enfeitiçado, amedrontado' }] },
  { nome: 'Esperteza Gnômica', vantagens: [{ em: 'resistencia', atributos: ['int', 'sab', 'car'], contra: 'magia' }] },
  { nome: 'Instinto Selvagem', vantagens: [{ em: 'iniciativa' }] },
  { nome: 'Olfato Aguçado', vantagens: [{ em: 'teste', pericias: ['percepcao'], contra: 'olfato' }] },
  { nome: 'Sem vantagem' },
])

describe('vantagens da ficha', () => {
  it('guarda a origem de cada vantagem', () => {
    expect(lista.map((v) => v.origem)).toEqual(['Serenidade', 'Esperteza Gnômica', 'Instinto Selvagem', 'Olfato Aguçado'])
  })
  it('resistência sem atributos vale em todos, e com atributos só neles', () => {
    expect(vantagensPara(lista, { em: 'resistencia', atributo: 'for' }).condicionais.map((v) => v.origem)).toEqual(['Serenidade'])
    expect(vantagensPara(lista, { em: 'resistencia', atributo: 'sab' }).condicionais.map((v) => v.origem)).toEqual(['Serenidade', 'Esperteza Gnômica'])
  })
  it('iniciativa sempre vale e não é condicional', () => {
    const r = vantagensPara(lista, { em: 'iniciativa' })
    expect(r.sempre.map((v) => v.origem)).toEqual(['Instinto Selvagem'])
    expect(r.condicionais).toEqual([])
  })
  it('perícia específica só vale naquela perícia', () => {
    expect(vantagensPara(lista, { em: 'teste', atributo: 'sab', pericia: 'percepcao' }).condicionais.map((v) => v.origem)).toEqual(['Olfato Aguçado'])
    expect(vantagensPara(lista, { em: 'teste', atributo: 'sab', pericia: 'intuicao' }).condicionais).toEqual([])
  })
  it('resistência não pega vantagem de teste', () => {
    expect(vantagensPara(lista, { em: 'resistencia', atributo: 'sab' }).condicionais.map((v) => v.origem)).not.toContain('Olfato Aguçado')
  })
})

describe('combinarModo', () => {
  it('soma vantagem ao modo manual e anula com desvantagem', () => {
    expect(combinarModo('normal', true)).toBe('vantagem')
    expect(combinarModo('desvantagem', true)).toBe('normal')
    expect(combinarModo('vantagem', true)).toBe('vantagem')
    expect(combinarModo('desvantagem', false)).toBe('desvantagem')
  })
})

describe('vantagens vindas de livros da nuvem', () => {
  it('ignora itens malformados', () => {
    const l = vantagensDaFicha([{ nome: 'X', vantagens: [{ em: 'ataque' }, null, { em: 'iniciativa' }, { em: 'teste', contra: 3 }] }, { nome: 'Y', vantagens: 'sim' }])
    expect(l.map((v) => `${v.origem}:${v.em}`)).toEqual(['X:iniciativa'])
  })
})

describe('desvantagens', () => {
  const lista = [
    { em: 'teste' as const, atributos: ['for' as const, 'des' as const], origem: 'Sem proficiência em Cota de malha' },
    { em: 'ataque' as const, contra: 'vê a fonte do medo', origem: 'Amedrontado' },
    { em: 'resistencia' as const, atributos: ['des' as const], origem: 'Impedido' },
  ]
  it('filtra por tipo e atributo, separando as condicionais', () => {
    expect(desvantagensPara(lista, { em: 'teste', atributo: 'for' }).sempre.map((d) => d.origem)).toEqual(['Sem proficiência em Cota de malha'])
    expect(desvantagensPara(lista, { em: 'teste', atributo: 'sab' }).sempre).toEqual([])
    expect(desvantagensPara(lista, { em: 'ataque', atributo: 'for' }).condicionais.map((d) => d.origem)).toEqual(['Amedrontado'])
    expect(desvantagensPara(lista, { em: 'resistencia', atributo: 'des' }).sempre.map((d) => d.origem)).toEqual(['Impedido'])
  })
  it('a iniciativa conta como teste de Destreza', () => {
    expect(desvantagensPara(lista, { em: 'iniciativa' }).sempre).toHaveLength(1)
  })
  it('vantagem e desvantagem se anulam, qualquer que seja o número de cada', () => {
    expect(modoDeD20('normal', false, true)).toBe('desvantagem')
    expect(modoDeD20('normal', true, true)).toBe('normal')
    expect(modoDeD20('vantagem', false, true)).toBe('normal')
    expect(modoDeD20('desvantagem', true, false)).toBe('normal')
    expect(modoDeD20('normal', false, false)).toBe('normal')
  })
})

describe('testes contra a morte', () => {
  it('só pega vantagem do tipo morte', () => {
    const l = vantagensDaFicha([
      { nome: 'Resistente', vantagens: [{ em: 'morte' }] },
      { nome: 'Serenidade', vantagens: [{ em: 'resistencia', contra: 'enfeitiçado' }] },
    ])
    expect(vantagensPara(l, { em: 'morte' }).sempre.map((v) => v.origem)).toEqual(['Resistente'])
    expect(vantagensPara(l, { em: 'resistencia', atributo: 'sab' }).sempre).toEqual([])
  })
})
