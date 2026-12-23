/** Criaturas chamadas por magia: vida própria, que não mexe nos PV da ficha. Puro, para testar. */
import type { FormaSelvagemAtiva, InvocacaoAtiva, Personagem } from '../tipos'

const comInvocacoes = (p: Personagem, lista: InvocacaoAtiva[]): Personagem => ({ ...p, estado: { ...p.estado, invocacoes: lista } })

export const invocacoesDe = (p: Personagem): InvocacaoAtiva[] => p.estado.invocacoes ?? []

/** Chama a criatura; chamar a mesma duas vezes numera o nome ("Lobo 2"). */
export function chamarInvocacao(p: Personagem, criatura: FormaSelvagemAtiva, uid: string): Personagem {
  const iguais = invocacoesDe(p).filter((i) => i.monstroId === criatura.monstroId).length
  const nome = iguais ? `${criatura.nome} ${iguais + 1}` : criatura.nome
  return comInvocacoes(p, [...invocacoesDe(p), { ...criatura, nome, uid }])
}

/** Soma `delta` (negativo é dano) aos PV da criatura, de 0 ao máximo. */
export function mudarPvDaInvocacao(p: Personagem, uid: string, delta: number): Personagem {
  return comInvocacoes(
    p,
    invocacoesDe(p).map((i) => (i.uid === uid ? { ...i, pv: Math.max(0, Math.min(i.pvMaximo, i.pv + Math.trunc(delta))) } : i)),
  )
}

export const dispensarInvocacao = (p: Personagem, uid: string): Personagem => comInvocacoes(p, invocacoesDe(p).filter((i) => i.uid !== uid))
