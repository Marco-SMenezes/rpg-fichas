/** O que a classe soma no dano ou na cura de uma magia. Puro, para testar. */
import { ANCESTRAIS_DRACONICOS } from '../dados/racas'
import type { Atributo, Magia, Personagem } from '../tipos'
import { efeitoDaMagia } from './efeitoDeMagia'
import type { FichaCalculada } from './ficha'

const EXPLOSAO_AGONIZANTE = ['Explosão Agonizante', 'explosao-agonizante']
const RAJADA_MISTICA = ['rajada-mistica', 'raio-mistico-24']
const DISCIPULO_DA_VIDA = [
  { subclasseId: 'vida', nivel: 1 },
  { subclasseId: 'vida-clerigo-24', nivel: 3 },
]

const semAcento = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
/** Os tipos de dano de 2024 com o nome de 2014. */
const TIPO_2014: Record<string, string> = { igneo: 'fogo', gelido: 'frio', venenoso: 'veneno', relampago: 'eletrico' }
const tipos = (texto: string) =>
  semAcento(texto)
    .split(/\s+e\s+|\s*[,/+]\s*/)
    .map((t) => TIPO_2014[t] ?? t)

type MagiaDoBonus = Pick<Magia, 'id' | 'nivel'> & Partial<Pick<Magia, 'escola' | 'classes' | 'efeito'>>

/** Bônus das habilidades de classe num dano da magia: somam uma vez, numa rolagem só. */
function bonusNoDano(p: Personagem, f: FichaCalculada, magia: MagiaDoBonus): number {
  const tem = (...nomes: string[]) => f.habilidades.some((h) => nomes.includes(h.nome))
  const daClasse = (classe: string) => (magia.classes ?? []).some((c) => c.startsWith(classe))
  const tipo = tipos(efeitoDaMagia({ id: magia.id, efeito: magia.efeito })?.tipoDano ?? '')
  const mod = (a: Atributo) => Math.max(0, f.atributos[a].modificador)
  let total = 0
  // Evocação Potencializada (mago).
  if (tem('Evocação Potencializada') && daClasse('mago') && semAcento(magia.escola ?? '').startsWith('evoca')) total += mod('int')
  // Afinidade Elemental (linhagem dracônica): o tipo do ancestral em 2014, o escolhido no 6º nível em 2024.
  if (tem('Afinidade Elemental')) {
    const escolhas = p.escolhasDeClasse ?? {}
    const doAncestral = ANCESTRAIS_DRACONICOS.find((a) => a.id === escolhas.ancestralDraconico)?.dano
    const escolhido = p.subclasseId === 'draconica' ? doAncestral : escolhas.afinidade
    if (escolhido && tipo.includes(tipos(escolhido)[0]!)) total += mod('car')
  }
  // Alma Radiante (patrono celestial).
  if (tem('Alma Radiante') && (tipo.includes('radiante') || tipo.includes('fogo'))) total += mod('car')
  // Conjuração Poderosa / Potente: truques de clérigo ou de druida somam Sabedoria.
  const classe = p.classeId.startsWith('clerigo') ? 'clerigo' : p.classeId.startsWith('druida') ? 'druida' : null
  const potente = tem('Conjuração Poderosa', 'Conjuração Potente') || Object.values(p.escolhasDeClasse ?? {}).includes('conjuracao-poderosa')
  if (magia.nivel === 0 && potente && classe && daClasse(classe)) total += mod('sab')
  return total
}

export function bonusNaMagia(p: Personagem, magia: MagiaDoBonus, modCar: number, espaco: number, f?: FichaCalculada) {
  const agonizante =
    RAJADA_MISTICA.includes(magia.id) &&
    p.classeId.startsWith('bruxo') &&
    Object.values(p.escolhasDeClasse ?? {}).some((v) => EXPLOSAO_AGONIZANTE.includes(v))
  const discipulo = magia.nivel > 0 && DISCIPULO_DA_VIDA.some((d) => d.subclasseId === p.subclasseId && p.nivel >= d.nivel)
  return {
    bonusPorProjetil: agonizante ? Math.max(0, modCar) : 0,
    bonusNaCura: discipulo ? 2 + Math.max(magia.nivel, espaco) : 0,
    bonusNoDano: f ? bonusNoDano(p, f, magia) : 0,
    // Cura Suprema (domínio da Vida, 17º): o valor máximo de cada dado de cura.
    curaMaxima: !!f?.habilidades.some((h) => h.nome === 'Cura Suprema'),
  }
}
