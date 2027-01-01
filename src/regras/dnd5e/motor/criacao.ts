import { retratoValido } from '../../../imagem/retrato'
/** Criação de personagem: atributos, perícias e equipamento inicial. */
import { CUSTO_COMPRA_PONTOS, PERICIAS, PONTOS_DISPONIVEIS } from '../dados/atributos'
import { ARMAS, buscarItem, existeNaEdicao, itemDaEdicao, pacotesDaEdicao } from '../dados/equipamento'
import { emMoedas, resultadoDaCompra, type Compras } from '../loja'
import { PESO_FERRAMENTA } from '../dados/ferramentas'
import { TALENTO_POR_ID } from '../dados/talentos'
import { obterAntecedente, obterClasse, obterRaca, obterSubraca } from '../dados'
import { HISTORIA_VAZIA, PERSONALIDADE_VAZIA } from '../dados/historia'
import type { EscolhasRaciais, Especializavel, Historia, ItemInventario, Personagem, Personalidade, PericiaId, ValoresAtributos } from '../tipos'
import { edicaoDoItem, type Edicao } from '../edicoes'
import { aumentoDoAntecedente, calcularFicha } from './ficha'

export type Aleatorio = () => number

/** Custo total da compra de pontos, ou null se algum valor estiver fora de 8–15. */
export function custoCompraPontos(valores: ValoresAtributos): number | null {
  let total = 0
  for (const valor of Object.values(valores)) {
    const custo = CUSTO_COMPRA_PONTOS[valor]
    if (custo === undefined) return null
    total += custo
  }
  return total
}

export function compraPontosValida(valores: ValoresAtributos): boolean {
  const custo = custoCompraPontos(valores)
  return custo !== null && custo <= PONTOS_DISPONIVEIS
}

export function rolarDado(lados: number, aleatorio: Aleatorio = Math.random): number {
  return Math.floor(aleatorio() * lados) + 1
}

/** 4d6 descartando o menor (LdJ p. 13). */
export function rolar4d6(aleatorio: Aleatorio = Math.random): { dados: number[]; descartado: number; total: number } {
  const dados = [1, 2, 3, 4].map(() => rolarDado(6, aleatorio))
  const descartado = Math.min(...dados)
  const total = dados.reduce((a, b) => a + b, 0) - descartado
  return { dados, descartado, total }
}

/** Perícias que já vêm de raça, sub-raça e antecedente (antes das escolhas de classe). */
export function periciasFixas(
  racaId: string,
  subracaId: string | null,
  antecedenteId: string,
  periciasRaciaisEscolhidas: PericiaId[] = [],
): PericiaId[] {
  const raca = obterRaca(racaId)
  const subraca = obterSubraca(raca, subracaId)
  return Array.from(
    new Set([
      ...raca.pericias,
      ...(subraca?.pericias ?? []),
      ...periciasRaciaisEscolhidas,
      ...obterAntecedente(antecedenteId).pericias,
    ]),
  )
}

/**
 * Quantas perícias o jogador escolhe livremente por sobreposição: quando raça e
 * antecedente dão a mesma perícia, escolhe-se outra (LdJ p. 127).
 */
export function periciasRepetidas(
  racaId: string,
  subracaId: string | null,
  antecedenteId: string,
  periciasRaciaisEscolhidas: PericiaId[] = [],
): number {
  const raca = obterRaca(racaId)
  const subraca = obterSubraca(raca, subracaId)
  const todas = [
    ...raca.pericias,
    ...(subraca?.pericias ?? []),
    ...periciasRaciaisEscolhidas,
    ...obterAntecedente(antecedenteId).pericias,
  ]
  return todas.length - new Set(todas).size
}

/** Perícias dos talentos que já vêm na criação (antecedente de 2024 e o da raça), como as do Habilidoso. */
export function periciasDosTalentos(
  r: Pick<EscolhasDeCriacao, 'racaId' | 'antecedenteId' | 'escolhasRaciais' | 'talentoDoAntecedente'>,
): PericiaId[] {
  const doAntecedente = obterAntecedente(r.antecedenteId).talento
  const daRaca = obterRaca(r.racaId).talento ? r.escolhasRaciais?.talento : null
  const talentos = [
    ...(doAntecedente ? [{ id: doAntecedente, escolhas: r.talentoDoAntecedente ?? {} }] : []),
    ...(daRaca ? [daRaca] : []),
  ]
  return [...new Set(talentos.flatMap((t) => TALENTO_POR_ID[t.id]?.efeitos?.(t.escolhas ?? {}).pericias ?? []))]
}

/** Opções da classe que ainda não são proficientes. */
export function opcoesDePericiaDaClasse(classeId: string, fixas: PericiaId[]): PericiaId[] {
  return obterClasse(classeId).pericias.opcoes.filter((p) => !fixas.includes(p))
}

export function todasAsPericias(): PericiaId[] {
  return PERICIAS.map((p) => p.id)
}

/** Especializações possíveis: perícias proficientes e, para o ladino, ferramentas de ladrão. */
export function opcoesDeEspecializacao(proficientes: PericiaId[], classeId: string): Especializavel[] {
  const extras: Especializavel[] = obterClasse(classeId).ferramentas.includes('Ferramentas de ladrão')
    ? ['ferramentasDeLadrao']
    : []
  return [...proficientes, ...extras]
}

let contador = 0
export function novoId(prefixo = 'id'): string {
  contador += 1
  const aleatorio = Math.random().toString(36).slice(2, 8)
  return `${prefixo}-${Date.now().toString(36)}-${aleatorio}${contador}`
}

/** Converte ids do catálogo (e pacotes) em itens de inventário. */
export function itensDoCatalogo(lista: { itemId: string; quantidade: number }[], edicao: Edicao = '2014'): ItemInventario[] {
  const resultado: ItemInventario[] = []
  const adicionar = (itemId: string, quantidade: number) => {
    const existente = resultado.find((i) => i.itemId === itemId)
    if (existente) {
      existente.quantidade += quantidade
      return
    }
    const doCatalogo = buscarItem(itemId)
    if (!doCatalogo) throw new Error(`Item desconhecido: ${itemId}`)
    const item = itemDaEdicao(doCatalogo, edicao)
    resultado.push({
      uid: novoId('item'),
      itemId,
      nome: item.nome,
      quantidade,
      peso: item.peso,
      equipado: item.tipo === 'armadura',
      notas: '',
    })
  }
  for (const { itemId, quantidade } of lista) {
    const pacote = pacotesDaEdicao(edicao)[itemId]
    if (pacote) pacote.itens.forEach((i) => adicionar(i.itemId, i.quantidade * quantidade))
    else adicionar(itemId, quantidade)
  }
  return resultado
}

export interface EscolhasDeCriacao {
  nome: string
  conceito: string
  jogador: string
  racaId: string
  subracaId: string | null
  classeId: string
  antecedenteId: string
  metodoAtributos: Personagem['metodoAtributos']
  atributosBase: ValoresAtributos
  periciasEscolhidas: PericiaId[]
  especializacoes: Especializavel[]
  ferramentasEscolhidas: string[]
  idiomasEscolhidos: string[]
  /** Índice da opção escolhida em cada escolha de equipamento da classe. */
  equipamento: Record<string, number>
  escolhasRaciais?: Partial<EscolhasRaciais>
  /** Regras da ficha. Ausente ou 2014: a ficha não guarda nada, como sempre foi. */
  edicao?: Edicao
  /** Antecedente de 2024: +2/+1 ou +1/+1/+1 entre os atributos dele. Escolha que não confere é ignorada. */
  aumentosDoAntecedente?: Partial<ValoresAtributos>
  /** Escolhas do talento de Origem do antecedente (2024). */
  talentoDoAntecedente?: Record<string, string>
  historia?: Partial<Historia>
  personalidade?: Partial<Personalidade>
  /** Escolhas de classe do 1º nível (ex.: estilo de luta do guerreiro). */
  escolhasDeClasse?: Record<string, string>
  /** Subclasse escolhida no 1º nível (clérigo, feiticeiro, bruxo). */
  subclasseId?: string | null
  /** Arma escolhida quando a opção é "qualquer arma marcial" etc., por id da escolha. */
  armasEscolhidas?: Record<string, string>
  /** 2014: trocar o equipamento da classe e do antecedente pelo ouro rolado. */
  comprarComOuro?: boolean
  ouroRolado?: number
  /** Itens comprados com o ouro, id → quantos lotes (ver `loja.ts`). */
  compras?: Compras
  /** Foto do personagem (opcional). */
  retrato?: string
}

export function equipamentoInicial(
  escolhas: Pick<EscolhasDeCriacao, 'classeId' | 'antecedenteId' | 'equipamento' | 'comprarComOuro' | 'ouroRolado' | 'compras'> & {
    ferramentasEscolhidas?: string[]
    armasEscolhidas?: Record<string, string>
  },
): ItemInventario[] {
  const classe = obterClasse(escolhas.classeId)
  const antecedente = obterAntecedente(escolhas.antecedenteId)
  const compra = resultadoDaCompra(escolhas)
  const edicao = edicaoDoItem(classe)
  if (compra?.substituiTudo) return itensDoCatalogo(compra.itens, edicao)
  const escolhidos = classe.equipamentoEscolhas.flatMap((escolha) => {
    const opcao = escolha.opcoes[escolhas.equipamento[escolha.id] ?? 0]
    if (!opcao) return []
    return opcao.itens.map((i) =>
      i.itemId.startsWith('qualquer:')
        ? { ...i, itemId: armaValida(i.itemId, escolhas.armasEscolhidas?.[escolha.id]) }
        : i,
    )
  })
  const livres: ItemInventario[] = (antecedente.equipamentoLivre ?? []).map((x) => ({
    uid: novoId('item'),
    itemId: null,
    nome: x.nome,
    quantidade: x.quantidade,
    peso: x.peso,
    equipado: false,
    notas: '',
  }))
  // A ferramenta escolhida no antecedente (ex.: instrumento do artista) também vem na mochila.
  const ferramenta = antecedente.escolhaFerramenta?.noEquipamento ? escolhas.ferramentasEscolhidas?.[0] : undefined
  if (ferramenta) {
    livres.push({ uid: novoId('item'), itemId: null, nome: ferramenta, quantidade: 1, peso: PESO_FERRAMENTA[ferramenta] ?? 0, equipado: false, notas: '' })
  }
  return [...itensDoCatalogo([...classe.equipamentoFixo, ...escolhidos, ...antecedente.equipamento, ...(compra?.itens ?? [])], edicao), ...livres]
}

/** Ouro da opção de equipamento escolhida na classe (livros de 2024: ex. Ladino A = 8 po). */
export function moedasDoEquipamentoDaClasse(classeId: string, equipamento: Record<string, number>): number {
  return obterClasse(classeId).equipamentoEscolhas.reduce(
    (soma, escolha) => soma + (escolha.opcoes[equipamento[escolha.id] ?? 0]?.moedasPo ?? 0),
    0,
  )
}

function moedasIniciais(escolhas: EscolhasDeCriacao): Personagem['moedas'] {
  const compra = resultadoDaCompra(escolhas)
  const po = obterAntecedente(escolhas.antecedenteId).moedasPo + moedasDoEquipamentoDaClasse(escolhas.classeId, escolhas.equipamento)
  return { pc: 0, pp: 0, po, pe: 0, pl: 0, ...(compra ? emMoedas(compra.trocoPc) : {}) }
}

export function criarPersonagem(escolhas: EscolhasDeCriacao, agora = new Date()): Personagem {
  const classe = obterClasse(escolhas.classeId)
  const antecedente = obterAntecedente(escolhas.antecedenteId)
  const doAntecedente = aumentoDoAntecedente(escolhas)
  const data = agora.toISOString()
  const inventario = equipamentoInicial(escolhas)
  const moedas = moedasIniciais(escolhas)
  const ficha: Personagem = {
    versao: 1,
    sistema: 'dnd5e',
    ...(escolhas.edicao === '2024' ? { edicao: '2024' as const } : {}),
    id: novoId('pj'),
    nome: escolhas.nome.trim() || 'Sem nome',
    conceito: escolhas.conceito.trim(),
    jogador: escolhas.jogador.trim(),
    ...(escolhas.retrato ? { retrato: escolhas.retrato } : {}),
    criadoEm: data,
    atualizadoEm: data,
    racaId: escolhas.racaId,
    subracaId: escolhas.subracaId,
    escolhasRaciais: { ...ESCOLHAS_RACIAIS_VAZIAS, ...escolhas.escolhasRaciais },
    classeId: escolhas.classeId,
    subclasseId: classe.nivelSubclasse === 1 ? (escolhas.subclasseId ?? null) : null,
    escolhasDeClasse: { ...escolhas.escolhasDeClasse },
    magias: [],
    antecedenteId: escolhas.antecedenteId,
    ...(Object.keys(doAntecedente).length ? { aumentosDoAntecedente: doAntecedente } : {}),
    ...(antecedente.talento && escolhas.talentoDoAntecedente && Object.keys(escolhas.talentoDoAntecedente).length
      ? { talentoDoAntecedente: { ...escolhas.talentoDoAntecedente } }
      : {}),
    nivel: 1,
    metodoAtributos: escolhas.metodoAtributos,
    atributosBase: { ...escolhas.atributosBase },
    incrementos: [],
    periciasEscolhidas: [...escolhas.periciasEscolhidas],
    especializacoes: [...escolhas.especializacoes],
    ferramentasEscolhidas: [...escolhas.ferramentasEscolhidas],
    idiomasEscolhidos: [...escolhas.idiomasEscolhidos],
    pvPorNivel: [],
    estado: {
      pvAtual: 1,
      pvTemporario: 0,
      dadosDeVidaGastos: 0,
      inspiracao: false,
      recursosGastos: {},
      espacosGastos: [],
      morte: { sucessos: 0, falhas: 0 },
      condicoes: [],
      exaustao: 0,
      concentracao: null,
    },
    inventario,
    moedas,
    daCriacao: { itens: Object.fromEntries(inventario.map((i) => [i.uid, i.quantidade])), moedas: { ...moedas } },
    historia: aparar({ ...HISTORIA_VAZIA, ...escolhas.historia }),
    personalidade: aparar({ ...PERSONALIDADE_VAZIA, ...escolhas.personalidade }),
    anotacoes: '',
    anotacoesHabilidades: {},
  }
  // A ficha nasce com a vida cheia: o máximo conta espécie, subclasse e talentos.
  return { ...ficha, estado: { ...ficha.estado, pvAtual: calcularFicha(ficha).pvMaximo } }
}

/** Ferramentas repetidas entre classe e antecedente: cada repetição vira uma escolha livre (LdJ p. 127). */
export function ferramentasRepetidas(classeId: string, antecedenteId: string): string[] {
  const daClasse = obterClasse(classeId).ferramentas
  return obterAntecedente(antecedenteId).ferramentas.filter((f) => daClasse.includes(f))
}

function aparar<T extends Record<string, string>>(campos: T): T {
  return Object.fromEntries(Object.entries(campos).map(([k, v]) => [k, v.trim()])) as T
}

export const ESCOLHAS_RACIAIS_VAZIAS: EscolhasRaciais = { aumentos: [], pericias: [], ferramenta: '', ancestral: '', talento: null }

/** Completa fichas salvas antes de um campo existir (ex.: história). */
export function normalizarPersonagem(p: Personagem): Personagem {
  return {
    ...p,
    escolhasRaciais: { ...ESCOLHAS_RACIAIS_VAZIAS, ...p.escolhasRaciais },
    escolhasDeClasse: { ...p.escolhasDeClasse },
    magias: Array.isArray(p.magias) ? p.magias : [],
    estado: {
      ...p.estado,
      recursosGastos: { ...p.estado?.recursosGastos },
      morte: { sucessos: p.estado?.morte?.sucessos ?? 0, falhas: p.estado?.morte?.falhas ?? 0 },
      condicoes: Array.isArray(p.estado?.condicoes) ? p.estado.condicoes : [],
      exaustao: Math.max(0, Math.min(6, Number(p.estado?.exaustao) || 0)),
      concentracao: p.estado?.concentracao ?? null,
    },
    historia: { ...HISTORIA_VAZIA, ...p.historia },
    personalidade: { ...PERSONALIDADE_VAZIA, ...p.personalidade },
    layout: p.layout && typeof p.layout === 'object' && !Array.isArray(p.layout) ? p.layout : undefined,
    retrato: retratoValido(p.retrato) ? p.retrato : undefined,
  }
}

/** Armas que servem para um coringa como 'qualquer:marcial-corpo'. */
export function armasDoCoringa(coringa: string, edicao: Edicao = '2014') {
  const [categoria, alcance] = coringa.replace('qualquer:', '').split('-') as ['simples' | 'marcial', 'corpo' | undefined]
  return ARMAS.filter((a) => a.categoria === categoria && (!alcance || a.alcance === alcance) && existeNaEdicao(a, edicao))
}

function armaValida(coringa: string, escolhida: string | undefined): string {
  const opcoes = armasDoCoringa(coringa)
  return opcoes.find((a) => a.id === escolhida)?.id ?? opcoes[0]!.id
}
