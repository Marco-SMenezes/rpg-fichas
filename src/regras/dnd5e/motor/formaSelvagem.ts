/**
 * Forma Selvagem do druida (LdJ p. 73): quais feras servem, assumir a forma, tomar dano nela e voltar ao normal.
 * Puro, para testar. O bloco da fera vem do bestiário (veja `bestiario/formaSelvagem.ts`).
 */
import { ndComoNumero } from '../dados/monstros/busca'
import type { Monstro } from '../dados/monstros/tipos'
import { ndFormaSelvagem } from '../dados/druida'
import type { FormaSelvagemAtiva, Personagem } from '../tipos'
import { aplicarDano, usarRecurso } from './progressao'

export const RECURSO_FORMA_SELVAGEM = 'forma-selvagem'

const comForma = (p: Personagem, forma: FormaSelvagemAtiva | null): Personagem => ({ ...p, estado: { ...p.estado, forma } })

export const temFormaSelvagem = (p: Personagem): boolean => p.classeId === 'druida' && p.nivel >= 2

/** ND máximo, como número (o Círculo da Lua vai além: nível ÷ 3 a partir do 6º; os limites de nado e voo valem para todos). */
export const ndMaximoDaForma = (p: Personagem): number => ndComoNumero(ndFormaSelvagem(p.nivel, p.subclasseId === 'lua' && p.nivel >= 2))

/** Motivo de uma fera não servir, ou null se serve (ND, nado antes do 4º nível, voo antes do 8º; enxames não valem). */
export function motivoDaFeraNaoServir(p: Personagem, m: Pick<Monstro, 'tipo' | 'nd' | 'nome' | 'deslocamento'>): string | null {
  if (m.tipo !== 'Besta') return 'Não é uma besta.'
  if (/^enxame/i.test(m.nome)) return 'Enxame não é uma criatura só.'
  if (ndComoNumero(m.nd) > ndMaximoDaForma(p)) return `ND ${m.nd} acima do limite.`
  if (/natação/.test(m.deslocamento) && p.nivel < 4) return 'Sem nado antes do 4º nível.'
  if (/voo/.test(m.deslocamento) && p.nivel < 8) return 'Sem voo antes do 8º nível.'
  return null
}

/** Usos que sobram da Forma Selvagem (null = sem limite). */
export function usosDaFormaSelvagem(p: Personagem, gastos: number | undefined = p.estado.recursosGastos?.[RECURSO_FORMA_SELVAGEM]): number | null {
  if (p.nivel >= 20) return null
  return Math.max(0, 2 - (gastos ?? 0))
}

/** Assume a forma: gasta um uso (ação; para o Círculo da Lua, ação bônus). Quem já está em forma troca de fera sem gastar de novo. */
export function assumirForma(p: Personagem, forma: FormaSelvagemAtiva): Personagem {
  if (!temFormaSelvagem(p)) return p
  if (p.estado.forma) return comForma(p, forma)
  const sobra = usosDaFormaSelvagem(p)
  if (sobra !== null && sobra < 1) return p
  return comForma(usarRecurso(p, RECURSO_FORMA_SELVAGEM, 1), forma)
}

export const sairDaForma = (p: Personagem): Personagem => comForma(p, null)

/** Dano na fera: o que passa de zero volta como dano para o druida, e a forma acaba (LdJ p. 73). */
export function danoNaForma(p: Personagem, dano: number): Personagem {
  const f = p.estado.forma
  if (!f) return aplicarDano(p, dano)
  const valor = Math.max(0, Math.floor(dano))
  if (valor < f.pv) return comForma(p, { ...f, pv: f.pv - valor })
  return aplicarDano(comForma(p, null), valor - f.pv)
}

export function curaNaForma(p: Personagem, cura: number): Personagem {
  const f = p.estado.forma
  if (!f) return p
  return comForma(p, { ...f, pv: Math.min(f.pvMaximo, f.pv + Math.max(0, Math.floor(cura))) })
}
