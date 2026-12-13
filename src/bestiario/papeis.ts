import type { PapelDePersonagem } from '../regras/dnd5e/dados/monstros/tipos'

export type { PapelDePersonagem }

export const PAPEIS: readonly { id: PapelDePersonagem; nome: string; ajuda: string }[] = [
  { id: 'inimigo', nome: 'Inimigo', ajuda: 'Entra no combate com a vida escondida da mesa.' },
  { id: 'aliado', nome: 'Aliado', ajuda: 'Entra no combate e a mesa vê a vida dele.' },
  { id: 'npc', nome: 'NPC', ajuda: 'Só para consulta: não entra no combate.' },
]

/** O papel de um personagem; sem papel (monstro antigo) ou com valor desconhecido, inimigo. */
export function papelDe(m: { papel?: unknown }): PapelDePersonagem {
  return m.papel === 'aliado' || m.papel === 'npc' || m.papel === 'inimigo' ? m.papel : 'inimigo'
}

/** Inimigo e aliado entram no combate; NPC nunca. */
export function entraNoCombate(m: { papel?: unknown }): boolean {
  return papelDe(m) !== 'npc'
}
