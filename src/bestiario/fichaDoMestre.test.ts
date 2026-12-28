import { describe, expect, it } from 'vitest'
import { CLASSES, RACAS } from '../regras/dnd5e/dados'
import { calcularFicha } from '../regras/dnd5e/motor/ficha'
import {
  atributosPadrao,
  gerarBloco,
  gerarPersonagem,
  opcoesDaEdicao,
  pedidoDaTroca,
  prioridadeDe,
  refazerFicha,
  sortearPedido,
} from './fichaDoMestre'

/** Aleatório repetível (LCG), para o teste não oscilar. */
const semente = (n: number) => () => {
  n = (n * 1664525 + 1013904223) % 4294967296
  return n / 4294967296
}

describe('personagem do mestre pelo motor da ficha', () => {
  it('há raças, classes e antecedentes de 2014 para sortear', () => {
    const o = opcoesDaEdicao('2014')
    expect(o.racas.length).toBeGreaterThan(5)
    expect(o.classes.length).toBe(12)
    expect(o.antecedentes.length).toBeGreaterThan(0)
  })

  it('o maior valor vai para o atributo mais importante da classe', () => {
    for (const c of CLASSES) {
      const a = atributosPadrao(c)
      expect(a[prioridadeDe(c)[0]!]).toBe(15)
      expect(Object.values(a).sort((x, y) => y - x)).toEqual([15, 14, 13, 12, 10, 8])
    }
  })

  it('gera uma ficha válida para toda classe e raça, em vários níveis', () => {
    let n = 0
    for (const classe of CLASSES) {
      for (const raca of RACAS) {
        for (const nivel of [1, 3, 8, 20]) {
          const a = semente(++n)
          const pedido = sortearPedido({ edicao: '2014', classeId: classe.id, racaId: raca.id, nivel }, a)
          const p = gerarPersonagem({ ...pedido, nome: 'Teste' }, a)
          const ficha = calcularFicha(p)
          expect(p.nivel, `${classe.id}/${raca.id}/${nivel}`).toBe(nivel)
          expect(ficha.pvMaximo).toBeGreaterThan(0)
          expect(ficha.ca.valor).toBeGreaterThanOrEqual(8)
        }
      }
    }
  })

  it('conjuradores saem com truques e magias da lista da classe', () => {
    const mago = gerarPersonagem({ ...sortearPedido({ edicao: '2014', classeId: 'mago', nivel: 5 }, semente(1)), nome: 'M' }, semente(2))
    const ficha = calcularFicha(mago)
    expect(ficha.conjuracao).not.toBeNull()
    expect(mago.magias.length).toBeGreaterThan(3)
  })
})

describe('bloco do personagem gerado', () => {
  it('guerreiro de nível 5: CA, vida, ataques, ND igual ao nível e pedido guardado', () => {
    const pedido = sortearPedido({ edicao: '2014', classeId: 'guerreiro', racaId: 'humano', nivel: 5 }, semente(3))
    const m = gerarBloco(pedido, 'aliado', semente(4))
    expect(m.origem).toBe('meu')
    expect(m.papel).toBe('aliado')
    expect(m.nd).toBe('5')
    expect(m.classe).toMatch(/^Guerreiro 5/)
    expect(m.ca).toBeGreaterThanOrEqual(10)
    expect(m.pv).toBeGreaterThan(30)
    expect(m.acoes.length).toBeGreaterThan(0)
    expect(m.acoes.some((a) => a.nome === 'Ataques Múltiplos')).toBe(true) // Ataque Extra no 5º nível
    expect(m.salvaguardas.for).toBeDefined()
    expect(m.dadosDeVida).toMatch(/^5d10(\+\d+)?$/)
    expect(m.geradoPor).toMatchObject({ classeId: 'guerreiro', racaId: 'humano', nivel: 5 })
    expect(m.tendencia).not.toBe('')
    expect(m.nome.length).toBeGreaterThan(1)
  })

  it('mago de nível 5: traço de Conjuração com CD, espaços e magias', () => {
    const m = gerarBloco(sortearPedido({ edicao: '2014', classeId: 'mago', nivel: 5 }, semente(5)), 'npc', semente(6))
    const c = m.tracos.find((t) => t.nome === 'Conjuração')
    expect(c).toBeDefined()
    expect(m.tracos.filter((t) => t.nome === 'Conjuração')).toHaveLength(1)
    expect(c!.texto).toMatch(/CD \d+/)
    expect(c!.texto).toMatch(/Truques:/)
    expect(m.nd).toBe('5')
  })

  it('cada edição só sorteia o que é dela', () => {
    const p = sortearPedido({ edicao: '2014' }, semente(9))
    expect(p.classeId.endsWith('-24')).toBe(false)
  })
})

describe('trocar raça ou classe de quem foi gerado', () => {
  const gerado = () => {
    const pedido = sortearPedido({ edicao: '2014', racaId: 'humano', classeId: 'bruxo', nivel: 3 }, semente(7))
    const m = gerarBloco({ ...pedido, nome: 'Rosa' }, 'npc', semente(8))
    return {
      ...m,
      tracos: [{ nome: 'Objetivo', texto: 'Quer voltar.' }, ...m.tracos, { nome: 'Segredo', texto: 'Escrito à mão.' }],
    }
  }
  const elfo = RACAS.find((r) => r.id === 'elfo')!

  it('sem troca não há o que atualizar', () => {
    expect(pedidoDaTroca(gerado(), semente(1))).toBeNull()
  })

  it('a ficha passa a ser da raça e da classe novas, mantendo o que é do personagem', () => {
    const antes = gerado()
    const m = { ...antes, subtipo: elfo.nome.toLowerCase(), classe: 'Patrulheiro' }
    const pedido = pedidoDaTroca(m, semente(2))!
    expect(pedido).toMatchObject({ racaId: 'elfo', classeId: 'patrulheiro', nivel: 3 })
    const novo = refazerFicha(m, pedido, semente(3))
    expect(novo.id).toBe(antes.id)
    expect(novo.nome).toBe('Rosa')
    expect(novo.tendencia).toBe(antes.tendencia)
    expect(novo.classe).toMatch(/^Patrulheiro 3/)
    expect(novo.geradoPor).toMatchObject({ racaId: 'elfo', classeId: 'patrulheiro' })
    const nomes = novo.tracos.map((t) => t.nome)
    expect(nomes).toContain('Objetivo')
    expect(nomes).toContain('Segredo')
    expect(nomes).not.toContain('Magia de Pacto')
    expect(pedidoDaTroca(novo, semente(4))).toBeNull()
  })
})
