import { describe, expect, it } from 'vitest'
import { versoesPerdedoras, type Linha } from './sincronizacao'

interface Ficha {
  id: string
  atualizadoEm: string
  pv: number
}
const f = (pv: number, hora: number): Ficha => ({ id: 'a', atualizadoEm: `2026-01-01T${hora}:00:00.000Z`, pv })
const nuvem = (x: Ficha): Linha<Ficha> => ({ id: x.id, dados: x, atualizado_em: x.atualizadoEm.replace('.000Z', '+00:00'), excluido: false })
const base = { a: [f(10, 10).atualizadoEm] }

describe('mudou aqui e na nuvem desde a última sincronização', () => {
  it('guarda a versão daqui quando a da nuvem é mais nova', () => {
    expect(versoesPerdedoras([f(5, 11)], [nuvem(f(8, 12))], base)).toEqual([f(5, 11)])
  })
  it('guarda a da nuvem quando a daqui é mais nova', () => {
    expect(versoesPerdedoras([f(5, 13)], [nuvem(f(8, 12))], base)).toEqual([f(8, 12)])
  })
  it('guarda a daqui quando a ficha foi excluída lá depois', () => {
    const excluida: Linha<Ficha> = { id: 'a', dados: null, atualizado_em: f(0, 12).atualizadoEm, excluido: true }
    expect(versoesPerdedoras([f(5, 11)], [excluida], base)).toEqual([f(5, 11)])
  })
  it('mudança de um lado só não gera cópia', () => {
    expect(versoesPerdedoras([f(5, 11)], [nuvem(f(10, 10))], base)).toEqual([])
    expect(versoesPerdedoras([f(10, 10)], [nuvem(f(8, 12))], base)).toEqual([])
  })
  it('um envio nosso cuja resposta se perdeu não conta como mudança de outro', () => {
    expect(versoesPerdedoras([f(3, 13)], [nuvem(f(5, 11))], { a: [...base.a, f(5, 11).atualizadoEm] })).toEqual([])
  })
  it('conteúdo igual não gera cópia, mesmo com data e ordem de campos diferentes', () => {
    const lá = { pv: 5, atualizadoEm: f(5, 12).atualizadoEm, id: 'a' }
    expect(versoesPerdedoras([f(5, 11)], [nuvem(lá)], base)).toEqual([])
  })
  it('sem registro da última sincronização não gera cópia', () => {
    expect(versoesPerdedoras([f(5, 11)], [nuvem(f(8, 12))], {})).toEqual([])
  })
})
