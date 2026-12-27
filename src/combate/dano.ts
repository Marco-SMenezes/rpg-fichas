/**
 * Dano no combate: resistência, vulnerabilidade e imunidade do monstro, dano em área e a CD da concentração.
 * Puro, para testar. Monstros trazem esses dados no texto do bloco; os dos jogadores vêm da ficha calculada.
 */
import type { Monstro } from '../regras/dnd5e/dados/monstros/tipos'

export type Efeito = 'resistencia' | 'vulnerabilidade' | 'imunidade'

export const NOME_DO_EFEITO: Record<Efeito, string> = {
  resistencia: 'resistência',
  vulnerabilidade: 'vulnerabilidade',
  imunidade: 'imunidade',
}

type Defesas = Pick<Monstro, 'resistencias' | 'vulnerabilidades' | 'imunidades'>

const semAcento = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Os nomes que o bloco do monstro e os ataques usam para o mesmo tipo de dano. */
const SINONIMOS: Record<string, string[]> = {
  contundente: ['contundente', 'concussao'],
  concussao: ['contundente', 'concussao'],
  eletrico: ['eletrico', 'relampago'],
  trovejante: ['trovejante', 'trovao'],
  // Os nomes de 2024, que a ficha do jogador usa.
  fogo: ['fogo', 'igneo'],
  frio: ['frio', 'gelido'],
  veneno: ['veneno', 'venenoso'],
  energetico: ['energetico', 'energia'],
}

function nomesDoTipo(tipo: string): string[] {
  const t = semAcento(tipo).trim()
  return SINONIMOS[t] ?? [t]
}

/** Cada trecho (separado por ";") diz os tipos e, às vezes, "de ataques não mágicos". */
function trechoVale(texto: string, tipo: string, magico: boolean): boolean {
  const nomes = nomesDoTipo(tipo)
  if (!nomes[0]) return false
  return semAcento(texto)
    .split(';')
    .some((trecho) => {
      if (!nomes.some((n) => trecho.includes(n))) return false
      const condicional = /nao magic|armas? nao/.test(trecho)
      return !(condicional && magico)
    })
}

/**
 * Efeito do tipo de dano sobre o monstro. `magico`: o ataque é mágico (as resistências "a ataques não mágicos" deixam de valer).
 * Imunidade vence; resistência e vulnerabilidade ao mesmo tempo se anulam.
 */
export function efeitoDoDano(m: Defesas, tipo: string, magico = false): Efeito | null {
  if (!tipo.trim()) return null
  if (trechoVale(m.imunidades, tipo, magico)) return 'imunidade'
  const resiste = trechoVale(m.resistencias, tipo, magico)
  const vulneravel = trechoVale(m.vulnerabilidades, tipo, magico)
  if (resiste && vulneravel) return null
  return resiste ? 'resistencia' : vulneravel ? 'vulnerabilidade' : null
}

/** O dano que entra de fato: metade (arredondando para baixo), o dobro ou nada. */
export function danoComEfeito(dano: number, efeito: Efeito | null): number {
  const n = Math.max(0, Math.trunc(dano))
  if (efeito === 'resistencia') return Math.floor(n / 2)
  if (efeito === 'vulnerabilidade') return n * 2
  if (efeito === 'imunidade') return 0
  return n
}

/** Dano em área: quem passa na salvaguarda toma metade. */
export function danoDaSalvaguarda(dano: number, passou: boolean): number {
  const n = Math.max(0, Math.trunc(dano))
  return passou ? Math.floor(n / 2) : n
}

/** CD do teste de Constituição para manter a concentração: 10 ou metade do dano, o que for maior. */
export function cdDeConcentracao(dano: number): number {
  return Math.max(10, Math.floor(Math.max(0, dano) / 2))
}
