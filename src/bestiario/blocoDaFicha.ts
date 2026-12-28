/** Converte a ficha calculada de um personagem (motor da ficha) no bloco de personagem do mestre. */
import { obterClasse, obterRaca, obterSubraca } from '../regras/dnd5e/dados'
import { MAGIA_POR_ID } from '../regras/dnd5e/dados/magias'
import { xpDoNd } from '../regras/dnd5e/dados/monstros/busca'
import type { Monstro, TextoDeMonstro } from '../regras/dnd5e/dados/monstros/tipos'
import { calcularFicha, habilidadesEmUso } from '../regras/dnd5e/motor/ficha'
import type { Atributo, Personagem } from '../regras/dnd5e/tipos'
import { novoId } from '../universal/modelo'
import type { PapelDePersonagem } from './papeis'

const ATRIBUTOS: Atributo[] = ['for', 'des', 'con', 'int', 'sab', 'car']
const sinal = (n: number) => (n >= 0 ? `+${n}` : `${n}`)
const ORDINAL = (n: number) => (n === 0 ? 'Truques' : `${n}º nível`)

function textoDeConjuracao(p: Personagem, c: NonNullable<ReturnType<typeof calcularFicha>['conjuracao']>): string {
  const espacos = c.espacos.map((n, i) => (n > 0 ? `${i + 1}º (${n})` : null)).filter(Boolean)
  const porNivel = new Map<number, string[]>()
  for (const m of p.magias) {
    const d = MAGIA_POR_ID[m.id]
    if (!d) continue
    porNivel.set(d.nivel, [...(porNivel.get(d.nivel) ?? []), d.nome])
  }
  const linhas = [...porNivel.entries()].sort(([a], [b]) => a - b).map(([n, nomes]) => `${ORDINAL(n)}: ${nomes.join(', ')}.`)
  return [
    `Atributo de conjuração: ${c.atributo.toUpperCase()}; CD ${c.cd}; ${sinal(c.ataque)} para acertar com magias.`,
    espacos.length ? `Espaços: ${espacos.join(', ')}.` : '',
    ...linhas,
  ]
    .filter(Boolean)
    .join(' ')
}

export interface OpcoesDoBloco {
  papel: PapelDePersonagem
  /** Tendência já escolhida; vazio deixa em branco. */
  tendencia?: string
}

/** O bloco do personagem: CA, vida, atributos, perícias, ataques e conjuração tirados da ficha. ND igual ao nível. */
export function fichaParaBloco(p: Personagem, { papel, tendencia = '' }: OpcoesDoBloco): Monstro {
  const ficha = calcularFicha(p)
  const raca = obterRaca(p.racaId)
  const subraca = obterSubraca(raca, p.subracaId)
  const classe = obterClasse(p.classeId)
  const subclasse = classe.subclasses.find((s) => s.id === p.subclasseId)
  const agora = new Date().toISOString()
  const nd = String(p.nivel)

  const salvaguardas = Object.fromEntries(ATRIBUTOS.filter((a) => ficha.resistencias[a].proficiente).map((a) => [a, ficha.resistencias[a].bonus]))
  const pericias = ficha.pericias.filter((x) => x.grau > 0).map((x) => ({ nome: x.nome, bonus: x.bonus }))

  const tracos: TextoDeMonstro[] = habilidadesEmUso(ficha.habilidades, p)
    .filter((h) => !(ficha.conjuracao && h.nome === 'Conjuração'))
    .map((h) => ({ nome: h.nome, texto: h.resumo }))
  if (ficha.conjuracao) tracos.unshift({ nome: 'Conjuração', texto: textoDeConjuracao(p, ficha.conjuracao) })

  const acoes: TextoDeMonstro[] = []
  if (ficha.ataquesPorAcao > 1) acoes.push({ nome: 'Ataques Múltiplos', texto: `O personagem faz ${ficha.ataquesPorAcao} ataques.` })
  for (const a of ficha.ataques) {
    const distancia = /\d+\s*\/\s*\d+/.test(a.alcance)
    acoes.push({
      nome: a.nome,
      texto: `${distancia ? 'Ataque à Distância' : 'Ataque Corpo a Corpo'} com Arma: ${sinal(a.bonusAtaque)} para acertar, ${distancia ? 'distância' : 'alcance'} ${a.alcance}. Acerto: ${a.dano} de dano ${a.tipoDano.toLowerCase()}.`,
    })
  }

  const sentidos = [ficha.visaoNoEscuro ? `visão no escuro ${ficha.visaoNoEscuro} m` : '', `Percepção passiva ${ficha.percepcaoPassiva}`]
    .filter(Boolean)
    .join(', ')
  const conMod = ficha.atributos.con.modificador

  return {
    id: novoId('monstro'),
    nome: p.nome || 'Sem nome',
    nomeOriginal: '',
    tamanho: raca.tamanho,
    tipo: 'Humanoide',
    subtipo: (subraca ? `${raca.nome} (${subraca.nome})` : raca.nome).toLowerCase(),
    tendencia,
    classe: `${classe.nome} ${p.nivel}${subclasse ? ` (${subclasse.nome})` : ''}`,
    ca: ficha.ca.valor,
    caDescricao: ficha.ca.descricao,
    pv: ficha.pvMaximo,
    dadosDeVida: `${p.nivel}d${ficha.dadoDeVida}${conMod ? ` ${conMod >= 0 ? '+' : '-'} ${Math.abs(conMod * p.nivel)}` : ''}`.replace(/ /g, ''),
    deslocamento: `${ficha.deslocamento} m`,
    atributos: Object.fromEntries(ATRIBUTOS.map((a) => [a, ficha.atributos[a].valor])) as Record<Atributo, number>,
    salvaguardas,
    pericias,
    vulnerabilidades: '',
    resistencias: ficha.resistenciasDano.join(', '),
    imunidades: ficha.imunidadesDano.join(', '),
    imunidadesACondicao: '',
    sentidos,
    idiomas: ficha.proficiencias.idiomas.join(', '),
    nd,
    xp: xpDoNd(nd),
    tracos,
    acoes,
    acoesBonus: [],
    reacoes: [],
    lendarias: [],
    descricaoLendaria: '',
    papel,
    origem: 'meu',
    criadoEm: agora,
    atualizadoEm: agora,
  }
}
