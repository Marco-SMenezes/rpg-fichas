import { describe, expect, it } from 'vitest'
import { criarEmNivel } from '../../../regras/dnd5e/motor/progressao'
import { criarPersonagem } from '../../../regras/dnd5e/motor/criacao'
import { obterClasse } from '../../../regras/dnd5e/dados'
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

describe('refazer equipamento na edição', () => {
  const guerreiro = { ...escolhas, classeId: 'guerreiro', especializacoes: [], periciasEscolhidas: [] as never[] }
  const refazer = (p: ReturnType<typeof criarPersonagem>, equipamento: Record<string, number>) => {
    const r = { ...rascunhoDaFicha(p), refazerEquipamento: true, equipamento }
    return aplicarEdicao(p, criarEmNivel({ ...r, atributosBase: atributosBase(r)! }, []), true)
  }
  const ids = (p: { inventario: { itemId: string | null }[] }) => p.inventario.map((i) => i.itemId)
  const ganho = { uid: 'ganho', itemId: null, nome: 'Anel do rei', quantidade: 1, peso: 0, equipado: false, notas: '' }

  it('a ficha nova registra o que veio da criação', () => {
    const p = criarPersonagem(guerreiro)
    expect(p.daCriacao).toEqual({ itens: Object.fromEntries(p.inventario.map((i) => [i.uid, i.quantidade])), moedas: p.moedas })
  })

  it('troca só o que veio da criação: item e moedas ganhos ficam', () => {
    const p0 = criarPersonagem(guerreiro)
    const p = { ...p0, inventario: [...p0.inventario, ganho], moedas: { ...p0.moedas, po: p0.moedas.po + 40 } }
    const nova = refazer(p, { [obterClasse('guerreiro').equipamentoEscolhas[0]!.id]: 1 })
    expect(nova.inventario).toContainEqual(ganho)
    expect(nova.moedas.po).toBe(p.moedas.po)
    expect(ids(nova)).not.toEqual(ids(p))
    expect(Object.keys(nova.daCriacao!.itens)).not.toContain('ganho')
    expect(nova.inventario.filter((i) => i.uid in p0.daCriacao!.itens)).toEqual([])
  })

  it('o que foi somado numa linha da criação (butim empilhado) fica', () => {
    const p0 = criarPersonagem(guerreiro)
    const alvo = p0.inventario[p0.inventario.length - 1]!
    const p = { ...p0, inventario: p0.inventario.map((i) => (i.uid === alvo.uid ? { ...i, quantidade: i.quantidade + 3 } : i)) }
    const nova = refazer(p, {})
    expect(nova.inventario.find((i) => i.uid === alvo.uid)?.quantidade).toBe(3)
  })

  it('moedas gastas continuam gastas, convertendo sem ficar negativo', () => {
    const p0 = criarPersonagem(guerreiro)
    expect(p0.moedas.po).toBeGreaterThanOrEqual(5)
    const p = { ...p0, moedas: { ...p0.moedas, po: 0, pp: 60 } }
    const nova = refazer(p, {})
    // gastou todo o ouro em po e tem 60 pp: continua valendo 6 po
    expect(nova.moedas.po * 100 + nova.moedas.pp * 10 + nova.moedas.pc).toBe(600)
  })

  it('armadura ganha e vestida continua: a nova entra sem vestir', () => {
    const p0 = criarPersonagem(guerreiro)
    const armadura = { ...ganho, uid: 'placas', itemId: 'placas', nome: 'Placas', equipado: true }
    const nova = refazer({ ...p0, inventario: [...p0.inventario, armadura] }, {})
    expect(nova.inventario.filter((i) => i.equipado && i.itemId !== 'escudo').map((i) => i.uid)).toEqual(['placas'])
  })

  it('ficha antiga, sem registro: troca inventário e moedas inteiros e passa a registrar', () => {
    const { daCriacao: _, ...antiga } = criarPersonagem(guerreiro)
    const p = { ...antiga, inventario: [...antiga.inventario, ganho], moedas: { ...antiga.moedas, po: 500 } }
    const nova = refazer(p, {})
    expect(nova.inventario).not.toContainEqual(ganho)
    expect(nova.moedas.po).toBeLessThan(500)
    expect(nova.daCriacao).toBeDefined()
  })
})

