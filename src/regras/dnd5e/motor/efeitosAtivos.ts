/** Efeitos temporários ligados na ficha: o que somam na CA, nas resistências e nos d20. Puro, para testar. */
import { EFEITO_ATIVO_POR_ID, type EfeitoAtivoDef, type RolagemComExtra } from '../dados/efeitosAtivos'
import type { EfeitoAtivo } from '../tipos'

export interface ExtraDeD20 {
  em: RolagemComExtra
  /** Parte a somar na expressão, com sinal ("+1d4"). */
  expressao: string
  origem: string
  /** Só vale nestas perícias. */
  pericias?: string[]
}

export interface EfeitosResolvidos {
  lista: { def: EfeitoAtivoDef; valor: number | null }[]
  ca: { bonus: number; nome: string }[]
  caBase13: boolean
  caMinima: number
  caMinima2024: number
  dobraDeslocamento: boolean
  resistencias: number
  d20: ExtraDeD20[]
}

export function resolverEfeitos(ativos: EfeitoAtivo[] | undefined): EfeitosResolvidos {
  const lista = (ativos ?? []).flatMap((a) => {
    const def = EFEITO_ATIVO_POR_ID[a.id]
    return def ? [{ def, valor: def.valor ? (def.valor.opcoes.includes(a.valor ?? -1) ? a.valor! : def.valor.padrao) : null }] : []
  })
  return {
    lista,
    ca: lista.filter((e) => e.def.ca).map((e) => ({ bonus: e.def.ca!, nome: e.def.nome })),
    caBase13: lista.some((e) => e.def.caBase13),
    caMinima: Math.max(0, ...lista.map((e) => e.def.caMinima ?? 0)),
    caMinima2024: Math.max(0, ...lista.map((e) => e.def.caMinima2024 ?? e.def.caMinima ?? 0)),
    dobraDeslocamento: lista.some((e) => e.def.dobraDeslocamento),
    resistencias: lista.reduce((n, e) => n + (e.def.resistencias !== undefined ? (e.valor ?? e.def.resistencias) : 0), 0),
    d20: lista.flatMap((e) =>
      e.def.d20 ? e.def.d20.em.map((em) => ({
            em,
            expressao: e.def.d20!.expressao.replace('{v}', String(e.valor ?? '')),
            origem: e.def.nome,
            ...(e.def.d20!.pericias ? { pericias: e.def.d20!.pericias } : {}),
          })) : [],
    ),
  }
}

/** A CA que o total não pode ficar abaixo (Pele-Casca). */
export const pisoDaCa = (e: EfeitosResolvidos, em2024: boolean): number => (em2024 ? e.caMinima2024 : e.caMinima)

/** A expressão com os dados extras dos efeitos ligados para este tipo de rolagem, e os nomes deles. */
export function comExtrasDeD20(expressao: string, extras: ExtraDeD20[], em: RolagemComExtra, pericia?: string): { expressao: string; origens: string[] } {
  const servem = extras.filter((x) => x.em === em && (!x.pericias || (pericia !== undefined && x.pericias.includes(pericia))))
  return { expressao: expressao + servem.map((x) => x.expressao).join(''), origens: servem.map((x) => x.origem) }
}

export function ligarEfeito(lista: EfeitoAtivo[] | undefined, id: string): EfeitoAtivo[] {
  const def = EFEITO_ATIVO_POR_ID[id]
  if (!def || (lista ?? []).some((e) => e.id === id)) return lista ?? []
  return [...(lista ?? []), { id, ...(def.valor ? { valor: def.valor.padrao } : {}) }]
}

export const desligarEfeito = (lista: EfeitoAtivo[] | undefined, id: string): EfeitoAtivo[] => (lista ?? []).filter((e) => e.id !== id)

export const mudarValorDoEfeito = (lista: EfeitoAtivo[] | undefined, id: string, valor: number): EfeitoAtivo[] =>
  (lista ?? []).map((e) => (e.id === id ? { ...e, valor } : e))
