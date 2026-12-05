/**
 * XP ao encerrar o combate: soma o XP dos monstros derrotados e lista quem pode recebê-lo. Aliado e NPC
 * (linhas de jogador sem ficha e sem dono) nunca recebem; só jogador de verdade.
 */
import type { MembroDaMesa } from '../nuvem/campanhas'
import type { Participante, Segredo } from '../nuvem/combate'
import { ehInimigo } from './regras'

export interface CandidatoAXp {
  /** Id do usuário: chave estável das marcas e dos recados enviados. */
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
    if (!ehInimigo(p) || p.morto !== true) continue
    total += segredos[p.id]?.monstro?.xp ?? 0
    derrotados.push(p.nome)
  }
  return { total, derrotados }
}

/**
 * Quem pode receber o XP: os jogadores do combate (marcados quando têm ficha vinculada) e, depois deles, os outros membros
 * da mesa com ficha vinculada (desmarcados). Quem ainda não tem ficha aparece desabilitado. O mestre fica de fora.
 */
export function candidatosAXp(participantes: Participante[], membros: MembroDaMesa[] = [], mestre: string | null = null): CandidatoAXp[] {
  const lista: CandidatoAXp[] = participantes
    .filter((p) => p.tipo === 'jogador' && p.usuario !== null)
    .map((p) => {
      const comFicha = p.personagem_id !== null
      return { id: p.usuario!, usuario: p.usuario, personagemId: p.personagem_id, nome: p.nome, marcado: comFicha, semFicha: !comFicha }
    })
  const vistos = new Set(lista.map((c) => c.id))
  for (const m of membros) {
    if (vistos.has(m.usuario) || m.usuario === mestre) continue
    vistos.add(m.usuario)
    const comFicha = m.personagem_id !== null
    lista.push({
      id: m.usuario,
      usuario: m.usuario,
      personagemId: m.personagem_id,
      nome: m.personagem_nome || m.apelido || 'Jogador',
      marcado: false,
      semFicha: !comFicha,
    })
  }
  return lista
}
