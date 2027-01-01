/**
 * Motor de regras: recebe as escolhas do personagem e devolve a ficha calculada.
 * Nada aqui depende da interface.
 */
import { vantagensDaFicha, type DesvantagemAtiva, type VantagemAtiva } from './vantagens'
import { umPorGrupo } from '../mecanicas'
import { ATRIBUTOS, NOME_ATRIBUTO, NOME_PERICIA, PERICIAS } from '../dados/atributos'
import { armaDaEdicao, buscarItem } from '../dados/equipamento'
import {
  obterAntecedente,
  obterClasse,
  obterRaca,
  obterSubclasse,
  obterSubraca,
} from '../dados'
import { dadosAtaqueFurtivo } from '../dados/ladino'
import { dadoArtesMarciais2024 } from '../dados/monge'
import { dadosCriticoBrutal } from '../dados/barbaro'
import { lembretesDeReacao, type Lembrete } from './lembretes'
import { acoesRolaveisDe, danosExtrasDe, temEvasao, type AcaoRolavel, type DanoExtra } from './habilidadesDeCombate'
import { pisoDaCa, resolverEfeitos, type EfeitosResolvidos, type ExtraDeD20 } from './efeitosAtivos'
import { dadosSopro } from '../dados/racas'
import { espacosDeMagia } from '../dados/magia'
import { MAGIA_POR_ID } from '../dados/magias'
import { TALENTO_POR_ID } from '../dados/talentos'
import { CONDICAO_POR_ID, linhasDaExaustao } from '../dados/condicoes'
import { edicaoDaFicha, edicaoDoItem, type Edicao } from '../edicoes'
import { aumentosDoTalento, descricaoDoTalento, efeitosDosTalentos, talentosDe } from './talentos'
import { regrasDasEscolhasExtras } from './escolhasExtras'
import { preencher, variaveisDe } from '../formulas'
import type {
  Incremento,
  Arma,
  Atributo,
  Classe,
  ContextoClasse,
  DicaDeAtaque,
  EstiloDeLuta,
  Habilidade,
  Recurso,
  RecursoDeEspecie,
  HabilidadeDeClasse,
  ItemInventario,
  OpcaoDeEscolha,
  Personagem,
  PericiaId,
  PoderAtivavel,
  Raca,
  Desarmado,
  RegrasDeClasse,
  TipoMovimento,
  TracosMecanicos,
  ValoresAtributos,
} from '../tipos'
import {
  ataqueMagia,
  bonusProficiencia,
  bonusTeste,
  capacidadeDeCarga,
  cdMagia,
  classeDeArmadura,
  modificador,
  percepcaoPassiva,
  pvMaximo,
  type GrauProficiencia,
} from './calculos'

export interface ValorAtributo {
  valor: number
  modificador: number
  base: number
  racial: number
  incrementos: number
}

export interface LinhaPericia {
  id: PericiaId
  nome: string
  atributo: Atributo
  bonus: number
  grau: GrauProficiencia
  /** De onde vem o bônus; a soma dos valores é o `bonus`. */
  partes: { rotulo: string; valor: number }[]
}

/** Armas Grandes: o que acontece com 1 e 2 nos dados da arma (2014 rola de novo uma vez; 2024 conta como 3). */
export type DadosDaArma = { rerolar: number } | { minimo: number }

export interface Ataque {
  uid: string
  nome: string
  bonusAtaque: number
  dano: string
  danoVersatil: string | null
  tipoDano: string
  proficiente: boolean
  atributo: Atributo
  alcance: string
  propriedades: string[]
  furtivo: boolean
  /** Arma de ataque à distância (ausente nos ataques sem arma). */
  aDistancia?: boolean
  /** Linha do arremesso de uma arma corpo a corpo: à distância, mas não é arma de ataque à distância. */
  arremessada?: boolean
  /** Dados de dano a mais num crítico, que não dobram (Crítico Brutal, Ataques Selvagens). */
  dadosNoCritico?: number
  /** Armas Grandes numa arma de duas mãos. */
  dadosDaArma?: DadosDaArma
  /** Armas Grandes numa arma versátil: só quando usada com as duas mãos. */
  dadosComDuasMaos?: DadosDaArma
  /** O que dá desvantagem só neste ataque (arma Pesada). */
  desvantagem?: string
}

/** Testes, resistências e ataques dos atributos dados passam a ter desvantagem. */
function desvantagensDeForcaEDestreza(lista: DesvantagemAtiva[], atributos: Atributo[], origem: string) {
  for (const em of ['teste', 'resistencia', 'ataque'] as const) lista.push({ em, atributos, origem })
}

export interface HabilidadeNaFicha extends Habilidade {
  origem: string
}

export interface FichaCalculada {
  nivel: number
  proficiencia: number
  atributos: Record<Atributo, ValorAtributo>
  /** Os atributos que valem nos testes: na Forma Selvagem, Força, Destreza e Constituição são os da fera. */
  atributosDeTeste: Record<Atributo, ValorAtributo>
  resistencias: Record<Atributo, { bonus: number; proficiente: boolean }>
  /** Samurai que já tinha Sabedoria: falta (ou dá para trocar) a resistência em Int ou Car. */
  escolherResistenciaDoSamurai: boolean
  pericias: LinhaPericia[]
  percepcaoPassiva: number
  ca: { valor: number; descricao: string }
  iniciativa: number
  deslocamento: number
  /** Escalada, natação e voo (em metros), além da caminhada. */
  movimentos: { tipo: TipoMovimento; metros: number }[]
  /** Nível de exaustão (0 a 6). */
  exaustao: number
  /** Regra (2014 ou 2024) pela qual a exaustão é calculada. */
  regraDaExaustao: '2014' | '2024'
  /** Tem o talento Ambidestro (a ficha mostra a marcação de duas armas). */
  ambidestro: boolean
  /** Quantas magias vêm de talentos (o bloco de Magias aparece mesmo sem conjuração de classe). */
  magiasDeTalento: number
  pvMaximo: number
  dadoDeVida: number
  dadosDeVidaTotal: number
  dadosDeVidaRestantes: number
  ataques: Ataque[]
  ataqueFurtivo: string | null
  /** Bônus em testes com ferramentas de ladrão (Des + proficiência, dobrada com Especialização). */
  ferramentasDeLadrao: number | null
  partesDasFerramentas: LinhaPericia['partes']
  habilidades: HabilidadeNaFicha[]
  /** Reações que as habilidades dão, em uma frase cada. */
  lembretes: Lembrete[]
  /** Vantagens de d20 que as habilidades dão (a ficha aplica ao rolar). */
  vantagens: VantagemAtiva[]
  /** Fúria do bárbaro: `dano` é o bônus (ausente se a classe não tem Fúria); `ativa` vale só sem armadura pesada. */
  furia: { ativa: boolean; dano: number } | null
  /** Desvantagens em d20 de armadura, sobrecarga, exaustão e condições (a ficha aplica ao rolar). */
  desvantagens: DesvantagemAtiva[]
  /** Efeitos temporários ligados (Bênção, Escudo da Fé…) e os dados que somam nas rolagens de d20. */
  efeitos: EfeitosResolvidos['lista']
  dadosExtras: ExtraDeD20[]
  /** Dano extra que o ataque pode levar (Destruição Divina, Golpe Divino…). */
  danosExtras: DanoExtra[]
  /** Lembretes que aparecem na janela de ataque (efeitos de uma vez por turno que dependem do tipo de dano). */
  dicasDeAtaque: DicaDeAtaque[]
  /** Poderes que se ligam e desligam (voo temporário, forma maior): `ativo` quando estão ligados. */
  poderes: (PoderAtivavel & { ativo: boolean })[]
  /** Escolhas que se trocam depois da criação (terreno, tipo de dano), com a opção atual. */
  trocas: { id: string; rotulo: string; quando: 'curto' | 'longo' | 'furia'; opcoes: OpcaoDeEscolha[]; valor: string }[]
  /** Habilidades que rolam um dado (cura, redução, inspiração). */
  acoesRolaveis: AcaoRolavel[]
  /** Evasão (Monge e Ladino, 7º nível). */
  evasao: boolean
  /** Resistências em que falha sozinha (Paralisado, Atordoado…), com a condição que causa. */
  falhasAutomaticas: { atributo: Atributo; origem: string }[]
  /** Bônus fixo do teste contra a morte (Aura de Proteção, exaustão de 2024). */
  testeContraMorte: number
  /** Sortudo do halfling: o 1 no d20 é rolado de novo. */
  sortudo: boolean
  /** Talento Confiável (ladino): nestas perícias o d20 abaixo de 10 conta como 10. */
  periciasConfiaveis: PericiaId[]
  /** Nome da armadura ou "escudo" usado sem proficiência (impede conjurar); null se nenhum. */
  semProficiencia: string | null
  /** Condições que dão vantagem aos seus ataques (Invisível). */
  vantagemNosAtaques: string[]
  proficiencias: { armaduras: string[]; armas: string[]; ferramentas: string[]; idiomas: string[] }
  conjuracao: {
    atributo: Atributo
    cd: number
    ataque: number
    espacos: number[]
    /** Quantas magias prepara por dia (clérigo, druida, mago, paladino). */
    preparadas: number | null
    /** Quantas magias conhece (bardo, bruxo, feiticeiro, patrulheiro). */
    conhecidas: number | null
    truques: number | null
  } | null
  recursos: (Recurso & { gastos: number })[]
  extras: { nome: string; valor: string }[]
  ataquesPorAcao: number
  margemCritico: number
  estilosDeLuta: EstiloDeLuta[]
  resistenciasDano: string[]
  imunidadesDano: string[]
  visaoNoEscuro: number | null
  /** Arma de sopro do draconato. */
  sopro: { dano: string; tipo: string; area: string; teste: Atributo; cd: number } | null
  tamanho: 'Pequeno' | 'Médio'
  carga: {
    peso: number
    capacidade: number
    arrastar: number
    /** Carga variante (LdJ p. 176): só vale com a regra ligada na ficha. */
    faixa: 'normal' | 'sobrecarregado' | 'muitoSobrecarregado'
    limites: { sobrecarregado: number; muito: number }
  }
  sintonia: { usados: number; limite: number }
  avisos: string[]
}

const NOME_ABREV: Record<Atributo, string> = { for: 'For', des: 'Des', con: 'Con', int: 'Int', sab: 'Sab', car: 'Car' }

export const NOME_CATEGORIA_ARMADURA = {
  leve: 'Armaduras leves',
  media: 'Armaduras médias',
  pesada: 'Armaduras pesadas',
  escudo: 'Escudos',
} as const

export function somarAumentos(...fontes: Partial<ValoresAtributos>[]): ValoresAtributos {
  const total: ValoresAtributos = { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 }
  for (const fonte of fontes) {
    for (const { id } of ATRIBUTOS) total[id] += fonte[id] ?? 0
  }
  return total
}

/**
 * Em ficha de 2024 o aumento de atributo vem só do antecedente: espécie de livro de 2014 mantém
 * traços e perícias, mas os aumentos dela (fixos e à escolha) não valem.
 */
export const aumentosDaEspecieValem = (p: { edicao?: Edicao }, raca: Raca): boolean =>
  edicaoDaFicha(p) !== '2024' || edicaoDoItem(raca) === '2024'

type AumentosEscolha = NonNullable<TracosMecanicos['aumentosEscolha']>

/** Quanto vale cada atributo escolhido, na ordem em que foram marcados (o tamanho é o limite de escolhas). */
export function pesosDosAumentosLivres(escolhas: (AumentosEscolha | undefined)[], distribuicao = 0): number[] {
  return escolhas.flatMap((e) => {
    if (!e) return []
    const d = e.distribuicoes
    if (!d?.length) return Array.from({ length: e.quantidade }, () => 1)
    return d[Math.min(Math.max(Math.trunc(distribuicao) || 0, 0), d.length - 1)] ?? []
  })
}

/** Aumentos à escolha já com os valores de cada um: repetidos e proibidos saem, o que passa do limite não conta. */
export function aumentosLivres(
  fontes: { aumentosEscolha?: AumentosEscolha }[],
  escolhas: { aumentos: Atributo[]; distribuicao?: number },
): Partial<ValoresAtributos> {
  const pesos = pesosDosAumentosLivres(fontes.map((x) => x.aumentosEscolha), escolhas.distribuicao)
  const excluidos = fontes.flatMap((x) => x.aumentosEscolha?.excluir ?? [])
  const escolhidos = Array.from(new Set(escolhas.aumentos)).filter((a) => !excluidos.includes(a))
  const soma: Partial<ValoresAtributos> = {}
  escolhidos.slice(0, pesos.length).forEach((a, i) => (soma[a] = (soma[a] ?? 0) + pesos[i]!))
  return soma
}

/** Tudo o que raça e sub-raça dão, já somado com as escolhas raciais do jogador. */
export function mecanicasRaciais(p: Personagem) {
  const raca = obterRaca(p.racaId)
  const subraca = obterSubraca(raca, p.subracaId)
  const fontes = [raca, ...(subraca ? [subraca] : [])]
  const escolhas = p.escolhasRaciais ?? { aumentos: [], pericias: [], ferramenta: '', ancestral: '' }
  const ancestral = raca.ancestrais?.find((a) => a.id === escolhas.ancestral) ?? null
  const aumentaAtributo = aumentosDaEspecieValem(p, raca)
  const limitePericias = fontes.reduce((n, x) => n + (x.periciasEscolha ?? 0), 0)
  return {
    raca,
    subraca,
    ancestral,
    aumentos: somarAumentos(
      ...fontes.map((x) => (aumentaAtributo ? x.aumentos : {})),
      aumentaAtributo ? aumentosLivres(fontes, escolhas) : {},
      raca.talento ? aumentosDoTalento(escolhas.talento) : {},
    ),
    pericias: [...fontes.flatMap((x) => x.pericias), ...escolhas.pericias.slice(0, limitePericias)],
    armas: fontes.flatMap((x) => x.armas),
    armaduras: fontes.flatMap((x) => x.armaduras ?? []),
    ferramentas: [
      ...fontes.flatMap((x) => x.ferramentas ?? []),
      ...(fontes.some((x) => x.escolhaFerramenta) && escolhas.ferramenta ? [escolhas.ferramenta] : []),
    ],
    resistenciasDano: [...fontes.flatMap((x) => x.resistenciasDano ?? []), ...(ancestral ? [ancestral.dano] : [])],
    visaoNoEscuro: subraca?.visaoNoEscuro ?? raca.visaoNoEscuro ?? null,
    pvPorNivel: fontes.reduce((n, x) => n + (x.pvPorNivel ?? 0), 0),
    caNatural: fontes.find((x) => x.caNatural)?.caNatural ?? null,
    compleicaoPoderosa: fontes.some((x) => x.compleicaoPoderosa),
    desarmado: fontes.find((x) => x.desarmado)?.desarmado ?? null,
    tamanho: fontes.some((x) => x.tamanhos?.includes(escolhas.tamanho!)) ? escolhas.tamanho! : raca.tamanho,
    tromba: fontes.some((x) => x.tromba),
    movimentos: fontes.flatMap((x) => x.movimentos ?? []),
    poderes: fontes.flatMap((x) => x.poderes ?? []).filter((x) => p.nivel >= (x.apartirDe ?? 1)),
    deslocamento: subraca?.deslocamento ?? raca.deslocamento,
    idiomasDaSubraca: subraca?.idiomas ?? [],
    recursos: fontes.flatMap((x) => x.recursos ?? []),
    magias: fontes.flatMap((x) => (x.magias ?? []).map((m) => ({ ...m, origem: x.nome }))),
    conjuracao: atributoDeConjuracaoDaEspecie(fontes.flatMap((x) => x.conjuracao ?? []), escolhas.conjuracao),
  }
}

/** Atributo de conjuração das magias da espécie: o único possível ou o escolhido. */
export function atributoDeConjuracaoDaEspecie(opcoes: Atributo[], escolhido?: Atributo): Atributo | null {
  const unicas = Array.from(new Set(opcoes))
  if (unicas.length === 1) return unicas[0]!
  return escolhido && unicas.includes(escolhido) ? escolhido : null
}

/** Usos limitados da espécie que já valem neste nível, com o máximo calculado. */
export function recursosDaEspecie(lista: RecursoDeEspecie[], nivel: number, proficiencia: number): Recurso[] {
  return lista
    .filter((r) => nivel >= (r.apartirDe ?? 1))
    .map((r) => ({ id: r.id, nome: r.nome, maximo: r.maximo === 'proficiencia' ? proficiencia : r.maximo, recarga: r.recarga, detalhe: r.detalhe, pagina: r.pagina }))
}

/** Classe e subclasse (se já alcançada) com as regras que valem neste nível. */
export function regrasAtivas(p: Personagem) {
  const classe = obterClasse(p.classeId)
  const subclasse = p.nivel >= classe.nivelSubclasse ? obterSubclasse(classe, p.subclasseId) : null
  return [classe, ...(subclasse ? [subclasse] : [])] as const
}

/** Regras opcionais de classe (livros) que a ficha usa e que já valem no nível dela. */
export function opcionaisEmUso(p: Personagem): HabilidadeDeClasse[] {
  const ligadas = new Set(p.opcionaisEmUso ?? [])
  if (ligadas.size === 0) return []
  return obterClasse(p.classeId).habilidades.filter((h) => h.opcional && h.nivel <= p.nivel && ligadas.has(h.id))
}

/** As habilidades que o personagem tem de fato: a ficha calculada traz também as opcionais, para a tela oferecer. */
export const habilidadesEmUso = <T extends { id: string; opcional?: boolean }>(habilidades: T[], p: Personagem): T[] =>
  habilidades.filter((h) => !h.opcional || !!p.opcionaisEmUso?.includes(h.id))

/** Ids de habilidades e escolhas da classe que uma regra opcional em uso substitui. */
export function substituidasPorOpcionais(p: Personagem): Set<string> {
  return new Set(opcionaisEmUso(p).flatMap((h) => h.substitui ?? []))
}

/** As regras ativas mais as das regras opcionais em uso (escolhas, magias sempre preparadas e contas). */
export function regrasComOpcionais(p: Personagem): RegrasDeClasse[] {
  return [...regrasAtivas(p), ...opcionaisEmUso(p).flatMap((h) => (h.regras ? [h.regras] : [])), regrasDasEscolhasExtras(p)]
}

/** Magias dadas a quem não conjura (rituais do totêmico, truque do monge das sombras): aparecem junto das de talentos. */
export function sempreSemConjuracao(p: Personagem): string[] {
  return regrasDeCalculo(p)
    .flatMap((r) => [
      ...Object.entries(r.magiasSempre ?? {})
        .filter(([n]) => Number(n) <= p.nivel)
        .flatMap(([, ids]) => ids),
      ...(r.magiasDinamicas?.({ nivel: p.nivel, escolhas: p.escolhasDeClasse ?? {} }) ?? []),
    ])
    .filter((id) => !!MAGIA_POR_ID[id])
}

/** As regras ativas e as das opções escolhidas que mudam contas (estilos de luta de livro…). */
export function regrasDeCalculo(p: Personagem): RegrasDeClasse[] {
  const base = regrasComOpcionais(p)
  const escolhas = p.escolhasDeClasse ?? {}
  const dasOpcoes = base.flatMap((r) =>
    (r.escolhas ?? []).flatMap((e) => {
      if (e.nivel > p.nivel) return []
      const o = e.opcoes.find((x) => x.id === escolhas[e.id])
      return o?.regras ? [o.regras] : []
    }),
  )
  return [...base, ...dasOpcoes]
}

export function estilosDeLuta(p: Personagem): EstiloDeLuta[] {
  return Object.entries(p.escolhasDeClasse ?? {})
    .filter(([k]) => k.startsWith('estiloDeLuta'))
    .map(([, v]) => v as EstiloDeLuta)
}

/**
 * Aumentos do antecedente de 2024: +2 e +1 em dois atributos da lista dele, ou +1 em três. Escolha que não confere
 * (atributo fora da lista, soma errada) não vale; antecedente de 2014 não tem atributos e nunca soma.
 */
export function aumentosValidosDoAntecedente(
  antecedente: { atributos?: Atributo[] } | undefined,
  escolha: Partial<ValoresAtributos> | undefined,
): Partial<ValoresAtributos> {
  const lista = antecedente?.atributos
  if (!lista || !escolha) return {}
  const itens = Object.entries(escolha).filter(([, v]) => (v ?? 0) !== 0) as [Atributo, number][]
  if (itens.some(([a]) => !lista.includes(a))) return {}
  const valores = itens.map(([, v]) => v).sort()
  const confere = (valores.length === 2 && valores[0] === 1 && valores[1] === 2) || (valores.length === 3 && valores.every((v) => v === 1))
  return confere ? Object.fromEntries(itens) : {}
}

/**
 * Os atributos em que o jogador põe o +2/+1 (ou +1/+1/+1), ou null quando quem dá o aumento é a espécie de 2014.
 * Ficha de 2024, ou espécie de 2024 (que não dá aumento) em ficha de 2014: valem os três do antecedente de 2024;
 * antecedente de 2014 não lista atributos, então vale qualquer um.
 */
export function atributosDoAumento(p: { edicao?: Edicao; racaId: string; antecedenteId: string }): Atributo[] | null {
  if (edicaoDaFicha(p) !== '2024' && edicaoDoItem(obterRaca(p.racaId)) !== '2024') return null
  return obterAntecedente(p.antecedenteId).atributos ?? ATRIBUTOS.map((a) => a.id)
}

export function aumentoDoAntecedente(p: {
  edicao?: Edicao
  racaId: string
  antecedenteId: string
  aumentosDoAntecedente?: Partial<ValoresAtributos>
}): Partial<ValoresAtributos> {
  const atributos = atributosDoAumento(p)
  return atributos ? aumentosValidosDoAntecedente({ atributos }, p.aumentosDoAntecedente) : {}
}

/** Atributos finais: base + raça/sub-raça + antecedente + incrementos (máximo 20 pelos incrementos). */
export function calcularAtributos(p: Personagem): Record<Atributo, ValorAtributo> {
  const racial = somarAumentos(mecanicasRaciais(p).aumentos, aumentoDoAntecedente(p))
  const aumentoDeClasse = regrasDeCalculo(p).reduce<ReturnType<NonNullable<RegrasDeClasse['aumentosDeClasse']>>>((a, r) => a ?? r.aumentosDeClasse?.(p.nivel) ?? null, null)
  // Dádivas Épicas (2024) levam o atributo até 30; os demais incrementos param em 20.
  const ehEpico = (i: Incremento) => !!i.talento && TALENTO_POR_ID[i.talento.id]?.categoria === 'epica'
  const feitos = p.incrementos.filter((i) => i.nivel <= p.nivel)
  const incrementos = somarAumentos(...feitos.filter((i) => !ehEpico(i)).map((i) => (i.talento ? aumentosDoTalento(i.talento) : i.aumentos)))
  const epicos = somarAumentos(...feitos.filter(ehEpico).map((i) => aumentosDoTalento(i.talento)))
  const resultado = {} as Record<Atributo, ValorAtributo>
  for (const { id } of ATRIBUTOS) {
    const semIncremento = p.atributosBase[id] + racial[id]
    let valor = Math.max(semIncremento, Math.min(20, semIncremento + incrementos[id]))
    const deClasse = aumentoDeClasse?.aumentos[id]
    if (deClasse) valor = Math.max(valor, Math.min(aumentoDeClasse!.maximo, valor + deClasse))
    if (epicos[id]) valor = Math.max(valor, Math.min(30, valor + epicos[id]))
    resultado[id] = {
      valor,
      modificador: modificador(valor),
      base: p.atributosBase[id],
      racial: racial[id],
      incrementos: valor - semIncremento,
    }
  }
  return resultado
}

/** Todas as perícias com proficiência: raça, sub-raça, antecedente e escolhas. */
export function periciasProficientes(p: Personagem): Set<PericiaId> {
  const antecedente = obterAntecedente(p.antecedenteId)
  const c = { nivel: p.nivel, escolhas: p.escolhasDeClasse ?? {} }
  return new Set<PericiaId>([
    ...mecanicasRaciais(p).pericias,
    ...antecedente.pericias,
    ...p.periciasEscolhidas,
    ...regrasDeCalculo(p).flatMap((r) => r.periciasExtras?.(c) ?? []),
    ...efeitosDosTalentos(p).pericias,
  ])
}

/** Especializações: as escolhidas (ladino, bardo) e as que vêm de escolhas da subclasse. */
export function especializacoesDe(p: Personagem): Set<string> {
  const c = { nivel: p.nivel, escolhas: p.escolhasDeClasse ?? {} }
  return new Set<string>([
    ...p.especializacoes,
    ...regrasDeCalculo(p).flatMap((r) => r.especializacoesExtras?.(c) ?? []),
    ...efeitosDosTalentos(p).especializacoes,
  ])
}

export function habilidadesDeClasseAte(classe: Classe, subclasseId: string | null, nivel: number): HabilidadeDeClasse[] {
  const subclasse = obterSubclasse(classe, subclasseId)
  return [...classe.habilidades, ...(subclasse?.habilidades ?? [])]
    .filter((h) => h.nivel <= nivel)
    .sort((a, b) => a.nivel - b.nivel)
}

function proficienteComArma(arma: Arma, classe: Classe, armasExtras: string[]): boolean {
  return (
    classe.armas.categorias.includes(arma.categoria) ||
    classe.armas.especificas.includes(arma.id) ||
    armasExtras.includes(arma.id)
  )
}

/** O maior entre dois dados ('1d6' x '1d8'), pela média. */
function maiorDado(a: string, b: string): string {
  const media = (d: string) => {
    const [q, l] = d.split('d').map(Number)
    return (q ?? 1) * ((l ?? 0) + 1) / 2
  }
  return media(b) > media(a) ? b : a
}

function somarAoDano(dano: string, extra: number): string {
  // Dano sem dado (ataque desarmado de quem não é monge) soma direto.
  if (/^\d+$/.test(dano)) return String(Math.max(0, Number(dano) + extra))
  const m = /^(.*?)(?:([+−])(\d+))?$/.exec(dano)!
  const atual = m[3] ? (m[2] === '−' ? -1 : 1) * Number(m[3]) : 0
  return formatarDano(m[1]!, atual + extra)
}

function formatarDano(dado: string, mod: number): string {
  if (mod === 0) return dado
  return `${dado}${mod > 0 ? '+' : '−'}${Math.abs(mod)}`
}

export const NOME_PROPRIEDADE: Record<string, string> = {
  acuidade: 'acuidade',
  leve: 'leve',
  arremesso: 'arremesso',
  municao: 'munição',
  duasMaos: 'duas mãos',
  pesada: 'pesada',
  alcance: 'alcance',
  recarga: 'recarga',
  versatil: 'versátil',
}

export function calcularAtaque(
  item: ItemInventario,
  arma: Arma,
  atributos: Record<Atributo, ValorAtributo>,
  proficiencia: number,
  proficiente: boolean,
): Ataque {
  const modFor = atributos.for.modificador
  const modDes = atributos.des.modificador
  // Acuidade: o melhor entre Força e Destreza. À distância: Destreza. Corpo a corpo: Força.
  let atributo: Atributo
  if (arma.propriedades.includes('acuidade')) atributo = modDes >= modFor ? 'des' : 'for'
  else atributo = arma.alcance === 'distancia' ? 'des' : 'for'
  const mod = atributos[atributo].modificador
  const alcance = arma.distancia
    ? `${arma.alcance === 'corpo' ? '1,5 m ou ' : ''}${arma.distancia[0]}/${arma.distancia[1]} m`
    : arma.propriedades.includes('alcance')
      ? '3 m'
      : '1,5 m'
  return {
    uid: item.uid,
    nome: item.nome,
    bonusAtaque: mod + (proficiente ? proficiencia : 0),
    dano: formatarDano(arma.dano, mod),
    danoVersatil: arma.versatil ? formatarDano(arma.versatil, mod) : null,
    tipoDano: arma.tipoDano === 'concussao' ? 'concussão' : arma.tipoDano,
    proficiente,
    atributo,
    alcance: alcance.replace('.', ','),
    propriedades: arma.propriedades.map((x) => NOME_PROPRIEDADE[x] ?? x),
    furtivo: arma.propriedades.includes('acuidade') || arma.alcance === 'distancia',
    aDistancia: arma.alcance === 'distancia',
  }
}

export const LIMITE_DE_SINTONIA = 3

/** Bônus do item mágico, só enquanto ele vale (sem exigir sintonia, ou sintonizado). */
export function bonusMagico(i: ItemInventario): number {
  const m = i.magico
  if (!m || (m.sintonia && !m.sintonizado)) return 0
  return m.bonus || 0
}

/** Cinquenta moedas pesam meio quilo (LdJ p. 143). */
export const PESO_DA_MOEDA = 0.01

export function pesoDasMoedas(moedas: Personagem['moedas']): number {
  return (moedas.pc + moedas.pp + moedas.pe + moedas.po + moedas.pl) * PESO_DA_MOEDA
}

export function pesoTotal(inventario: ItemInventario[], moedas?: Personagem['moedas']): number {
  const semPeso = new Set(inventario.filter((i) => i.recipiente?.semPeso).map((i) => i.uid))
  const total = inventario.reduce((soma, i) => (i.dentroDe && semPeso.has(i.dentroDe) ? soma : soma + i.peso * i.quantidade), 0) + (moedas ? pesoDasMoedas(moedas) : 0)
  return Math.round(total * 100) / 100
}

export function calcularFicha(p: Personagem): FichaCalculada {
  const racial = mecanicasRaciais(p)
  const { raca, subraca } = racial
  const classe = obterClasse(p.classeId)
  const subclasse = obterSubclasse(classe, p.subclasseId)
  const antecedente = obterAntecedente(p.antecedenteId)
  const avisos: string[] = []
  const desvantagens: DesvantagemAtiva[] = []

  const nivel = p.nivel
  const prof = bonusProficiencia(nivel)
  const atributos = calcularAtributos(p)
  // Só uma armadura e um escudo valem: com mais de um marcado, conta o que dá mais CA.
  const vestidas = p.inventario.flatMap((item) => {
    const def = item.equipado && item.itemId ? buscarItem(item.itemId) : undefined
    return def?.tipo === 'armadura' ? [{ item, def }] : []
  })
  const caDe = (x: (typeof vestidas)[number]) => classeDeArmadura(atributos.des.modificador, x.def, false) + bonusMagico(x.item)
  const corpo = vestidas.filter((x) => x.def.categoria !== 'escudo').sort((a, b) => caDe(b) - caDe(a))[0]
  const escudoEmUso = vestidas.filter((x) => x.def.categoria === 'escudo').sort((a, b) => bonusMagico(b.item) - bonusMagico(a.item))[0]
  // A Fúria só vale sem armadura pesada, como no cálculo do dano dela mais abaixo.
  const vestePesada = corpo?.def.categoria === 'pesada'
  const furiaLigada = !!p.estado.furia && !vestePesada
  const ctx: ContextoClasse = {
    nivel,
    proficiencia: prof,
    mod: Object.fromEntries(ATRIBUTOS.map(({ id }) => [id, atributos[id].modificador])) as Record<Atributo, number>,
    escolhas: p.escolhasDeClasse ?? {},
    ativos: [
      ...(p.estado.poderes ?? []),
      ...(furiaLigada ? ['furia'] : []),
      ...(furiaLigada && !corpo ? ['furia-sem-armadura'] : []),
    ],
  }
  const regras = regrasDeCalculo(p)
  ctx.ativos = umPorGrupo(ctx.ativos ?? [], [...racial.poderes, ...regras.flatMap((r) => r.poderesDeLivro?.(ctx) ?? [])])
  // Canção da Lâmina (CTT): não funciona com escudo nem com armadura média ou pesada.
  if (ctx.ativos?.includes('cancao-da-lamina') && (escudoEmUso || (corpo && corpo.def.categoria !== 'leve'))) {
    ctx.ativos = ctx.ativos.filter((x) => x !== 'cancao-da-lamina')
    avisos.push('A Canção da Lâmina não funciona com escudo nem com armadura média ou pesada.')
  }
  const talentos = efeitosDosTalentos(p, ctx)
  // Exaustão de 2024 (glossário, "Exaustão"): cada nível reduz em 2 todo Teste de d20 (perícia, salvaguarda, ataque, iniciativa).
  const exaustao = p.estado.exaustao ?? 0
  const em2024 = edicaoDaFicha(p) === '2024'
  // A regra da exaustão segue a edição da ficha, mas o jogador pode trocar no bloco de condições.
  const regraDaExaustao = p.estado.regraDaExaustao ?? (em2024 ? '2024' : '2014')
  const penalidadeD20 = regraDaExaustao === '2024' ? 2 * exaustao : 0
  // Exaustão de 2014: nível 1 desvantagem em testes; nível 3 em ataques e resistências.
  if (regraDaExaustao === '2014' && exaustao >= 1) desvantagens.push({ em: 'teste', origem: `Exaustão ${exaustao}` })
  if (regraDaExaustao === '2014' && exaustao >= 3) desvantagens.push({ em: 'ataque', origem: `Exaustão ${exaustao}` }, { em: 'resistencia', origem: `Exaustão ${exaustao}` })
  for (const id of p.estado.condicoes ?? []) {
    const c = CONDICAO_POR_ID[id]
    for (const d of c?.desvantagens ?? []) desvantagens.push({ ...d, origem: c!.nome })
    if (c?.aviso) avisos.push(c.aviso)
    if (em2024 && c?.incapacita) desvantagens.push({ em: 'iniciativa', origem: c.nome })
  }

  // Forma Selvagem (LdJ p. 67; 2024, "Estatísticas de Jogo"): os testes usam For/Des/Con da fera, o druida mantém as
  // proficiências e ganha as dela, e o número do bloco vale quando é maior. PV, CA e ataques são tratados à parte.
  const fera = p.estado.forma ?? null
  const atributosDeTeste = fera
    ? (Object.fromEntries(
        ATRIBUTOS.map(({ id }) => {
          const valor = id === 'for' || id === 'des' || id === 'con' ? fera.atributos[id] : null
          return [id, valor === null ? atributos[id] : { valor, modificador: modificador(valor) }]
        }),
      ) as Record<Atributo, ValorAtributo>)
    : atributos

  // Testes de resistência
  const resistenciasProf = new Set<Atributo>([
    ...classe.resistencias,
    ...(classe.resistenciasPorNivel ?? []).filter((r) => r.nivel <= nivel).map((r) => r.atributo),
    ...regras.flatMap((r) => r.resistenciasExtras ?? []).filter((r) => r.nivel <= nivel).map((r) => r.atributo),
    ...regras.flatMap((r) => r.resistenciasDinamicas?.(ctx) ?? []),
    ...talentos.resistencias,
  ])
  // Cortesão Elegante (samurai, 7º): quem já tinha Sabedoria ganha Inteligência ou Carisma.
  const samuraiRepetido = p.subclasseId === 'xge-guerreiro-samurai' && nivel >= 7 && (classe.resistencias.includes('sab') || talentos.resistencias.includes('sab'))
  const doSamurai = p.escolhasDeClasse?.resistenciaSamurai
  if (samuraiRepetido && (doSamurai === 'int' || doSamurai === 'car')) resistenciasProf.add(doSamurai)
  const resistencias = {} as FichaCalculada['resistencias']
  const efeitos = resolverEfeitos(p.estado.efeitos)
  const ctxCombate = {
    classeId: p.classeId,
    subclasseId: p.subclasseId,
    nivel,
    modDes: atributos.des.modificador,
    modCar: atributos.car.modificador,
    concentracao: p.estado.concentracao ?? null,
  }
  const bonusResist = regras.reduce((n, r) => n + (r.bonusResistencias?.(ctx) ?? 0), 0) + efeitos.resistencias
  for (const { id } of ATRIBUTOS) {
    const daFera = fera?.salvaguardas?.[id]
    const proficiente = resistenciasProf.has(id) || daFera !== undefined
    resistencias[id] = {
      proficiente,
      bonus:
        Math.max(bonusTeste(atributosDeTeste[id].modificador, prof, proficiente ? 1 : 0), daFera ?? -Infinity) + bonusResist - penalidadeD20,
    }
  }

  // Perícias
  const proficientes = periciasProficientes(p)
  // Pau pra Toda Obra (bardo) e Atleta Notável (campeão): metade da proficiência em testes sem proficiência.
  const meias = regrasAtivas(p).flatMap((r) => [
    r.meiaProficiencia?.(nivel) ? { atributos: ATRIBUTOS.map((a) => a.id), paraCima: false } : null,
    r.meiaProficienciaEm?.(nivel) ?? null,
  ])
  const meiaProfDe = (atributo: Atributo) =>
    Math.max(0, ...meias.filter((m) => m?.atributos.includes(atributo)).map((m) => (m!.paraCima ? Math.ceil(prof / 2) : Math.floor(prof / 2))))
  const especializacoes = especializacoesDe(p)
  // Proficiência não soma duas vezes: quando mais de uma fonte dá a mesma perícia, todas são citadas.
  const origensDe = (id: PericiaId, daForma: boolean) => {
    const origens = [
      racial.pericias.includes(id) ? raca.nome : null,
      antecedente.pericias.includes(id) ? antecedente.nome : null,
      p.periciasEscolhidas.includes(id) || regras.some((r) => r.periciasExtras?.({ nivel, escolhas: p.escolhasDeClasse ?? {} }).includes(id))
        ? classe.nome
        : null,
      talentos.pericias.includes(id) ? 'talento' : null,
    ].filter(Boolean)
    if (origens.length) return origens.join(', ')
    return daForma ? 'Forma Selvagem' : ''
  }
  const bonusDeLivro = regras.flatMap((r) => r.bonusPericias?.(ctx) ?? [])
  const pericias: LinhaPericia[] = PERICIAS.map((pericia) => {
    const especialista = especializacoes.has(pericia.id) && proficientes.has(pericia.id)
    const daFera = fera?.pericias?.find((x) => x.nome === NOME_PERICIA[pericia.id])?.bonus
    const grau: GrauProficiencia = especialista ? 2 : proficientes.has(pericia.id) || daFera !== undefined ? 1 : 0
    const meia = grau === 0 ? meiaProfDe(pericia.atributo) : 0
    const proprio = bonusTeste(atributosDeTeste[pericia.atributo].modificador, prof, grau) + meia
    const origem = origensDe(pericia.id, daFera !== undefined)
    const partes = [{ rotulo: NOME_ATRIBUTO[pericia.atributo], valor: atributosDeTeste[pericia.atributo].modificador }]
    if (grau >= 1) partes.push({ rotulo: origem ? `Proficiência (${origem})` : 'Proficiência', valor: prof })
    if (grau === 2) partes.push({ rotulo: 'Especialização', valor: prof })
    if (meia) partes.push({ rotulo: 'Metade da proficiência', valor: meia })
    if (daFera !== undefined && daFera > proprio) partes.push({ rotulo: 'Valor da fera', valor: daFera - proprio })
    const somados = bonusDeLivro.filter((b) => b.bonus && b.pericias.includes(pericia.id))
    for (const b of somados) partes.push({ rotulo: b.nome, valor: b.bonus })
    if (penalidadeD20) partes.push({ rotulo: 'Exaustão', valor: -penalidadeD20 })
    return {
      id: pericia.id,
      nome: NOME_PERICIA[pericia.id],
      atributo: pericia.atributo,
      grau,
      bonus: Math.max(proprio, daFera ?? -Infinity) + somados.reduce((n, b) => n + b.bonus, 0) - penalidadeD20,
      partes,
    }
  })
  const percepcao = pericias.find((x) => x.id === 'percepcao')!

  // Armadura e CA
  const armadura = corpo?.def ?? null
  const bonusDoEscudo = escudoEmUso ? bonusMagico(escudoEmUso.item) : 0
  const bonusDeArmadura = bonusDoEscudo + (corpo ? bonusMagico(corpo.item) : 0)
  const escudo = !!escudoEmUso
  if (vestidas.length > (corpo ? 1 : 0) + (escudo ? 1 : 0)) {
    avisos.push('Há mais de uma armadura ou escudo marcado como Vestindo: a ficha conta só um de cada.')
  }
  const estilos = estilosDeLuta(p)
  // O livro de 2024 usa outros nomes para os mesmos estilos.
  const estilos2024: string[] = estilos
  let ca = classeDeArmadura(atributos.des.modificador, armadura, escudo, talentos.desMaxArmaduraMedia || undefined)
  let descricaoCa = [armadura ? armadura.nome : 'Sem armadura', escudo ? 'escudo' : null].filter(Boolean).join(' + ')
  if (!armadura) {
    for (const d of [...regras.map((r) => r.defesaSemArmadura), talentos.defesaSemArmadura, efeitos.caBase13 ? { base: 13, permiteEscudo: true } : undefined]) {
      if (!d || (escudo && !d.permiteEscudo)) continue
      const valor = (d.base ?? 10) + atributos.des.modificador + (d.atributo ? atributos[d.atributo].modificador : 0) + (escudo ? 2 : 0)
      if (valor > ca) {
        ca = valor
        descricaoCa = `${efeitos.caBase13 && d.base === 13 ? 'Armadura Arcana' : 'Defesa sem armadura'} (${d.base ?? 10} + Des${d.atributo ? ` + ${NOME_ABREV[d.atributo]}` : ''})${escudo ? ' + escudo' : ''}`
      }
    }
  }
  // CA natural da espécie: vale no lugar da armadura (e sem Des) quando der mais; escudo continua somando.
  let usouNatural = false
  if (racial.caNatural) {
    const n = racial.caNatural
    const valor = n.base + atributos[n.atributo].modificador + (escudo ? 2 : 0)
    // Compara com o que a armadura dá de fato (mágica e Defesa); o bônus do escudo vale dos dois lados.
    const daArmadura = ca + bonusDeArmadura - bonusDoEscudo + (armadura && (estilos.includes('defesa') || estilos2024.includes('defensivo')) ? 1 : 0)
    if (valor > daArmadura) {
      ca = valor
      usouNatural = true
      descricaoCa = `Armadura natural (${n.base} + ${NOME_ABREV[n.atributo]})${escudo ? ' + escudo' : ''}`
    }
  }
  if (armadura && (estilos.includes('defesa') || estilos2024.includes('defensivo')) && !usouNatural) {
    ca += 1
    descricaoCa += ' + Defesa'
  }
  // Na armadura natural o bônus mágico da armadura vestida não entra; o do escudo, sim.
  const magicoNaCa = usouNatural ? bonusDoEscudo : bonusDeArmadura
  if (magicoNaCa) {
    ca += magicoNaCa
    descricaoCa += ` + item mágico (${magicoNaCa > 0 ? '+' : ''}${magicoNaCa})`
  }
  for (const b of regras.flatMap((r) => r.caExtra?.(ctx, { armadura: armadura?.categoria ?? null, escudo }) ?? [])) {
    if (!b.bonus) continue
    ca += b.bonus
    descricaoCa += ` + ${b.nome}`
  }
  for (const b of efeitos.ca) {
    ca += b.bonus
    descricaoCa += ` + ${b.nome}`
  }
  // Ambidestro: +1 na CA com uma arma corpo a corpo em cada mão (LdJ p. 167).
  const ambidestro = talentosDe(p).some((t) => t.talento.id === 'ambidestro')
  if (ambidestro && p.estado.duasArmas) {
    ca += 1
    descricaoCa += ' + Ambidestro'
  }
  // Pele-Casca é um piso para o total: não soma com nada.
  const pisoCa = pisoDaCa(efeitos, em2024)
  if (pisoCa > ca) {
    ca = pisoCa
    descricaoCa = `Pele-Casca (CA mínima ${pisoCa})`
  }

  const armadurasProficientes = Array.from(
    new Set([...classe.armaduras, ...racial.armaduras, ...regras.flatMap((r) => r.armaduras ?? []), ...talentos.armaduras]),
  )
  if (armadura && !armadurasProficientes.includes(armadura.categoria)) {
    avisos.push(`Sem proficiência em ${armadura.nome}: desvantagem em testes e ataques de Força e Destreza.`)
    desvantagensDeForcaEDestreza(desvantagens, ['for', 'des'], `Sem proficiência em ${armadura.nome}`)
  }
  if (escudo && !armadurasProficientes.includes('escudo')) {
    avisos.push('Sem proficiência com escudo: desvantagem em testes e ataques de Força e Destreza.')
    desvantagensDeForcaEDestreza(desvantagens, ['for', 'des'], 'Sem proficiência com escudo')
  }

  const dominaArmaduraMedia = armadura?.categoria === 'media' && talentosDe(p).some((t) => t.talento.id === 'maestria-armadura-media')
  if (armadura?.desvantagemFurtividade && !dominaArmaduraMedia && !fera) {
    desvantagens.push({ em: 'teste', pericias: ['furtividade'], origem: armadura.nome })
  }

  // Deslocamento
  const dobro = racial.compleicaoPoderosa || regras.some((r) => r.compleicaoPoderosa?.(ctx)) ? 2 : 1
  const { carga: cargaBase, arrastar: arrastarBase } = capacidadeDeCarga(atributos.for.valor)
  const capacidade = cargaBase * dobro
  const arrastar = arrastarBase * dobro
  const peso = pesoTotal(p.inventario, p.moedas)
  const limites = { sobrecarregado: atributos.for.valor * 2.5 * dobro, muito: atributos.for.valor * 5 * dobro }
  const faixa = !p.cargaVariante ? 'normal' : peso > limites.muito ? 'muitoSobrecarregado' : peso > limites.sobrecarregado ? 'sobrecarregado' : 'normal'
  let deslocamento = racial.deslocamento + talentos.deslocamento
  if (faixa !== 'normal') {
    deslocamento = Math.max(0, deslocamento - (faixa === 'sobrecarregado' ? 3 : 6))
    avisos.push(
      faixa === 'sobrecarregado'
        ? 'Sobrecarregado: deslocamento −3 m.'
        : 'Muito sobrecarregado: deslocamento −6 m e desvantagem em testes de atributo, ataques e salvaguardas de Força, Destreza e Constituição.',
    )
    if (faixa === 'muitoSobrecarregado') desvantagensDeForcaEDestreza(desvantagens, ['for', 'des', 'con'], 'Muito sobrecarregado')
  }
  if (armadura?.forcaMinima && atributos.for.valor < armadura.forcaMinima && !raca.ignoraForcaArmadura) {
    deslocamento -= 3
    avisos.push(`${armadura.nome} exige Força ${armadura.forcaMinima}: deslocamento reduzido em 3 m.`)
  }

  // Escolhas que pedem uma magia conhecida (ex.: Explosão Agonizante pede rajada mística).
  const conhecidas = new Set(p.magias.map((x) => x.id))
  for (const r of regrasComOpcionais(p)) {
    for (const e of r.escolhas ?? []) {
      const o = e.opcoes.find((x) => x.id === p.escolhasDeClasse?.[e.id])
      if (o?.exigeMagia && !conhecidas.has(o.exigeMagia)) {
        avisos.push(`${o.nome} precisa da magia ${MAGIA_POR_ID[o.exigeMagia]?.nome ?? o.exigeMagia}: escolha-a em Magias.`)
      }
    }
  }

  for (const r of regras) {
    const extra = r.deslocamentoExtra?.(nivel)
    if (!extra || !extra.metros) continue
    const permitido = extra.semArmadura === 'pesada' ? armadura?.categoria !== 'pesada' : !armadura && !escudo
    if (permitido) deslocamento += extra.metros
  }
  for (const extra of regras.flatMap((r) => r.deslocamentosExtras?.(ctx) ?? [])) {
    const permitido =
      extra.semArmadura === 'qualquer' || (extra.semArmadura === 'pesada' ? armadura?.categoria !== 'pesada' : !armadura && !escudo)
    if (permitido) deslocamento += extra.metros
  }

  if (efeitos.dobraDeslocamento) deslocamento *= 2

  // Exaustão e condições (LdJ p. 291–292; 2024: glossário)
  const condicoesAtivas = (p.estado.condicoes ?? []).map((id) => CONDICAO_POR_ID[id]).filter((c) => !!c)
  if (regraDaExaustao === '2024') deslocamento = Math.max(0, deslocamento - 1.5 * exaustao)
  else if (exaustao >= 5) deslocamento = 0
  else if (exaustao >= 2) deslocamento = deslocamento / 2
  // O Atordoado de 2024 não zera o deslocamento.
  const parado = condicoesAtivas.find((c) => c.paraDeslocamento && !(em2024 && c.id === 'atordoado'))
  if (parado) deslocamento = 0
  if (exaustao > 0) avisos.push([`Exaustão ${exaustao}:`, ...linhasDaExaustao(exaustao, regraDaExaustao)].join('\n'))
  if (parado) avisos.push(`${parado.nome}: deslocamento 0.`)
  const maiorMovimento = new Map<TipoMovimento, number>()
  const poderesDaEspecie = racial.poderes.filter((x) => ctx.ativos?.includes(x.id))
  for (const m of [
    ...racial.movimentos,
    ...poderesDaEspecie.flatMap((x) => x.movimentos ?? []),
    ...talentos.movimentos,
    ...regras.flatMap((r) => r.movimentosExtras?.(ctx) ?? []),
  ]) {
    const metros = m.metros ?? deslocamento
    if (metros > 0) maiorMovimento.set(m.tipo, Math.max(maiorMovimento.get(m.tipo) ?? 0, metros))
  }
  const movimentosDaFicha = [...maiorMovimento].map(([tipo, metros]) => ({ tipo, metros }))
  const danosDaEspecie = poderesDaEspecie.flatMap((x) =>
    x.danoExtra ? [{ id: `especie-${x.id}`, nome: x.danoExtra.nome, expressao: preencher(x.danoExtra.expressao, variaveisDe(ctx)), detalhe: x.danoExtra.detalhe }] : [],
  )
  const poderesDaFicha = [...racial.poderes, ...regras.flatMap((r) => r.poderesDeLivro?.(ctx) ?? []), ...talentos.poderes]
    .filter((x, i, todos) => todos.findIndex((y) => y.id === x.id) === i)
    .map((x) => ({ id: x.id, nome: x.nome, resumo: x.resumo, ...(x.grupo ? { grupo: x.grupo } : {}), ativo: !!ctx.ativos?.includes(x.id) }))

  // Ataques: armas no inventário
  const armasExtras = [...racial.armas, ...talentos.armas, ...regras.flatMap((r) => r.armasDinamicas?.(ctx) ?? [])]
  const ataques: Ataque[] = []
  // O monge de 2024 vem do livro sem a regra: o dado é o da tabela dele.
  const monge2024 = classe.id === 'monge-24'
  const artesDaClasse = monge2024 ? dadoArtesMarciais2024(nivel) : regras.map((r) => r.artesMarciais?.(nivel)).find(Boolean)
  // Artes marciais só sem armadura e sem escudo.
  const artes = !armadura && !escudo ? artesDaClasse : undefined
  const corpoACorpo: { item: ItemInventario; arma: Arma; ataque: Ataque }[] = []
  for (const item of p.inventario) {
    const doCatalogo = item.itemId ? buscarItem(item.itemId) : undefined
    if ((!item.arma && doCatalogo?.tipo !== 'arma') || item.guardado) continue
    // Arma própria (do mestre ou editada) vale no lugar do catálogo; o id do catálogo fica, para as proficiências com a arma.
    const catalogo: Arma = item.arma
      ? { tipo: 'arma', id: item.itemId ?? item.uid, nome: item.nome, peso: item.peso, precoPo: 0, ...item.arma }
      : armaDaEdicao(doCatalogo as Arma, edicaoDaFicha(p))
    // Armas de monge: em 2024, as simples corpo a corpo e as marciais leves; em 2014, a espada curta e as simples sem duas mãos.
    const armaDeMonge =
      !!artes &&
      catalogo.alcance === 'corpo' &&
      (monge2024
        ? catalogo.categoria === 'simples' || catalogo.propriedades.includes('leve')
        : catalogo.id === 'espadaCurta' || (catalogo.categoria === 'simples' && !catalogo.propriedades.some((x) => x === 'duasMaos' || x === 'pesada')))
    const categoriasExtras = regras.flatMap((r) => r.armasCategorias ?? [])
    const trocas = regras
      .flatMap((r) => r.atributosNaArma?.(ctx) ?? [])
      .filter((t) => (!t.armas || t.armas.includes(catalogo.id)) && (!t.soMagicas || !!item.magico))
    const ataque = calcularAtaque(
      item,
      armaDeMonge ? { ...catalogo, propriedades: [...catalogo.propriedades, 'acuidade'], dano: catalogo.dano.includes('+') ? catalogo.dano : maiorDado(catalogo.dano, artes!), ...(catalogo.versatil ? { versatil: maiorDado(catalogo.versatil, artes!) } : {}) } : catalogo,
      atributos,
      prof,
      proficienteComArma(catalogo, classe, armasExtras) || categoriasExtras.includes(catalogo.categoria),
    )
    // Guerreiro Maldito (Carisma) e Ferreiro de Batalha (Inteligência): vale o atributo melhor.
    for (const t of trocas) {
      const ganho = atributos[t.atributo].modificador - atributos[ataque.atributo].modificador
      if (ganho <= 0) continue
      ataque.atributo = t.atributo
      ataque.bonusAtaque += ganho
      ataque.dano = somarAoDano(ataque.dano, ganho)
      if (ataque.danoVersatil) ataque.danoVersatil = somarAoDano(ataque.danoVersatil, ganho)
    }
    ataque.bonusAtaque -= penalidadeD20
    const magico = bonusMagico(item)
    if (magico) {
      ataque.bonusAtaque += magico
      ataque.dano = somarAoDano(ataque.dano, magico)
      if (ataque.danoVersatil) ataque.danoVersatil = somarAoDano(ataque.danoVersatil, magico)
    }
    // Estilos de luta (LdJ p. 85): Arquearia +2 no ataque à distância; Duelismo +2 no dano com arma de uma mão.
    if (estilos.includes('arquearia') && catalogo.alcance === 'distancia') ataque.bonusAtaque += 2
    const duasNaMao = ambidestro && !!p.estado.duasArmas
    if (estilos.includes('duelismo') && !duasNaMao && catalogo.alcance === 'corpo' && !catalogo.propriedades.includes('duasMaos')) {
      ataque.dano = somarAoDano(ataque.dano, 2)
    }
    // Arma Pesada: em 2014 atrapalha criatura Pequena; em 2024, quem tem For (corpo a corpo) ou Des (à distância) abaixo de 13.
    const atributoDaPesada = catalogo.alcance === 'distancia' ? 'des' : 'for'
    if (catalogo.propriedades.includes('pesada') && (em2024 ? atributos[atributoDaPesada].valor < 13 : racial.tamanho === 'Pequeno')) {
      ataque.desvantagem = 'Arma Pesada'
    }
    // Crítico Brutal (bárbaro) e Ataques Selvagens (meio-orc): dados a mais, só no corpo a corpo com arma.
    const aMais = (p.classeId === 'barbaro' ? dadosCriticoBrutal(nivel) : 0) + (raca.tracos.some((t) => t.id === 'meio-orc-selvagem') ? 1 : 0)
    if (aMais > 0 && catalogo.alcance === 'corpo') ataque.dadosNoCritico = aMais
    // Armas Grandes (LdJ p. 85): corpo a corpo, de duas mãos ou versátil usada com as duas.
    const grandes: DadosDaArma | null = estilos.includes('armasGrandes') ? { rerolar: 2 } : estilos2024.includes('combate-armas-grandes') ? { minimo: 3 } : null
    if (grandes && catalogo.alcance === 'corpo') {
      if (catalogo.propriedades.includes('duasMaos')) ataque.dadosDaArma = grandes
      else if (catalogo.versatil) ataque.dadosComDuasMaos = grandes
    }
    // Arma sem dano (rede): nenhum bônus vira dano.
    if (catalogo.dano === '0') ataque.dano = '0'
    // Com escudo a outra mão está ocupada: sem o dano de duas mãos.
    if (escudoEmUso) {
      ataque.danoVersatil = null
      delete ataque.dadosComDuasMaos
    }
    ataques.push(ataque)
    // Armas de Arremesso (2024 e Tasha): +2 no dano no ataque à distância. A arma corpo a corpo ganha uma linha para o arremesso.
    const arremesso = estilos2024.includes('combate-arremesso') || estilos2024.includes('tce-estilo-arremesso')
    if (arremesso && catalogo.propriedades.includes('arremesso') && catalogo.dano !== '0') {
      if (catalogo.alcance === 'distancia') ataque.dano = somarAoDano(ataque.dano, 2)
      else if (catalogo.distancia) {
        ataques.push({
          ...ataque,
          uid: `${ataque.uid}-arremesso`,
          nome: `${ataque.nome} (arremesso)`,
          dano: somarAoDano(ataque.dano, 2),
          danoVersatil: null,
          alcance: `${catalogo.distancia[0]}/${catalogo.distancia[1]} m`.replace('.', ','),
          aDistancia: true,
          arremessada: true,
          dadosDaArma: undefined,
          dadosComDuasMaos: undefined,
        })
      }
    }
    // A segunda arma do monge usa o mesmo dado de Artes Marciais da primeira.
    if (catalogo.alcance === 'corpo') corpoACorpo.push({ item, arma: armaDeMonge && !catalogo.dano.includes('+') ? { ...catalogo, dano: maiorDado(catalogo.dano, artes!) } : catalogo, ataque })
  }

  // Segunda arma (LdJ p. 195): o ataque da outra mão não soma o modificador no dano, salvo se negativo ou com o estilo.
  const talentosDaFicha = talentosDe(p).map((t) => t.talento.id)
  const ambidestro14 = talentosDaFicha.includes('ambidestro')
  const ambidestro24 = talentosDaFicha.includes('especialista-ambidestro-24')
  const leve = (a: Arma) => a.propriedades.includes('leve')
  const deUmaMao = (a: Arma) => !a.propriedades.includes('duasMaos')
  const fazPar = (outraMao: Arma, principal: Arma) =>
    ambidestro14
      ? deUmaMao(outraMao) && deUmaMao(principal)
      : ambidestro24
        ? deUmaMao(outraMao) && leve(principal)
        : leve(outraMao) && leve(principal)
  const somaModNaOutra = estilos.includes('duasArmas') || estilos2024.includes('combate-duas-armas')
  for (const x of corpoACorpo) {
    const temPar = corpoACorpo.some((y) => (y !== x || (x.item.quantidade ?? 1) > 1) && fazPar(x.arma, y.arma))
    if (!temPar) continue
    const mod = atributos[x.ataque.atributo].modificador
    const magico = bonusMagico(x.item)
    const dano = formatarDano(x.arma.dano, somaModNaOutra ? mod : Math.min(0, mod))
    ataques.push({
      ...x.ataque,
      uid: `${x.ataque.uid}-segunda`,
      nome: `${x.ataque.nome} (segunda arma)`,
      dano: magico ? somarAoDano(dano, magico) : dano,
      danoVersatil: null,
      dadosDaArma: undefined,
      dadosComDuasMaos: undefined,
    })
  }
  if (artesDaClasse) {
    const atributo: Atributo = artes && atributos.des.modificador >= atributos.for.modificador ? 'des' : 'for'
    const mod = atributos[atributo].modificador
    ataques.unshift({
      uid: 'desarmado',
      nome: 'Ataque desarmado',
      bonusAtaque: mod + prof - penalidadeD20,
      dano: artes ? formatarDano(artes, mod) : String(Math.max(0, 1 + mod)),
      danoVersatil: null,
      tipoDano: 'concussão',
      proficiente: true,
      atributo,
      alcance: '1,5 m',
      propriedades: artes ? ['artes marciais'] : [],
      furtivo: false,
    })
    // Armas naturais da espécie: o monge usa o maior dado entre o delas e o das Artes Marciais.
    if (racial.desarmado) {
      ataques.splice(1, 0, {
        ...ataques[0]!,
        uid: 'garras',
        nome: 'Garras',
        dano: formatarDano(artes ? maiorDado(artes, racial.desarmado.dado) : racial.desarmado.dado, mod),
        tipoDano: racial.desarmado.tipo,
      })
    }
  } else {
    // Ataque desarmado (LdJ p. 195): 1 + Força. O estilo Combate Desarmado (2024) troca por 1d6, ou 1d8 de mãos livres.
    // Talento, subclasse ou estilo de livro podem trocar o dado (e a Destreza, na Dança): vale o maior.
    const maosLivres = !escudo && !ataques.length
    const fontes = [
      ...(estilos2024.includes('combate-desarmado') ? [{ dado: '1d6', dadoLivre: '1d8' } as Desarmado] : []),
      ...regras.flatMap((r) => r.desarmado?.(ctx) ?? []),
      ...(talentos.desarmado ?? []),
    ].filter((d) => !d.semArmadura || (!armadura && !escudo))
    const faces = (dado: string) => Number(dado.split('d')[1]) || 0
    const outroDado = fontes.map((d) => (maosLivres && d.dadoLivre ? d.dadoLivre : d.dado)).sort((a, b) => faces(b) - faces(a))[0]
    // Armas naturais da espécie, quando o dado delas não perde para os outros.
    const garras = racial.desarmado && faces(racial.desarmado.dado) >= faces(outroDado ?? '') ? racial.desarmado : null
    const dado = garras?.dado ?? outroDado
    const atributo: Atributo = fontes.some((d) => d.atributo === 'des') && atributos.des.modificador > atributos.for.modificador ? 'des' : 'for'
    const mod = atributos[atributo].modificador
    const lutador = estilos2024.includes('combate-desarmado')
    ataques.push({
      uid: 'desarmado',
      nome: 'Ataque desarmado',
      bonusAtaque: mod + prof - penalidadeD20,
      dano: dado ? formatarDano(dado, mod) : String(Math.max(0, 1 + mod)),
      danoVersatil: null,
      tipoDano: garras?.tipo ?? 'concussão',
      proficiente: true,
      atributo,
      alcance: '1,5 m',
      propriedades: lutador ? ['combate desarmado'] : [],
      furtivo: false,
    })
    // Um dado maior de outra fonte ganha no desarmado; as garras seguem à parte, pelo tipo de dano.
    if (racial.desarmado && !garras) {
      const forca = atributos.for.modificador
      ataques.push({ ...ataques.at(-1)!, uid: 'garras', nome: 'Garras', atributo: 'for', bonusAtaque: forca + prof - penalidadeD20, dano: formatarDano(racial.desarmado.dado, forca), tipoDano: racial.desarmado.tipo, propriedades: [] })
    }
  }

  for (const a of regras.flatMap((r) => r.ataquesExtras?.(ctx) ?? [])) {
    const mod = atributos.des.modificador
    ataques.push({
      uid: a.id,
      nome: a.nome,
      bonusAtaque: mod + prof - penalidadeD20,
      dano: formatarDano(a.dado, mod),
      danoVersatil: null,
      tipoDano: a.tipo,
      proficiente: true,
      atributo: 'des',
      alcance: a.alcance,
      propriedades: [],
      furtivo: p.classeId.startsWith('ladino'),
    })
  }

  // Fúria ligada (bárbaro): +dano nos ataques corpo a corpo com Força; a vantagem de Força entra pelas habilidades.
  const textoDano = regras.flatMap((r) => r.extras?.(ctx) ?? []).find((x) => /^dano d[ae] f[úu]ria$/i.test(x.nome))?.valor
  const danoDaFuria = textoDano ? Number(/\d+/.exec(textoDano)?.[0]) || 0 : 0
  const furia = danoDaFuria > 0 ? { ativa: !!p.estado.furia && armadura?.categoria !== 'pesada', dano: danoDaFuria } : null
  if (furia?.ativa) {
    for (const a of ataques) {
      // Arma de acuidade com For e Des iguais: em fúria vale a Força, para o dano da fúria entrar.
      if (a.propriedades.includes('acuidade') && !a.aDistancia && atributos.for.modificador >= atributos.des.modificador) a.atributo = 'for'
      if (a.atributo !== 'for' || /^\d+\/\d+/.test(a.alcance)) continue
      a.dano = somarAoDano(a.dano, furia.dano)
      if (a.danoVersatil) a.danoVersatil = somarAoDano(a.danoVersatil, furia.dano)
    }
  }

  // Habilidades
  const substituidas = substituidasPorOpcionais(p)
  const tiradas = new Set(opcionaisEmUso(p).flatMap((h) => h.tira ?? []))
  const habilidades: HabilidadeNaFicha[] = [
    ...raca.tracos.map((t) => ({ ...t, origem: raca.nome })),
    ...(subraca?.tracos ?? []).map((t) => ({ ...t, origem: subraca!.nome })),
    ...habilidadesDeClasseAte(classe, p.subclasseId, nivel).filter((h) => !substituidas.has(h.id)).map((h) => ({
      ...h,
      origem: classe.habilidades.includes(h) ? `${classe.nome} ${h.nivel}º` : `${subclasse?.nome} ${h.nivel}º`,
    })),
    { ...antecedente.caracteristica, origem: antecedente.nome },
    ...talentosDe(p).map(({ talento, escolhas, origem }) => ({
      id: `talento-${talento.id}-${origem}`,
      nome: talento.nome,
      pagina: talento.pagina,
      resumo: descricaoDoTalento(talento, escolhas),
      ...(talento.vantagens ? { vantagens: talento.vantagens } : {}),
      origem: origem === 'raça' ? 'Talento (raça)' : origem === 'antecedente' ? 'Talento (antecedente)' : origem === 'licoes' ? 'Talento (invocação)' : `Talento ${origem}º`,
    })),
  ]

  // Proficiências gerais
  const ferramentasSubclasse = subclasse && nivel >= classe.nivelSubclasse ? subclasse.ferramentas : []
  const ferramentas = Array.from(
    new Set([
      ...classe.ferramentas,
      ...antecedente.ferramentas,
      ...ferramentasSubclasse,
      ...racial.ferramentas,
      ...regras.flatMap((r) => r.ferramentasExtras?.(ctx) ?? []),
      ...talentos.ferramentas,
      ...p.ferramentasEscolhidas,
      ...Object.entries(p.escolhasDeClasse ?? {})
        .filter(([k, v]) => v && (k === 'ferramenta' || k.startsWith('instrumento')))
        .map(([, v]) => v),
    ]),
  )
  const nomesArmas = [
    ...Array.from(new Set([...classe.armas.categorias, ...regras.flatMap((r) => r.armasCategorias ?? [])])).map((c) =>
      c === 'simples' ? 'Armas simples' : 'Armas marciais',
    ),
    ...[...classe.armas.especificas, ...armasExtras].map((id) => buscarItem(id)?.nome ?? id),
  ]

  // Conjuração (classe ou subclasse). O alto elfo de classe que não conjura tem o truque de mago, com Inteligência.
  const daClasse = classe.conjuracao ?? (nivel >= classe.nivelSubclasse ? subclasse?.conjuracao : undefined)
  const fonteMagia = daClasse ?? (p.subracaId === 'elfo-alto' ? { tipo: null, atributo: 'int' as const } : undefined)
  const fonteDeMagias = classe.magias ?? (nivel >= classe.nivelSubclasse ? subclasse?.magias : undefined)
  const conjuracao = fonteMagia
    ? {
        atributo: fonteMagia.atributo,
        cd: cdMagia(prof, atributos[fonteMagia.atributo].modificador),
        ataque: ataqueMagia(prof, atributos[fonteMagia.atributo].modificador) - penalidadeD20,
        espacos: fonteMagia.tipo ? espacosDeMagia(fonteMagia.tipo, nivel, edicaoDaFicha(p)) : [],
        preparadas: fonteDeMagias?.preparadas?.(ctx) ?? null,
        conhecidas: (() => {
          const base = fonteDeMagias?.conhecidas?.[nivel - 1]
          if (base === undefined) return null
          // Segredos Mágicos Adicionais (Colégio do Conhecimento) ficam além do limite.
          return base + regrasAtivas(p).reduce((n, r) => n + (r.segredosMagicos?.(nivel).alemDoLimite ?? 0), 0)
        })(),
        truques: fonteDeMagias?.truques?.[nivel - 1] ?? null,
      }
    : null

  const imunidadesDano = Array.from(new Set(regras.flatMap((r) => r.imunidadesDano?.(ctx) ?? [])))

  if (peso > capacidade) avisos.push('Carga acima da capacidade.')
  if (atributosDoAumento(p) && Object.keys(aumentoDoAntecedente(p)).length === 0) {
    avisos.push('Falta escolher o aumento de atributo: edite a ficha no passo Antecedente.')
  }
  const sintonizados = p.inventario.filter((i) => i.magico?.sintonia && i.magico.sintonizado).length
  const limiteDeSintonia = Math.max(LIMITE_DE_SINTONIA, ...regras.map((r) => r.sintonia?.(ctx) ?? 0))
  if (sintonizados > limiteDeSintonia) avisos.push(`Sintonizado com ${sintonizados} itens: o limite é ${limiteDeSintonia}.`)

  return {
    nivel,
    proficiencia: prof,
    atributos,
    atributosDeTeste,
    resistencias,
    escolherResistenciaDoSamurai: samuraiRepetido,
    pericias,
    // A passiva não rola dado: a penalidade de exaustão de 2024 não conta.
    percepcaoPassiva: percepcaoPassiva(percepcao.bonus + penalidadeD20) + talentos.passivas,
    ca: { valor: ca, descricao: descricaoCa },
    efeitos: efeitos.lista,
    dadosExtras: efeitos.d20,
    danosExtras: [...danosExtrasDe(ctxCombate), ...regras.flatMap((r) => r.danosExtrasDeLivro?.(ctx) ?? []), ...talentos.danosExtras, ...danosDaEspecie],
    dicasDeAtaque: [...regras.flatMap((r) => r.dicasDeAtaqueDeLivro?.(ctx) ?? []), ...talentos.dicasDeAtaque],
    poderes: poderesDaFicha,
    trocas: regras
      .flatMap((r) => r.escolhas ?? [])
      .filter((e) => e.troca && e.nivel <= nivel)
      .map((e) => ({ id: e.id, rotulo: e.rotulo, quando: e.troca!, opcoes: e.opcoes, valor: ctx.escolhas[e.id] ?? '' })),
    acoesRolaveis: acoesRolaveisDe(ctxCombate),
    evasao: temEvasao(ctxCombate),
    // O teste contra a morte é uma salvaguarda sem atributo: leva o que vale para todas.
    testeContraMorte: bonusResist - penalidadeD20,
    sortudo: raca.tracos.some((t) => t.id === 'halfling-sortudo' || t.id === 'pequenino-24-sorte'),
    periciasConfiaveis: habilidades.some((h) => h.nome === 'Talento Confiável') ? pericias.filter((x) => x.grau > 0).map((x) => x.id) : [],
    semProficiencia:
      armadura && !armadurasProficientes.includes(armadura.categoria) ? armadura.nome : escudo && !armadurasProficientes.includes('escudo') ? 'escudo' : null,
    falhasAutomaticas: (p.estado.condicoes ?? []).flatMap((id) => (CONDICAO_POR_ID[id]?.falhaAutomatica ?? []).map((atributo) => ({ atributo, origem: CONDICAO_POR_ID[id]!.nome }))),
    vantagemNosAtaques: (p.estado.condicoes ?? []).filter((id) => CONDICAO_POR_ID[id]?.vantagemNosAtaques).map((id) => CONDICAO_POR_ID[id]!.nome),
    iniciativa: atributosDeTeste.des.modificador + (p.classeId.endsWith('-24') ? 0 : meiaProfDe('des')) + talentos.iniciativa + regras.reduce((n, r) => n + (r.iniciativaExtra?.(ctx) ?? 0), 0) - penalidadeD20,
    deslocamento,
    movimentos: movimentosDaFicha,
    exaustao,
    regraDaExaustao,
    ambidestro,
    magiasDeTalento:
      talentosDe(p).reduce((n, t) => n + (t.talento.magias?.(t.escolhas).length ?? 0), 0) +
      racial.magias.filter((m) => nivel >= (m.apartirDe ?? 1) && MAGIA_POR_ID[m.id]).length +
      (fonteMagia ? 0 : sempreSemConjuracao(p).length),
    pvMaximo: (regraDaExaustao === '2014' && exaustao >= 4 ? (x: number) => Math.floor(x / 2) : (x: number) => x)(
      pvMaximo(classe.dadoDeVida, atributos.con.modificador, p.pvPorNivel.slice(0, nivel - 1), em2024 ? 1 : 0) +
      (racial.pvPorNivel + talentos.pvPorNivel + regras.reduce((n, r) => n + (r.pvPorNivel ?? 0), 0)) * nivel +
      talentos.pvFixo +
      regras.reduce((n, r) => n + (r.pvExtra?.(ctx) ?? 0), 0),
    ),
    dadoDeVida: classe.dadoDeVida,
    dadosDeVidaTotal: nivel,
    dadosDeVidaRestantes: Math.max(0, nivel - p.estado.dadosDeVidaGastos),
    ataques,
    ferramentasDeLadrao: ferramentas.includes('Ferramentas de ladrão')
      ? bonusTeste(atributos.des.modificador, prof, p.especializacoes.includes('ferramentasDeLadrao') ? 2 : 1) - penalidadeD20
      : null,
    partesDasFerramentas: [
      { rotulo: NOME_ATRIBUTO.des, valor: atributos.des.modificador },
      { rotulo: 'Proficiência', valor: prof },
      ...(p.especializacoes.includes('ferramentasDeLadrao') ? [{ rotulo: 'Especialização', valor: prof }] : []),
      ...(penalidadeD20 ? [{ rotulo: 'Exaustão', valor: -penalidadeD20 }] : []),
    ],
    ataqueFurtivo: classe.id.replace(/-24$/, '') === 'ladino' ? `${dadosAtaqueFurtivo(nivel)}d6` : null,
    habilidades,
    lembretes: lembretesDeReacao(habilidades),
    vantagens: [
      ...vantagensDaFicha(habilidades, { furia: furia?.ativa }),
      ...efeitos.lista.flatMap((e) => (e.def.vantagem ?? []).map((v) => ({ ...v, origem: e.def.nome }))),
      ...(em2024 && (p.estado.condicoes ?? []).includes('invisivel') ? [{ em: 'iniciativa' as const, origem: 'Invisível' }] : []),
    ],
    furia,
    desvantagens,
    proficiencias: {
      armaduras: armadurasProficientes.map((c) => NOME_CATEGORIA_ARMADURA[c]),
      armas: Array.from(new Set(nomesArmas)),
      ferramentas,
      idiomas: Array.from(
        new Set([...raca.idiomas, ...racial.idiomasDaSubraca, ...p.idiomasEscolhidos, ...regras.flatMap((r) => r.idiomasExtras?.(ctx) ?? []), ...talentos.idiomas]),
      ),
    },
    conjuracao,
    recursos: [...recursosDaEspecie(racial.recursos, nivel, prof), ...regras.flatMap((r) => r.recursos?.(ctx) ?? []), ...talentos.recursos].filter((r) => !tiradas.has(r.nome) && !tiradas.has(r.id)).map((r) => {
      // Sem anotação (ficha nova ou depois do descanso longo), alguns recursos começam só com parte dos usos.
      const semAnotacao = r.aposDescansoLongo === undefined || r.maximo === null ? 0 : Math.max(0, r.maximo - r.aposDescansoLongo)
      return { ...r, gastos: Math.min(p.estado.recursosGastos?.[r.id] ?? semAnotacao, r.maximo ?? Infinity) }
    }),
    extras: [...(racial.tromba ? [{ nome: 'Tromba', valor: `ergue até ${String(atributos.for.valor * 2.5).replace(".", ",")} kg, alcance 1,5 m` }] : []), ...regras.flatMap((r) => r.extras?.(ctx) ?? []), ...talentos.extras].filter((x) => !tiradas.has(x.nome)),
    ataquesPorAcao: Math.max(1, ...regras.map((r) => r.ataquesPorAcao?.(nivel) ?? 1)),
    margemCritico: Math.min(20, ...regras.map((r) => r.margemCritico?.(nivel) ?? 20)),
    estilosDeLuta: estilos,
    resistenciasDano: Array.from(
      new Set([
        ...racial.resistenciasDano,
        // Em fúria (LdJ p. 48).
        ...(furia?.ativa ? ['concussão', 'cortante', 'perfurante'] : []),
        ...poderesDaEspecie.flatMap((x) => x.resistenciasDano ?? []),
        ...talentos.resistenciasDano,
        ...regras.flatMap((r) => r.resistenciasDanoExtras?.(ctx) ?? []),
      ]),
    ).filter((x) => !imunidadesDano.includes(x)),
    imunidadesDano,
    visaoNoEscuro: regras.reduce<number | null>((v, r) => {
      const extra = r.visaoNoEscuroExtra?.(ctx)
      if (!extra) return v
      return v ? Math.max(v, v + (extra.soma ?? 0), extra.soma ? 0 : extra.metros) : extra.metros
    }, racial.visaoNoEscuro),
    sopro: racial.ancestral
      ? {
          dano: `${dadosSopro(nivel)}d6`,
          tipo: racial.ancestral.dano,
          area: racial.ancestral.area,
          teste: racial.ancestral.teste,
          cd: 8 + atributos.con.modificador + prof,
        }
      : raca.id === 'draconato-24' && subraca?.resistenciasDano?.[0]
        ? {
            // LdJ 2024: 1d10, 2d10 no 5º, 3d10 no 11º e 4d10 no 17º; substitui um ataque da ação de Ataque.
            dano: `${nivel >= 17 ? 4 : nivel >= 11 ? 3 : nivel >= 5 ? 2 : 1}d10`,
            tipo: subraca.resistenciasDano[0],
            area: 'cone de 4,5 m ou linha de 9 m',
            teste: 'des',
            cd: 8 + atributos.con.modificador + prof,
          }
        : null,
    tamanho: racial.tamanho,
    carga: { peso, capacidade, arrastar, faixa, limites },
    sintonia: { usados: sintonizados, limite: limiteDeSintonia },
    avisos,
  }
}
