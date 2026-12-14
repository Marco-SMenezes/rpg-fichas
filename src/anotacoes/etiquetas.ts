/** Etiquetas das anotações (a lista é a mesma da regra do banco, supabase/migrations/0031). */
export const ETIQUETAS = [
  { id: 'npc', nome: 'NPC' },
  { id: 'local', nome: 'Local' },
  { id: 'missao', nome: 'Missão' },
  { id: 'item', nome: 'Item' },
] as const

export type EtiquetaId = (typeof ETIQUETAS)[number]['id']

export function nomeDaEtiqueta(id: EtiquetaId | null | undefined): string {
  return ETIQUETAS.find((e) => e.id === id)?.nome ?? ''
}

/** Só as anotações com a etiqueta pedida (sem etiqueta pedida, todas). */
export function filtrarPorEtiqueta<T extends { etiqueta?: EtiquetaId | null }>(notas: T[], etiqueta: EtiquetaId | null): T[] {
  return etiqueta ? notas.filter((n) => n.etiqueta === etiqueta) : notas
}
