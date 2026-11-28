/**
 * Morte no combate: com três falhas nos testes contra a morte e 0 PV a pessoa está morta neste combate. A linha
 * dela fica apagada e qualquer pessoa pode apertar "Trazer de volta" para devolver 1 PV e zerar os testes.
 */

interface LinhaDoCombate {
  tipo: 'jogador' | 'monstro'
  pv?: number | null
  morte_falhas?: number | null
}

/** Linha de jogador com três falhas e 0 PV. Com PV de volta já não conta, mesmo que as falhas ainda não tenham zerado na linha. */
export function mortoNaLinha(l: LinhaDoCombate): boolean {
  return l.tipo === 'jogador' && (l.morte_falhas ?? 0) >= 3 && (l.pv ?? 0) === 0
}
