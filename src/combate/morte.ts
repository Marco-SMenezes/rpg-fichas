/**
 * Morte no combate: com três falhas nos testes contra a morte e 0 PV a pessoa está morta neste combate. A linha
 * dela fica apagada e qualquer pessoa pode apertar "Trazer de volta" para devolver 1 PV e zerar os testes.
 */

interface LinhaDoCombate {
  tipo: 'jogador' | 'monstro'
  pv?: number | null
  morte_falhas?: number | null
  morto?: boolean | null
}

/**
 * Jogador: três falhas e 0 PV. Com PV de volta já não conta, mesmo que as falhas ainda não tenham zerado na linha.
 * Monstro: a marca que o banco põe na linha quando a vida secreta chega a 0 (monstro não faz testes contra a morte).
 */
export function mortoNaLinha(l: LinhaDoCombate): boolean {
  if (l.tipo === 'monstro') return !!l.morto
  return (l.morte_falhas ?? 0) >= 3 && (l.pv ?? 0) === 0
}

/** Monstro morto: quem conhece a vida (o mestre) decide por ela, na hora; a mesa, pela marca da linha. */
export function monstroMorto(l: LinhaDoCombate, vida: { pv: number; pv_temp: number } | null): boolean {
  if (l.tipo !== 'monstro') return false
  return vida ? vida.pv + vida.pv_temp <= 0 : !!l.morto
}
