import { describe, expect, it } from 'vitest'
import { alternarOculta, moverSecao, normalizarOrganizacao, ORGANIZACAO_PADRAO } from './mesa'

describe('organização da Mesa do escudo', () => {
  it('sem nada salvo, a ordem padrão e nada oculto', () => {
    expect(normalizarOrganizacao(null)).toEqual(ORGANIZACAO_PADRAO)
    expect(ORGANIZACAO_PADRAO.ordem).toEqual(['combate', 'rolagens', 'notas'])
  })
  it('lixo, repetidos e ids desconhecidos são descartados; o que falta entra no fim', () => {
    const o = normalizarOrganizacao({ ordem: ['notas', 'notas', 'x', 7], ocultos: ['rolagens', 'rolagens', 'y'] })
    expect(o).toEqual({ ordem: ['notas', 'combate', 'rolagens'], ocultos: ['rolagens'] })
  })
  it('sobe e desce sem sair da lista', () => {
    const o = moverSecao(ORGANIZACAO_PADRAO, 'notas', -1)
    expect(o.ordem).toEqual(['combate', 'notas', 'rolagens'])
    expect(moverSecao(o, 'combate', -1)).toBe(o)
    expect(moverSecao(o, 'rolagens', 1)).toBe(o)
  })
  it('oculta e mostra', () => {
    const o = alternarOculta(ORGANIZACAO_PADRAO, 'rolagens')
    expect(o.ocultos).toEqual(['rolagens'])
    expect(alternarOculta(o, 'rolagens').ocultos).toEqual([])
  })
})
