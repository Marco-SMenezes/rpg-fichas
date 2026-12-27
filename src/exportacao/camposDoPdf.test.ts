import { describe, expect, it } from 'vitest'
import { criarPersonagem, type EscolhasDeCriacao } from '../regras/dnd5e/motor/criacao'
import { camposDoPdf, sinal } from './camposDoPdf'

const escolhas: EscolhasDeCriacao = {
  nome: 'Kael',
  conceito: '',
  jogador: 'Marco',
  racaId: 'humano',
  subracaId: null,
  classeId: 'ladino',
  antecedenteId: 'criminoso',
  metodoAtributos: 'padrao',
  atributosBase: { for: 8, des: 15, con: 13, int: 10, sab: 12, car: 14 },
  periciasEscolhidas: ['acrobacia', 'furtividade', 'percepcao', 'enganacao'],
  especializacoes: ['furtividade', 'percepcao'],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}

describe('campos do PDF editável', () => {
  const p = criarPersonagem(escolhas, new Date('2026-01-01T00:00:00Z'))
  const { texto, marcadas } = camposDoPdf(p)

  it('identificação e atributos', () => {
    expect(texto['Nome do Personagem']).toBe('Kael')
    expect(texto['Classe & Nível']).toBe('Ladino 1')
    expect(texto['Destreza']).toBe('16')
    expect(texto['Modificador de Destreza']).toBe('+3')
    expect(texto['Nome do Jogador']).toBe('Marco')
  })

  it('perícias com Especialização mostram o bônus dobrado e a marcação', () => {
    expect(texto['Perícia - Furtividade']).toBe('+7')
    expect(texto['Perícia - Percepção']).toBe('+5')
    expect(marcadas).toContain('Check Box -Perícia - Furtividade')
    expect(texto['Sabedoria Passiva']).toBe('15')
  })

  it('resistências proficientes ficam marcadas', () => {
    expect(marcadas).toContain('Check Box - Teste de Resistência - Destreza')
    expect(marcadas).not.toContain('Check Box - Teste de Resistência - Força')
  })

  it('sinal', () => {
    expect(sinal(0)).toBe('+0')
    expect(sinal(-1)).toBe('-1')
  })
})

describe('texto de aparência', () => {
  it('junta todos os campos da seção Aparência e a descrição', async () => {
    const { textoDeAparencia } = await import('./camposDoPdf')
    const base = {
      idade: '19',
      genero: 'Masculino',
      altura: '',
      peso: '45',
      olhos: 'cinzentos',
      cabelo: '',
      pele: '',
      aparencia: 'Magro.',
      tendencia: '',
      objetivo: '',
      passado: '',
    }
    expect(textoDeAparencia(base)).toBe('Gênero: Masculino\nIdade: 19\nPeso: 45\nOlhos: cinzentos\n\nMagro.')
  })
})

describe('magias que não vêm da classe', () => {
  it('as do talento entram na página de magias, mesmo sem classe conjuradora', () => {
    const talento = { id: 'iniciado-em-magia', escolhas: { lista: 'mago', truque1: 'luz', truque2: 'maos-magicas', magia: 'escudo-arcano' } }
    const variante = criarPersonagem(
      {
        ...escolhas,
        racaId: 'humano-variante',
        escolhasRaciais: { aumentos: ['des', 'con'], pericias: ['historia'], ferramenta: '', ancestral: '', talento },
      },
      new Date('2026-01-01T00:00:00Z'),
    )
    const campos = camposDoPdf(variante)
    expect([campos.texto['Preces e Truques 1'], campos.texto['Preces e Truques 2']]).toEqual(['Luz', 'Mãos Mágicas'])
    expect(campos.texto['Nome da Magia 1.1']).toBe('Escudo Arcano')
    expect(campos.marcadas).toContain('Check Box Nome da Magia 1.1')
  })
})

describe('magias sempre preparadas', () => {
  it('as do domínio saem na página de magias, marcadas (Vida, 1º nível: Bênção e Curar Ferimentos)', () => {
    const clerigo = criarPersonagem(
      { ...escolhas, classeId: 'clerigo', subclasseId: 'vida', periciasEscolhidas: [], especializacoes: [] },
      new Date('2026-01-01T00:00:00Z'),
    )
    const campos = camposDoPdf({ ...clerigo, magias: [] })
    expect([campos.texto['Nome da Magia 1.1'], campos.texto['Nome da Magia 1.2']]).toEqual(['Bênção', 'Curar Ferimentos'])
    expect(campos.marcadas).toContain('Check Box Nome da Magia 1.1')
  })
})
