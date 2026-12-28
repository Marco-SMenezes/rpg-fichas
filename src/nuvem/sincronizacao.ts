/**
 * Regras puras da sincronização aparelho ⇄ nuvem (Etapa 2).
 *
 * Cada ficha tem `atualizadoEm`. Para cada id, a versão mais recente vence,
 * seja ela uma ficha, seja uma exclusão. Exclusões feitas no aparelho ficam
 * guardadas como "lápides" (id → data) até chegarem à nuvem; na nuvem, a
 * linha fica com `excluido = true` para os outros aparelhos também apagarem.
 */
import type { Personagem } from '../regras/dnd5e/tipos'

/** O que a sincronização precisa saber de cada item: id e data da última mudança. */
export interface Entidade {
  id: string
  atualizadoEm: string
}

/** Linha da tabela `personagens` no Supabase (sem a coluna `dono`, que o banco preenche). */
export interface Linha<T = Personagem> {
  id: string
  dados: T | null
  atualizado_em: string
  excluido: boolean
}

/** Lápides: id da ficha excluída → quando foi excluída. */
export type Exclusoes = Record<string, string>

export interface ResultadoMescla<T extends Entidade = Personagem> {
  /** Lista local depois de aplicar o que veio da nuvem. */
  locais: T[]
  /** Linhas a gravar na nuvem (fichas novas, alteradas ou excluídas aqui). */
  enviar: Linha<T>[]
  /** Ids alterados localmente por causa da nuvem. */
  alteradosAqui: string[]
}

interface Versao<T> {
  quando: number
  ficha: T | null
}

function tempo(iso: string): number {
  const t = Date.parse(iso)
  return Number.isNaN(t) ? 0 : t
}

export function linhaDe<T extends Entidade>(p: T): Linha<T> {
  return { id: p.id, dados: p, atualizado_em: p.atualizadoEm, excluido: false }
}

export function linhaExcluida<T>(id: string, quando: string): Linha<T> {
  return { id, dados: null, atualizado_em: quando, excluido: true }
}

/**
 * Junta as fichas do aparelho com as da nuvem. Não mexe em nada: devolve a nova
 * lista local e o que precisa subir. Empate de data não muda nada.
 */
export function mesclar<T extends Entidade = Personagem>(locais: T[], exclusoes: Exclusoes, remotos: Linha<T>[]): ResultadoMescla<T> {
  const aqui = new Map<string, Versao<T>>()
  for (const [id, quando] of Object.entries(exclusoes)) aqui.set(id, { quando: tempo(quando), ficha: null })
  for (const p of locais) {
    const lapide = aqui.get(p.id)
    // Uma ficha com o mesmo id de uma lápide só existe se foi recriada depois.
    if (!lapide || tempo(p.atualizadoEm) >= lapide.quando) aqui.set(p.id, { quando: tempo(p.atualizadoEm), ficha: p })
  }
  const la = new Map<string, Versao<T>>()
  for (const r of remotos) la.set(r.id, { quando: tempo(r.atualizado_em), ficha: r.excluido ? null : r.dados })

  const enviar: Linha<T>[] = []
  const alteradosAqui: string[] = []
  const vindas: T[] = []
  const removidas = new Set<string>()
  const trocadas = new Map<string, T>()

  for (const id of new Set([...aqui.keys(), ...la.keys()])) {
    const a = aqui.get(id)
    const r = la.get(id)
    if (a && (!r || a.quando > r.quando)) {
      // O aparelho tem a versão mais nova. Exclusão de algo que nunca subiu não precisa ir.
      if (a.ficha) enviar.push(linhaDe(a.ficha))
      else if (r) enviar.push(linhaExcluida<T>(id, exclusoes[id] ?? new Date(a.quando).toISOString()))
    } else if (r && (!a || r.quando > a.quando)) {
      // A nuvem tem a versão mais nova.
      const temLocal = locais.some((p) => p.id === id)
      if (r.ficha) {
        if (temLocal) trocadas.set(id, r.ficha)
        else vindas.push(r.ficha)
        alteradosAqui.push(id)
      } else if (temLocal) {
        removidas.add(id)
        alteradosAqui.push(id)
      }
    }
  }

  const resultado = locais.filter((p) => !removidas.has(p.id)).map((p) => trocadas.get(p.id) ?? p)
  vindas.sort((x, y) => tempo(y.atualizadoEm) - tempo(x.atualizadoEm))
  return { locais: [...vindas, ...resultado], enviar, alteradosAqui }
}

/**
 * O que já se sabe que está na nuvem, por id: a data da última sincronização confirmada, seguida das datas dos
 * envios que ficaram sem resposta.
 */
export type Base = Record<string, string[]>

/** Comparação sem depender da ordem dos campos (o banco reordena o jsonb) nem da data da mudança. */
function conteudo(x: unknown): string {
  return JSON.stringify(x, (chave, v: unknown) => {
    if (chave === 'atualizadoEm') return undefined
    if (!v || typeof v !== 'object' || Array.isArray(v)) return v
    return Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
  })
}

/**
 * Itens que mudaram aqui e na nuvem desde a última sincronização (ex.: mexidos sem internet enquanto outro
 * aparelho mexia na mesma ficha). `mesclar` fica com a versão mais nova; aqui voltam as que seriam perdidas.
 */
export function versoesPerdedoras<T extends Entidade>(locais: T[], remotos: Linha<T>[], base: Base): T[] {
  const perdidas: T[] = []
  for (const r of remotos) {
    const local = locais.find((p) => p.id === r.id)
    const sabidas = base[r.id]?.map(tempo)
    if (!local || !sabidas?.length) continue
    const daqui = tempo(local.atualizadoEm)
    const deLa = tempo(r.atualizado_em)
    if (daqui === sabidas[0] || sabidas.includes(deLa) || daqui === deLa) continue
    const la = r.excluido ? null : r.dados
    if (la && conteudo(la) === conteudo(local)) continue
    if (deLa > daqui) perdidas.push(local)
    else if (la) perdidas.push(la)
  }
  return perdidas
}

/** Lê as lápides salvas, ignorando lixo. */
export function lerExclusoes(bruto: string | null): Exclusoes {
  try {
    const x: unknown = bruto ? JSON.parse(bruto) : {}
    if (!x || typeof x !== 'object' || Array.isArray(x)) return {}
    return Object.fromEntries(Object.entries(x).filter(([, v]) => typeof v === 'string')) as Exclusoes
  } catch {
    return {}
  }
}
