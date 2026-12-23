import type { Modo } from '../../../rolagem/rolagem'
import type { Atributo, VantagemDeTraco } from '../tipos'

/** Uma vantagem de d20 que a ficha tem, com o nome da habilidade que a dá. */
export interface VantagemAtiva extends VantagemDeTraco {
  origem: string
}

/** O que está sendo rolado, para saber quais vantagens se aplicam. */
export interface AlvoDeRolagem {
  em: VantagemDeTraco['em']
  atributo?: Atributo
  /** Id da perícia, quando for teste de perícia. */
  pericia?: string
}

export interface VantagensDaRolagem {
  /** Valem sempre: a rolagem já sai com vantagem. */
  sempre: VantagemAtiva[]
  /** Valem só numa situação: o jogador diz se é o caso. */
  condicionais: VantagemAtiva[]
}

/** Junta as vantagens de todas as habilidades da ficha. */
export function vantagensDaFicha(habilidades: { nome: string; vantagens?: VantagemDeTraco[] }[]): VantagemAtiva[] {
  return habilidades.flatMap((h) => (h.vantagens ?? []).map((v) => ({ ...v, origem: h.nome })))
}

function serve(v: VantagemAtiva, alvo: AlvoDeRolagem): boolean {
  if (v.em !== alvo.em) return false
  if (v.em === 'iniciativa') return true
  if (v.em === 'resistencia') return !v.atributos || (alvo.atributo !== undefined && v.atributos.includes(alvo.atributo))
  // teste de atributo ou de perícia
  if (!v.pericias && !v.atributos) return true
  if (v.pericias && alvo.pericia !== undefined && v.pericias.includes(alvo.pericia)) return true
  return !!v.atributos && alvo.atributo !== undefined && v.atributos.includes(alvo.atributo)
}

export function vantagensPara(lista: VantagemAtiva[], alvo: AlvoDeRolagem): VantagensDaRolagem {
  const servem = lista.filter((v) => serve(v, alvo))
  return { sempre: servem.filter((v) => !v.contra), condicionais: servem.filter((v) => v.contra) }
}

/** Vantagem e desvantagem se anulam; várias vantagens contam como uma só (LdJ p. 173). */
export function combinarModo(manual: Modo, comVantagem: boolean): Modo {
  if (!comVantagem) return manual
  return manual === 'desvantagem' ? 'normal' : 'vantagem'
}
