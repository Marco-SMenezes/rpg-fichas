/**
 * XP ao encerrar o combate: soma o XP dos monstros derrotados e lista quem pode recebê-lo. Aliado e NPC
 * (linhas de jogador sem ficha e sem dono) nunca recebem; só jogador de verdade.
 */
import type { Participante, Segredo } from '../nuvem/combate'

export interface CandidatoAXp {
  /** Id da linha do participante: chave estável das marcas e dos recados enviados. */
  id: string
  usuario: string | null
  personagemId: string | null
  nome: string
  marcado: boolean
  semFicha: boolean
}

export function xpDosDerrotados(
  participantes: Participante[],
  segredos: Record<string, Segredo | undefined>,
): { total: number; derrotados: string[] } {
  let total = 0
  const derrotados: string[] = []
  for (const p of participantes) {
    if (p.tipo !== 'monstro' || p.morto !== true) continue
    total += segredos[p.id]?.monstro?.xp ?? 0
    derrotados.push(p.nome)
  }
  return { total, derrotados }
}

export function candidatosAXp(participantes: Participante[]): CandidatoAXp[] {
  return participantes
    .filter((p) => p.tipo === 'jogador' && p.usuario !== null)
    .map((p) => {
      const comFicha = p.personagem_id !== null
      return { id: p.id, usuario: p.usuario, personagemId: p.personagem_id, nome: p.nome, marcado: comFicha, semFicha: !comFicha }
    })
}
