/** Criaturas chamadas por magia: vida própria, que não mexe nos PV da ficha. Puro, para testar. */
import type { EstadoDeJogo, FormaSelvagemAtiva, InvocacaoAtiva, Magia, Personagem } from '../tipos'
import { invocacaoDaMagia } from './invocacaoDeMagia'

const comInvocacoes = (p: Personagem, lista: InvocacaoAtiva[]): Personagem => ({ ...p, estado: { ...p.estado, invocacoes: lista } })

export const invocacoesDe = (p: Personagem): InvocacaoAtiva[] => p.estado.invocacoes ?? []

/**
 * Chama a criatura; chamar a mesma duas vezes numera o nome ("Lobo 2").
 * `magia` é a que a chamou: se pede concentração, a criatura fica presa a ela.
 */
export function chamarInvocacao(
  p: Personagem,
  criatura: FormaSelvagemAtiva,
  uid: string,
  magia?: Pick<Magia, 'id' | 'concentracao' | 'invocacao'>,
): Personagem {
  const iguais = invocacoesDe(p).filter((i) => i.monstroId === criatura.monstroId).length
  const nome = iguais ? `${criatura.nome} ${iguais + 1}` : criatura.nome
  const nova: InvocacaoAtiva = { ...criatura, nome, uid }
  if (magia?.concentracao) {
    nova.concentracao = p.estado.concentracao === magia.id ? 'presa' : 'avisar'
    if (invocacaoDaMagia(magia)?.ficaHostil) nova.ficaHostil = true
  }
  return comInvocacoes(p, [...invocacoesDe(p), nova])
}

/** A concentração acabou (ou passou para outra conjuração): as criaturas presas a ela passam a avisar. */
export function soltarInvocacoes(estado: EstadoDeJogo): EstadoDeJogo {
  if (!estado.invocacoes?.some((i) => i.concentracao === 'presa')) return estado
  return { ...estado, invocacoes: estado.invocacoes.map((i) => (i.concentracao === 'presa' ? { ...i, concentracao: 'avisar' } : i)) }
}

export const invocacoesAAvisar = (p: Personagem): InvocacaoAtiva[] => invocacoesDe(p).filter((i) => i.concentracao === 'avisar')

export const marcarAvisoVisto = (p: Personagem): Personagem =>
  comInvocacoes(p, invocacoesDe(p).map((i) => (i.concentracao === 'avisar' ? { ...i, concentracao: 'perdida' } : i)))

/** Soma `delta` (negativo é dano) aos PV da criatura, de 0 ao máximo. */
export function mudarPvDaInvocacao(p: Personagem, uid: string, delta: number): Personagem {
  return comInvocacoes(
    p,
    invocacoesDe(p).map((i) => (i.uid === uid ? { ...i, pv: Math.max(0, Math.min(i.pvMaximo, i.pv + Math.trunc(delta))) } : i)),
  )
}

export const dispensarInvocacao = (p: Personagem, uid: string): Personagem => comInvocacoes(p, invocacoesDe(p).filter((i) => i.uid !== uid))
