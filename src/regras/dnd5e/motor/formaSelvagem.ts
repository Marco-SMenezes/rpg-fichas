/**
 * Forma Selvagem do druida: quais feras servem, assumir a forma, tomar dano nela e voltar ao normal.
 * 2014 (LdJ p. 73): a fera tem vida própria. 2024: você segue com a sua vida e ganha PV temporários.
 * Puro, para testar. O bloco da fera vem do bestiário (veja `bestiario/formaSelvagem.ts`).
 */
import { edicaoDaFicha } from '../edicoes'
import { ndComoNumero } from '../dados/monstros/busca'
import type { Monstro } from '../dados/monstros/tipos'
import { ndFormaSelvagem } from '../dados/druida'
import type { FormaSelvagemAtiva, Personagem } from '../tipos'
import { calcularFicha } from './ficha'
import { pisoDaCa, resolverEfeitos } from './efeitosAtivos'
import { modificador } from './calculos'
import { aplicarDano, usarRecurso } from './progressao'

export const RECURSO_FORMA_SELVAGEM = 'forma-selvagem'
export const RECURSO_FORMA_SELVAGEM_2024 = 'forma24'

export const eDruida2024 = (p: Pick<Personagem, 'classeId'>): boolean => p.classeId === 'druida-24'
export const recursoDaForma = (p: Pick<Personagem, 'classeId'>): string => (eDruida2024(p) ? RECURSO_FORMA_SELVAGEM_2024 : RECURSO_FORMA_SELVAGEM)
const luaDe2024 = (p: Pick<Personagem, 'subclasseId'>) => p.subclasseId === 'lua-24'

const comForma = (p: Personagem, forma: FormaSelvagemAtiva | null): Personagem => ({ ...p, estado: { ...p.estado, forma } })

export const temFormaSelvagem = (p: Personagem): boolean => (p.classeId === 'druida' || eDruida2024(p)) && p.nivel >= 2

/** ND máximo, como número (o Círculo da Lua vai além: nível ÷ 3; no 2014 só a partir do 6º). */
export function ndMaximoDaForma(p: Personagem): number {
  if (eDruida2024(p)) {
    if (luaDe2024(p)) return Math.floor(p.nivel / 3)
    return p.nivel >= 8 ? 1 : p.nivel >= 4 ? 0.5 : 0.25
  }
  return ndComoNumero(ndFormaSelvagem(p.nivel, p.subclasseId === 'lua' && p.nivel >= 2))
}

/** Quantas formas o druida de 2024 conhece. */
export const formasConhecidasMaximo = (nivel: number): number => (nivel >= 8 ? 8 : nivel >= 4 ? 6 : 4)

/** Motivo de uma fera não servir, ou null se serve (ND, nado antes do 4º nível no 2014, voo antes do 8º; enxames não valem). */
export function motivoDaFeraNaoServir(p: Personagem, m: Pick<Monstro, 'tipo' | 'nd' | 'nome' | 'deslocamento'>): string | null {
  if (m.tipo !== 'Besta') return 'Não é uma besta.'
  if (/^enxame/i.test(m.nome)) return 'Enxame não é uma criatura só.'
  if (ndComoNumero(m.nd) > ndMaximoDaForma(p)) return `ND ${m.nd} acima do limite.`
  if (!eDruida2024(p) && /natação/.test(m.deslocamento) && p.nivel < 4) return 'Sem nado antes do 4º nível.'
  if (/voo/.test(m.deslocamento) && p.nivel < 8) return 'Sem voo antes do 8º nível.'
  return null
}

/** Usos que sobram da Forma Selvagem (null = sem limite). */
export function usosDaFormaSelvagem(p: Personagem): number | null {
  const r = calcularFicha(p).recursos.find((x) => x.id === recursoDaForma(p))
  if (!r) return null
  if (r.maximo === null) return null
  return Math.max(0, r.maximo - r.gastos)
}

/** PV temporários que a forma de 2024 dá: o nível de druida (três vezes no Círculo da Lua). */
export const pvTemporariosDaForma = (p: Personagem): number => p.nivel * (luaDe2024(p) ? 3 : 1)

/** Assume a forma e gasta um uso. Quem já está em forma troca de fera sem gastar de novo. */
export function assumirForma(p: Personagem, forma: FormaSelvagemAtiva): Personagem {
  if (!temFormaSelvagem(p)) return p
  const jaEmForma = !!p.estado.forma
  if (!jaEmForma) {
    const sobra = usosDaFormaSelvagem(p)
    if (sobra !== null && sobra < 1) return p
  }
  let novo = jaEmForma ? p : usarRecurso(p, recursoDaForma(p), 1)
  if (!eDruida2024(p)) return comForma(novo, forma)
  // 2024: PV temporários não se somam (fica o maior); no Círculo da Lua a CA é 13 + Sabedoria se for maior.
  const ca = luaDe2024(p) ? Math.max(forma.ca, 13 + calcularFicha(p).atributos.sab.modificador) : forma.ca
  novo = {
    ...novo,
    estado: { ...novo.estado, pvTemporario: jaEmForma ? novo.estado.pvTemporario : Math.max(novo.estado.pvTemporario, pvTemporariosDaForma(p)) },
  }
  return comForma(novo, { ...forma, edicao: '2024', ca, pv: 0, pvMaximo: 0 })
}

/** CA da fera com os efeitos ligados na ficha (Pele-Casca, Escudo da Fé, Armadura Arcana…). */
export function caNaForma(p: Personagem): number {
  const f = p.estado.forma
  if (!f) return 0
  const e = resolverEfeitos(p.estado.efeitos)
  const base = e.caBase13 ? Math.max(f.ca, 13 + modificador(f.atributos.des)) : f.ca
  return Math.max(base + e.ca.reduce((n, b) => n + b.bonus, 0), pisoDaCa(e, edicaoDaFicha(p) === '2024'))
}

/** A vida que está em jogo: na forma de 2014 é a da fera (o dano vai nela); fora dela, a do personagem. */
export function vidaEmJogo(p: Personagem, pvMaximo: number): { pv: number; pv_max: number; pv_temp: number } {
  const f = p.estado.forma
  if (f && f.edicao !== '2024') return { pv: f.pv, pv_max: f.pvMaximo, pv_temp: 0 }
  return { pv: p.estado.pvAtual, pv_max: pvMaximo, pv_temp: p.estado.pvTemporario }
}

export const sairDaForma = (p: Personagem): Personagem => comForma(p, null)

/** Dano na fera (2014): o que passa de zero volta como dano para o druida, e a forma acaba (LdJ p. 73). No 2024 o dano é o normal. */
export function danoNaForma(p: Personagem, dano: number): Personagem {
  const f = p.estado.forma
  if (!f || f.edicao === '2024') return aplicarDano(p, dano)
  const valor = Math.max(0, Math.floor(dano))
  if (valor < f.pv) return comForma(p, { ...f, pv: f.pv - valor })
  return aplicarDano(comForma(p, null), valor - f.pv)
}

export function curaNaForma(p: Personagem, cura: number): Personagem {
  const f = p.estado.forma
  if (!f || f.edicao === '2024') return p
  return comForma(p, { ...f, pv: Math.min(f.pvMaximo, f.pv + Math.max(0, Math.floor(cura))) })
}

export function alternarFormaConhecida(p: Personagem, monstroId: string): Personagem {
  const atuais = p.estado.formasConhecidas ?? []
  if (atuais.includes(monstroId)) return { ...p, estado: { ...p.estado, formasConhecidas: atuais.filter((x) => x !== monstroId) } }
  if (atuais.length >= formasConhecidasMaximo(p.nivel)) return p
  return { ...p, estado: { ...p.estado, formasConhecidas: [...atuais, monstroId] } }
}
