/** Ficha em jogo: dano, cura, descansos e subida de nível. Tudo imutável. */
import { EFEITO_ATIVO_POR_ID } from '../dados/efeitosAtivos'
import { desligarEfeito, ligarEfeito, mudarValorDoEfeito } from './efeitosAtivos'
import { xpEfetivo, xpMinimoDoNivel } from './xp'
import { obterClasse } from '../dados'
import { criarPersonagem, type EscolhasDeCriacao } from './criacao'
import type {
  Atributo,
  EscolhaDeClasse,
  Especializavel,
  OpcaoDeEscolha,
  Talento,
  TalentoEscolhido,
  EstadoDeJogo,
  Incremento,
  Personagem,
  ValoresAtributos,
} from '../tipos'
import { curaDeDadoDeVida, dadosDeVidaRecuperados, pvMedioPorNivel } from './calculos'
import { edicaoDaFicha } from '../edicoes'
import { calcularAtributos, calcularFicha, especializacoesDe, NOME_CATEGORIA_ARMADURA, periciasProficientes, regrasComOpcionais, substituidasPorOpcionais } from './ficha'
import { problemaNasMagiasDoNivel } from './travas'
import { talentosDe } from './talentos'
import { trocasDosTalentos } from './escolhasExtras'
import { TALENTO_POR_ID } from '../dados/talentos'
import { MAGIA_POR_ID } from '../dados/magias'
import { CONDICAO_POR_ID, CONDICOES } from '../dados/condicoes'
import { soltarInvocacoes } from './invocacoes'

export function comInconsciencia(condicoes: string[] = [], antes: number, depois: number): string[] {
  if (depois === 0 && antes > 0) return condicoes.includes('inconsciente') ? condicoes : [...condicoes, 'inconsciente']
  if (depois > 0 && antes === 0) return condicoes.filter((c) => c !== 'inconsciente')
  return condicoes
}

function comEstado(p: Personagem, estado: Partial<EstadoDeJogo>): Personagem {
  const novo = { ...p.estado, ...estado }
  // Cair a 0 PV deixa Inconsciente; voltar a ter PV acorda (LdJ p. 197).
  if (estado.pvAtual !== undefined) novo.condicoes = comInconsciencia(p.estado.condicoes, p.estado.pvAtual, estado.pvAtual)
  // Toda mudança de concentração passa por aqui, inclusive conjurar de novo a mesma magia.
  return { ...p, estado: 'concentracao' in estado ? soltarInvocacoes(novo) : novo }
}

/**
 * Dano tira primeiro dos PV temporários (LdJ p. 200).
 * Com 0 PV, cada dano é uma falha contra a morte (2 se for crítico); se o que
 * sobra depois de zerar os PV chega ao PV máximo, é morte instantânea (LdJ p. 199).
 */
export function aplicarDano(p: Personagem, dano: number, critico = false): Personagem {
  const valor = Math.max(0, Math.floor(dano))
  const doTemporario = Math.min(p.estado.pvTemporario, valor)
  const restante = valor - doTemporario
  const morte = { ...p.estado.morte }
  if (restante > 0 && p.estado.pvAtual === 0) morte.falhas = Math.min(3, morte.falhas + (critico ? 2 : 1))
  const sobra = restante - p.estado.pvAtual
  if (restante > 0 && sobra >= calcularFicha(p).pvMaximo) morte.falhas = 3
  const pvAtual = Math.max(0, p.estado.pvAtual - restante)
  return comEstado(p, {
    pvTemporario: p.estado.pvTemporario - doTemporario,
    pvAtual,
    morte,
    // Cair a 0 PV encerra a concentração (LdJ p. 203).
    ...(pvAtual === 0 ? { concentracao: null } : {}),
  })
}

/**
 * Mexer na vida com + e −: diminuir é dano (tira primeiro dos temporários);
 * aumentar cura até o máximo, e o que passar do máximo se perde (LdJ p. 197).
 */
export function ajustarPV(p: Personagem, delta: number): Personagem {
  const d = Math.trunc(delta)
  if (d < 0) return aplicarDano(p, -d)
  return d === 0 ? p : curar(p, d)
}

/** Vida mostrada (atuais + temporários) digitada direto: vira dano, cura ou temporários. */
export function definirVidaTotal(p: Personagem, total: number): Personagem {
  // Teto para um número digitado errado; nada no jogo chega perto disso.
  const alvo = Math.min(9999, Math.max(0, Math.floor(total)))
  const mudado = ajustarPV(p, alvo - (p.estado.pvAtual + p.estado.pvTemporario))
  // Digitar acima do máximo é o jeito de anotar PV temporário (a cura, essa sim, para no máximo).
  const sobra = alvo - (mudado.estado.pvAtual + mudado.estado.pvTemporario)
  return sobra > 0 && mudado.estado.pvAtual === calcularFicha(mudado).pvMaximo ? definirTemporario(mudado, mudado.estado.pvTemporario + sobra) : mudado
}

/* ---------- Testes contra a morte (LdJ p. 199) ---------- */

export type SituacaoDaMorte = 'consciente' | 'morrendo' | 'estavel' | 'morto'

export function situacaoDaMorte(p: Personagem): SituacaoDaMorte {
  const { sucessos, falhas } = p.estado.morte
  if (falhas >= 3) return 'morto'
  if (p.estado.pvAtual > 0) return 'consciente'
  return sucessos >= 3 ? 'estavel' : 'morrendo'
}

/** Condições (pelo nome ou pelo id) que tiram as ações: quem as tem não ataca. Devolve o motivo, ou null. */
export function motivoDeCondicoes(condicoes: readonly string[]): string | null {
  const c = CONDICOES.find((x) => x.incapacita && (condicoes.includes(x.id) || condicoes.includes(x.nome)))
  return c ? `${c.nome}: não pode fazer ações, então não pode atacar.` : null
}

/** Com 0 PV a pessoa está inconsciente (LdJ p. 197 e 292), e certas condições tiram as ações: nos dois casos não ataca. Devolve o motivo, ou null se pode. */
export function motivoParaNaoAtacar(p: Personagem): string | null {
  const situacao = situacaoDaMorte(p)
  if (situacao === 'morto') return 'Morto: não pode atacar.'
  if (situacao !== 'consciente') return 'Caído com 0 PV, inconsciente: não pode atacar até ser curado.'
  return motivoDeCondicoes(p.estado.condicoes ?? [])
}

/** Quem pode conjurar na forma: ninguém, exceto o druida de 18º (Magias da Besta) e o Círculo da Lua de 2024 (magias do círculo). */
const podeConjurarNaForma = (p: Personagem): boolean =>
  (p.nivel >= 18 && (p.classeId === 'druida' || p.classeId === 'druida-24')) || p.subclasseId === 'lua-24'

/** Quem não pode atacar também não conjura (precisa de ação ou reação). Devolve o motivo, ou null se pode. */
export function motivoParaNaoConjurar(p: Personagem): string | null {
  const m = motivoParaNaoAtacar(p)
  if (m) return m.replace('não pode atacar', 'não pode conjurar').replace('então não pode atacar', 'então não pode conjurar')
  // Na Forma Selvagem não se conjura, até as Magias da Besta no 18º nível (LdJ p. 73–74).
  if (p.estado.forma && !podeConjurarNaForma(p)) return 'Em Forma Selvagem: não pode conjurar.'
  const f = calcularFicha(p)
  // Fúria e armadura sem proficiência tiram a conjuração (LdJ p. 48 e 144).
  if (f.furia?.ativa) return 'Em Fúria: não pode conjurar.'
  if (f.semProficiencia) return `Sem proficiência em ${f.semProficiencia}: não pode conjurar.`
  return null
}

/**
 * Três sucessos estabilizam. A regra manda a pessoa voltar com 1 PV em 1d4 horas (LdJ p. 199); como o Tomo não conta
 * o tempo, a vida volta na hora: 1 PV e os testes zerados. Quem já tem três falhas não volta.
 */
function estabilizar(p: Personagem): Personagem {
  const { sucessos, falhas } = p.estado.morte
  if (p.estado.pvAtual > 0 || falhas >= 3 || sucessos < 3) return p
  return comEstado(p, { pvAtual: 1, morte: { sucessos: 0, falhas: 0 } })
}

/** Resultado do d20: 10 ou mais é sucesso, 1 conta duas falhas, 20 devolve 1 PV. O terceiro sucesso devolve 1 PV. */
export function salvamentoContraMorte(p: Personagem, d20: number, total = d20): Personagem {
  if (situacaoDaMorte(p) !== 'morrendo') return p
  if (d20 >= 20) return comEstado(p, { pvAtual: 1, morte: { sucessos: 0, falhas: 0 } })
  const { sucessos, falhas } = p.estado.morte
  if (d20 <= 1) return comEstado(p, { morte: { sucessos, falhas: Math.min(3, falhas + 2) } })
  return estabilizar(comEstado(p, { morte: total >= 10 ? { sucessos: sucessos + 1, falhas } : { sucessos, falhas: falhas + 1 } }))
}

/** Quem morreu (três falhas) volta com 1 PV e os testes zerados. Quem não está morto não muda. */
export function trazerDeVolta(p: Personagem): Personagem {
  if (situacaoDaMorte(p) !== 'morto') return p
  // Quem morreu de exaustão volta no 5º nível, senão morreria de novo.
  return comEstado(p, { pvAtual: 1, morte: { sucessos: 0, falhas: 0 }, exaustao: Math.min(5, p.estado.exaustao ?? 0) })
}

/** Marca à mão (ex.: o Mestre rolou): quantidade de sucessos ou falhas, de 0 a 3. */
export function marcarMorte(p: Personagem, tipo: 'sucessos' | 'falhas', quantidade: number): Personagem {
  return estabilizar(comEstado(p, { morte: { ...p.estado.morte, [tipo]: Math.max(0, Math.min(3, quantidade)) } }))
}

/* ---------- Condições, exaustão e concentração ---------- */

export function alternarCondicao(p: Personagem, id: string): Personagem {
  const atuais = p.estado.condicoes ?? []
  const ligando = !atuais.includes(id)
  // Ficar incapacitado encerra a concentração (LdJ p. 203).
  const perdeConcentracao = ligando && !!CONDICAO_POR_ID[id]?.incapacita
  return comEstado(p, { condicoes: ligando ? [...atuais, id] : atuais.filter((x) => x !== id), ...(perdeConcentracao ? { concentracao: null } : {}) })
}

/** Liga ou desliga um efeito temporário (Bênção, Escudo da Fé…). Eles acabam ao descansar. */
export function alternarEfeito(p: Personagem, id: string): Personagem {
  const lista = p.estado.efeitos ?? []
  return comEstado(p, { efeitos: lista.some((e) => e.id === id) ? desligarEfeito(lista, id) : ligarEfeito(lista, id) })
}

/** Liga ou desliga um poder (voo temporário, forma maior…). Eles acabam ao descansar. */
export function alternarPoder(p: Personagem, id: string): Personagem {
  const lista = p.estado.poderes ?? []
  if (lista.includes(id)) return comEstado(p, { poderes: lista.filter((x) => x !== id) })
  const poderes = calcularFicha(p).poderes
  const grupo = poderes.find((x) => x.id === id)?.grupo
  const doGrupo = new Set(grupo ? poderes.filter((x) => x.grupo === grupo).map((x) => x.id) : [])
  return comEstado(p, { poderes: [...lista.filter((x) => !doGrupo.has(x)), id] })
}

/** Muda uma escolha que pode ser trocada depois da criação (terreno do druida, tipo de dano). */
export function trocarEscolha(p: Personagem, id: string, valor: string): Personagem {
  return { ...p, escolhasDeClasse: { ...p.escolhasDeClasse, [id]: valor } }
}

export function valorDoEfeito(p: Personagem, id: string, valor: number): Personagem {
  return comEstado(p, { efeitos: mudarValorDoEfeito(p.estado.efeitos, id, valor) })
}

export function definirExaustao(p: Personagem, nivel: number): Personagem {
  const exaustao = Math.max(0, Math.min(6, Math.floor(nivel)))
  // O 6º nível mata (LdJ p. 291).
  if (exaustao === 6) return comEstado(p, { exaustao, pvAtual: 0, pvTemporario: 0, concentracao: null, morte: { sucessos: 0, falhas: 3 } })
  return comEstado(p, { exaustao })
}

export function definirRegraDaExaustao(p: Personagem, regra: '2014' | '2024'): Personagem {
  return comEstado(p, { regraDaExaustao: regra })
}

/** Começar outra magia de concentração encerra a anterior (LdJ p. 205). */
export function iniciarConcentracao(p: Personagem, magia: string): Personagem {
  return comEstado(p, { concentracao: magia })
}

export function encerrarConcentracao(p: Personagem): Personagem {
  return comEstado(p, { concentracao: null })
}

/** Cura não passa do máximo nem recupera PV temporários. Sair de 0 PV zera os testes contra a morte. */
export function curar(p: Personagem, cura: number): Personagem {
  // Cura não traz morto de volta (LdJ p. 197): isso é com "Trazer de volta".
  if (situacaoDaMorte(p) === 'morto') return p
  const max = calcularFicha(p).pvMaximo
  const pvAtual = Math.min(max, p.estado.pvAtual + Math.max(0, Math.floor(cura)))
  const morte = p.estado.pvAtual === 0 && pvAtual > 0 ? { sucessos: 0, falhas: 0 } : p.estado.morte
  return comEstado(p, { pvAtual, morte })
}

/** PV temporários não se somam: o jogador fica com o valor que escolher (LdJ p. 200). */
export function definirTemporario(p: Personagem, valor: number): Personagem {
  return comEstado(p, { pvTemporario: Math.max(0, Math.floor(valor)) })
}

/**
 * Descanso curto: gasta dados de vida. Cada dado rolado + mod. Con, mínimo 0 em 2014 (LdJ p. 188) e 1 em 2024.
 * `rolagens` são os resultados dos dados gastos.
 */
/** Liga ou desliga a Fúria (só tem efeito para quem a tem). */
export function alternarFuria(p: Personagem, ativa: boolean): Personagem {
  return comEstado(p, { furia: ativa })
}

export function descansoCurto(p: Personagem, rolagens: number[]): Personagem {
  const ficha = calcularFicha(p)
  const gastos = Math.min(rolagens.length, ficha.dadosDeVidaRestantes)
  const cura = rolagens.slice(0, gastos).reduce((total, r) => total + curaDeDadoDeVida(r, ficha.atributos.con.modificador, edicaoDaFicha(p)), 0)
  const curado = curar(p, cura)
  const curtos = new Set(ficha.recursos.filter((r) => r.recarga === 'curto').map((r) => r.id))
  const recursosGastos = Object.fromEntries(Object.entries(p.estado.recursosGastos ?? {}).filter(([id]) => !curtos.has(id)))
  // Recarga longa com volta parcial no descanso curto (2024: um uso da Fúria, do Canalizar Divindade…).
  for (const r of ficha.recursos) {
    if (r.recarga !== 'longo' || r.curtoRecupera === undefined || p.nivel < (r.curtoApartirDe ?? 1) || !recursosGastos[r.id]) continue
    recursosGastos[r.id] = r.curtoRecupera === 'todos' ? 0 : Math.max(0, recursosGastos[r.id]! - r.curtoRecupera)
  }
  for (const r of ficha.recursos) if (r.curtoSeVazio && r.maximo && r.gastos >= r.maximo) recursosGastos[r.id] = r.maximo - 1
  // Magia de pacto (bruxo): os espaços voltam no descanso curto.
  const pacto = obterClasse(p.classeId).conjuracao?.tipo === 'pacto'
  return comEstado(curado, {
    furia: false,
    forma: null,
    efeitos: (p.estado.efeitos ?? []).filter((e) => EFEITO_ATIVO_POR_ID[e.id]?.atravessaDescansoCurto),
    poderes: [],
    dadosDeVidaGastos: p.estado.dadosDeVidaGastos + gastos,
    recursosGastos,
    ...(pacto ? { espacosGastos: [] } : {}),
  })
}

/**
 * Descanso longo (LdJ p. 188): PV ao máximo, recupera metade dos dados de vida (2024: todos),
 * espaços de magia voltam e PV temporários acabam (p. 200). Exige ao menos 1 PV.
 */
export function descansoLongo(p: Personagem): Personagem {
  if (p.estado.pvAtual < 1) return p
  const ficha = calcularFicha(p)
  const recuperados = dadosDeVidaRecuperados(ficha.dadosDeVidaTotal, edicaoDaFicha(p))
  return comEstado(p, {
    furia: false,
    forma: null,
    invocacoes: [],
    efeitos: [],
    poderes: [],
    pvAtual: ficha.pvMaximo,
    pvTemporario: 0,
    dadosDeVidaGastos: Math.max(0, p.estado.dadosDeVidaGastos - recuperados),
    espacosGastos: [],
    recursosGastos: Object.fromEntries(ficha.recursos.filter((r) => r.naoRecarrega && r.gastos).map((r) => [r.id, r.gastos])),
    morte: { sucessos: 0, falhas: 0 },
    // Um descanso longo tira um nível de exaustão (LdJ p. 292).
    exaustao: Math.max(0, (p.estado.exaustao ?? 0) - 1),
    concentracao: null,
  })
}

/** Gasta (+1) ou devolve (-1) um uso de recurso de classe. */
export function usarRecurso(p: Personagem, id: string, delta: 1 | -1): Personagem {
  const recurso = calcularFicha(p).recursos.find((r) => r.id === id)
  if (!recurso) return p
  const atual = recurso?.gastos ?? 0
  const limite = recurso.maximo ?? Infinity
  const novo = Math.min(limite, Math.max(0, atual + delta))
  return comEstado(p, { recursosGastos: { ...p.estado.recursosGastos, [id]: novo } })
}

export function gastarEspaco(p: Personagem, nivelMagia: number, delta: 1 | -1): Personagem {
  const ficha = calcularFicha(p)
  const total = ficha.conjuracao?.espacos[nivelMagia - 1] ?? 0
  const gastos = [...p.estado.espacosGastos]
  while (gastos.length < nivelMagia) gastos.push(0)
  gastos[nivelMagia - 1] = Math.min(total, Math.max(0, (gastos[nivelMagia - 1] ?? 0) + delta))
  return comEstado(p, { espacosGastos: gastos })
}

/** O que o próximo nível pede ao jogador. */
export interface RequisitosDeNivel {
  novoNivel: number
  dadoDeVida: number
  pvMedio: number
  escolherSubclasse: boolean
  incremento: boolean
  especializacoes: number
  novasHabilidades: string[]
  /** Escolhas da classe neste nível (as da subclasse aparecem quando ela já é conhecida). */
  escolhas: EscolhaDeClasse[]
  /** Trocas opcionais permitidas neste nível (uma por série). */
  trocas: TrocaPermitida[]
}

export interface TrocaPermitida {
  prefixo: string
  nome: string
  pagina: EscolhaDeClasse['pagina']
  opcoes: EscolhaDeClasse['opcoes']
  /** Nome da troca quando não é o prefixo (as dos talentos). */
  chave?: string
  /** Só estas vagas da série podem sair; ausente = qualquer uma. */
  vagas?: string[]
}

/** Quantas Especializações a classe dá até o nível atual (perícias e ferramentas de ladrão contam juntas). */
export function especializacoesDaClasse(p: Personagem): number {
  return (obterClasse(p.classeId).especializacao ?? []).filter((e) => e.nivel <= p.nivel).reduce((t, e) => t + e.quantidade, 0)
}

/** Liga ou desliga uma Especialização na ficha já criada. Não mexe em mais nada. */
export function alternarEspecializacao(p: Personagem, alvo: Especializavel): Personagem {
  const tem = p.especializacoes.includes(alvo)
  return { ...p, especializacoes: tem ? p.especializacoes.filter((e) => e !== alvo) : [...p.especializacoes, alvo] }
}

export function requisitosDoProximoNivel(p: Personagem): RequisitosDeNivel | null {
  if (p.nivel >= 20) return null
  return comTrocasDaFicha(p, requisitosDoNivel(p.classeId, p.nivel + 1, p.subclasseId, substituidasPorOpcionais(p)))
}

/** Junta as trocas dos talentos; a troca da classe não mexe nas vagas que são deles. */
function comTrocasDaFicha(p: Personagem, req: RequisitosDeNivel): RequisitosDeNivel {
  const dosTalentos = trocasDosTalentos(p, req.incremento)
  const doTalento = new Set(dosTalentos.flatMap((t) => t.vagas ?? []))
  const daClasse = req.trocas.map((t) => ({
    ...t,
    chave: t.prefixo,
    vagas: Object.keys(p.escolhasDeClasse ?? {}).filter((k) => k.replace(/\d+$/, '') === t.prefixo && !doTalento.has(k)),
  }))
  return { ...req, trocas: [...daClasse, ...dosTalentos] }
}

/** O que a classe pede ao chegar em `novoNivel` (2 a 20). `fora`: escolhas substituídas por regras opcionais em uso. */
export function requisitosDoNivel(
  classeId: string,
  novoNivel: number,
  subclasseId: string | null = null,
  fora: ReadonlySet<string> = new Set(),
): RequisitosDeNivel {
  const classe = obterClasse(classeId)
  const subclasse = classe.subclasses.find((s) => s.id === subclasseId)
  const todas = [...(classe.escolhas ?? []), ...(subclasse?.escolhas ?? [])]
  return {
    // Na classe de 2024 a subclasse vem no 3º nível: as escolhas de 1º nível de uma subclasse de 2014 são pedidas junto com ela.
    escolhas: todas.filter(
      (e) => (e.nivel === novoNivel || (novoNivel === classe.nivelSubclasse && e.nivel < novoNivel && subclasse?.escolhas?.includes(e))) && !fora.has(e.id),
    ),
    trocas: [...(classe.trocas ?? []), ...(subclasse?.trocas ?? [])]
      .filter((t) => t.niveis.includes(novoNivel))
      .map((t) => ({
        prefixo: t.prefixo,
        nome: t.nome,
        pagina: t.pagina,
        opcoes: todas.find((e) => e.id.replace(/\d+$/, '') === t.prefixo)?.opcoes ?? [],
      })),
    novoNivel,
    dadoDeVida: classe.dadoDeVida,
    pvMedio: pvMedioPorNivel(classe.dadoDeVida),
    escolherSubclasse: novoNivel === classe.nivelSubclasse,
    incremento: classe.niveisIncremento.includes(novoNivel),
    especializacoes: classe.especializacao?.find((e) => e.nivel === novoNivel)?.quantidade ?? 0,
    novasHabilidades: classe.habilidades.filter((h) => h.nivel === novoNivel && !h.opcional).map((h) => h.nome),
  }
}

export interface EscolhasDeNivel {
  /** Resultado do dado de vida (ou o valor médio). */
  pv: number
  subclasseId?: string
  incremento?: Partial<ValoresAtributos>
  /** Talento no lugar do incremento (regra opcional). */
  talento?: TalentoEscolhido
  especializacoes?: Especializavel[]
  escolhas?: Record<string, string>
  /** Troca opcional por série: `sai` é o id da vaga (ex.: manobra2), `entra` a nova opção. */
  trocas?: Record<string, { sai: string; entra: string }>
  /** Ids das magias que a ficha terá ao fim deste nível, para conferir requisitos de magia (Lança Mística pede Rajada Mística). Sem isso vale a lista atual da ficha. */
  magias?: string[]
  /** As magias da ficha depois deste nível; são conferidas e aplicadas. Sem isso, ficam as de antes. */
  novasMagias?: Personagem['magias']
  /** A campanha deixa trocar um truque ao subir de nível. */
  trocaDeTruque?: boolean
}

/** Incremento válido: +2 em um atributo ou +1 em dois, sem passar de 20 (LdJ p. 91). */
export function incrementoValido(aumentos: Partial<ValoresAtributos>): boolean {
  const valores = Object.values(aumentos).filter((v): v is number => !!v)
  const soma = valores.reduce((a, b) => a + b, 0)
  return soma === 2 && valores.every((v) => v === 1 || v === 2)
}

/**
 * Atributos que o incremento levaria acima de 20, dados os valores de antes dele. O que passa de 20 se perde (LdJ p. 91),
 * então quem escolhe precisa ajustar: a ficha só limita o valor, não devolve o ponto.
 */
export function incrementoPassaDe20(aumentos: Partial<ValoresAtributos>, atuais: Record<Atributo, number>): Atributo[] {
  return (Object.entries(aumentos) as [Atributo, number | undefined][]).filter(([id, v]) => !!v && atuais[id] + v > 20).map(([id]) => id)
}

/**
 * Por que a opção não pode ser escolhida numa escolha feita em `nivel`
 * (nível exigido, outra escolha exigida, como o pacto, ou uma magia que a ficha precisa ter). `null` se pode.
 * `magias` são os ids das magias que a ficha tem (ou vai ter ao confirmar).
 */
const INVOCACOES_DE_MALDICAO = ['xge-maldicao-enlouquecedora', 'xge-maldicao-incansavel']

export function motivoDeBloqueio(o: OpcaoDeEscolha, nivel: number, escolhas: Record<string, string>, magias: string[] = [], subclasseId?: string | null): string | null {
  if ((o.nivelMinimo ?? 0) > nivel) return `Requer ${o.nivelMinimo}º nível.`
  const e = o.exigeEscolha
  if (e && (nivel < e.nivel || escolhas[e.id] !== e.valor)) return `Requer ${e.nome}.`
  if (o.exigeOpcao && !Object.values(escolhas).includes(o.exigeOpcao.id)) return `Requer ${o.exigeOpcao.nome}.`
  if (o.exigeUmaDasMagias && !o.exigeUmaDasMagias.ids.some((id) => magias.includes(id))) return `Requer ${o.exigeUmaDasMagias.nome}.`
  // GXT: pedem a magia Bruxaria ou uma característica de bruxo que amaldiçoe.
  if (INVOCACOES_DE_MALDICAO.includes(o.id) && !magias.includes('bruxaria') && subclasseId !== 'xge-bruxo-lamina-maldita' && !Object.values(escolhas).includes('Sinal de Mau Agouro')) {
    return 'Requer a magia Bruxaria ou a Lâmina Maldita.'
  }
  if (o.exigeMagia && !magias.includes(o.exigeMagia)) return `Requer o truque ${MAGIA_POR_ID[o.exigeMagia]?.nome ?? o.exigeMagia}.`
  return null
}

export { magiasTravadas } from './travas'

/**
 * Primeira opção ainda livre para uma escolha (sem repetir a mesma lista e
 * respeitando o nível exigido). Útil para preencher padrões e nos testes.
 */
export function primeiraOpcaoLivre(e: EscolhaDeClasse, escolhasAteAgora: Record<string, string>, magias: string[] = []): string | undefined {
  const prefixo = e.id.replace(/\d+$/, '')
  const usadas = new Set(
    Object.entries(escolhasAteAgora)
      .filter(([k]) => k !== e.id && k.replace(/\d+$/, '') === prefixo)
      .map(([, v]) => v),
  )
  return e.opcoes.find((o) => !usadas.has(o.id) && !motivoDeBloqueio(o, e.nivel, escolhasAteAgora, magias))?.id
}

function problemaNasEspecializacoes(antes: Personagem, depois: Personagem, novas: Especializavel[]): string | null {
  const ja = especializacoesDe(antes)
  if (new Set(novas).size !== novas.length || novas.some((e) => ja.has(e))) return 'Especialização repetida.'
  const pericias = periciasProficientes(depois)
  const ferramentas = calcularFicha(depois).proficiencias.ferramentas.includes('Ferramentas de ladrão')
  const sem = novas.some((e) => (e === 'ferramentasDeLadrao' ? !ferramentas : !pericias.has(e)))
  return sem ? 'Especialização exige proficiência.' : null
}

export function subirDeNivel(p: Personagem, escolhas: EscolhasDeNivel): Personagem {
  const req = requisitosDoProximoNivel(p)
  if (!req) throw new Error('Nível máximo atingido.')
  if (escolhas.pv < 1 || escolhas.pv > req.dadoDeVida) throw new Error('Resultado do dado de vida inválido.')
  if (req.escolherSubclasse && !escolhas.subclasseId) throw new Error('Escolha o arquétipo.')
  if (req.escolherSubclasse && !obterClasse(p.classeId).subclasses.some((s) => s.id === escolhas.subclasseId)) {
    throw new Error('Esse arquétipo não é da sua classe.')
  }
  if (req.incremento && escolhas.talento) {
    const erro = problemaNoTalento(p, escolhas.talento, req.novoNivel)
    if (erro) throw new Error(erro)
  } else if (req.incremento && (!escolhas.incremento || !incrementoValido(escolhas.incremento))) {
    throw new Error('Incremento de atributo inválido.')
  }
  if (req.especializacoes && (escolhas.especializacoes?.length ?? 0) !== req.especializacoes) {
    throw new Error(`Escolha ${req.especializacoes} especializações.`)
  }

  const magiasDaFicha = escolhas.magias ?? p.magias.map((m) => m.id)
  const reqComSubclasse = comTrocasDaFicha(
    p,
    requisitosDoNivel(p.classeId, req.novoNivel, req.escolherSubclasse ? (escolhas.subclasseId ?? null) : p.subclasseId, substituidasPorOpcionais(p)),
  )
  for (const e of reqComSubclasse.escolhas) {
    const valor = escolhas.escolhas?.[e.id]
    const opcao = e.opcoes.find((o) => o.id === valor)
    if (!opcao) throw new Error(`Escolha: ${e.rotulo}.`)
    const motivo = motivoDeBloqueio(opcao, req.novoNivel, { ...p.escolhasDeClasse, ...escolhas.escolhas }, magiasDaFicha, escolhas.subclasseId ?? p.subclasseId)
    if (motivo) throw new Error(`${e.rotulo}: ${opcao.nome}. ${motivo}`)
    const prefixo = e.id.replace(/\d+$/, '')
    const repetida = Object.entries({ ...p.escolhasDeClasse, ...escolhas.escolhas }).some(
      ([k, v]) => k !== e.id && k.replace(/\d+$/, '') === prefixo && v === valor,
    )
    if (repetida) throw new Error(`${e.rotulo}: essa opção já foi escolhida.`)
  }

  const novasEscolhas = { ...p.escolhasDeClasse, ...escolhas.escolhas }
  for (const [chave, { sai, entra }] of Object.entries(escolhas.trocas ?? {})) {
    if (!sai || !entra) continue
    const permitida = reqComSubclasse.trocas.find((t) => t.chave === chave)
    if (!permitida) throw new Error(`Neste nível não dá para trocar ${chave}.`)
    const { prefixo } = permitida
    if (!p.escolhasDeClasse[sai] || !permitida.vagas?.includes(sai)) throw new Error(`Troca de ${permitida.nome}: escolha qual sai.`)
    const opcao = permitida.opcoes.find((o) => o.id === entra)
    if (!opcao) throw new Error(`Troca de ${permitida.nome}: opção inválida.`)
    const motivo = motivoDeBloqueio(opcao, req.novoNivel, novasEscolhas, magiasDaFicha, escolhas.subclasseId ?? p.subclasseId)
    if (motivo) throw new Error(`Troca de ${permitida.nome}: ${opcao.nome}. ${motivo}`)
    const repetida = Object.entries(novasEscolhas).some(([k, v]) => k !== sai && k.replace(/\d+$/, '') === prefixo && v === entra)
    if (repetida) throw new Error(`Troca de ${permitida.nome}: essa opção já foi escolhida.`)
    novasEscolhas[sai] = entra
  }

  const antes = calcularFicha(p).pvMaximo
  const incrementos: Incremento[] = req.incremento
    ? [
        ...p.incrementos,
        escolhas.talento
          ? { nivel: req.novoNivel, aumentos: {}, talento: { id: escolhas.talento.id, escolhas: { ...escolhas.talento.escolhas } } }
          : { nivel: req.novoNivel, aumentos: escolhas.incremento! },
      ]
    : p.incrementos
  const novo: Personagem = {
    ...p,
    nivel: req.novoNivel,
    subclasseId: req.escolherSubclasse ? escolhas.subclasseId! : p.subclasseId,
    incrementos,
    especializacoes: [...p.especializacoes, ...(escolhas.especializacoes ?? [])],
    escolhasDeClasse: novasEscolhas,
    pvPorNivel: [...p.pvPorNivel.slice(0, p.nivel - 1), escolhas.pv],
    // Subir consome a liberação e leva o XP ao menos ao piso do novo nível.
    subidaLiberada: false,
    xp: Math.max(xpEfetivo(p), xpMinimoDoNivel(req.novoNivel)),
  }
  if (escolhas.especializacoes?.length) {
    const erro = problemaNasEspecializacoes(p, novo, escolhas.especializacoes)
    if (erro) throw new Error(erro)
  }
  if (escolhas.novasMagias) {
    const erro = problemaNasMagiasDoNivel(novo, p.magias, escolhas.novasMagias, escolhas.trocaDeTruque)
    if (erro) throw new Error(erro)
    const antigas = new Map(p.magias.map((m) => [m.id, m]))
    novo.magias = escolhas.novasMagias.map((m) => ({ ...(antigas.get(m.id) ?? { aprendidaNo: req.novoNivel }), id: m.id, preparada: m.preparada }))
  }
  const depois = calcularFicha(novo).pvMaximo
  // Os PV atuais sobem o mesmo tanto que o máximo.
  return comEstado(novo, { pvAtual: Math.max(0, p.estado.pvAtual + (depois - antes)) })
}

/**
 * Cria um personagem já num nível acima do 1º: monta o 1º nível e aplica cada
 * subida em sequência, com as mesmas regras de subirDeNivel. `niveis[0]` é o 2º nível.
 */
export function criarEmNivel(escolhas: EscolhasDeCriacao, niveis: EscolhasDeNivel[], agora = new Date()): Personagem {
  return niveis.reduce((p, n) => subirDeNivel(p, n), criarPersonagem(escolhas, agora))
}

/**
 * Escolhas de classe que já deviam ter sido feitas e estão vazias
 * (ex.: fichas criadas antes de uma escolha existir no Tomo).
 */
export function escolhasPendentes(p: Personagem): EscolhaDeClasse[] {
  const substituidas = substituidasPorOpcionais(p)
  return regrasComOpcionais(p)
    .flatMap((r) => r.escolhas ?? [])
    .filter((e) => e.nivel <= p.nivel && !p.escolhasDeClasse?.[e.id] && !substituidas.has(e.id))
}

/** O que as Lições dos Grandes Antigos ainda pedem (o talento e as escolhas dele): a subida de nível pergunta junto. */
export function escolhasDasLicoes(p: Personagem): EscolhaDeClasse[] {
  return regrasComOpcionais(p)
    .flatMap((r) => r.escolhas ?? [])
    .filter((e) => e.id === 'talentoDasLicoes' || e.id.startsWith('licoes.'))
}

/* ---------- Talentos (regra opcional, LdJ p. 167) ---------- */

/** Por que o personagem não pode pegar o talento agora (ou null se pode). Não olha as escolhas do talento. */
/** Motivo para a raça não poder pegar o talento (talentos raciais), ou null. */
export function faltaRacaDoTalento(t: Talento, racaId: string, subracaId: string | null): string | null {
  const racas = t.requisito?.racas
  if (!racas?.length || racas.includes(racaId) || (subracaId !== null && racas.includes(subracaId))) return null
  return `Requer ${t.requisito!.texto}.`
}

/** `nivel` é o nível em que o talento será pego (na subida, o novo nível); sem ele vale o nível atual. */
export function requisitoDoTalento(p: Personagem, t: Talento, nivel = p.nivel): string | null {
  const jaTem = talentosDe(p).filter((x) => x.talento.id === t.id)
  if (jaTem.length > 0 && !t.repetivel) return 'Você já tem este talento.'
  const r = t.requisito
  if (!r) return null
  const raca = faltaRacaDoTalento(t, p.racaId, p.subracaId)
  if (raca) return raca
  if (r.nivel && nivel < r.nivel) return `Requer ${r.texto.toLowerCase()}.`
  if (r.atributos && r.minimo) {
    const at = calcularAtributos(p)
    if (!r.atributos.some((a) => at[a].valor >= r.minimo!)) return `Requer ${r.texto}.`
  }
  if (r.conjurador && !calcularFicha(p).conjuracao) return `Requer ${r.texto.toLowerCase()}.`
  if (r.armadura && !calcularFicha(p).proficiencias.armaduras.includes(NOME_CATEGORIA_ARMADURA[r.armadura])) {
    return `Requer ${r.texto.toLowerCase()}.`
  }
  return null
}

/** O Resiliente de 2024 só vale num atributo sem proficiência na salvaguarda (LdJ de 2024, p. 207); o de 2014, em qualquer um. */
const PEDE_SALVAGUARDA_NOVA = new Set(['resiliente-24'])

/** Atributos que o talento não pode pegar porque a ficha, sem ele, já tem a salvaguarda. */
export function salvaguardasJaProficientes(p: Personagem): Atributo[] {
  const semEle = { ...p, incrementos: p.incrementos.filter((i) => !PEDE_SALVAGUARDA_NOVA.has(i.talento?.id ?? '')) }
  return Object.entries(calcularFicha(semEle).resistencias).flatMap(([a, r]) => (r.proficiente ? [a as Atributo] : []))
}

/**
 * O que falta ou está errado nas escolhas do talento (ou null se está completo).
 * `salvaguardas` são as que o personagem já tem; sem elas, saem da ficha `p`.
 */
export function problemaNasEscolhasDoTalento(te: TalentoEscolhido, p?: Personagem, salvaguardas?: readonly Atributo[]): string | null {
  const t = TALENTO_POR_ID[te.id]
  if (!t) return 'Escolha um talento.'
  if (PEDE_SALVAGUARDA_NOVA.has(t.id) && te.escolhas?.atributo) {
    const ja = salvaguardas ?? (p ? salvaguardasJaProficientes(p) : [])
    if (ja.includes(te.escolhas.atributo as Atributo)) return `${t.nome}: escolha um atributo em que você ainda não tem proficiência na salvaguarda.`
  }
  for (const e of t.escolhas ?? []) {
    const valor = te.escolhas?.[e.id]
    if (!valor || !e.opcoes(te.escolhas).some((o) => o.id === valor)) return `${t.nome}: escolha ${e.rotulo.toLowerCase()}.`
    const prefixo = e.id.replace(/\d+$/, '')
    const repetido = Object.entries(te.escolhas).some(([k, v]) => k !== e.id && k.replace(/\d+$/, '') === prefixo && v === valor)
    if (repetido) return `${t.nome}: ${e.rotulo.toLowerCase()} repetida.`
  }
  // Adepto Elemental pode repetir, mas com outro tipo de dano.
  if (t.repetivel && p) {
    const iguais = talentosDe(p).some((x) => x.talento.id === t.id && JSON.stringify(x.escolhas) === JSON.stringify(te.escolhas))
    if (iguais) return `${t.nome}: escolha uma opção diferente da que você já tem.`
  }
  return null
}

export function problemaNoTalento(p: Personagem, te: TalentoEscolhido, nivel = p.nivel): string | null {
  const t = TALENTO_POR_ID[te.id]
  if (!t) return 'Escolha um talento.'
  return requisitoDoTalento(p, t, nivel) ?? problemaNasEscolhasDoTalento(te, p)
}

/* ---------- Reservas de pontos (Cura pelas Mãos, pontos de feitiçaria) ---------- */

/** Recursos que são uma reserva de pontos gasta em quantidades, não de um em um. */
export const RESERVAS_DE_CURA = ['cura-pelas-maos', 'maos-consagradas24']
export const RESERVAS_DE_FEITICARIA = ['pontos-feiticaria', 'pontos-feiticaria24']
export const ehReserva = (id: string) => RESERVAS_DE_CURA.includes(id) || RESERVAS_DE_FEITICARIA.includes(id)

/** Quanto ainda há na reserva (null se a ficha não tem esse recurso). */
export function restanteDaReserva(p: Personagem, id: string): number | null {
  const r = calcularFicha(p).recursos.find((x) => x.id === id)
  return r && r.maximo !== null ? Math.max(0, r.maximo - r.gastos) : null
}

/** Gasta `quantidade` pontos da reserva (negativa devolve); nunca passa de 0 nem do máximo. */
export function gastarDaReserva(p: Personagem, id: string, quantidade: number): Personagem {
  const r = calcularFicha(p).recursos.find((x) => x.id === id)
  if (!r || r.maximo === null) return p
  const gastos = Math.min(r.maximo, Math.max(0, r.gastos + Math.trunc(quantidade)))
  return comEstado(p, { recursosGastos: { ...p.estado.recursosGastos, [id]: gastos } })
}

/** Cura pelas Mãos em você mesmo: gasta a reserva e soma os PV (até o máximo). Devolve null se não houver pontos. */
export function curarComReserva(p: Personagem, id: string, quantidade: number): Personagem | null {
  const q = Math.trunc(quantidade)
  if (q < 1 || q > (restanteDaReserva(p, id) ?? 0) || situacaoDaMorte(p) === 'morto') return null
  return curar(gastarDaReserva(p, id, q), q)
}

/** Custo em pontos de feitiçaria de criar um espaço (LdJ p. 80); só até o 5º nível. */
export const CUSTO_DO_ESPACO: Record<number, number> = { 1: 2, 2: 3, 3: 5, 4: 6, 5: 7 }

export const reservaDeFeiticaria = (p: Personagem): string | null =>
  calcularFicha(p).recursos.find((r) => RESERVAS_DE_FEITICARIA.includes(r.id))?.id ?? null

/** Converte pontos em um espaço de magia (devolve um espaço já gasto do nível). Null se não puder. */
export function criarEspacoComPontos(p: Personagem, nivel: number): Personagem | null {
  const id = reservaDeFeiticaria(p)
  const custo = CUSTO_DO_ESPACO[nivel]
  if (!id || custo === undefined || (restanteDaReserva(p, id) ?? 0) < custo) return null
  if ((p.estado.espacosGastos[nivel - 1] ?? 0) < 1) return null
  return gastarEspaco(gastarDaReserva(p, id, custo), nivel, -1)
}

/** Converte um espaço de magia livre em pontos de feitiçaria (tantos quanto o nível, sem passar do máximo). Null se não puder. */
export function converterEspacoEmPontos(p: Personagem, nivel: number): Personagem | null {
  const id = reservaDeFeiticaria(p)
  const c = calcularFicha(p).conjuracao
  if (!id || !c || ((c.espacos[nivel - 1] ?? 0) - (p.estado.espacosGastos[nivel - 1] ?? 0)) < 1) return null
  return gastarEspaco(gastarDaReserva(p, id, -nivel), nivel, 1)
}
