/** O mapa do site: cada tela, com o que precisa estar guardado para ela ter o que mostrar. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Page } from '@playwright/test'
import { guardarFichaLivre, guardarFichas, guardarPersonagensDoMestre, guerreiro, personagemDoMestre } from '../e2e/fichas'
import { EU, ligarNuvem, OUTRO, participante } from '../e2e/nuvem-simulada'
import type { Personagem } from '../src/regras/dnd5e/tipos'
import { ligarLivros, SAIDA } from './apoio'

/** Fichas de nível 20 que a rodada de personagens deixou; sem elas, o guerreiro pronto. */
function fichas(): Personagem[] {
  const dir = join(SAIDA, 'fichas')
  const salvas = existsSync(dir) ? readdirSync(dir).map((a) => JSON.parse(readFileSync(join(dir, a), 'utf8')) as Personagem) : []
  const quero = ['guerreiro', 'mago', 'druida', 'bruxo-24', 'clerigo-24', 'monge-24']
  const escolhidas = salvas.filter((p) => quero.includes(p.classeId))
  return escolhidas.length ? escolhidas : [guerreiro(5)]
}

export interface Tela {
  nome: string
  rota: string
  preparar: (page: Page) => Promise<unknown>
}

export async function base(page: Page, comConta: boolean, mestre = true) {
  await ligarLivros(page)
  await guardarFichas(page, fichas())
  await guardarFichaLivre(page)
  await guardarPersonagensDoMestre(page, [personagemDoMestre('Capitã Lorna', 'npc'), personagemDoMestre('Ogro da ponte', 'inimigo')])
  const dono = mestre ? EU : OUTRO
  await ligarNuvem(page, {
    logado: comConta,
    campanhas: [{ id: 'c1', nome: 'A Mina Perdida', mestre: dono, tema: 'Fantasia', descricao: 'Uma mina abandonada.' }],
    membros: [
      { campanha_id: 'c1', usuario: OUTRO, apelido: 'Bia', personagem_nome: 'Bia', classe: 'Clérigo', nivel: 3 },
      ...(mestre ? [] : [{ campanha_id: 'c1', usuario: EU, apelido: 'Lia', personagem_nome: fichas()[0]!.nome }]),
    ],
    combates: [{}],
    participantes: [
      participante({ id: 'p1', nome: 'Lia', usuario: mestre ? OUTRO : EU }),
      participante({ id: 'p2', nome: 'Caio', usuario: OUTRO, pv: 0, iniciativa: 4 }),
    ],
  })
}

function tela(nome: string, rota: string, opcoes: { conta?: boolean; mestre?: boolean } = {}): Tela {
  return { nome, rota, preparar: (page) => base(page, opcoes.conta ?? true, opcoes.mestre ?? true) }
}

export function telas(): Tela[] {
  const ps = fichas()
  const conjurador = ps.find((p) => ['mago', 'clerigo-24', 'druida', 'bruxo-24'].includes(p.classeId)) ?? ps[0]!
  const druida = ps.find((p) => p.classeId.startsWith('druida'))
  const abas = ['geral', 'combate', 'pericias', 'magias', 'habilidades', 'inventario', 'historia']
  return [
    tela('Lista de personagens', '#/'),
    tela('Lista sem conta', '#/', { conta: false }),
    tela('Novo personagem sem conta', '#/novo', { conta: false }),
    ...abas.map((a) => tela(`Ficha: ${a}`, `#/p/${ps[0]!.id}/${a}`)),
    ...(conjurador === ps[0] ? [] : abas.map((a) => tela(`Ficha de conjurador: ${a}`, `#/p/${conjurador.id}/${a}`))),
    ...(druida ? [tela('Ficha de druida: combate', `#/p/${druida.id}/combate`)] : []),
    tela('Editar ficha', `#/p/${ps[0]!.id}/editar`),
    tela('Ficha personalizada', '#/livre/livre-1'),
    tela('Modelos', '#/modelos'),
    tela('Campanhas', '#/campanhas'),
    tela('Campanhas sem conta', '#/campanhas', { conta: false }),
    ...['', '/combate', '/anotacoes', '/escudo', '/trilhas', '/tesouro', '/mapas'].map((a) =>
      tela(`Campanha (mestre)${a || '/início'}`, `#/c/c1${a}`),
    ),
    ...['', '/combate', '/anotacoes'].map((a) => tela(`Campanha (jogador)${a || '/início'}`, `#/c/c1${a}`, { mestre: false })),
    tela('Elenco', '#/meus-personagens'),
    tela('Bestiário', '#/bestiario'),
    tela('Anotações', '#/anotacoes'),
    tela('Dados', '#/dados'),
    tela('Guia', '#/guia'),
    tela('Contas', '#/contas'),
    tela('Endereço que não existe', '#/nada'),
  ]
}
