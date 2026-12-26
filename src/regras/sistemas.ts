/** O que cada sistema oferece à campanha. Um sistema novo entra aqui; o banco e as telas não conhecem as chaves. */
import { CAMPANHA_DND5E } from './dnd5e/campanha'

export interface OpcaoDeCampanha {
  /** Chave guardada em `campanhas.opcoes`. Nasce desligada, a menos que `padrao` diga o contrário. */
  chave: string
  rotulo: string
  ajuda: string
  /** Valor de quem nunca mexeu na opção (ausente = desligada). */
  padrao?: boolean
  /** Grupo de opções em que ao menos uma precisa ficar ligada (ex.: edições aceitas). */
  grupoComUma?: string
}

export interface LiberacaoDoMestre {
  /** Chave enviada no recado e contada em `liberacoes` na ficha. */
  chave: string
  rotulo: string
  /** Linha de explicação sob o nome, no menu do mestre. */
  detalhe: string
  valePara: (ficha: { classe: string | null }) => boolean
}

export interface RegrasDeCampanha {
  opcoes: OpcaoDeCampanha[]
  liberacoes: LiberacaoDoMestre[]
}

const SEM_REGRAS: RegrasDeCampanha = { opcoes: [], liberacoes: [] }
const POR_SISTEMA: Record<string, RegrasDeCampanha> = { dnd5e: CAMPANHA_DND5E }

export function regrasDeCampanha(sistema: string): RegrasDeCampanha {
  return POR_SISTEMA[sistema] ?? SEM_REGRAS
}
