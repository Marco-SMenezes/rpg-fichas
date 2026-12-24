import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { obterAntecedente, obterRaca } from '../../../regras/dnd5e/dados'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import { criarEmNivel } from '../../../regras/dnd5e/motor/progressao'
import { descarregarLivro } from '../../../regras/dnd5e/registroDeLivros'
import { usarLivroDeTeste } from '../../../regras/dnd5e/testes/livroDeTeste'
import { niveisDoRascunho } from './niveis'
import { atributosBase, gravarRascunho, lerRascunho, rascunhoInicial } from './rascunho'

/** Sem conta o site só tem o SRD: o phb14 (Criminoso, Elfo da floresta) não está carregado. */
describe('criação de ficha sem conta (só SRD)', () => {
  beforeEach(() => {
    const guardado = new Map<string, string>()
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => guardado.get(k) ?? null,
      setItem: (k: string, v: string) => void guardado.set(k, v),
      removeItem: (k: string) => void guardado.delete(k),
    })
    descarregarLivro('phb14')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    usarLivroDeTeste()
  })

  const montar = (r: ReturnType<typeof rascunhoInicial>) => {
    const base = { for: 15, des: 14, con: 13, int: 12, sab: 10, car: 8 }
    return criarEmNivel({ ...r, nome: 'TESTE', atributosBase: base, metodoAtributos: 'manual' }, niveisDoRascunho(r))
  }

  it('o rascunho inicial só aponta para conteúdo que existe', () => {
    const r = rascunhoInicial()
    expect(() => obterAntecedente(r.antecedenteId)).not.toThrow()
    const raca = obterRaca(r.racaId)
    expect(r.subracaId === null || raca.subracas.some((s) => s.id === r.subracaId)).toBe(true)
  })

  it('cria e calcula uma ficha do início ao fim com as escolhas padrão', () => {
    const r = { ...rascunhoInicial(), classeId: 'guerreiro' }
    expect(atributosBase({ ...r, metodoAtributos: 'compra' })).not.toBeNull()
    const p = montar(r)
    expect(calcularFicha(p).pvMaximo).toBeGreaterThan(0)
  })

  it('rascunho antigo salvo com o antecedente e a subraça de livro abre sem quebrar', () => {
    gravarRascunho({ ...rascunhoInicial(), antecedenteId: 'criminoso', subracaId: 'elfo-floresta', nome: 'Lia' })
    const r = lerRascunho()
    expect(r.nome).toBe('Lia')
    expect(() => obterAntecedente(r.antecedenteId)).not.toThrow()
    expect(() => montar(r)).not.toThrow()
  })
})

describe('criação de ficha com o Livro do Jogador carregado', () => {
  it('continua começando por Elfo da floresta e Criminoso', () => {
    const r = rascunhoInicial()
    expect(r.antecedenteId).toBe('criminoso')
    expect(r.subracaId).toBe('elfo-floresta')
  })
})
