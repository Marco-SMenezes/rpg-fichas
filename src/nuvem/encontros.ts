/**
 * Encontros salvos do montador de combate (migração 0036). Só o mestre lê e escreve (RLS).
 * Cada criatura guarda uma cópia do bloco do monstro, sem a foto (grande demais), para o encontro continuar valendo
 * mesmo que o personagem do Bestiário mude depois.
 */
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'
import { erroLegivel } from './campanhas'
import { obterCliente } from './nuvem'

export interface CriaturaDoEncontro {
  monstro: Monstro
  quantidade: number
}

export interface Encontro {
  id: string
  campanha_id: string
  nome: string
  criaturas: CriaturaDoEncontro[]
  /** Ids de usuário dos jogadores presentes. */
  presentes: string[]
  criado_em: string
  atualizado_em: string
}

export type EncontroNovo = Pick<Encontro, 'nome' | 'criaturas' | 'presentes'>

export const MAX_CRIATURAS_POR_ENCONTRO = 40
export const MAX_QUANTIDADE_POR_CRIATURA = 20

/** O que vai para o banco: sem foto, quantidades válidas, criaturas repetidas somadas, nome aparado. */
export function prepararEncontro(e: EncontroNovo): EncontroNovo {
  const porId = new Map<string, CriaturaDoEncontro>()
  for (const c of e.criaturas) {
    const q = Math.min(Math.max(Math.trunc(c.quantidade) || 0, 0), MAX_QUANTIDADE_POR_CRIATURA)
    if (q === 0) continue
    const antes = porId.get(c.monstro.id)
    if (antes) antes.quantidade = Math.min(antes.quantidade + q, MAX_QUANTIDADE_POR_CRIATURA)
    else {
      const { foto: _foto, ...semFoto } = c.monstro
      porId.set(c.monstro.id, { monstro: semFoto as Monstro, quantidade: q })
    }
  }
  return {
    nome: e.nome.trim().slice(0, 80) || 'Encontro sem nome',
    criaturas: [...porId.values()].slice(0, MAX_CRIATURAS_POR_ENCONTRO),
    presentes: [...new Set(e.presentes)],
  }
}

const COLUNAS = 'id, campanha_id, nome, criaturas, presentes, criado_em, atualizado_em'

async function chamar<T>(f: (c: Awaited<ReturnType<typeof obterCliente>>) => PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  try {
    const c = await obterCliente()
    const { data, error } = await f(c)
    if (error) throw error
    return data
  } catch (e) {
    throw erroLegivel(e)
  }
}

export async function listarEncontros(campanhaId: string): Promise<Encontro[]> {
  return (await chamar((c) => c.from('encontros').select(COLUNAS).eq('campanha_id', campanhaId).order('criado_em'))) as Encontro[]
}

export async function criarEncontro(campanhaId: string, e: EncontroNovo): Promise<Encontro> {
  const p = prepararEncontro(e)
  return (await chamar((c) => c.from('encontros').insert({ campanha_id: campanhaId, ...p }).select(COLUNAS).single())) as Encontro
}

export async function salvarEncontro(id: string, e: EncontroNovo): Promise<void> {
  const p = prepararEncontro(e)
  await chamar((c) => c.from('encontros').update({ ...p, atualizado_em: new Date().toISOString() }).eq('id', id))
}

export async function apagarEncontro(id: string): Promise<void> {
  await chamar((c) => c.from('encontros').delete().eq('id', id))
}
