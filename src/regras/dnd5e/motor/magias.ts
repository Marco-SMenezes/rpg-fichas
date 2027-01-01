/** Escolha de magias: o que cada personagem pode pegar e quantas. */
import { RITUAIS_DO_LIVRO } from './escolhasExtras'
import { MAGIAS, MAGIA_POR_ID } from '../dados/magias'
import type { Atributo, Magia, Personagem, TruquesExtras } from '../tipos'
import { calcularFicha, mecanicasRaciais, regrasAtivas, regrasDeCalculo, sempreSemConjuracao, type FichaCalculada } from './ficha'
import { talentosDe } from './talentos'
import { obterClasse } from '../dados'
import { circulosDeArcana, ehDaArcana, motivoParaDesmarcar, motivoParaMarcar, motivoParaPreparar, temGrimorio, type ContextoDeMagias } from './travas'

/** Lista de magias usada pelo personagem: a da classe ou, para Cavaleiro Arcano e Trapaceiro Arcano, a de mago. */
export function listaDeMagias(p: Personagem): string | null {
  const [classe, subclasse] = regrasAtivas(p)
  if (classe.conjuracao) return classe.id
  if (subclasse && 'conjuracao' in subclasse && subclasse.conjuracao) return 'mago'
  return null
}

/**
 * A conjuração da ficha (espaços e limites) não depende das magias escolhidas, e a lista de magias pergunta por ela em toda
 * linha: fica guardada por personagem para não recalcular a ficha inteira a cada vez. A personagem nunca é alterada no
 * lugar (cada mudança cria outra), então a resposta guardada não envelhece.
 */
const conjuracoes = new WeakMap<Personagem, FichaCalculada['conjuracao']>()

export function conjuracaoDe(p: Personagem): FichaCalculada['conjuracao'] {
  const guardada = conjuracoes.get(p)
  if (guardada !== undefined) return guardada
  const c = calcularFicha(p).conjuracao
  conjuracoes.set(p, c)
  return c
}

/** A mesma personagem com outras magias, aproveitando a conjuração já calculada (ela não depende das magias). */
export function comMagias(p: Personagem, magias: Personagem['magias']): Personagem {
  const nova = { ...p, magias }
  const guardada = conjuracoes.get(p)
  if (guardada !== undefined) conjuracoes.set(nova, guardada)
  return nova
}

/** Maior nível de magia que o personagem já conjura (0 se só truques). */
export function nivelMaximoDeMagia(p: Personagem): number {
  return conjuracaoDe(p)?.espacos.length ?? 0
}

/** Quantas magias de qualquer classe o personagem pode ter (Segredos Mágicos do bardo). */
export function segredosMagicos(p: Personagem): number {
  return regrasAtivas(p).reduce((n, r) => n + (r.segredosMagicos?.(p.nivel).total ?? 0), 0)
}

/** A magia é da lista do personagem (classe ou lista expandida)? Senão, só entra como Segredo Mágico. */
export function daListaDoPersonagem(p: Personagem, m: Magia): boolean {
  if (m.nivel === 0 && truquesExtras(p).some((x) => (x.ids ? x.ids.includes(m.id) : !x.listas || x.listas.some((l) => m.classes.includes(l))))) return true
  const lista = listaDeMagias(p)
  if (!lista) return false
  const expandida = new Set(regrasAtivas(p).flatMap((r) => Object.values(r.listaExpandida ?? {}).flat()))
  const c = { nivel: p.nivel, escolhas: p.escolhasDeClasse ?? {} }
  const outras = [...regrasAtivas(p).flatMap((r) => r.listasDeClasseExtras ?? []), ...regrasDeCalculo(p).flatMap((r) => r.listasDinamicas?.(c) ?? [])]
  return m.classes.includes(lista) || expandida.has(m.id) || outras.some((c) => m.classes.includes(c))
}

/**
 * Magias que o personagem pode adicionar agora: lista da classe, lista expandida do patrono
 * e, com Segredos Mágicos, as de qualquer classe (`deOutrasClasses`).
 */
export function magiasDisponiveis(p: Personagem, deOutrasClasses = false): Magia[] {
  if (!listaDeMagias(p) && !truquesExtras(p).length) return []
  const max = nivelMaximoDeMagia(p)
  const arcana = circulosDeArcana(p)
  const outras = deOutrasClasses && segredosMagicos(p) > 0
  return MAGIAS.filter((m) => (m.nivel <= max || arcana.includes(m.nivel)) && (outras || daListaDoPersonagem(p, m)))
}

/** Magias sempre preparadas pelo nível atual (domínio, juramento, terreno…). */
export function magiasSempre(p: Personagem): Magia[] {
  const c = { nivel: p.nivel, escolhas: p.escolhasDeClasse ?? {} }
  const ids = regrasDeCalculo(p).flatMap((r) => {
    const porNivel = (tabela: Record<number, string[]> | undefined) =>
      Object.entries(tabela ?? {})
        .filter(([n]) => Number(n) <= p.nivel)
        .flatMap(([, x]) => x)
    const porEscolha = r.magiasPorEscolha ? porNivel(r.magiasPorEscolha.porOpcao[p.escolhasDeClasse?.[r.magiasPorEscolha.escolha] ?? '']) : []
    return [...porNivel(r.magiasSempre), ...porEscolha, ...(r.magiasDinamicas?.(c) ?? [])]
  })
  return Array.from(new Set(ids))
    .map((id) => MAGIA_POR_ID[id])
    .filter((m): m is Magia => !!m)
    .sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome))
}

export interface LimitesDeMagia {
  truques: number | null
  /** Magias de 1º nível ou mais que conhece (null = prepara da lista inteira). */
  conhecidas: number | null
  preparadas: number | null
}

export function limitesDeMagia(p: Personagem): LimitesDeMagia {
  const c = conjuracaoDe(p)
  const truques = c?.truques ?? null
  const aMais = truquesExtras(p).reduce((n, x) => n + x.quantos, 0)
  return { truques: truques === null && !aMais ? null : (truques ?? 0) + aMais, conhecidas: c?.conhecidas ?? null, preparadas: c?.preparadas ?? null }
}

/**
 * Truques que o livro dá fora da tabela da classe e que entram na mesma lista: o do alto elfo, que é de mago (LdJ p. 24),
 * os três do Pacto do Tomo, de qualquer classe (LdJ p. 59), e os de estilos, ordens e círculos.
 */
function truquesExtras(p: Personagem): TruquesExtras[] {
  const c = { nivel: p.nivel, escolhas: p.escolhasDeClasse ?? {} }
  return [
    ...(p.subracaId === 'elfo-alto' ? [{ quantos: 1, listas: ['mago'] }] : []),
    ...(p.classeId === 'bruxo' && p.nivel >= 3 && p.escolhasDeClasse?.pacto === 'tomo' ? [{ quantos: 3 }] : []),
    ...regrasDeCalculo(p).flatMap((r) => r.truquesExtras?.(c) ?? []),
  ]
}

export function magiasDoPersonagem(p: Personagem): (Magia & { preparada: boolean })[] {
  // A que já é sempre preparada não conta nem aparece de novo como escolhida.
  const sempre = new Set(magiasSempre(p).map((m) => m.id))
  return p.magias
    .filter((x) => !sempre.has(x.id))
    .map((x) => (MAGIA_POR_ID[x.id] ? { ...MAGIA_POR_ID[x.id]!, preparada: x.preparada } : null))
    .filter((x): x is Magia & { preparada: boolean } => x !== null)
    .sort((a, b) => a.nivel - b.nivel || a.nome.localeCompare(b.nome))
}

/**
 * Marca ou desmarca a magia, se as regras deixarem (senão devolve a ficha como está).
 * Uma magia nova só entra preparada enquanto houver vaga (o resto fica no grimório).
 */
export function alternarMagia(p: Personagem, id: string, ctx: ContextoDeMagias = { tipo: 'criacao' }): Personagem {
  if (p.magias.some((x) => x.id === id)) {
    return motivoParaDesmarcar(p, id, ctx) ? p : { ...p, magias: p.magias.filter((x) => x.id !== id) }
  }
  if (motivoParaMarcar(p, id, ctx)) return p
  const m = MAGIA_POR_ID[id]!
  const vaga = limitesDeMagia(p).preparadas
  const preparada = m.nivel === 0 || vaga === null || ehDaArcana(p, m) || contagemDeMagias(p).preparadas < vaga
  return { ...p, magias: [...p.magias, { id, preparada, aprendidaNo: p.nivel }] }
}

/** As magias escolhidas que ainda valem para este personagem (a classe, o nível ou a subclasse podem ter mudado depois da escolha). */
export function magiasValidas(p: Personagem, magias: Personagem['magias']): Personagem['magias'] {
  const max = nivelMaximoDeMagia(p)
  const segredos = segredosMagicos(p) > 0
  const arcana = circulosDeArcana(p)
  const sempre = new Set(magiasSempre(p).map((m) => m.id))
  return magias.filter((x) => {
    const m = MAGIA_POR_ID[x.id]
    return m !== undefined && !sempre.has(x.id) && (m.nivel <= max || arcana.includes(m.nivel)) && (daListaDoPersonagem(p, m) || segredos)
  })
}

/** Quantas escolhas ainda faltam para chegar nos limites (0 quando a classe não tem o limite). */
export function faltaEscolherMagias(p: Personagem) {
  const limite = limitesDeMagia(p)
  const conta = contagemDeMagias(p)
  const falta = (max: number | null, tem: number) => (max === null ? 0 : Math.max(0, max - tem))
  return {
    truques: falta(limite.truques, conta.truques),
    conhecidas: falta(limite.conhecidas, conta.conhecidas),
    preparadas: falta(limite.preparadas, conta.preparadas),
  }
}

/** Vale mostrar a escolha de magias: a classe conjura neste nível e há magias para escolher. */
export function precisaEscolherMagias(p: Personagem): boolean {
  const l = limitesDeMagia(p)
  const algum = [l.truques, l.conhecidas, l.preparadas].some((x) => x !== null && x > 0)
  return algum && magiasDisponiveis(p).length > 0
}

export function alternarPreparada(p: Personagem, id: string): Personagem {
  if (motivoParaPreparar(p, id)) return p
  return { ...p, magias: p.magias.map((x) => (x.id === id ? { ...x, preparada: !x.preparada } : x)) }
}

/** Contagem atual para comparar com os limites. */
export function contagemDeMagias(p: Personagem) {
  const minhas = magiasDoPersonagem(p)
  const copiadas = new Set(p.magias.filter((x) => x.copiada).map((x) => x.id))
  // A magia da Arcana Mística não entra nas conhecidas: tem vaga própria, uma por círculo.
  const deNivel = minhas.filter((m) => m.nivel > 0 && !ehDaArcana(p, m))
  return {
    truques: minhas.filter((m) => m.nivel === 0).length,
    conhecidas: deNivel.length,
    preparadas: deNivel.filter((m) => m.preparada).length,
    /** No grimório por direito de nível: as copiadas ficam fora da conta. */
    grimorio: temGrimorio(p) ? deNivel.filter((m) => !copiadas.has(m.id)).length : 0,
    arcana: minhas.filter((m) => ehDaArcana(p, m)).length,
    segredos: minhas.filter((m) => !daListaDoPersonagem(p, m)).length,
  }
}

export interface MagiaDeTalento {
  magia: Magia
  talento: string
  uso: 'truque' | 'diaria' | 'ritual'
  atributo: Atributo | null
  recursoId?: string
  comEspaco?: boolean
}

/** Magias que vêm de talentos (Iniciado em Magia, Atirador de Magia, Conjurador de Ritual). */
export function magiasDeTalentos(p: Personagem): MagiaDeTalento[] {
  const racial = mecanicasRaciais(p)
  const daEspecie = racial.magias.flatMap((m): MagiaDeTalento[] => {
    const magia = MAGIA_POR_ID[m.id]
    if (!magia || p.nivel < (m.apartirDe ?? 1)) return []
    return [
      {
        magia,
        talento: m.origem,
        uso: m.uso,
        atributo: m.atributo === 'conjuracao' ? racial.conjuracao : m.atributo,
        ...(m.recursoId ? { recursoId: m.recursoId } : {}),
        ...(m.comEspaco ? { comEspaco: true } : {}),
      },
    ]
  })
  const daClasse = conjuracaoDe(p)
    ? []
    : sempreSemConjuracao(p).map((id): MagiaDeTalento => {
        const magia = MAGIA_POR_ID[id]!
        return { magia, talento: obterClasse(p.classeId).nome, uso: magia.nivel === 0 ? 'truque' : 'ritual', atributo: 'sab' }
      })
  // Livro de Segredos Antigos (bruxo de 2014): os rituais escolhidos, só como ritual. No de 2024 eles já vêm preparados.
  const doLivro = RITUAIS_DO_LIVRO.flatMap((id): MagiaDeTalento[] => {
    const magia = Object.values(p.escolhasDeClasse ?? {}).includes('Livro de Segredos Antigos') ? MAGIA_POR_ID[p.escolhasDeClasse?.[id] ?? ''] : undefined
    return magia ? [{ magia, talento: 'Livro das Sombras', uso: 'ritual', atributo: 'car' }] : []
  })
  return [
    ...daClasse,
    ...doLivro,
    ...daEspecie,
    ...talentosDe(p).flatMap(({ talento, escolhas }) =>
      (talento.magias?.(escolhas) ?? []).flatMap((x): MagiaDeTalento[] => {
        const magia = MAGIA_POR_ID[x.id]
        if (!magia) return []
        return [{ magia, talento: talento.nome, uso: x.uso, atributo: x.atributo, ...(x.recursoId ? { recursoId: x.recursoId } : {}), ...(x.comEspaco ? { comEspaco: true } : {}) }]
      }),
    ),
  ]
}
