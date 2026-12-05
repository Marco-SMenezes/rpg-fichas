import { somarLiberacao } from '../../liberacoes'
import { regrasDeCampanha } from '../../sistemas'
import type { Personagem } from '../tipos'

/** XP mínimo de cada nível (índice = nível − 1), tabela do livro. */
export const XP_POR_NIVEL: readonly number[] = [
  0, 300, 900, 2700, 6500, 14000, 23000, 34000, 48000, 64000, 85000, 100000, 120000, 140000, 165000, 195000, 225000, 265000, 305000, 355000,
]

const NIVEL_MAXIMO = XP_POR_NIVEL.length

export function xpMinimoDoNivel(nivel: number): number {
  const i = Math.min(Math.max(Math.trunc(nivel), 1), NIVEL_MAXIMO) - 1
  return XP_POR_NIVEL[i] ?? 0
}

export function xpEfetivo(p: Personagem): number {
  const xp = Number.isFinite(p.xp) ? (p.xp as number) : 0
  return Math.max(xp, xpMinimoDoNivel(p.nivel))
}

export function progressoDeNivel(p: Personagem): { nivel: number; atual: number; meta: number | null; fracao: number } {
  if (p.nivel >= NIVEL_MAXIMO) return { nivel: p.nivel, atual: xpEfetivo(p) - xpMinimoDoNivel(p.nivel), meta: null, fracao: 1 }
  const inicio = xpMinimoDoNivel(p.nivel)
  const meta = xpMinimoDoNivel(p.nivel + 1) - inicio
  const atual = xpEfetivo(p) - inicio
  return { nivel: p.nivel, atual, meta, fracao: Math.min(Math.max(atual / meta, 0), 1) }
}

export function podeSubirDeNivel(p: Personagem): boolean {
  if (p.nivel >= NIVEL_MAXIMO) return false
  return xpEfetivo(p) >= xpMinimoDoNivel(p.nivel + 1) || p.subidaLiberada === true
}

export function dividirXp(total: number, quantos: number): number {
  if (quantos <= 0) return 0
  return Math.floor(total / quantos)
}

export function somarXp(p: Personagem, xp: number): Personagem {
  return { ...p, xp: xpEfetivo(p) + xp }
}

export function aplicarRecadoDeNivel(
  p: Personagem,
  r: { id: number; xp: number | null; liberar: boolean | null; liberacao?: string | null },
): { ficha: Personagem; mudou: boolean; reconhecido: boolean } {
  // Liberação tem lista própria: uma aba com a versão antiga do app anota o id nos recados de nível sem entregar nada.
  const campo = r.liberacao ? 'liberacoesAplicadas' : 'ajustesDeNivelAplicados'
  const aplicados = p[campo] ?? []
  if (aplicados.includes(r.id)) return { ficha: p, mudou: false, reconhecido: true }
  // Liberação que esta versão do app não conhece fica pendente: quem estiver atualizado aplica.
  if (r.liberacao && !regrasDeCampanha(p.sistema).liberacoes.some((l) => l.chave === r.liberacao)) {
    return { ficha: p, mudou: false, reconhecido: false }
  }
  let ficha: Personagem = { ...p }
  if (r.xp !== null && r.xp !== 0) ficha = somarXp(ficha, r.xp)
  if (r.liberar === true) ficha.subidaLiberada = true
  if (r.liberacao) ficha = somarLiberacao(ficha, r.liberacao)
  ficha[campo] = [...aplicados, r.id].slice(-50)
  return { ficha, mudou: true, reconhecido: true }
}
