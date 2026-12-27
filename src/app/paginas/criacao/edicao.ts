import { obterClasse } from '../../../regras/dnd5e/dados'
import { soltarInvocacoes } from '../../../regras/dnd5e/motor/invocacoes'
import { VALORES_PADRAO } from '../../../regras/dnd5e/dados/atributos'
import { custoCompraPontos } from '../../../regras/dnd5e/motor/criacao'
import { PONTOS_DISPONIVEIS } from '../../../regras/dnd5e/dados/atributos'
import { calcularFicha } from '../../../regras/dnd5e/motor/ficha'
import { refazerEquipamento } from '../../../regras/dnd5e/motor/refazerEquipamento'
import type { Atributo, Personagem, ValoresAtributos } from '../../../regras/dnd5e/tipos'
import { rascunhoInicial, type Atribuicao, type Rascunho } from './rascunho'

const ATRIBUTOS_DO_JOGO: Atributo[] = ['for', 'des', 'con', 'int', 'sab', 'car']

/**
 * Atributos da ficha como o assistente entende: compra de pontos quando os valores cabem nela; senão, o conjunto
 * dos seis valores da ficha (como numa rolagem), para o jogador poder trocar quais vão em cada atributo.
 */
function atributosParaOAssistente(base: ValoresAtributos): Pick<Rascunho, 'metodoAtributos' | 'compra' | 'rolagens' | 'atribuicao'> {
  const valores = ATRIBUTOS_DO_JOGO.map((a) => base[a])
  const custo = custoCompraPontos(base)
  if (custo !== null && custo <= PONTOS_DISPONIVEIS) {
    return { metodoAtributos: 'compra', compra: { ...base }, rolagens: [], atribuicao: semAtribuicao() }
  }
  const padrao = [...VALORES_PADRAO].sort((a, b) => a - b).join() === [...valores].sort((a, b) => a - b).join()
  const conjunto = padrao ? VALORES_PADRAO : valores
  const usados = new Set<number>()
  const atribuicao = Object.fromEntries(
    ATRIBUTOS_DO_JOGO.map((a) => {
      const i = conjunto.findIndex((v, idx) => v === base[a] && !usados.has(idx))
      usados.add(i)
      return [a, i]
    }),
  ) as Atribuicao
  return {
    metodoAtributos: padrao ? 'padrao' : 'rolagem',
    compra: rascunhoInicial().compra,
    rolagens: padrao ? [] : valores.map((total) => ({ dados: [], total })),
    atribuicao,
  }
}

function semAtribuicao(): Atribuicao {
  return { for: null, des: null, con: null, int: null, sab: null, car: null }
}

/** O assistente de criação preenchido com as escolhas de uma ficha que já existe. */
export function rascunhoDaFicha(p: Personagem): Rascunho {
  const classe = obterClasse(p.classeId)
  const r = rascunhoInicial()
  const doPrimeiro = classe.especializacao?.find((e) => e.nivel === 1)?.quantidade ?? 0
  const dosNiveis = classe.especializacao?.find((e) => e.nivel > 1)?.quantidade ?? 0
  const incrementos: Rascunho['incrementos'] = {}
  const talentosDeNivel: Rascunho['talentosDeNivel'] = {}
  for (const i of p.incrementos) {
    if (i.talento) talentosDeNivel[i.nivel] = { id: i.talento.id, escolhas: { ...i.talento.escolhas } }
    else incrementos[i.nivel] = { ...i.aumentos }
  }
  return {
    ...r,
    ...atributosParaOAssistente(p.atributosBase),
    edicao: p.edicao,
    nome: p.nome,
    conceito: p.conceito,
    jogador: p.jogador,
    retrato: p.retrato,
    racaId: p.racaId,
    subracaId: p.subracaId,
    classeId: p.classeId,
    subclasseId: p.subclasseId,
    antecedenteId: p.antecedenteId,
    aumentosDoAntecedente: p.aumentosDoAntecedente,
    talentoDoAntecedente: p.talentoDoAntecedente,
    escolhasRaciais: { ...p.escolhasRaciais },
    escolhasDeClasse: { ...p.escolhasDeClasse },
    periciasEscolhidas: [...p.periciasEscolhidas],
    especializacoes: p.especializacoes.slice(0, doPrimeiro),
    especializacoesExtras: p.especializacoes.slice(doPrimeiro, doPrimeiro + dosNiveis),
    ferramentasEscolhidas: [...p.ferramentasEscolhidas],
    idiomasEscolhidos: [...p.idiomasEscolhidos],
    historia: { ...p.historia },
    personalidade: { ...p.personalidade },
    nivel: p.nivel,
    pvModo: 'rolar',
    pvRolagens: [...p.pvPorNivel],
    incrementos,
    talentosDeNivel,
    magias: p.magias.map((m) => ({ ...m })),
    passo: 0,
    alcancado: 99,
  }
}

/**
 * Junta a ficha refeita pelo assistente com a ficha original. Do assistente vêm só as escolhas de construção; tudo o
 * que é da mesa (vida atual, XP, inventário, moedas, anotações, organização da ficha, liberações) continua como estava.
 * O inventário e as moedas só mudam quando o jogador pede para refazer o equipamento.
 */
export function aplicarEdicao(original: Personagem, refeita: Personagem, refazendoEquipamento = false): Personagem {
  const mudouDeClasse = original.classeId !== refeita.classeId || original.subclasseId !== refeita.subclasseId
  const novo: Personagem = {
    ...original,
    nome: refeita.nome,
    conceito: refeita.conceito,
    jogador: refeita.jogador,
    racaId: refeita.racaId,
    subracaId: refeita.subracaId,
    classeId: refeita.classeId,
    subclasseId: refeita.subclasseId,
    antecedenteId: refeita.antecedenteId,
    metodoAtributos: refeita.metodoAtributos,
    atributosBase: refeita.atributosBase,
    incrementos: refeita.incrementos,
    escolhasRaciais: refeita.escolhasRaciais,
    escolhasDeClasse: refeita.escolhasDeClasse,
    periciasEscolhidas: refeita.periciasEscolhidas,
    // Quem não trocou de classe já marcou as Especializações na aba Perícias: isso vale mais que o assistente.
    especializacoes: mudouDeClasse ? refeita.especializacoes : Array.from(new Set([...original.especializacoes, ...refeita.especializacoes])),
    ferramentasEscolhidas: refeita.ferramentasEscolhidas,
    idiomasEscolhidos: refeita.idiomasEscolhidos,
    pvPorNivel: refeita.pvPorNivel,
    magias: refeita.magias,
    historia: refeita.historia,
    personalidade: refeita.personalidade,
    ...(refazendoEquipamento ? refazerEquipamento(original, refeita) : {}),
  }
  if (refeita.aumentosDoAntecedente) novo.aumentosDoAntecedente = refeita.aumentosDoAntecedente
  else delete novo.aumentosDoAntecedente
  if (refeita.talentoDoAntecedente) novo.talentoDoAntecedente = refeita.talentoDoAntecedente
  else delete novo.talentoDoAntecedente
  if (refeita.retrato) novo.retrato = refeita.retrato
  else delete novo.retrato
  if (mudouDeClasse) {
    delete novo.opcionaisEmUso
    delete novo.maestriasEscolhidas
    novo.estado = soltarInvocacoes({ ...novo.estado, recursosGastos: {}, espacosGastos: [], concentracao: null })
  }
  // A vida atual não passa do novo máximo (a constituição ou a classe podem ter mudado).
  const maximo = calcularFicha(novo).pvMaximo
  if (novo.estado.pvAtual > maximo) novo.estado = { ...novo.estado, pvAtual: maximo }
  return novo
}
