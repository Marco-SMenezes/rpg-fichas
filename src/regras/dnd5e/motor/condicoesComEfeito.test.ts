import { describe, expect, it } from 'vitest'
import { criarPersonagem } from './criacao'
import { calcularFicha } from './ficha'
import { alternarCondicao, aplicarDano, iniciarConcentracao, motivoParaNaoConjurar } from './progressao'

const base = criarPersonagem({
  nome: 'Teste',
  conceito: '',
  jogador: '',
  racaId: 'humano',
  subracaId: null,
  classeId: 'mago',
  subclasseId: null,
  antecedenteId: 'soldado',
  metodoAtributos: 'manual',
  atributosBase: { for: 10, des: 12, con: 12, int: 15, sab: 14, car: 10 },
  periciasEscolhidas: [],
  especializacoes: [],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
})

describe('condições com efeito', () => {
  it('Paralisado falha sozinho em Força e Destreza, e só nelas', () => {
    const f = calcularFicha(alternarCondicao(base, 'paralisado'))
    expect(f.falhasAutomaticas.map((x) => x.atributo)).toEqual(['for', 'des'])
    expect(f.falhasAutomaticas[0]!.origem).toBe('Paralisado')
    expect(calcularFicha(base).falhasAutomaticas).toEqual([])
  })
  it('Invisível dá vantagem nos ataques', () => {
    expect(calcularFicha(alternarCondicao(base, 'invisivel')).vantagemNosAtaques).toEqual(['Invisível'])
  })
  it('ficar incapacitado encerra a concentração; Envenenado não', () => {
    const concentrado = iniciarConcentracao(base, 'bencao')
    expect(alternarCondicao(concentrado, 'atordoado').estado.concentracao).toBeNull()
    expect(alternarCondicao(concentrado, 'envenenado').estado.concentracao).toBe('bencao')
  })
  it('cair a 0 PV encerra a concentração', () => {
    const concentrado = iniciarConcentracao(base, 'bencao')
    expect(aplicarDano(concentrado, 1).estado.concentracao).toBe('bencao')
    expect(aplicarDano(concentrado, 999).estado.concentracao).toBeNull()
  })
  it('incapacitado não conjura', () => {
    expect(motivoParaNaoConjurar(base)).toBeNull()
    expect(motivoParaNaoConjurar(alternarCondicao(base, 'paralisado'))).toContain('não pode conjurar')
  })
})
