/**
 * Personagem do mestre montado pelo motor da ficha: raça, classe, antecedente e nível viram uma ficha completa
 * (criarEmNivel), com todas as escolhas sorteadas de forma válida. Depois a ficha é convertida em bloco
 * (fichaParaBloco) para entrar na campanha e no combate.
 */
import { ANTECEDENTES, CLASSES, obterAntecedente, obterClasse, obterRaca, obterSubraca, RACAS } from '../regras/dnd5e/dados'
import { MAGIAS } from '../regras/dnd5e/dados/magias'
import { PERICIAS, VALORES_PADRAO } from '../regras/dnd5e/dados/atributos'
import { edicaoDoItem, type Edicao } from '../regras/dnd5e/edicoes'
import type { LivroId } from '../regras/dnd5e/livros'
import {
  opcoesDeEspecializacao,
  periciasFixas,
  periciasRepetidas,
  opcoesDePericiaDaClasse,
  type EscolhasDeCriacao,
} from '../regras/dnd5e/motor/criacao'
import { atributosDoAumento, calcularFicha, pesosDosAumentosLivres } from '../regras/dnd5e/motor/ficha'
import { criarEmNivel, incrementoPassaDe20, primeiraOpcaoLivre, requisitosDoNivel, type EscolhasDeNivel } from '../regras/dnd5e/motor/progressao'
import type { Monstro, TextoDeMonstro } from '../regras/dnd5e/dados/monstros/tipos'
import { fichaParaBloco } from './blocoDaFicha'
import { ORIGENS_DE_NOME, sortearNome, sortearTendencia, TIPOS_DE_TRACO } from './gerador'
import { papelDe, type PapelDePersonagem } from './papeis'
import type { Atributo, Classe, Especializavel, PericiaId, Personagem, ValoresAtributos } from '../regras/dnd5e/tipos'

export type Aleatorio = () => number

const ordem = (...a: Atributo[]) => a
/** Atributos do mais para o menos importante, por classe (sem o sufixo de edição). */
const PRIORIDADE: Record<string, Atributo[]> = {
  barbaro: ordem('for', 'con', 'des', 'sab', 'car', 'int'),
  bardo: ordem('car', 'des', 'con', 'sab', 'int', 'for'),
  bruxo: ordem('car', 'con', 'des', 'sab', 'int', 'for'),
  clerigo: ordem('sab', 'con', 'for', 'car', 'des', 'int'),
  druida: ordem('sab', 'con', 'des', 'int', 'car', 'for'),
  feiticeiro: ordem('car', 'con', 'des', 'sab', 'int', 'for'),
  guerreiro: ordem('for', 'con', 'des', 'sab', 'car', 'int'),
  ladino: ordem('des', 'con', 'int', 'car', 'sab', 'for'),
  mago: ordem('int', 'con', 'des', 'sab', 'car', 'for'),
  monge: ordem('des', 'sab', 'con', 'for', 'car', 'int'),
  paladino: ordem('for', 'car', 'con', 'sab', 'des', 'int'),
  patrulheiro: ordem('des', 'sab', 'con', 'for', 'int', 'car'),
  guardiao: ordem('des', 'sab', 'con', 'for', 'int', 'car'),
}

export function prioridadeDe(classe: Classe): Atributo[] {
  const base = classe.id.replace(/-24$/, '')
  const p = PRIORIDADE[base]
  if (p) return p
  const primeiro: Atributo = classe.conjuracao?.atributo ?? 'for'
  return [primeiro, 'con', 'des', 'sab', 'int', 'car', 'for'].filter((a, i, l) => l.indexOf(a) === i) as Atributo[]
}

const escolher = <T>(lista: readonly T[], a: Aleatorio): T => lista[Math.min(lista.length - 1, Math.floor(a() * lista.length))]!

/** Atributos pela distribuição padrão, o maior valor no atributo mais importante da classe. */
export function atributosPadrao(classe: Classe): ValoresAtributos {
  const valores = [...VALORES_PADRAO].sort((x, y) => y - x)
  const p = prioridadeDe(classe)
  return Object.fromEntries(p.map((a, i) => [a, valores[i]!])) as ValoresAtributos
}

export interface PedidoDePersonagem {
  nome: string
  edicao: Edicao
  racaId: string
  subracaId?: string | null
  classeId: string
  antecedenteId: string
  nivel: number
  subclasseId?: string | null
}

const NIVEL_MAXIMO = 20

/** Raças, classes e antecedentes carregados para a edição pedida. */
export const opcoesDaEdicao = (edicao: Edicao) => ({
  racas: RACAS.filter((r) => edicaoDoItem(r) === edicao),
  classes: CLASSES.filter((c) => edicaoDoItem(c) === edicao),
  antecedentes: ANTECEDENTES.filter((x) => edicaoDoItem(x) === edicao),
})

/** Um pedido sorteado: o que o motor aceitar da edição e das escolhas que o chamador já fixou. */
export function sortearPedido(parcial: Partial<PedidoDePersonagem> & { edicao: Edicao }, a: Aleatorio): PedidoDePersonagem {
  const o = opcoesDaEdicao(parcial.edicao)
  const raca = (parcial.racaId && RACAS.find((r) => r.id === parcial.racaId)) || escolher(o.racas, a)
  const classe = (parcial.classeId && CLASSES.find((c) => c.id === parcial.classeId)) || escolher(o.classes, a)
  const antecedente = (parcial.antecedenteId && ANTECEDENTES.find((x) => x.id === parcial.antecedenteId)) || escolher(o.antecedentes, a)
  const subracaId = parcial.subracaId !== undefined ? parcial.subracaId : raca.subracas.length ? escolher(raca.subracas, a).id : null
  return {
    nome: parcial.nome ?? '',
    edicao: parcial.edicao,
    racaId: raca.id,
    subracaId,
    classeId: classe.id,
    antecedenteId: antecedente.id,
    nivel: Math.max(1, Math.min(NIVEL_MAXIMO, parcial.nivel ?? 1)),
    subclasseId: parcial.subclasseId ?? null,
  }
}

function escolhasDoNivel1(p: PedidoDePersonagem, a: Aleatorio): EscolhasDeCriacao {
  const raca = obterRaca(p.racaId)
  const subraca = obterSubraca(raca, p.subracaId ?? null)
  const classe = obterClasse(p.classeId)
  const antecedente = obterAntecedente(p.antecedenteId)
  const prioridade = prioridadeDe(classe)
  const base = atributosPadrao(classe)

  // Escolhas da raça: atributos livres, perícias livres, ancestral.
  const livre = [raca, subraca].find((x) => x?.aumentosEscolha)?.aumentosEscolha
  const aumentos = livre ? prioridade.filter((x) => !livre.excluir.includes(x)).slice(0, pesosDosAumentosLivres([livre]).length) : []
  const periciaLivre = [raca, subraca].reduce((n, x) => n + (x?.periciasEscolha ?? 0), 0)
  const opcoesRacial = ([raca, subraca].find((x) => x?.periciasEscolhaOpcoes)?.periciasEscolhaOpcoes ?? PERICIAS.map((x) => x.id)) as PericiaId[]
  const periciasRaciais = opcoesRacial.slice(0, periciaLivre)

  // Perícias da classe, e outras livres quando raça e antecedente repetem uma.
  const fixas = periciasFixas(p.racaId, p.subracaId ?? null, p.antecedenteId, periciasRaciais)
  const daClasse = opcoesDePericiaDaClasse(classe.id, fixas)
  const sorteio = [...daClasse]
  const escolhidas: PericiaId[] = []
  while (escolhidas.length < classe.pericias.quantidade && sorteio.length) escolhidas.push(sorteio.splice(Math.floor(a() * sorteio.length), 1)[0]!)
  const repetidas = periciasRepetidas(p.racaId, p.subracaId ?? null, p.antecedenteId, periciasRaciais)
  const restantes = PERICIAS.map((x) => x.id).filter((x) => !fixas.includes(x) && !escolhidas.includes(x))
  for (let i = 0; i < repetidas && restantes.length; i++) escolhidas.push(restantes.splice(Math.floor(a() * restantes.length), 1)[0]!)

  const proficientes = [...fixas, ...escolhidas]
  const quantasEspecializacoes = (classe.especializacao ?? []).filter((e) => e.nivel === 1).reduce((t, e) => t + e.quantidade, 0)
  const especializacoes = opcoesDeEspecializacao(proficientes, classe.id).slice(0, quantasEspecializacoes)

  const subclasseId = classe.nivelSubclasse === 1 ? (p.subclasseId ?? escolher(classe.subclasses, a)?.id ?? null) : null
  const subclasse = classe.subclasses.find((s) => s.id === subclasseId)
  const escolhasDeClasse: Record<string, string> = {}
  for (const e of [...(classe.escolhas ?? []), ...(subclasse?.escolhas ?? [])].filter((x) => x.nivel === 1)) {
    const o = primeiraOpcaoLivre(e, escolhasDeClasse)
    if (o) escolhasDeClasse[e.id] = o
  }

  const idiomasLivres = ['Anão', 'Élfico', 'Gigante', 'Gnômico', 'Goblin', 'Halfling', 'Orc']
  const ferramentas = antecedente.escolhaFerramenta ? [antecedente.escolhaFerramenta.opcoes[0]!] : []

  let aumentosDoAntecedente: Partial<ValoresAtributos> | undefined
  const aumentaveis = atributosDoAumento({ edicao: p.edicao, racaId: p.racaId, antecedenteId: antecedente.id })
  if (aumentaveis?.length) {
    const doBg = prioridade.filter((x) => aumentaveis.includes(x))
    aumentosDoAntecedente = { [doBg[0]!]: 2, ...(doBg[1] ? { [doBg[1]]: 1 } : {}) }
  }

  return {
    nome: p.nome,
    conceito: '',
    jogador: '',
    racaId: p.racaId,
    subracaId: p.subracaId ?? null,
    classeId: p.classeId,
    antecedenteId: p.antecedenteId,
    metodoAtributos: 'padrao',
    atributosBase: base,
    periciasEscolhidas: escolhidas,
    especializacoes,
    ferramentasEscolhidas: ferramentas,
    idiomasEscolhidos: idiomasLivres.slice(0, antecedente.idiomasExtras),
    equipamento: {},
    escolhasRaciais: {
      aumentos,
      pericias: periciasRaciais,
      ferramenta: '',
      ancestral: raca.ancestrais?.length ? escolher(raca.ancestrais, a).id : '',
      talento: null,
    },
    ...(p.edicao === '2024' ? { edicao: '2024' as const } : {}),
    ...(aumentosDoAntecedente ? { aumentosDoAntecedente } : {}),
    escolhasDeClasse,
    subclasseId,
  }
}

/** Sobe do 2º ao último nível: vida média, atributo no mais importante, escolhas livres, subclasse e especializações. */
function niveisAcima(criacao: EscolhasDeCriacao, p: PedidoDePersonagem, a: Aleatorio): EscolhasDeNivel[] {
  const classe = obterClasse(p.classeId)
  const prioridade = prioridadeDe(classe)
  const niveis: EscolhasDeNivel[] = []
  let subclasseId = criacao.subclasseId ?? p.subclasseId ?? null
  const escolhasAte: Record<string, string> = { ...criacao.escolhasDeClasse }
  const atuais = { ...criacao.atributosBase } as Record<Atributo, number>
  const proficientes = opcoesDeEspecializacao(
    [...periciasFixas(p.racaId, p.subracaId ?? null, p.antecedenteId, criacao.escolhasRaciais?.pericias ?? []), ...criacao.periciasEscolhidas],
    classe.id,
  )
  const jaEspecializadas = new Set<Especializavel>(criacao.especializacoes)
  for (let n = 2; n <= p.nivel; n++) {
    if (!subclasseId && n === classe.nivelSubclasse) subclasseId = escolher(classe.subclasses, a)?.id ?? null
    const req = requisitosDoNivel(classe.id, n, subclasseId)
    let incremento: Partial<ValoresAtributos> | undefined
    if (req.incremento) {
      const alvo = prioridade.find((x) => atuais[x] < 20)
      const segundo = prioridade.find((x) => x !== alvo && atuais[x] < 20)
      if (alvo && atuais[alvo] <= 18) incremento = { [alvo]: 2 }
      else if (alvo && segundo) incremento = { [alvo]: 1, [segundo]: 1 }
      if (incremento && incrementoPassaDe20(incremento, atuais).length) incremento = undefined
      for (const [k, v] of Object.entries(incremento ?? {})) atuais[k as Atributo] += v as number
    }
    for (const e of req.escolhas) {
      const o = primeiraOpcaoLivre(e, escolhasAte)
      if (o) escolhasAte[e.id] = o
    }
    const novas: Especializavel[] = []
    if (req.especializacoes) {
      const livres = proficientes.filter((x) => !jaEspecializadas.has(x))
      novas.push(...livres.slice(0, req.especializacoes))
      novas.forEach((x) => jaEspecializadas.add(x))
    }
    niveis.push({
      pv: req.pvMedio,
      subclasseId: req.escolherSubclasse ? (subclasseId ?? undefined) : undefined,
      incremento,
      escolhas: Object.fromEntries(req.escolhas.map((e) => [e.id, escolhasAte[e.id] ?? ''])),
      especializacoes: req.especializacoes ? novas : undefined,
    })
  }
  return niveis
}

/** Magias sorteadas da lista da classe, nas quantidades que a ficha pede e até o maior espaço de magia. */
function comMagias(p: Personagem, a: Aleatorio): Personagem {
  const ficha = calcularFicha(p)
  const c = ficha.conjuracao
  if (!c) return p
  const classe = p.classeId.replace(/-24$/, '')
  const edicao = p.edicao ?? '2014'
  const lista = MAGIAS.filter(
    (m) => (m.classes.includes(p.classeId) || m.classes.includes(classe)) && edicaoDoItem(m) === edicao && m.nivel <= Math.max(0, c.espacos.length),
  )
  const sortear = (candidatas: typeof lista, quantas: number) => {
    const pool = [...candidatas]
    const r: typeof lista = []
    while (r.length < quantas && pool.length) r.push(pool.splice(Math.floor(a() * pool.length), 1)[0]!)
    return r
  }
  const truques = sortear(
    lista.filter((m) => m.nivel === 0),
    c.truques ?? 0,
  )
  const quantas = c.conhecidas ?? c.preparadas ?? 0
  const comuns = sortear(
    lista.filter((m) => m.nivel > 0),
    quantas,
  )
  return { ...p, magias: [...truques, ...comuns].map((m) => ({ id: m.id, preparada: true, aprendidaNo: p.nivel })) }
}

/** Monta o personagem inteiro pelo motor da ficha. */
export function gerarPersonagem(pedido: PedidoDePersonagem, a: Aleatorio = Math.random): Personagem {
  const criacao = escolhasDoNivel1(pedido, a)
  const niveis = niveisAcima(criacao, pedido, a)
  return comMagias(criarEmNivel(criacao, niveis), a)
}

/** O personagem completo, já como bloco do mestre: o que o "Raça, classe e nível" do Criar rápido entrega. */
export function gerarBloco(pedido: PedidoDePersonagem, papel: PapelDePersonagem, a: Aleatorio = Math.random, comSobrenome = true): Monstro {
  const nome = pedido.nome.trim() || sortearNomeDaRaca(pedido.racaId, a, comSobrenome)
  const p = gerarPersonagem({ ...pedido, nome }, a)
  return {
    ...fichaParaBloco(p, { papel, tendencia: sortearTendencia('qualquer tendência', a) }),
    geradoPor: {
      edicao: pedido.edicao,
      racaId: pedido.racaId,
      subracaId: pedido.subracaId ?? null,
      classeId: pedido.classeId,
      antecedenteId: pedido.antecedenteId,
      nivel: pedido.nivel,
      subclasseId: p.subclasseId,
    },
  }
}

/** Acha "bruxo" ou "Humano" pelo nome, preferindo a edição em que o personagem foi gerado. */
function porNome<T extends { nome: string; fonte?: LivroId }>(lista: readonly T[], nome: string, edicao: Edicao): T | undefined {
  const iguais = lista.filter((x) => x.nome.toLowerCase() === nome.toLowerCase())
  return iguais.find((x) => edicaoDoItem(x) === edicao) ?? iguais[0]
}

/**
 * O que a raça e a classe escritas hoje no personagem pedem ao motor, quando isso já não bate com a ficha que ele
 * gerou (o editor troca só os nomes). null quando nada mudou, ou quando o site não tem as regras da raça ou da classe.
 */
export function pedidoDaTroca(m: Monstro, a: Aleatorio = Math.random): PedidoDePersonagem | null {
  const g = m.geradoPor
  if (!g || !m.classe) return null

  let raca = porNome(RACAS, m.subtipo, g.edicao)
  let nomeDaSubraca = ''
  if (!raca) {
    const partes = m.subtipo.match(/^(.*?)\s*\((.+)\)$/)
    raca = partes ? porNome(RACAS, partes[1]!, g.edicao) : undefined
    nomeDaSubraca = partes?.[2] ?? ''
  }
  const texto = m.classe.toLowerCase()
  const doTexto = CLASSES.filter((c) => texto === c.nome.toLowerCase() || texto.startsWith(`${c.nome.toLowerCase()} `)).sort(
    (x, y) => y.nome.length - x.nome.length,
  )
  const classe = doTexto[0] && porNome(CLASSES, doTexto[0].nome, g.edicao)
  if (!raca || !classe) return null

  const resto = m.classe.slice(classe.nome.length).trim()
  const nivel = Number(resto.match(/^\d+/)?.[0]) || g.nivel
  const nomeDaSubclasse = resto.match(/\((.*)\)/)?.[1] ?? ''
  const subclasse = porNome(classe.subclasses, nomeDaSubclasse, g.edicao)
  const subraca = porNome(raca.subracas, nomeDaSubraca, g.edicao)

  const mudou =
    raca.id !== g.racaId ||
    classe.id !== g.classeId ||
    nivel !== g.nivel ||
    (!!subraca && subraca.id !== g.subracaId) ||
    (!!subclasse && subclasse.id !== g.subclasseId)
  if (!mudou) return null

  const edicao = edicaoDoItem(classe)
  const antecedente = ANTECEDENTES.find((x) => x.id === g.antecedenteId && edicaoDoItem(x) === edicao)
  return sortearPedido(
    {
      edicao,
      racaId: raca.id,
      subracaId: subraca?.id ?? (raca.id === g.racaId ? (g.subracaId ?? null) : undefined),
      classeId: classe.id,
      antecedenteId: antecedente?.id,
      nivel,
      subclasseId: subclasse?.id ?? (classe.id === g.classeId ? (g.subclasseId ?? null) : null),
    },
    a,
  )
}

const HISTORIA: readonly string[] = TIPOS_DE_TRACO

/**
 * Gera de novo a ficha do personagem com o pedido. Fica o que é dele: nome, foto, papel, tendência, história,
 * e os traços e ações que o motor não tinha posto (os escritos à mão).
 */
export function refazerFicha(m: Monstro, pedido: PedidoDePersonagem, a: Aleatorio = Math.random): Monstro {
  const papel = papelDe(m)
  const novo = gerarBloco({ ...pedido, nome: m.nome }, papel, a)
  let antigo: Monstro | null = null
  try {
    antigo = m.geradoPor ? gerarBloco({ ...m.geradoPor, nome: m.nome }, papel, a) : null
  } catch {
    // Livro da ficha antiga desligado: sem como saber o que era do motor, então fica só o da ficha nova.
  }
  const escritos = (atuais: TextoDeMonstro[], doNovo: TextoDeMonstro[], doAntigo: TextoDeMonstro[] | undefined) => {
    if (!doAntigo) return []
    // Blocos antigos traziam todas as regras opcionais da classe: não são texto escrito à mão.
    const opcionais = CLASSES.find((c) => c.id === m.geradoPor?.classeId)?.habilidades.filter((h) => h.opcional) ?? []
    const doMotor = new Set([...doNovo, ...doAntigo, ...opcionais].map((t) => t.nome))
    return atuais.filter((t) => !HISTORIA.includes(t.nome) && !doMotor.has(t.nome))
  }
  return {
    ...novo,
    id: m.id,
    nome: m.nome,
    foto: m.foto,
    tendencia: m.tendencia,
    criadoEm: m.criadoEm,
    vulnerabilidades: m.vulnerabilidades,
    imunidadesACondicao: m.imunidadesACondicao,
    tracos: [...m.tracos.filter((t) => HISTORIA.includes(t.nome)), ...novo.tracos, ...escritos(m.tracos, novo.tracos, antigo?.tracos)],
    acoes: [...novo.acoes, ...escritos(m.acoes, novo.acoes, antigo?.acoes)],
    acoesBonus: m.acoesBonus,
    reacoes: m.reacoes,
    lendarias: m.lendarias,
    descricaoLendaria: m.descricaoLendaria,
  }
}

/** Nome sorteado pela raça: usa a lista da raça quando existe, senão a de humano. */
function sortearNomeDaRaca(racaId: string, a: Aleatorio, comSobrenome: boolean): string {
  const id = racaId.replace(/-24$/, '')
  const origem = (ORIGENS_DE_NOME.find((o) => id.includes(o.id) || o.id.includes(id))?.id ?? 'humano') as (typeof ORIGENS_DE_NOME)[number]['id']
  return sortearNome(origem, a, comSobrenome)
}
