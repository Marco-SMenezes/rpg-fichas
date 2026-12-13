import { describe, expect, it } from 'vitest'
import { normalizarMonstro } from '../regras/dnd5e/dados/monstros/busca'
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'
import { corpoDeCriatura, linhaDeSegredo, linhasDeAliados, linhasDeJogadores, linhasDeMonstros } from './combate'

const goblin = normalizarMonstro(
  { id: 'srd-goblin', nome: 'Goblin', ca: 15, pv: 7, dadosDeVida: '2d6', tipo: 'Humanoide', atributos: { des: 14 } },
  'srd',
) as Monstro

describe('combate na nuvem: linhas', () => {
  it('segredo do monstro leva vida, CA e a cópia do bloco', () => {
    expect(linhaDeSegredo(goblin, 9)).toEqual({ pv: 9, pv_max: 9, pv_temp: 0, ca: 15, condicoes: [], monstro: goblin })
  })
  it('monstros entram numerados, com Destreza no desempate e PV médio', () => {
    const l = linhasDeMonstros(goblin, 2, false, ['Goblin 1'])
    expect(l.map((x) => x.participante.nome)).toEqual(['Goblin 2', 'Goblin 3'])
    expect(l[0]!.participante).toMatchObject({ tipo: 'monstro', desempate: 2, resumo: 'Monstro · Humanoide', iniciativa: null })
    expect(l[0]!.participante).not.toHaveProperty('pv')
    expect(l.map((x) => x.segredo.pv)).toEqual([7, 7])
  })
  it('com rolar PV, usa os dados de vida', () => {
    const l = linhasDeMonstros(goblin, 1, true, [], () => 0)
    expect(l[0]!.segredo.pv).toBe(2)
  })
})

describe('foto do monstro no combate', () => {
  it('foto grande demais não vai para a linha (o banco recusaria)', () => {
    const comFoto = { ...goblin, foto: 'data:image/jpeg;base64,' + 'A'.repeat(70000) }
    expect(linhasDeMonstros(comFoto, 1, false, [])[0]!.participante.foto).toBeNull()
    const pequena = { ...goblin, foto: 'data:image/jpeg;base64,AAAA' }
    expect(linhasDeMonstros(pequena, 1, false, [])[0]!.participante.foto).toBe(pequena.foto)
  })
})

describe('jogadores no combate', () => {
  it('só manda colunas que a tabela tem (ficha do mestre como aliado trazia a CA junto)', () => {
    const linha = {
      personagem_id: 'pj-1',
      usuario: 'u',
      nome: 'Lia',
      resumo: 'Elfo · Ladino 1',
      foto: null,
      desempate: 3,
      pv: 9,
      pv_max: 9,
      pv_temp: 0,
      ca: 14,
    }
    const [l] = linhasDeJogadores('cb1', [linha])
    expect(Object.keys(l!).sort()).toEqual(
      [
        'ca',
        'combate_id',
        'condicoes',
        'desempate',
        'foto',
        'iniciativa',
        'nome',
        'personagem_id',
        'pv',
        'pv_max',
        'pv_temp',
        'resumo',
        'tipo',
        'usuario',
      ].sort(),
    )
  })
})

describe('corpo das criaturas enviado ao banco', () => {
  it('um monstro vira nome, resumo, foto, desempate, vida, CA e o bloco', () => {
    const [primeiro, segundo] = linhasDeMonstros(goblin, 2, false, []).map(corpoDeCriatura)
    expect(primeiro).toEqual({ nome: 'Goblin 1', resumo: 'Monstro · Humanoide', foto: null, desempate: 2, pv: 7, pv_max: 7, ca: 15, monstro: goblin })
    expect(segundo!.nome).toBe('Goblin 2')
  })

  it('aliados entram numerados, com o resumo "Aliado · tipo" e a vida visível (média ou rolada)', () => {
    const media = linhasDeAliados(goblin, 2, false, ['Goblin 1'])
    expect(media.map((a) => a.nome)).toEqual(['Goblin 2', 'Goblin 3'])
    expect(media[0]).toMatchObject({ resumo: 'Aliado · Humanoide', pv: 7, pv_max: 7, ca: 15, desempate: 2 })
    expect(media[0]!.monstro).toEqual(goblin)
    expect(linhasDeAliados(goblin, 1, true, [], () => 0)[0]!.pv).toBe(2)
  })
})
