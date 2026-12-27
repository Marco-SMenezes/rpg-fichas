import { describe, expect, it } from 'vitest'
import { criarPersonagem } from './criacao'
import { calcularFicha } from './ficha'
import { comExtrasDeD20, ligarEfeito, resolverEfeitos } from './efeitosAtivos'
import { alternarEfeito, descansoCurto, descansoLongo, valorDoEfeito } from './progressao'
import type { Personagem } from '../tipos'

function ficha(classeId = 'clerigo'): Personagem {
  return criarPersonagem({
    nome: 'Teste',
    conceito: '',
    jogador: '',
    racaId: 'humano',
    subracaId: null,
    classeId,
    subclasseId: classeId === 'clerigo' ? 'vida' : null,
    antecedenteId: 'soldado',
    metodoAtributos: 'manual',
    atributosBase: { for: 10, des: 14, con: 12, int: 10, sab: 15, car: 10 },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
  })
}

describe('efeitos do Canalizar Divindade', () => {
  it('Arma Sagrada soma o Carisma escolhido nos ataques e Ataque Dirigido soma 10', () => {
    const p = alternarEfeito(alternarEfeito(ficha(), 'arma-sagrada'), 'ataque-dirigido')
    const { d20 } = resolverEfeitos(p.estado.efeitos)
    expect(comExtrasDeD20('1d20+5', d20, 'ataque').expressao).toBe('1d20+5+3+10')
    expect(comExtrasDeD20('1d20+5', d20, 'teste').expressao).toBe('1d20+5')
  })
})

describe('efeitos ativos', () => {
  it('Escudo da Fé soma 2 na CA e some ao descansar', () => {
    const p = ficha()
    const base = calcularFicha(p).ca.valor
    const com = alternarEfeito(p, 'escudo-da-fe')
    expect(calcularFicha(com).ca.valor).toBe(base + 2)
    expect(calcularFicha(com).ca.descricao).toContain('Escudo da Fé')
    expect(calcularFicha(descansoCurto(com, [])).ca.valor).toBe(base)
    expect(descansoLongo(com).estado.efeitos).toEqual([])
    expect(calcularFicha(alternarEfeito(com, 'escudo-da-fe')).ca.valor).toBe(base)
  })

  it('Armadura Arcana vira 13 + Des sem armadura e não vale com armadura', () => {
    const semArmadura = { ...ficha('mago'), inventario: [] }
    const f = calcularFicha(alternarEfeito(semArmadura, 'armadura-arcana'))
    expect(f.ca.valor).toBe(13 + 2)
    expect(f.ca.descricao).toContain('Armadura Arcana')
  })

  it('Aura de Proteção de aliado soma o valor escolhido nas resistências', () => {
    const p = ficha()
    const antes = calcularFicha(p).resistencias.sab.bonus
    const com = valorDoEfeito(alternarEfeito(p, 'aura-de-protecao'), 'aura-de-protecao', 4)
    expect(calcularFicha(com).resistencias.sab.bonus).toBe(antes + 4)
    expect(calcularFicha(com).resistencias.for.bonus).toBe(calcularFicha(p).resistencias.for.bonus + 4)
  })

  it('Bênção e inspiração entram como dados extras no tipo certo de rolagem', () => {
    let lista = ligarEfeito(undefined, 'bencao')
    lista = ligarEfeito(lista, 'inspiracao-bardo')
    const r = resolverEfeitos(lista)
    expect(comExtrasDeD20('1d20+5', r.d20, 'ataque')).toEqual({ expressao: '1d20+5+1d4+1d6', origens: ['Bênção', 'Inspiração de Bardo recebida'] })
    expect(comExtrasDeD20('1d20+5', r.d20, 'teste').expressao).toBe('1d20+5+1d6')
  })

  it('Perdição desconta 1d4', () => {
    const r = resolverEfeitos(ligarEfeito(undefined, 'perdicao'))
    expect(comExtrasDeD20('1d20', r.d20, 'resistencia').expressao).toBe('1d20-1d4')
  })

  it('id desconhecido de uma ficha antiga é ignorado', () => {
    expect(resolverEfeitos([{ id: 'nao-existe' }]).lista).toEqual([])
  })
})

describe('números do Canalizar Divindade', () => {
  it('Clérigo da Vida mostra a CD e a cura de Preservar a Vida', () => {
    const f = calcularFicha({ ...ficha(), nivel: 5 })
    const nomes = Object.fromEntries(f.extras.map((e) => [e.nome, e.valor]))
    expect(nomes['CD do Canalizar Divindade']).toBe('14')
    expect(nomes['Preservar a Vida: cura a distribuir']).toBe('25')
  })
})

describe('Enfeitiçado', () => {
  it('avisa que não pode atacar quem o enfeitiçou', () => {
    const p = ficha()
    const f = calcularFicha({ ...p, estado: { ...p.estado, condicoes: ['enfeiticado'] } })
    expect(f.avisos.some((a) => a.startsWith('Enfeitiçado'))).toBe(true)
  })
})

describe('Pele-Casca', () => {
  it('eleva a CA para o mínimo e some ao descansar', () => {
    const p = ficha()
    const base = calcularFicha(p).ca.valor
    const com = alternarEfeito(p, 'pele-casca')
    expect(calcularFicha(com).ca.valor).toBe(Math.max(base, 16))
    expect(calcularFicha(descansoLongo(com)).ca.valor).toBe(base)
  })
})

describe('Emissário da Paz', () => {
  it('soma 5 só nos testes de Persuasão', () => {
    const { d20 } = resolverEfeitos(alternarEfeito(ficha(), 'emissario-da-paz').estado.efeitos)
    expect(comExtrasDeD20('1d20+2', d20, 'teste', 'persuasao').expressao).toBe('1d20+2+5')
    expect(comExtrasDeD20('1d20+2', d20, 'teste', 'furtividade').expressao).toBe('1d20+2')
    expect(comExtrasDeD20('1d20+2', d20, 'teste').expressao).toBe('1d20+2')
  })
})

describe('Atleta Inigualável', () => {
  it('dá vantagem em Atletismo enquanto ligado e some ao descansar', () => {
    const p = alternarEfeito(ficha(), 'atleta-inigualavel')
    expect(calcularFicha(p).vantagens.some((v) => v.origem === 'Atleta Inigualável' && v.pericias?.includes('atletismo'))).toBe(true)
    expect(calcularFicha(descansoLongo(p)).vantagens.some((v) => v.origem === 'Atleta Inigualável')).toBe(false)
  })
})
