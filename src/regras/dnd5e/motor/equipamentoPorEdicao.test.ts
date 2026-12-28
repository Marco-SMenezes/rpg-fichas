import { describe, expect, it } from 'vitest'
import { ARMAS, buscarItem, existeNaEdicao, itemDaEdicao, ITENS, pacotesDaEdicao, PACOTES } from '../dados/equipamento'
import { lojaDaEdicao, custoDasCompras } from '../loja'
import { descricaoDoItem } from '../../../app/paginas/ficha/blocos/descricaoDoItem'
import { itensDoCatalogo } from './criacao'
import { motivoDeBloqueio } from './progressao'

describe('equipamento por edição', () => {
  it('os kits de 2024 só trazem itens do catálogo e não mudam os de 2014', () => {
    for (const p of Object.values(pacotesDaEdicao('2024'))) for (const i of p.itens) expect(buscarItem(i.itemId), i.itemId).toBeDefined()
    expect(pacotesDaEdicao('2014')).toBe(PACOTES)
  })

  it('o kit de sacerdote de 2024 vem com água benta e o de 2014 com vestes e incenso', () => {
    const ids = (edicao: '2014' | '2024') => itensDoCatalogo([{ itemId: 'pacoteSacerdote', quantidade: 1 }], edicao).map((i) => i.itemId)
    expect(ids('2024')).toContain('aguaBenta')
    expect(ids('2014')).toContain('incenso')
    expect(ids('2014')).not.toContain('aguaBenta')
  })

  it('preços e armas mudam só na edição certa', () => {
    expect(custoDasCompras({ pacoteSacerdote: 1 }, '2014')).toBe(1900)
    expect(custoDasCompras({ pacoteSacerdote: 1 }, '2024')).toBe(3300)
    expect(custoDasCompras({ algibeira: 1 }, '2024')).toBe(50)
    expect(lojaDaEdicao('2014').some((i) => i.id === 'mosquete')).toBe(false)
    expect(lojaDaEdicao('2024').some((i) => i.id === 'mosquete')).toBe(true)
    expect(lojaDaEdicao('2024').some((i) => i.id === 'rede')).toBe(false)
    expect(itemDaEdicao(buscarItem('cordaCanhamo')!, '2024').peso).toBe(2.5)
    expect(buscarItem('cordaCanhamo')!.peso).toBe(5)
  })

  it('todo item do catálogo tem descrição nas edições em que existe', () => {
    for (const i of [...ARMAS, ...ITENS])
      for (const edicao of ['2014', '2024'] as const) if (existeNaEdicao(i, edicao)) expect(descricaoDoItem(i.id, edicao).length, i.id).toBeGreaterThan(1)
  })

  it('invocação que pede outra opção ou um truque de dano fica bloqueada sem eles', () => {
    const sedenta = { id: 'x', nome: 'X', resumo: '', exigeOpcao: { id: 'pacto-lamina', nome: 'Pacto da Lâmina' } }
    expect(motivoDeBloqueio(sedenta, 5, {})).toBe('Requer Pacto da Lâmina.')
    expect(motivoDeBloqueio(sedenta, 5, { invocacao1: 'pacto-lamina' })).toBeNull()
    const agonizante = { id: 'y', nome: 'Y', resumo: '', exigeUmaDasMagias: { ids: ['raio-mistico-24'], nome: 'um truque que cause dano' } }
    expect(motivoDeBloqueio(agonizante, 2, {}, ['luz-24'])).toBe('Requer um truque que cause dano.')
    expect(motivoDeBloqueio(agonizante, 2, {}, ['raio-mistico-24'])).toBeNull()
  })
})

describe('2024: veneno básico, óleo e Resiliente', () => {
  it('o texto de 2024 não é o de 2014', () => {
    expect(descricaoDoItem('venenoBasico', '2024')[0]).toContain('Ação bônus')
    expect(descricaoDoItem('venenoBasico', '2014')[0]).toContain('Constituição')
    expect(descricaoDoItem('oleo', '2024')[0]).toContain('resistência de Destreza')
    expect(descricaoDoItem('oleo', '2014')[0]).not.toContain('resistência de Destreza')
  })
})
