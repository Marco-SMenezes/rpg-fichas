import { describe, expect, it } from 'vitest'
import type { ItemInventario } from '../tipos'
import { guardarItens, pesoDentro, podeGuardarEm, recipienteDe } from './recipientes'

const item = (uid: string, extra: Partial<ItemInventario> = {}): ItemInventario => ({
  uid,
  itemId: null,
  nome: uid,
  quantidade: 1,
  peso: 1,
  equipado: false,
  notas: '',
  ...extra,
})
const mochila = item('m', { itemId: 'mochila' })

describe('recipientes do catálogo', () => {
  it('mochila e bolsas já guardam, com a capacidade do livro', () => {
    const capacidade = (itemId: string, edicao: '2014' | '2024') => recipienteDe([], item('x', { itemId }), edicao)?.capacidade
    expect(capacidade('mochila', '2014')).toBe(15)
    expect(capacidade('algibeira', '2024')).toBe(3)
    expect(capacidade('saca', '2014')).toBe(13)
    expect(capacidade('saca', '2024')).toBe(15)
    expect(capacidade('cesta', '2014')).toBe(20)
    expect(capacidade('bau', '2024')).toBe(150)
    expect(capacidade('tocha', '2014')).toBeUndefined()
  })
  it('duas mochilas na mesma linha somam a capacidade', () => {
    expect(recipienteDe([], { ...mochila, quantidade: 2 }, '2014')?.capacidade).toBe(30)
  })
  it('o ajuste à mão e o "não guarda" valem mais que o catálogo', () => {
    const ajustada = { ...mochila, recipiente: { capacidade: 40, semPeso: true } }
    expect(recipienteDe([], ajustada, '2014')).toEqual({ capacidade: 40, semPeso: true })
    expect(recipienteDe([], { ...mochila, recipiente: null }, '2014')).toBeUndefined()
  })
  it('bolsa guardada dentro de outra não guarda nada enquanto está lá', () => {
    const bolsa = item('b', { itemId: 'algibeira', dentroDe: 'm' })
    expect(recipienteDe([mochila, bolsa], bolsa, '2014')).toBeUndefined()
    // Sobra de um recipiente que não existe mais não conta.
    expect(recipienteDe([bolsa], bolsa, '2014')?.capacidade).toBe(3)
  })
})

describe('guardar itens', () => {
  const espada = item('e', { itemId: 'espadaLonga' })
  const armadura = item('a', { itemId: 'cotaDeMalha', equipado: true })
  const bolsa = item('b', { itemId: 'algibeira' })
  const moeda = item('o', { dentroDe: 'b' })
  const inv = [mochila, espada, armadura, bolsa, moeda]
  it('oferece o que dá para guardar: nem armadura vestida, nem ele mesmo, nem bolsa cheia', () => {
    expect(podeGuardarEm(inv, mochila, '2014').map((i) => i.uid)).toEqual(['e', 'o'])
  })
  it('guardar tira a arma de uso e não mexe no resto', () => {
    const novo = guardarItens(inv, ['e'], 'm')
    expect(novo.find((i) => i.uid === 'e')).toMatchObject({ dentroDe: 'm', guardado: true })
    expect(novo.find((i) => i.uid === 'o')).toBe(moeda)
    expect(pesoDentro(novo, 'm')).toBe(1)
  })
})
