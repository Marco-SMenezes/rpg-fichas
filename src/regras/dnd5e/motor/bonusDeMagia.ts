/** O que a classe soma no dano ou na cura de uma magia. Puro, para testar. */
import type { Magia, Personagem } from '../tipos'

const EXPLOSAO_AGONIZANTE = ['Explosão Agonizante', 'explosao-agonizante']
const RAJADA_MISTICA = ['rajada-mistica', 'raio-mistico-24']
const DISCIPULO_DA_VIDA = [
  { subclasseId: 'vida', nivel: 1 },
  { subclasseId: 'vida-clerigo-24', nivel: 3 },
]

export function bonusNaMagia(p: Personagem, magia: Pick<Magia, 'id' | 'nivel'>, modCar: number, espaco: number) {
  const agonizante =
    RAJADA_MISTICA.includes(magia.id) &&
    p.classeId.startsWith('bruxo') &&
    Object.values(p.escolhasDeClasse ?? {}).some((v) => EXPLOSAO_AGONIZANTE.includes(v))
  const discipulo = magia.nivel > 0 && DISCIPULO_DA_VIDA.some((d) => d.subclasseId === p.subclasseId && p.nivel >= d.nivel)
  return {
    bonusPorProjetil: agonizante ? Math.max(0, modCar) : 0,
    bonusNaCura: discipulo ? 2 + Math.max(magia.nivel, espaco) : 0,
  }
}
