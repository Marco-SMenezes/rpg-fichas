import { describe, expect, it } from 'vitest'
import { camposDoResumo } from './resumo'
import { modeloDeExemplo, novoCampo, valoresIniciais, type FichaLivre, type Modelo } from './modelo'

const ficha = (m: Modelo, valores = valoresIniciais(m)): FichaLivre => ({
  id: 'f',
  modeloId: m.id,
  nome: 'Rocha',
  valores,
  criadoEm: '',
  atualizadoEm: '',
})

describe('camposDoResumo (o que a ficha personalizada mostra no resumo)', () => {
  it('modelo de exemplo: recursos com atual e máximo, números e fórmulas da primeira seção', () => {
    const m = modeloDeExemplo('2026-01-01T00:00:00.000Z')
    const r = camposDoResumo(m, ficha(m))
    expect(r.recursos.map((x) => x.rotulo)).toEqual(['Vida', 'Esforço'])
    expect(r.recursos[0]).toMatchObject({ atual: 15, maximo: 15 })
    expect(r.valores.map((x) => x.rotulo)).toEqual(['Nível', 'Defesa', 'Força', 'Agilidade', 'Mente', 'Presença'])
    expect(r.valores.find((x) => x.rotulo === 'Defesa')!.valor).toBe('12')
    expect(r.subtitulo).toBeNull()
  })

  it('o primeiro texto curto preenchido vira subtítulo', () => {
    const m = modeloDeExemplo()
    const conceito = m.campos.find((c) => c.rotulo === 'Conceito')!
    expect(camposDoResumo(m, ficha(m, { ...valoresIniciais(m), [conceito.id]: 'Detetive cética' })).subtitulo).toBe('Detetive cética')
  })

  it('fórmula com erro aparece como travessão; no máximo 3 recursos e 8 valores', () => {
    const m: Modelo = { ...modeloDeExemplo(), campos: [] }
    for (let i = 0; i < 5; i++) m.campos.push({ ...novoCampo(m, 'recurso', 'Principal', `R${i}`), expressao: '5' })
    for (let i = 0; i < 10; i++) m.campos.push(novoCampo(m, 'numero', 'Principal', `N${i}`))
    m.campos.push({ ...novoCampo(m, 'formula', 'Principal', 'Quebrada'), expressao: 'nao_existe + 1' })
    const r = camposDoResumo(m, ficha(m))
    expect(r.recursos).toHaveLength(3)
    expect(r.valores).toHaveLength(8)
    m.campos = m.campos.filter((c) => c.tipo !== 'numero')
    expect(camposDoResumo(m, ficha(m)).valores).toEqual([{ rotulo: 'Quebrada', valor: '—' }])
  })
})
