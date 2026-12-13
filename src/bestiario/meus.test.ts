import { describe, expect, it } from 'vitest'
import { normalizarMonstro } from '../regras/dnd5e/dados/monstros/busca'
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'
import { exportarMonstros, importarMonstros, listarMeusMonstros, meusMonstros } from './meus'

const goblin = normalizarMonstro(
  {
    id: 'srd-goblin',
    nome: 'Goblin',
    nomeOriginal: 'Goblin',
    nd: '1/4',
    acoes: [{ nome: 'Cimitarra', texto: '+4 para acertar' }],
  },
  'srd',
) as Monstro

describe('meus monstros', () => {
  it('copiar do SRD cria um monstro meu', () => {
    const c = meusMonstros.copiar(goblin)
    expect(c.id).not.toBe(goblin.id)
    expect(c.id.startsWith('monstro-')).toBe(true)
    expect(c.origem).toBe('meu')
    expect(c.nome).toBe('Goblin (cópia)')
    expect(listarMeusMonstros().some((m) => m.id === c.id)).toBe(true)
  })

  it('arquivo de outro formato ou inválido não grava nada', () => {
    const antes = listarMeusMonstros().length
    expect(importarMonstros('{"formato":"tomo-modelo"}').ok).toBe(false)
    expect(importarMonstros('x').ok).toBe(false)
    expect(listarMeusMonstros()).toHaveLength(antes)
  })

  it('exportar e importar mantém as ações e dá ids novos', () => {
    const antes = listarMeusMonstros().length
    const texto = exportarMonstros([goblin, { ...goblin, id: 'srd-x', nome: 'Outro' }])
    const r = importarMonstros(texto)
    expect(r).toEqual({ ok: true, quantos: 2 })
    const novos = listarMeusMonstros().slice(0, 2)
    expect(listarMeusMonstros()).toHaveLength(antes + 2)
    expect(novos.every((m) => m.id.startsWith('monstro-') && m.origem === 'meu')).toBe(true)
    expect(novos.find((m) => m.nome === 'Goblin')?.acoes[0]?.nome).toBe('Cimitarra')
  })

  it('monstro de versão antiga (sem ações bônus) é lido com padrões', () => {
    const { acoesBonus: _, ...velho } = goblin
    expect(normalizarMonstro(velho, 'meu')?.acoesBonus).toEqual([])
  })

  it('excluir tira da lista', () => {
    const m = meusMonstros.novo()
    expect(m.nome).toBe('Novo personagem')
    meusMonstros.excluir(m.id)
    expect(listarMeusMonstros().some((x) => x.id === m.id)).toBe(false)
  })
})

describe('papel do personagem', () => {
  it('um personagem meu sem papel vira inimigo; NPC e aliado são mantidos', () => {
    expect(normalizarMonstro({ nome: 'X' }, 'meu')?.papel).toBe('inimigo')
    expect(normalizarMonstro({ nome: 'X', papel: 'npc' }, 'meu')?.papel).toBe('npc')
    expect(normalizarMonstro({ nome: 'X', papel: 'chefe' }, 'meu')?.papel).toBe('inimigo')
  })

  it('monstro do SRD não tem papel', () => {
    expect(normalizarMonstro({ nome: 'X', papel: 'aliado' }, 'srd')?.papel).toBeUndefined()
  })

  it('exportar e importar mantém o papel', () => {
    const aliado = normalizarMonstro({ nome: 'Capitã Lia', papel: 'aliado' }, 'meu') as Monstro
    const r = importarMonstros(exportarMonstros([aliado]))
    expect(r.ok).toBe(true)
    expect(listarMeusMonstros().find((m) => m.nome === 'Capitã Lia')?.papel).toBe('aliado')
  })

  it('importar um arquivo antigo, sem papel, dá inimigo', () => {
    const antigo = JSON.stringify({ formato: 'tomo-monstros', versao: 1, monstros: [{ nome: 'Ogro Velho', pv: 59 }] })
    expect(importarMonstros(antigo).ok).toBe(true)
    expect(listarMeusMonstros().find((m) => m.nome === 'Ogro Velho')?.papel).toBe('inimigo')
  })

  it('novo personagem vem como inimigo, e copiar do SRD também', () => {
    const novo = meusMonstros.novo()
    expect(novo.nome).toBe('Novo personagem')
    expect(novo.papel).toBe('inimigo')
    expect(meusMonstros.copiar(goblin).papel).toBe('inimigo')
  })

  it('as mensagens de erro da importação falam de personagens', () => {
    const r = importarMonstros('{"formato":"tomo-modelo"}')
    expect(r.ok).toBe(false)
    if (!r.ok) expect(r.erro).toBe('Este arquivo não é uma lista de personagens do Tomo.')
    const vazio = importarMonstros('{"formato":"tomo-monstros","monstros":[]}')
    expect(vazio.ok).toBe(false)
    if (!vazio.ok) expect(vazio.erro).toBe('Nenhum personagem encontrado no arquivo.')
  })
})
