import { afterEach, describe, expect, it, vi } from 'vitest'
import { lerRascunho } from './rascunho'
import { detalheDaOpcaoDeEquipamento } from './equipamento'

describe('detalhe da opção de equipamento inicial', () => {
  it('opção só de moedas (sem itens) não derruba a tela', () => {
    expect(detalheDaOpcaoDeEquipamento({ rotulo: 'C', itens: [] })).toBeUndefined()
  })

  it('opção com itens comuns não tem detalhe', () => {
    expect(detalheDaOpcaoDeEquipamento({ rotulo: 'A', itens: [{ itemId: 'espada-longa', quantidade: 1 }] })).toBeUndefined()
  })

  it('pacote mostra o que tem dentro', () => {
    expect(detalheDaOpcaoDeEquipamento({ rotulo: 'P', itens: [{ itemId: 'pacoteArtista', quantidade: 1 }] })).toContain(',')
  })
})

describe('leitura defensiva do rascunho salvo', () => {
  const guardar = (valor: unknown) => {
    const mem: Record<string, string> = { 'tomo:rascunho:v1': JSON.stringify(valor) }
    vi.stubGlobal('localStorage', { getItem: (k: string) => mem[k] ?? null, setItem: () => {}, removeItem: () => {} })
  }
  afterEach(() => vi.unstubAllGlobals())

  it('campo de tipo errado volta ao valor inicial em vez de derrubar a tela', () => {
    guardar({ nome: 'Fulano', equipamento: [1, 2], periciasEscolhidas: 'x', passo: 'oito' })
    const r = lerRascunho()
    expect(r.nome).toBe('Fulano')
    expect(r.equipamento).toEqual({})
    expect(r.periciasEscolhidas).toEqual([])
    expect(r.passo).toBe(0)
  })

  it('conteúdo que não é objeto vira rascunho novo', () => {
    guardar('lixo')
    expect(lerRascunho().nome).toBe('')
  })
})
