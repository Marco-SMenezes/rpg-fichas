import { describe, expect, it } from 'vitest'
import type { Personagem } from '../tipos'
import {
  SEM_MOEDAS,
  aplicarAtribuicao,
  aplicarEntregaDeTesouro,
  buscarNoCatalogo,
  contarDados,
  danoValido,
  montarDano,
  dividirMoedas,
  itemDoCatalogo,
  receberEntrega,
  repartirQuantidade,
  valorEmPo,
  type ItemDoButim,
} from './tesouro'

const base = { inventario: [], moedas: { pc: 1, pp: 2, pe: 3, po: 4, pl: 5 } } as unknown as Personagem
const poção: ItemDoButim = { uid: 'a', nome: 'Poção de cura', quantidade: 2, peso: 0.25 }
const espada: ItemDoButim = {
  uid: 'b',
  nome: 'Espada longa +1',
  quantidade: 1,
  peso: 1.5,
  itemId: 'espada-longa',
  magico: { raridade: 'incomum', sintonia: false, sintonizado: true, bonus: 1 },
}

describe('dividirMoedas', () => {
  it('divide cada tipo e deixa a sobra', () => {
    const { porPessoa, sobra } = dividirMoedas({ pc: 0, pp: 1150, pe: 0, po: 420, pl: 30 }, 4)
    expect(porPessoa).toEqual({ pc: 0, pp: 287, pe: 0, po: 105, pl: 7 })
    expect(sobra).toEqual({ pc: 0, pp: 2, pe: 0, po: 0, pl: 2 })
  })
  it('uma pessoa leva tudo; zero pessoas não quebra', () => {
    expect(dividirMoedas({ ...SEM_MOEDAS, po: 9 }, 1).porPessoa.po).toBe(9)
    expect(dividirMoedas({ ...SEM_MOEDAS, po: 9 }, 0).porPessoa.po).toBe(9)
  })
})

describe('repartirQuantidade', () => {
  it('a soma fecha e quem vem primeiro leva o resto', () => {
    expect(repartirQuantidade(10, 4)).toEqual([3, 3, 2, 2])
    expect(repartirQuantidade(2, 4)).toEqual([1, 1, 0, 0])
  })
})

describe('valorEmPo', () => {
  it('converte moedas e soma gemas', () => {
    expect(valorEmPo({ pc: 100, pp: 10, pe: 2, po: 5, pl: 1 }, [{ uid: 'g', nome: 'Ágata', quantidade: 3, peso: 0, valorPo: 10 }])).toBe(48)
  })
})

describe('aplicarAtribuicao', () => {
  it('entrega por pessoa e devolve o que sobra', () => {
    const { entregas, restantes } = aplicarAtribuicao([poção, espada], { a: { kael: 1 }, b: { mira: 1 } })
    expect(entregas.kael).toEqual([{ ...poção, quantidade: 1 }])
    expect(entregas.mira).toEqual([espada])
    expect(restantes).toEqual([{ ...poção, quantidade: 1 }])
  })
  it('não entrega mais do que existe', () => {
    const { entregas, restantes } = aplicarAtribuicao([poção], { a: { kael: 2, mira: 2 } })
    expect(entregas.kael?.[0]?.quantidade).toBe(2)
    expect(entregas.mira).toBeUndefined()
    expect(restantes).toEqual([])
  })
})

describe('receberEntrega', () => {
  it('soma moedas e põe o item mágico na mochila, sem sintonizar', () => {
    const p = receberEntrega(base, { moedas: { ...SEM_MOEDAS, po: 105 }, itens: [espada] })
    expect(p.moedas).toEqual({ pc: 1, pp: 2, pe: 3, po: 109, pl: 5 })
    expect(p.inventario).toHaveLength(1)
    expect(p.inventario[0]!).toMatchObject({ nome: 'Espada longa +1', itemId: 'espada-longa', equipado: false, guardado: true })
    expect(p.inventario[0]!.magico?.sintonizado).toBe(false)
  })
  it('itens comuns iguais somam a quantidade; mágicos ficam em linhas separadas', () => {
    const um = receberEntrega(base, { moedas: SEM_MOEDAS, itens: [poção] })
    const dois = receberEntrega(um, { moedas: SEM_MOEDAS, itens: [poção, espada, espada] })
    expect(dois.inventario.find((i) => i.nome === 'Poção de cura')?.quantidade).toBe(4)
    expect(dois.inventario.filter((i) => i.nome === 'Espada longa +1')).toHaveLength(2)
  })
  it('não altera a ficha original', () => {
    const p = receberEntrega(base, { moedas: { ...SEM_MOEDAS, po: 1 }, itens: [poção] })
    expect(p).not.toBe(base)
    expect(base.inventario).toHaveLength(0)
    expect(base.moedas.po).toBe(4)
  })
})

describe('aplicarEntregaDeTesouro', () => {
  const entrega = { id: 7, moedas: { ...SEM_MOEDAS, po: 10 }, itens: [poção] }
  it('aplica uma vez e anota o id na ficha', () => {
    const { ficha, mudou } = aplicarEntregaDeTesouro(base, entrega)
    expect(mudou).toBe(true)
    expect(ficha.moedas.po).toBe(14)
    expect(ficha.entregasDeTesouroAplicadas).toEqual([7])
  })
  it('a mesma entrega de novo não soma outra vez', () => {
    const { ficha } = aplicarEntregaDeTesouro(base, entrega)
    const de_novo = aplicarEntregaDeTesouro(ficha, entrega)
    expect(de_novo.mudou).toBe(false)
    expect(de_novo.ficha).toBe(ficha)
  })
  it('guarda só os 50 ids mais recentes', () => {
    let f = base
    for (let id = 1; id <= 55; id++) f = aplicarEntregaDeTesouro(f, { ...entrega, id }).ficha
    expect(f.entregasDeTesouroAplicadas).toHaveLength(50)
    expect(f.entregasDeTesouroAplicadas?.[0]).toBe(6)
  })
})

describe('catálogo', () => {
  it('busca sem acento nem caixa, em ordem alfabética', () => {
    expect(buscarNoCatalogo('ESPADA').map((i) => i.nome)).toContain('Espada longa')
    expect(buscarNoCatalogo('cota de').map((i) => i.id)).toContain('cotaDeMalha')
    expect(buscarNoCatalogo('')).toHaveLength(40)
    expect(buscarNoCatalogo('xyzxyz')).toEqual([])
  })
  it('monta o item do butim com peso, preço e id do livro', () => {
    const i = itemDoCatalogo('adaga', 3)!
    expect(i).toMatchObject({ nome: 'Adaga', quantidade: 3, peso: 0.5, valorPo: 2, itemId: 'adaga' })
    expect(itemDoCatalogo('nao-existe')).toBeNull()
  })
})

describe('dano por dados', () => {
  it('monta o dano com os dados maiores primeiro', () => {
    expect(montarDano({ 6: 1 })).toBe('1d6')
    expect(montarDano({ 4: 1, 8: 2 })).toBe('2d8+1d4')
    expect(montarDano({})).toBe('')
    expect(montarDano({ 6: 0, 4: 1 })).toBe('1d4')
  })
  it('conta os dados de um dano e ignora o que não é só dado', () => {
    expect(contarDados('2d6+1d4')).toEqual({ 6: 2, 4: 1 })
    expect(contarDados('1d8+3')).toEqual({})
    expect(contarDados('')).toEqual({})
  })
  it('valida o dano', () => {
    expect(danoValido('1d8')).toBe(true)
    expect(danoValido('2d6+1d4')).toBe(true)
    for (const ruim of ['', '1d7', 'd8', '1d8+3', '0d6', '1d6+', '1d20', 'abc', '1d6+1d6+1d6+1d6+1d6']) expect(danoValido(ruim)).toBe(false)
  })
  it('a arma própria vai para o inventário, sem mexer no butim', () => {
    const arma = {
      categoria: 'marcial' as const,
      alcance: 'corpo' as const,
      dano: '1d8+1d6',
      tipoDano: 'cortante' as const,
      propriedades: ['leve' as const],
    }
    const p = receberEntrega(base, { moedas: SEM_MOEDAS, itens: [{ uid: 'x', nome: 'Lâmina viva', quantidade: 1, peso: 1, arma }] })
    expect(p.inventario[0]!.arma).toEqual(arma)
    expect(p.inventario[0]!.arma).not.toBe(arma)
    expect(itemDoCatalogo('espadaLonga')!.arma).toMatchObject({ dano: '1d8', tipoDano: 'cortante', alcance: 'corpo', categoria: 'marcial' })
    expect(itemDoCatalogo('mochila')?.arma).toBeUndefined()
  })
})

describe('arma com dano alterado pelo mestre', () => {
  it('não se junta à arma comum da mochila (o dano alterado se perderia)', () => {
    const comum = itemDoCatalogo('espadaLonga')!
    const alterada: ItemDoButim = { ...comum, uid: 'z', arma: { ...comum.arma!, dano: '1d8+1d4' } }
    const p = receberEntrega(base, { moedas: SEM_MOEDAS, itens: [comum] })
    const depois = receberEntrega(p, { moedas: SEM_MOEDAS, itens: [alterada] })
    expect(depois.inventario.map((i) => i.arma?.dano ?? null)).toEqual(['1d8', '1d8+1d4'])
    // Iguais continuam somando, também com o item que veio sem a arma escrita (o do equipamento inicial).
    const semArma = { ...p, inventario: p.inventario.map(({ arma: _, ...i }) => i) }
    expect(receberEntrega(semArma, { moedas: SEM_MOEDAS, itens: [comum] }).inventario.map((i) => i.quantidade)).toEqual([2])
  })
})
