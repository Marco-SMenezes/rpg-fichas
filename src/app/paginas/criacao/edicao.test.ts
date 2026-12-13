import { describe, expect, it } from 'vitest'
import { criarEmNivel } from '../../../regras/dnd5e/motor/progressao'
import { criarPersonagem } from '../../../regras/dnd5e/motor/criacao'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import { aplicarEdicao, rascunhoDaFicha } from './edicao'
import { niveisDoRascunho } from './niveis'
import { atributosBase } from './rascunho'

const escolhas = {
  nome: 'Lia',
  conceito: 'Batedora',
  jogador: 'Ana',
  racaId: 'elfo',
  subracaId: 'elfo-floresta',
  classeId: 'ladino',
  antecedenteId: 'criminoso',
  metodoAtributos: 'manual' as const,
  atributosBase: { for: 8, des: 16, con: 14, int: 12, sab: 13, car: 10 },
  periciasEscolhidas: ['acrobacia', 'investigacao', 'prestidigitacao', 'intuicao'] as never[],
  especializacoes: ['furtividade', 'prestidigitacao'] as never[],
  ferramentasEscolhidas: [],
  idiomasEscolhidos: [],
  equipamento: {},
}

describe('editar ficha existente', () => {
  it('o assistente preenchido refaz a mesma ficha (nível 1)', () => {
    const p = criarPersonagem(escolhas)
    const r = rascunhoDaFicha(p)
    const base = atributosBase(r)!
    expect(base).toEqual(p.atributosBase)
    const refeita = criarEmNivel({ ...r, atributosBase: base }, niveisDoRascunho(r))
    const nova = aplicarEdicao(p, refeita)
    expect(calcularFicha(nova)).toEqual(calcularFicha(p))
  })

  it('mantém o que não foi editado e só muda o que o assistente mudou', () => {
    const p0 = criarPersonagem(escolhas)
    const p = { ...p0, anotacoes: 'ouro escondido', xp: 123, moedas: { ...p0.moedas, po: 77 }, estado: { ...p0.estado, pvAtual: 5 } }
    const r = { ...rascunhoDaFicha(p), nome: 'Lia Folha', conceito: 'Outra' }
    const refeita = criarEmNivel({ ...r, atributosBase: atributosBase(r)! }, [])
    const nova = aplicarEdicao(p, refeita)
    expect(nova.id).toBe(p.id)
    expect(nova.nome).toBe('Lia Folha')
    expect(nova.anotacoes).toBe('ouro escondido')
    expect(nova.xp).toBe(123)
    expect(nova.moedas.po).toBe(77)
    expect(nova.estado.pvAtual).toBe(5)
    expect(nova.inventario).toEqual(p.inventario)
  })

  it('em nível acima do 1º refaz os níveis iguais, com os PV rolados', () => {
    const p1 = criarPersonagem(escolhas)
    const p = criarEmNivel(
      escolhas,
      [{ pv: 3, escolhas: {} }, { pv: 6, escolhas: {}, subclasseId: 'ladrao' }, { pv: 2, escolhas: {}, incremento: { des: 2 } }],
    )
    expect(p.nivel).toBe(4)
    const r = rascunhoDaFicha(p)
    const refeita = criarEmNivel({ ...r, atributosBase: atributosBase(r)! }, niveisDoRascunho(r))
    expect(refeita.pvPorNivel).toEqual(p.pvPorNivel)
    expect(refeita.incrementos).toEqual(p.incrementos)
    expect(calcularFicha(aplicarEdicao(p, refeita)).pvMaximo).toBe(calcularFicha(p).pvMaximo)
    expect(p1.nivel).toBe(1)
  })

  it('respeita a edição 2024 da ficha', () => {
    const p = { ...criarPersonagem(escolhas), edicao: '2024' as const }
    expect(rascunhoDaFicha(p).edicao).toBe('2024')
  })

  it('a vida atual não passa do novo máximo', () => {
    const p0 = criarPersonagem(escolhas)
    const p = { ...p0, estado: { ...p0.estado, pvAtual: 999 } }
    const r = rascunhoDaFicha(p)
    const nova = aplicarEdicao(p, criarEmNivel({ ...r, atributosBase: atributosBase(r)! }, []))
    expect(nova.estado.pvAtual).toBe(calcularFicha(nova).pvMaximo)
  })
})
