import { ANTECEDENTES, RACAS } from '../../../regras/dnd5e/dados'
import { VALORES_PADRAO } from '../../../regras/dnd5e/dados/atributos'
import { HISTORIA_VAZIA, PERSONALIDADE_VAZIA } from '../../../regras/dnd5e/dados/historia'
import type { EscolhasDeCriacao } from '../../../regras/dnd5e/motor/criacao'
import { ESCOLHAS_RACIAIS_VAZIAS } from '../../../regras/dnd5e/motor/criacao'
import type {
  Atributo,
  EscolhasRaciais,
  Personagem,
  Especializavel,
  Historia,
  Personalidade,
  ValoresAtributos,
  TalentoEscolhido,
} from '../../../regras/dnd5e/tipos'

import type { Compras } from '../../../regras/dnd5e/loja'

export type Atribuicao = Record<Atributo, number | null>

export interface Rascunho extends Omit<
  EscolhasDeCriacao,
  'atributosBase' | 'historia' | 'personalidade' | 'escolhasRaciais' | 'escolhasDeClasse' | 'armasEscolhidas' | 'comprarComOuro' | 'ouroRolado' | 'compras'
> {
  escolhasRaciais: EscolhasRaciais
  escolhasDeClasse: Record<string, string>
  armasEscolhidas: Record<string, string>
  comprarComOuro: boolean
  /** 0: ainda não rolou. */
  ouroRolado: number
  compras: Compras
  /** Editando: trocar o equipamento da criação em vez de manter o que está na ficha. */
  refazerEquipamento?: boolean
  historia: Historia
  personalidade: Personalidade
  /** Nível inicial (campanhas que começam acima do 1º). */
  nivel: number
  /** PV dos níveis acima do 1º: valor fixo ou rolagem. */
  pvModo: 'media' | 'rolar'
  /** Resultado do dado de vida por nível; índice 0 = 2º nível. */
  pvRolagens: number[]
  subclasseId: string | null
  /** Incremento de atributo escolhido em cada nível que dá incremento. */
  incrementos: Record<string, Partial<ValoresAtributos>>
  /** Talento no lugar do incremento, por nível (ausente = aumentar atributos). */
  talentosDeNivel: Record<string, TalentoEscolhido>
  /** Especializações ganhas acima do 1º nível (ladino: 6º). */
  especializacoesExtras: Especializavel[]
  /** Truques e magias escolhidos no passo Magias. */
  magias: Personagem['magias']
  passo: number
  /** Passo mais adiantado que o jogador já alcançou. */
  alcancado: number
  compra: ValoresAtributos
  /** Totais de 4d6 com os dados de cada rolagem. */
  rolagens: { dados: number[]; total: number }[]
  /** Para valores padrão e rolagem: índice do valor do conjunto usado em cada atributo. */
  atribuicao: Atribuicao
}

const VAZIA: Atribuicao = { for: null, des: null, con: null, int: null, sab: null, car: null }

/**
 * Origem de partida da criação. Sem livros da nuvem só existe o SRD (Alto elfo, Acólito); com o Livro do Jogador
 * carregado, continua o Elfo da floresta, Criminoso de sempre.
 */
function origemPadrao() {
  const elfo = RACAS.find((x) => x.id === 'elfo')
  const subracaId = elfo?.subracas.find((x) => x.id === 'elfo-floresta')?.id ?? elfo?.subracas[0]?.id ?? null
  const antecedenteId = ANTECEDENTES.find((x) => x.id === 'criminoso')?.id ?? ANTECEDENTES[0]!.id
  return { subracaId, antecedenteId }
}

export function rascunhoInicial(): Rascunho {
  const origem = origemPadrao()
  return {
    passo: 0,
    alcancado: 0,
    nome: '',
    conceito: '',
    jogador: '',
    racaId: 'elfo',
    subracaId: origem.subracaId,
    classeId: 'ladino',
    antecedenteId: origem.antecedenteId,
    metodoAtributos: 'compra',
    compra: { for: 8, des: 8, con: 8, int: 8, sab: 8, car: 8 },
    rolagens: [],
    atribuicao: { ...VAZIA },
    periciasEscolhidas: [],
    especializacoes: [],
    ferramentasEscolhidas: [],
    idiomasEscolhidos: [],
    equipamento: {},
    historia: { ...HISTORIA_VAZIA },
    personalidade: { ...PERSONALIDADE_VAZIA },
    escolhasRaciais: { ...ESCOLHAS_RACIAIS_VAZIAS },
    escolhasDeClasse: {},
    armasEscolhidas: {},
    comprarComOuro: false,
    ouroRolado: 0,
    compras: {},
    nivel: 1,
    pvModo: 'media',
    pvRolagens: [],
    subclasseId: null,
    incrementos: {},
    talentosDeNivel: {},
    especializacoesExtras: [],
    magias: [],
  }
}

export function conjuntoDeValores(r: Rascunho): number[] {
  return r.metodoAtributos === 'rolagem' ? r.rolagens.map((x) => x.total) : VALORES_PADRAO
}

/** Atributos base a partir do método escolhido; null se faltar atribuir algum. */
export function atributosBase(r: Rascunho): ValoresAtributos | null {
  if (r.metodoAtributos === 'compra') return r.compra
  const valores = conjuntoDeValores(r)
  const base = {} as ValoresAtributos
  for (const [atributo, indice] of Object.entries(r.atribuicao) as [Atributo, number | null][]) {
    if (indice === null || valores[indice] === undefined) return null
    base[atributo] = valores[indice]
  }
  return base
}

const CHAVE = 'tomo:rascunho:v1'

export function lerRascunho(): Rascunho {
  try {
    const bruto = localStorage.getItem(CHAVE)
    if (bruto) {
      const inicial = rascunhoInicial()
      const lido: unknown = JSON.parse(bruto)
      if (typeof lido !== 'object' || lido === null || Array.isArray(lido)) return rascunhoInicial()
      const salvo = lido as Partial<Rascunho>
      const sane = <T>(valor: unknown, padrao: T): T =>
        typeof valor === typeof padrao && valor !== null && Array.isArray(valor) === Array.isArray(padrao) ? (valor as T) : padrao
      // Raça, subraça ou antecedente que não existe mais (ou que só vem de um livro que não está carregado) quebraria a criação
      const raca = RACAS.find((x) => x.id === salvo.racaId)
      const racaValida = raca ? {} : { racaId: inicial.racaId, subracaId: inicial.subracaId }
      const subracaValida =
        raca && salvo.subracaId != null && !raca.subracas.some((x) => x.id === salvo.subracaId) ? { subracaId: raca.subracas[0]?.id ?? null } : {}
      const antecedenteValido = ANTECEDENTES.some((x) => x.id === salvo.antecedenteId) ? {} : { antecedenteId: inicial.antecedenteId }
      return {
        ...inicial,
        ...salvo,
        ...racaValida,
        ...subracaValida,
        ...antecedenteValido,
        historia: { ...inicial.historia, ...salvo.historia },
        personalidade: { ...inicial.personalidade, ...salvo.personalidade },
        escolhasRaciais: { ...inicial.escolhasRaciais, ...salvo.escolhasRaciais },
        // campos que as telas percorrem: um valor de tipo errado derrubaria a tela
        equipamento: sane(salvo.equipamento, inicial.equipamento),
        armasEscolhidas: sane(salvo.armasEscolhidas, inicial.armasEscolhidas),
        comprarComOuro: sane(salvo.comprarComOuro, inicial.comprarComOuro),
        ouroRolado: sane(salvo.ouroRolado, inicial.ouroRolado),
        compras: sane(salvo.compras, inicial.compras),
        escolhasDeClasse: sane(salvo.escolhasDeClasse, inicial.escolhasDeClasse),
        incrementos: sane(salvo.incrementos, inicial.incrementos),
        talentosDeNivel: sane(salvo.talentosDeNivel, inicial.talentosDeNivel),
        periciasEscolhidas: sane(salvo.periciasEscolhidas, inicial.periciasEscolhidas),
        especializacoes: sane(salvo.especializacoes, inicial.especializacoes),
        ferramentasEscolhidas: sane(salvo.ferramentasEscolhidas, inicial.ferramentasEscolhidas),
        idiomasEscolhidos: sane(salvo.idiomasEscolhidos, inicial.idiomasEscolhidos),
        magias: sane(salvo.magias, inicial.magias),
        pvRolagens: sane(salvo.pvRolagens, inicial.pvRolagens),
        passo: sane(salvo.passo, inicial.passo),
        alcancado: sane(salvo.alcancado, inicial.alcancado),
      }
    }
  } catch {
    /* rascunho ilegível: começa do zero */
  }
  return rascunhoInicial()
}

export function gravarRascunho(r: Rascunho | null) {
  try {
    if (r) localStorage.setItem(CHAVE, JSON.stringify(r))
    else localStorage.removeItem(CHAVE)
  } catch {
    /* sem armazenamento */
  }
}
