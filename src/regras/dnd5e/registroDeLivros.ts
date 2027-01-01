/**
 * Põe o conteúdo de um livro (baixado da nuvem) junto das regras do Livro do Jogador:
 * subclasses entram na lista da classe e magias na lista de magias, todas com a `fonte` do livro.
 * As telas escondem o que é de livro desligado (`filtrarPorLivros`).
 * Só entra dado simples (texto e números); regras que exigem cálculo próprio ficam como texto até terem código.
 */
import { normalizarMonstro } from './dados/monstros/busca'
import { definirMonstrosDoLivro } from './dados/monstros/dosLivros'
import { efeitoValido } from './motor/efeitoDeMagia'
import { invocacaoValida } from './motor/invocacaoDeMagia'
import { ANTECEDENTES, CLASSES, RACAS } from './dados'
import { ARMAS } from './dados/equipamento'
import { MAESTRIAS, propriedadeDeMaestria } from './maestrias'
import { RIQUEZA_INICIAL, type RiquezaInicial } from './loja'
import { ehCategoriaDeTalento } from './talentosPorCategoria'
import { NOME_ATRIBUTO } from './dados/atributos'
import { escolhasEmSerie } from './dados/escolhas'
import { FERRAMENTAS_DE_ARTESAO, INSTRUMENTOS, KITS_DE_JOGO } from './dados/ferramentas'
import { PERICIAS } from './dados/atributos'
import { IDIOMAS } from './dados/racas'
import { efeitosDasMecanicas, problemaNaMecanica, regrasDasMecanicas, type MecanicaDeLivro } from './mecanicas'
import { MAGIAS, MAGIA_POR_ID } from './dados/magias'
import { TALENTOS, TALENTO_POR_ID } from './dados/talentos'
import type { LivroId } from './livros'
import type {
  Antecedente,
  Atributo,
  CategoriaDeTalento,
  CategoriaArma,
  CategoriaArmadura,
  Classe,
  EfeitosDeTalento,
  EscolhaDeClasse,
  EscolhaDeTalento,
  HabilidadeDeClasse,
  Magia,
  MagiaDeEspecie,
  PoderDaEspecie,
  MagiaDoTalento,
  OpcaoDeEscolha,
  Raca,
  Recurso,
  RecursoDeEspecie,
  RegrasDeClasse,
  Subclasse,
  Subraca,
  Talento,
  TipoConjurador,
} from './tipos'
import { vantagensValidas } from './motor/vantagens'

/** Opção de escolha vinda do livro: pode trazer contas que valem quando é a escolhida. */
/** Regra opcional de classe: o texto e, se houver, as contas que valem quando a ficha a usa. */
export type HabilidadeOpcionalDeLivro = Omit<HabilidadeDeClasse, 'regras'> & {
  mecanicas?: MecanicaDeLivro[]
  magiasSempre?: Record<number, string[]>
  escolhas?: EscolhaDeClasse[]
}

export type OpcaoDeLivro = Omit<OpcaoDeEscolha, 'regras'> & { mecanicas?: MecanicaDeLivro[] }

export interface SubclasseDeLivro {
  /** Id da classe a que pertence (ex.: `barbaro`). */
  classe: string
  id: string
  nome: string
  pagina: number | null
  resumo: string
  ferramentas: string[]
  habilidades: HabilidadeDeClasse[]
  /** Magias sempre preparadas (ou sempre conhecidas) por nível de classe, por id. Não contam no limite. */
  magiasSempre?: Record<number, string[]>
  /** Magias que entram na lista da classe, por nível de magia (patrono do bruxo). */
  listaExpandida?: Record<number, string[]>
  /** Escolha da subclasse (ex.: afinidade da Alma Favorecida). */
  escolhas?: EscolhaDeClasse[]
  /** Magias sempre preparadas que dependem de uma escolha da subclasse. */
  magiasPorEscolha?: { escolha: string; porOpcao: Record<string, Record<number, string[]>> }
  /** Classes cuja lista de magias inteira também vale (Alma Favorecida: `clerigo`). */
  listasDeClasseExtras?: string[]
  /** Proficiências de armadura e de categoria de arma que a subclasse dá. */
  armaduras?: CategoriaArmadura[]
  armasCategorias?: CategoriaArma[]
  /** Regras que viram contas na ficha (recursos, CD, dano, resistências…). */
  mecanicas?: MecanicaDeLivro[]
  /** Subclasse conjuradora (Cavaleiro Místico, Trapaceiro Arcano): espaços como um terço de conjurador. */
  conjuracao?: { tipo: TipoConjurador; atributo: Atributo }
  /** Magias preparadas lidas da tabela da subclasse (índice 0 = 1º nível de classe). */
  preparadasPorNivel?: number[]
  /** Truques conhecidos por nível de classe. */
  truques?: number[]
  /** Magias conhecidas (de 1º círculo em diante) por nível de classe (2014: Cavaleiro Arcano, Trapaceiro Arcano). */
  magiasConhecidas?: number[]
  /** Escolas das magias de 1º círculo ou mais, fora as vagas livres (Cavaleiro e Trapaceiro Arcano). */
  escolasDeMagia?: string[]
  /** Truque que a subclasse obriga a conhecer (conta nos truques). */
  truqueFixo?: string
  /** Ao aprender uma opção nova numa série, a pessoa pode trocar uma que já tinha. */
  trocas?: Subclasse['trocas']
}

/** Escolha de talento de livro: lista pronta (`tipo`) ou opções escritas no livro. */
export interface EscolhaDeTalentoDeLivro {
  id: string
  rotulo: string
  /** pericia, idioma, ferramenta (qualquer), artesao (ferramenta de artesão), arma (qualquer), lista (lista de magias de conjurador) ou magia (com o filtro `magia`). */
  tipo?: 'pericia' | 'idioma' | 'ferramenta' | 'artesao' | 'arma' | 'lista' | 'magia'
  /** Filtro das magias: `classe` pode ser `escolha:ID` (a lista escolhida em outra escolha do talento); `ids` limita a estas magias. */
  magia?: { nivel: number; classe?: string; escolas?: string[]; ritual?: boolean; ids?: string[] }
  opcoes?: OpcaoDeEscolha[]
}

/** Magia dada pelo talento. `id` pode ser `escolha:ID`; `atributo` pode ser `aumento` (o atributo que o talento aumentou) ou `conjuracao` (o atributo escolhido para conjurar). */
export interface MagiaDeTalentoDeLivro {
  id: string
  uso: 'truque' | 'diaria' | 'ritual'
  atributo?: Atributo | 'aumento' | 'conjuracao' | 'lista'
  /** Para uso diário: quando volta (padrão: descanso longo). */
  recarga?: 'curto' | 'longo'
  /** Id do recurso do uso diário (padrão: gerado pelo talento). Fichas antigas guardam os usos por este id. */
  recursoId?: string
  /** Gasto o uso grátis, também se conjura com espaço de magia (talentos de 2024). */
  comEspaco?: boolean
}

/** Talento de livro: texto, pré-requisito e, se houver, +1 num atributo. O resto do efeito fica no resumo. */
export interface TalentoDeLivro {
  id: string
  nome: string
  pagina: number | null
  resumo: string
  /** Regras de 2024: origem, geral, estilo-de-luta ou epica. */
  categoria?: CategoriaDeTalento
  requisito?: { texto: string; nivel?: number; racas?: string[]; atributos?: Atributo[]; minimo?: number; conjurador?: boolean; armadura?: CategoriaArmadura }
  /** +1 num destes atributos (com um só, entra direto; com vários, a pessoa escolhe). */
  aumento?: Atributo[]
  /** Atributos que podem servir de atributo de conjuração das magias do talento (sem aumentar o atributo). Com vários, a pessoa escolhe. */
  conjuracao?: Atributo[]
  repetivel?: boolean
  vantagens?: unknown
  escolhas?: EscolhaDeTalentoDeLivro[]
  mecanicas?: MecanicaDeLivro[]
  magias?: MagiaDeTalentoDeLivro[]
}

/** Recurso de classe de livro: o máximo vem de uma tabela por nível, de um atributo ou do bônus de proficiência. */
export interface RecursoDeLivro {
  id: string
  nome: string
  recarga: 'curto' | 'longo'
  detalhe: string
  pagina: number | null
  /** Usos que voltam no descanso curto (ou `todos`), a partir do nível `curtoApartirDe`. */
  curtoRecupera?: number | 'todos'
  curtoApartirDe?: number
  /** Nível de classe em que aparece (padrão 1). */
  apartirDe?: number
  /** Máximo por nível de classe (índice 0 = 1º nível). */
  porNivel?: number[]
  /** Multiplica o modificador de `atributo` (Item Armazenador de Magia: 2 × Int). */
  vezes?: number
  /** Máximo = modificador deste atributo (com `minimo`, padrão 1). */
  atributo?: Atributo
  minimo?: number
  /** Máximo = bônus de proficiência. */
  proficiencia?: boolean
}

/** Valor mostrado na ficha por nível de classe (texto vazio esconde). */
export interface ExtraDeLivro {
  nome: string
  porNivel: string[]
}

/** Várias escolhas da mesma lista, uma por vaga (infusões do artífice). */
export interface SerieDeLivro {
  prefixo: string
  rotulo: string
  pagina: number | null
  niveis: number[]
  opcoes: OpcaoDeEscolha[]
}

/** Classe inteira vinda de livro, só com dados: as contas da ficha saem das tabelas. */
export interface ClasseDeLivro {
  id: string
  nome: string
  pagina: number | null
  dadoDeVida: number
  resistencias: Atributo[]
  armaduras: Classe['armaduras']
  armas: Classe['armas']
  ferramentas: string[]
  pericias: Classe['pericias']
  equipamentoFixo: Classe['equipamentoFixo']
  equipamentoEscolhas: Classe['equipamentoEscolhas']
  habilidades: HabilidadeDeClasse[]
  niveisIncremento: number[]
  nivelSubclasse: number
  nomeSubclasse: string
  /** Níveis em que a classe dá Especialização e em quantas perícias (Ladino 1º e 6º, Bardo 2º e 9º). */
  especializacao?: Classe['especializacao']
  conjuracao?: { tipo: TipoConjurador; atributo: Atributo }
  /** Magias preparadas = atributo + nível ÷ divisor (para baixo), mínimo `minimo` (padrão 1). */
  preparadas?: { atributo: Atributo; divisor: number; minimo?: number; apartirDe?: number }
  /** Magias preparadas lidas direto da tabela da classe (livros de 2024); vale no lugar de `preparadas`. */
  preparadasPorNivel?: number[]
  /** Truques conhecidos por nível (índice 0 = 1º nível). */
  truques?: number[]
  escolhas?: EscolhaDeClasse[]
  series?: SerieDeLivro[]
  trocas?: Classe['trocas']
  recursos?: RecursoDeLivro[]
  extras?: ExtraDeLivro[]
  /** Regras da classe que viram contas (Ataque Extra, recursos, CA…), como nas subclasses. */
  mecanicas?: MecanicaDeLivro[]
  /** Magias sempre preparadas da própria classe por nível (Marca do Predador, Destruição Divina…), por id. Não contam no limite. */
  magiasSempre?: Record<number, string[]>
}

/** Opções novas numa escolha que já existe (estilos de luta, invocações, manobras, metamágicas). */
export interface OpcoesExtrasDeLivro {
  classe: string
  /** Id da escolha, ou o prefixo de uma série (`invocacao` vale para `invocacao1`, `invocacao2`…). */
  escolha: string
  opcoes: OpcaoDeLivro[]
}

export interface DadosDoLivro {
  /** Blocos de estatísticas do Bestiário (formato de `Monstro`). */
  monstros?: unknown[]
  classes?: ClasseDeLivro[]
  subclasses?: SubclasseDeLivro[]
  magias?: Magia[]
  talentos?: TalentoDeLivro[]
  /** Espécies e antecedentes (livros de 2024): entram nas listas de raça e de antecedente com a fonte do livro. */
  especies?: Raca[]
  /** Sub-raças novas de uma espécie que já existe (2014: anão da montanha, elfo da floresta, drow…). */
  subespecies?: { especie: string; subespecie: Subraca }[]
  antecedentes?: Antecedente[]
  /** Maestria em arma (2024): id da arma → id da propriedade (afligir, agil, derrubar…). */
  maestrias?: Record<string, string>
  /** 2014: ouro inicial de cada classe para quem compra o equipamento (id da classe → dados). */
  riquezaInicial?: Record<string, RiquezaInicial>
  /** Classes que passam a ter uma magia que já existe (ex.: Tasha acrescenta o artífice). */
  listasExtras?: Record<string, string[]>
  opcoesExtras?: OpcoesExtrasDeLivro[]
  /** Regras opcionais de classe: aparecem na ficha como habilidade marcada como opcional. */
  habilidadesOpcionais?: { classe: string; habilidades: HabilidadeOpcionalDeLivro[] }[]
}

export interface RelatorioDoRegistro {
  classes: number
  subclasses: number
  magias: number
  talentos: number
  especies: number
  subespecies: number
  antecedentes: number
  maestrias: number
  monstros: number
  /** Itens recusados, com o motivo. */
  ignorados: string[]
}

const originais = new Map<string, string[]>()
const carregados = new Set<LivroId>()
/** Classes cuja riqueza inicial veio de cada livro. */
const riquezasDoLivro = new Map<LivroId, string[]>()
/** Armas cuja maestria veio de cada livro (para tirar ao descarregar). */
const maestriasDoLivro = new Map<LivroId, string[]>()
/** Listas de opções que receberam opções de algum livro (para tirar ao descarregar). */
const listasComExtras = new Set<OpcaoDeEscolha[]>()

export const livrosCarregados = (): LivroId[] => [...carregados]

/** Tira do site tudo o que veio deste livro. */
export function descarregarLivro(livro: LivroId): void {
  definirMonstrosDoLivro(livro, [])
  for (const arma of maestriasDoLivro.get(livro) ?? []) delete MAESTRIAS[arma]
  maestriasDoLivro.delete(livro)
  for (const classe of riquezasDoLivro.get(livro) ?? []) delete RIQUEZA_INICIAL[classe]
  riquezasDoLivro.delete(livro)
  for (let i = RACAS.length - 1; i >= 0; i--) if (RACAS[i]!.fonte === livro) RACAS.splice(i, 1)
  for (const r of RACAS) for (let i = r.subracas.length - 1; i >= 0; i--) if (r.subracas[i]!.fonte === livro) r.subracas.splice(i, 1)
  for (let i = ANTECEDENTES.length - 1; i >= 0; i--) if (ANTECEDENTES[i]!.fonte === livro) ANTECEDENTES.splice(i, 1)
  for (let i = CLASSES.length - 1; i >= 0; i--) if (CLASSES[i]!.fonte === livro) CLASSES.splice(i, 1)
  for (const c of CLASSES) {
    for (let i = c.subclasses.length - 1; i >= 0; i--) if (c.subclasses[i]!.fonte === livro) c.subclasses.splice(i, 1)
    for (let i = c.habilidades.length - 1; i >= 0; i--) if (c.habilidades[i]!.fonte === livro) c.habilidades.splice(i, 1)
  }
  for (const lista of listasComExtras) {
    for (let i = lista.length - 1; i >= 0; i--) if (lista[i]!.fonte === livro) lista.splice(i, 1)
  }
  for (let i = MAGIAS.length - 1; i >= 0; i--) {
    const m = MAGIAS[i]!
    if (m.fonte !== livro) continue
    MAGIAS.splice(i, 1)
    if (MAGIA_POR_ID[m.id] === m) delete MAGIA_POR_ID[m.id]
  }
  for (let i = TALENTOS.length - 1; i >= 0; i--) {
    const t = TALENTOS[i]!
    if (t.fonte !== livro) continue
    TALENTOS.splice(i, 1)
    if (TALENTO_POR_ID[t.id] === t) delete TALENTO_POR_ID[t.id]
  }
  for (const m of MAGIAS) {
    const chave = `${livro}:${m.id}`
    const antes = originais.get(chave)
    if (antes) {
      m.classes = antes
      originais.delete(chave)
    }
  }
  carregados.delete(livro)
}

const texto = (v: unknown) => typeof v === 'string' && v.length > 0
const especieValida = (e: Raca) =>
  texto(e?.id) &&
  texto(e.nome) &&
  Array.isArray(e.tracos) &&
  Array.isArray(e.subracas) &&
  Array.isArray(e.idiomas) &&
  !!e.aumentos &&
  typeof e.deslocamento === 'number'
/** Só entram usos de espécie bem formados; o resto é descartado sem derrubar a espécie. */
const recursosDeEspecieValidos = (lista: unknown): RecursoDeEspecie[] =>
  (Array.isArray(lista) ? lista : []).filter(
    (r): r is RecursoDeEspecie =>
      !!r &&
      texto(r.id) &&
      texto(r.nome) &&
      (r.maximo === 'proficiencia' || (typeof r.maximo === 'number' && r.maximo > 0)) &&
      (r.recarga === 'curto' || r.recarga === 'longo'),
  )
/** Poderes da espécie que se ligam e desligam: só os bem formados (id, nome, resumo e listas certas). */
const poderesDeEspecieValidos = (lista: unknown): PoderDaEspecie[] =>
  (Array.isArray(lista) ? lista : []).filter(
    (x): x is PoderDaEspecie =>
      !!x &&
      texto(x.id) &&
      x.id !== 'furia' &&
      texto(x.nome) &&
      typeof x.resumo === 'string' &&
      (x.grupo === undefined || typeof x.grupo === 'string') &&
      (x.apartirDe === undefined || typeof x.apartirDe === 'number') &&
      (x.deslocamento === undefined || typeof x.deslocamento === 'number') &&
      (x.resistenciasDano === undefined || (Array.isArray(x.resistenciasDano) && x.resistenciasDano.every((r: unknown) => typeof r === 'string'))) &&
      (x.movimentos === undefined || (Array.isArray(x.movimentos) && x.movimentos.every((m: { tipo?: string } | null) => !!m && ['escalada', 'natacao', 'voo'].includes(m.tipo ?? '')))) &&
      (x.danoExtra === undefined || (!!x.danoExtra && texto(x.danoExtra.nome) && typeof x.danoExtra.expressao === 'string' && typeof x.danoExtra.detalhe === 'string')),
  )
/** Só entram magias de espécie bem formadas e atributos de conjuração válidos. */
const magiasDeEspecieValidas = (lista: unknown): MagiaDeEspecie[] =>
  (Array.isArray(lista) ? lista : []).filter(
    (m): m is MagiaDeEspecie =>
      !!m && texto(m.id) && (m.uso === 'truque' || m.uso === 'diaria') && (m.atributo === 'conjuracao' || ehAtributo(m.atributo)),
  )
/** Arma natural e tamanhos à escolha da espécie, só se bem formados. */
const corpoDaEspecie = (x: { desarmado?: unknown; tamanhos?: unknown }) => {
  const d = x.desarmado as { dado?: unknown; tipo?: unknown } | undefined
  return {
    desarmado: d && typeof d.dado === 'string' && /^\d+d\d+$/.test(d.dado) && texto(d.tipo) ? { dado: d.dado, tipo: d.tipo as string } : undefined,
    tamanhos: Array.isArray(x.tamanhos) ? x.tamanhos.filter((t): t is 'Pequeno' | 'Médio' => t === 'Pequeno' || t === 'Médio') : undefined,
  }
}
const atributosDeConjuracaoValidos = (lista: unknown): Atributo[] => (Array.isArray(lista) ? lista.filter(ehAtributo) : [])
const antecedenteValido = (a: Antecedente) =>
  texto(a?.id) &&
  texto(a.nome) &&
  Array.isArray(a.pericias) &&
  Array.isArray(a.equipamento) &&
  texto(a.caracteristica?.nome) &&
  (a.atributos === undefined || (Array.isArray(a.atributos) && a.atributos.length === 3))

const subclasseValida = (s: SubclasseDeLivro) =>
  typeof s.id === 'string' && !!s.id && typeof s.nome === 'string' && !!s.nome && Array.isArray(s.habilidades) && s.habilidades.length > 0

/** Complementos de 2014: as subclasses deles valem em qualquer versão da classe (E5 ou E5.5). */
const COMPLEMENTOS_DE_SUBCLASSE: LivroId[] = ['xge', 'tce', 'vgm', 'ggr']

/** Classe de 2024 que tinha outro nome em 2014. */
const NOME_EM_2014: Record<string, string> = { guardiao: 'patrulheiro' }

/**
 * Põe na classe de 2024 (`ladino-24`) as subclasses de complementos ligadas à de 2014 (`ladino`). É a mesma subclasse
 * nas duas classes; sair o livro tira das duas (`descarregarLivro`). Roda a cada livro carregado, em qualquer ordem.
 */
export function espelharSubclassesDeComplementos(): void {
  for (const nova of CLASSES) {
    if (!nova.id.endsWith('-24')) continue
    const base = nova.id.slice(0, -3)
    const antiga = CLASSES.find((c) => c.id === (NOME_EM_2014[base] ?? base))
    if (!antiga) continue
    for (const s of antiga.subclasses) {
      if (s.fonte && COMPLEMENTOS_DE_SUBCLASSE.includes(s.fonte) && !nova.subclasses.some((x) => x.id === s.id)) nova.subclasses.push(comMagiasDe2024(s))
    }
  }
}

/** Na ficha de 2024, as magias da subclasse vêm na versão 2024 quando ela existe (`luz` → `luz-24`). */
function comMagiasDe2024<T extends Classe['subclasses'][number]>(s: T): T {
  const nova = (tabela: Record<number, string[]>) =>
    Object.fromEntries(
      Object.entries(tabela).map(([n, ids]) => [
        n,
        ids.map((id) => {
          const de2024 = id === 'infringir-ferimentos' ? 'infligir-ferimentos-24' : `${id}-24`
          return MAGIAS.some((m) => m.id === de2024) ? de2024 : id
        }),
      ]),
    )
  return {
    ...s,
    ...(s.magiasSempre ? { magiasSempre: nova(s.magiasSempre) } : {}),
    ...(s.magiasPorEscolha
      ? {
          magiasPorEscolha: {
            ...s.magiasPorEscolha,
            porOpcao: Object.fromEntries(Object.entries(s.magiasPorEscolha.porOpcao).map(([o, t]) => [o, nova(t)])),
          },
        }
      : {}),
  }
}

/** Registra (ou troca) o conteúdo do livro. Item inválido é recusado e listado no relatório; o resto entra. */
export function registrarLivro(livro: LivroId, dados: DadosDoLivro): RelatorioDoRegistro {
  descarregarLivro(livro)
  const relatorio: RelatorioDoRegistro = { classes: 0, subclasses: 0, magias: 0, talentos: 0, especies: 0, subespecies: 0, antecedentes: 0, maestrias: 0, monstros: 0, ignorados: [] }

  const monstros = (dados.monstros ?? []).flatMap((x) => {
    const id = (x as { id?: unknown } | null)?.id
    const m = typeof id === 'string' && id ? normalizarMonstro(x, 'srd') : null
    if (!m) relatorio.ignorados.push(`${typeof id === 'string' ? id : '?'}: monstro com dados incompletos`)
    return m ? [m] : []
  })
  definirMonstrosDoLivro(livro, monstros)
  relatorio.monstros = monstros.length

  // As magias entram primeiro: classes e subclasses conferem os ids delas.
  for (const m of dados.magias ?? []) {
    if (MAGIAS.some((x) => x.id === m.id)) {
      relatorio.ignorados.push(`${m.id}: id de magia já existe`)
      continue
    }
    const nova = { ...m, fonte: livro }
    // Números da magia com defeito não entram: a magia fica só com o texto.
    if (nova.efeito !== undefined && !efeitoValido(nova.efeito)) {
      relatorio.ignorados.push(`${m.id}: efeito da magia inválido`)
      delete nova.efeito
    }
    if (nova.invocacao !== undefined && !invocacaoValida(nova.invocacao)) {
      relatorio.ignorados.push(`${m.id}: invocação da magia inválida`)
      delete nova.invocacao
    }
    MAGIAS.push(nova)
    // A ficha procura magias pelo id: sem isto, magia de livro escolhida sumiria da lista do personagem.
    MAGIA_POR_ID[nova.id] = nova
    relatorio.magias++
  }

  for (const c of dados.classes ?? []) {
    if (!classeValida(c)) {
      relatorio.ignorados.push(`${c?.id ?? '?'}: classe com dados incompletos`)
      continue
    }
    if (CLASSES.some((x) => x.id === c.id)) {
      relatorio.ignorados.push(`${c.id}: id de classe já existe`)
      continue
    }
    CLASSES.push(montarClasse(c, livro, relatorio))
    relatorio.classes++
  }

  for (const [classe, r] of Object.entries(dados.riquezaInicial ?? {})) {
    if (!CLASSES.some((c) => c.id === classe) || ![r?.dados, r?.faces, r?.vezes].every((n) => Number.isInteger(n) && n > 0)) {
      relatorio.ignorados.push(`${classe}: riqueza inicial inválida`)
      continue
    }
    RIQUEZA_INICIAL[classe] = { dados: r.dados, faces: r.faces, vezes: r.vezes }
    riquezasDoLivro.set(livro, [...(riquezasDoLivro.get(livro) ?? []), classe])
  }

  for (const [arma, propriedade] of Object.entries(dados.maestrias ?? {})) {
    if (!ARMAS.some((a) => a.id === arma)) {
      relatorio.ignorados.push(`${arma}: arma desconhecida na maestria`)
      continue
    }
    if (!propriedadeDeMaestria(propriedade)) {
      relatorio.ignorados.push(`${arma}: propriedade de maestria desconhecida (${propriedade})`)
      continue
    }
    MAESTRIAS[arma] = propriedade
    maestriasDoLivro.set(livro, [...(maestriasDoLivro.get(livro) ?? []), arma])
    relatorio.maestrias++
  }

  for (const e of dados.especies ?? []) {
    if (!especieValida(e)) {
      relatorio.ignorados.push(`${e?.id ?? '?'}: espécie com dados incompletos`)
      continue
    }
    if (RACAS.some((x) => x.id === e.id)) {
      relatorio.ignorados.push(`${e.id}: id de espécie já existe`)
      continue
    }
    RACAS.push({
      ...e,
      ...corpoDaEspecie(e),
      fonte: livro,
      recursos: recursosDeEspecieValidos(e.recursos),
      poderes: poderesDeEspecieValidos(e.poderes),
      magias: magiasDeEspecieValidas(e.magias),
      conjuracao: atributosDeConjuracaoValidos(e.conjuracao),
      subracas: e.subracas.map((s) => ({
        ...s,
        ...corpoDaEspecie(s),
        fonte: livro,
        recursos: recursosDeEspecieValidos(s.recursos),
        poderes: poderesDeEspecieValidos(s.poderes),
        magias: magiasDeEspecieValidas(s.magias),
        conjuracao: atributosDeConjuracaoValidos(s.conjuracao),
      })),
    })
    relatorio.especies++
  }

  for (const x of dados.subespecies ?? []) {
    const especie = RACAS.find((r) => r.id === x?.especie)
    const sub = x?.subespecie
    if (!especie || !sub || !texto(sub.id) || !texto(sub.nome) || !Array.isArray(sub.tracos)) {
      relatorio.ignorados.push(`${sub?.id ?? '?'}: sub-raça sem espécie ou com dados incompletos`)
      continue
    }
    if (especie.subracas.some((s) => s.id === sub.id)) {
      relatorio.ignorados.push(`${sub.id}: id de sub-raça já existe`)
      continue
    }
    especie.subracas.push({ ...sub, ...corpoDaEspecie(sub), fonte: livro, recursos: recursosDeEspecieValidos(sub.recursos), poderes: poderesDeEspecieValidos(sub.poderes), magias: magiasDeEspecieValidas(sub.magias), conjuracao: atributosDeConjuracaoValidos(sub.conjuracao) })
    relatorio.subespecies++
  }

  for (const a of dados.antecedentes ?? []) {
    if (!antecedenteValido(a)) {
      relatorio.ignorados.push(`${a?.id ?? '?'}: antecedente com dados incompletos`)
      continue
    }
    if (ANTECEDENTES.some((x) => x.id === a.id)) {
      relatorio.ignorados.push(`${a.id}: id de antecedente já existe`)
      continue
    }
    ANTECEDENTES.push({ ...a, fonte: livro })
    relatorio.antecedentes++
  }

  for (const s of dados.subclasses ?? []) {
    const classe = CLASSES.find((c) => c.id === s.classe)
    if (!classe) {
      relatorio.ignorados.push(`${s.id}: classe desconhecida (${s.classe})`)
      continue
    }
    if (!subclasseValida(s)) {
      relatorio.ignorados.push(`${s.id}: dados incompletos`)
      continue
    }
    if (classe.subclasses.some((x) => x.id === s.id)) {
      relatorio.ignorados.push(`${s.id}: id já existe`)
      continue
    }
    const { classe: _classe, magiasSempre, listaExpandida, magiasPorEscolha, listasDeClasseExtras, mecanicas, preparadasPorNivel, truques, magiasConhecidas, escolasDeMagia, truqueFixo, ...resto } = s
    const regras = regrasDasMecanicas(mecanicasValidas(mecanicas, s.id, relatorio), s.escolhas ?? [])
    const existe = (id: string) => MAGIAS.some((x) => x.id === id)
    const limpar = (tabela: Record<number, string[]> | undefined) => {
      if (!tabela) return undefined
      const saida: Record<number, string[]> = {}
      for (const [n, ids] of Object.entries(tabela)) {
        if (!Array.isArray(ids)) continue
        const bons = ids.filter((id) => (existe(id) ? true : (relatorio.ignorados.push(`${s.id}: magia ${id} não existe`), false)))
        if (bons.length) saida[Number(n)] = bons
      }
      return Object.keys(saida).length ? saida : undefined
    }
    const sempre = limpar(magiasSempre)
    const expandida = limpar(listaExpandida)
    const porEscolha =
      magiasPorEscolha && resto.escolhas?.some((e) => e.id === magiasPorEscolha.escolha)
        ? {
            escolha: magiasPorEscolha.escolha,
            porOpcao: Object.fromEntries(Object.entries(magiasPorEscolha.porOpcao ?? {}).map(([op, t]) => [op, limpar(t) ?? {}])),
          }
        : undefined
    const classesExtras = (listasDeClasseExtras ?? []).filter((id) =>
      CLASSES.some((c) => c.id === id) ? true : (relatorio.ignorados.push(`${s.id}: classe ${id} não existe`), false),
    )
    classe.subclasses.push({
      ...resto,
      ...regras,
      ...(regras.armaduras || resto.armaduras ? { armaduras: [...new Set([...(resto.armaduras ?? []), ...(regras.armaduras ?? [])])] } : {}),
      ...(regras.armasCategorias || resto.armasCategorias
        ? { armasCategorias: [...new Set([...(resto.armasCategorias ?? []), ...(regras.armasCategorias ?? [])])] }
        : {}),
      ...(resto.escolhas ? { escolhas: converterEscolhas(resto.escolhas, s.id, relatorio) } : {}),
      ...(sempre ? { magiasSempre: sempre } : {}),
      ...(expandida ? { listaExpandida: expandida } : {}),
      ...(porEscolha ? { magiasPorEscolha: porEscolha } : {}),
      ...(classesExtras.length ? { listasDeClasseExtras: classesExtras } : {}),
      ...(resto.conjuracao && (preparadasPorNivel?.length || truques?.length || magiasConhecidas?.length)
        ? {
            magias: {
              ...(preparadasPorNivel?.length
                ? { preparadas: ({ nivel }: { nivel: number }) => preparadasPorNivel[Math.min(Math.max(nivel, 1), 20) - 1] ?? 0 }
                : {}),
              ...(truques?.length ? { truques } : {}),
              ...(magiasConhecidas?.length ? { conhecidas: magiasConhecidas } : {}),
              ...(escolasDeMagia?.length ? { escolas: escolasDeMagia } : {}),
              ...(truqueFixo && existe(truqueFixo) ? { truqueFixo } : {}),
            },
          }
        : {}),
      habilidades: resto.habilidades.map((h) => ({ ...h, fonte: livro })),
      fonte: livro,
    } satisfies Subclasse)
    relatorio.subclasses++
  }

  for (const t of dados.talentos ?? []) {
    const motivo = problemaNoTalento(t)
    if (motivo) {
      relatorio.ignorados.push(`${t?.id ?? '?'}: ${motivo}`)
      continue
    }
    if (TALENTO_POR_ID[t.id]) {
      relatorio.ignorados.push(`${t.id}: id de talento já existe`)
      continue
    }
    const novo = montarTalento(t, livro, relatorio)
    TALENTOS.push(novo)
    TALENTO_POR_ID[novo.id] = novo
    relatorio.talentos++
  }

  for (const extra of dados.opcoesExtras ?? []) {
    const classe = CLASSES.find((c) => c.id === extra?.classe)
    if (!classe || typeof extra.escolha !== 'string' || !Array.isArray(extra.opcoes)) {
      relatorio.ignorados.push(`${extra?.escolha ?? '?'}: opções extras sem classe ou escolha`)
      continue
    }
    const alvo = (e: EscolhaDeClasse) => e.id === extra.escolha || e.id.replace(/\d+$/, '') === extra.escolha
    // Escolhas em série dividem a mesma lista: cada lista recebe as opções uma vez só.
    const listas = new Set([...(classe.escolhas ?? []), ...classe.subclasses.flatMap((s) => s.escolhas ?? [])].filter(alvo).map((e) => e.opcoes))
    if (!listas.size) {
      relatorio.ignorados.push(`${extra.escolha}: escolha não existe em ${classe.id}`)
      continue
    }
    for (const lista of listas) {
      for (const o of extra.opcoes) {
        if (!o || typeof o.id !== 'string' || typeof o.nome !== 'string' || lista.some((x) => x.id === o.id)) continue
        lista.push({ ...converterOpcao(o, extra.escolha, relatorio), fonte: livro })
      }
      listasComExtras.add(lista)
    }
  }

  for (const grupo of dados.habilidadesOpcionais ?? []) {
    const classe = CLASSES.find((c) => c.id === grupo?.classe)
    if (!classe || !Array.isArray(grupo.habilidades)) {
      relatorio.ignorados.push(`${grupo?.classe ?? '?'}: regras opcionais de classe desconhecida`)
      continue
    }
    for (const h of grupo.habilidades) {
      if (!h || typeof h.id !== 'string' || typeof h.nome !== 'string' || typeof h.nivel !== 'number') continue
      if (classe.habilidades.some((x) => x.id === h.id)) continue
      const { mecanicas, magiasSempre, escolhas, regras: _regras, substitui, tira, ...texto } = h as HabilidadeOpcionalDeLivro & { regras?: unknown }
      const regras: RegrasDeClasse = { ...regrasDasMecanicas(mecanicasValidas(mecanicas, h.id, relatorio)) }
      if (Array.isArray(escolhas) && escolhas.length) regras.escolhas = converterEscolhas(escolhas, h.id, relatorio)
      const sempre: Record<number, string[]> = {}
      for (const [n, ids] of Object.entries(magiasSempre ?? {})) {
        const bons = (Array.isArray(ids) ? ids : []).filter((id) =>
          MAGIAS.some((x) => x.id === id) ? true : (relatorio.ignorados.push(`${h.id}: magia ${id} não existe`), false),
        )
        if (bons.length) sempre[Number(n)] = bons
      }
      if (Object.keys(sempre).length) regras.magiasSempre = sempre
      const textos = (x: unknown) => (Array.isArray(x) ? x.filter((y): y is string => typeof y === 'string') : undefined)
      classe.habilidades.push({
        ...texto,
        fonte: livro,
        opcional: true,
        ...(Object.keys(regras).length ? { regras } : {}),
        ...(textos(substitui)?.length ? { substitui: textos(substitui) } : {}),
        ...(textos(tira)?.length ? { tira: textos(tira) } : {}),
      })
    }
    classe.habilidades.sort((a, b) => a.nivel - b.nivel)
  }

  for (const [magiaId, classes] of Object.entries(dados.listasExtras ?? {})) {
    const m = MAGIAS.find((x) => x.id === magiaId)
    if (!m) {
      relatorio.ignorados.push(`${magiaId}: magia desconhecida na lista extra`)
      continue
    }
    originais.set(`${livro}:${m.id}`, m.classes)
    m.classes = [...new Set([...m.classes, ...classes])]
  }

  espelharSubclassesDeComplementos()
  carregados.add(livro)
  return relatorio
}

const classeValida = (c: ClasseDeLivro) =>
  !!c &&
  typeof c.id === 'string' &&
  !!c.id &&
  typeof c.nome === 'string' &&
  !!c.nome &&
  typeof c.dadoDeVida === 'number' &&
  Array.isArray(c.habilidades) &&
  Array.isArray(c.resistencias) &&
  typeof c.nivelSubclasse === 'number' &&
  Array.isArray(c.niveisIncremento)

/** Monta a classe com as contas tiradas das tabelas do livro. */
function montarClasse(c: ClasseDeLivro, livro: LivroId, relatorio: RelatorioDoRegistro): Classe {
  const { preparadas, preparadasPorNivel, truques, series, recursos, extras, escolhas, mecanicas, magiasSempre: sempreBruto, ...resto } = c
  const sempre: Record<number, string[]> = {}
  for (const [n, ids] of Object.entries(sempreBruto ?? {})) {
    if (!Array.isArray(ids)) continue
    const bons = ids.filter((id) => (MAGIAS.some((x) => x.id === id) ? true : (relatorio.ignorados.push(`${c.id}: magia ${id} não existe`), false)))
    if (bons.length) sempre[Number(n)] = bons
  }
  const regras = regrasDasMecanicas(mecanicasValidas(mecanicas, c.id, relatorio), c.escolhas ?? [])
  const todas = [...(escolhas ?? []), ...(series ?? []).flatMap((s) => escolhasEmSerie(s.prefixo, s.rotulo, s.pagina ?? 0, s.niveis, s.opcoes))]
  const porNivel = <T>(tabela: T[] | undefined, nivel: number): T | undefined => tabela?.[Math.min(Math.max(nivel, 1), 20) - 1]
  return {
    ...resto,
    ...regras,
    ...(Object.keys(sempre).length ? { magiasSempre: sempre } : {}),
    armaduras: resto.armaduras ?? [],
    armas: resto.armas ?? { categorias: [], especificas: [] },
    ferramentas: resto.ferramentas ?? [],
    pericias: resto.pericias ?? { quantidade: 0, opcoes: [] },
    equipamentoFixo: resto.equipamentoFixo ?? [],
    equipamentoEscolhas: resto.equipamentoEscolhas ?? [],
    habilidades: c.habilidades.map((h) => ({ ...h, fonte: livro })),
    subclasses: [],
    fonte: livro,
    // As opções podem ter mecânicas (Protetor do clérigo, Taumaturgo): sem converter, ficavam só no texto.
    ...(todas.length ? { escolhas: converterEscolhas(todas, c.id, relatorio) } : {}),
    ...(preparadas || preparadasPorNivel || truques
      ? {
          magias: {
            ...(preparadasPorNivel?.length
              ? { preparadas: ({ nivel }: { nivel: number }) => porNivel(preparadasPorNivel, nivel) ?? 0 }
              : preparadas
              ? {
                  preparadas: ({ nivel, mod }) =>
                    nivel >= (preparadas.apartirDe ?? 1)
                      ? Math.max(preparadas.minimo ?? 1, mod[preparadas.atributo] + Math.floor(nivel / preparadas.divisor))
                      : 0,
                }
              : {}),
            ...(truques ? { truques } : {}),
          },
        }
      : {}),
    ...(recursos?.length
      ? {
          recursos: ({ nivel, mod, proficiencia }) =>
            recursos
              .filter((r) => nivel >= (r.apartirDe ?? 1))
              .map(
                (r): Recurso => ({
                  id: r.id,
                  nome: r.nome,
                  recarga: r.recarga,
                  detalhe: r.detalhe,
                  pagina: r.pagina,
                  ...(r.curtoRecupera !== undefined ? { curtoRecupera: r.curtoRecupera, ...(r.curtoApartirDe ? { curtoApartirDe: r.curtoApartirDe } : {}) } : {}),
                  maximo: r.porNivel
                    ? (porNivel(r.porNivel, nivel) ?? 0)
                    : r.atributo
                      ? Math.max(r.minimo ?? 1, (r.vezes ?? 1) * mod[r.atributo])
                      : r.proficiencia
                        ? proficiencia
                        : null,
                }),
              ),
        }
      : {}),
    ...(extras?.length
      ? {
          extras: ({ nivel }) =>
            extras.map((e) => ({ nome: e.nome, valor: porNivel(e.porNivel, nivel) ?? '' })).filter((e) => e.valor),
        }
      : {}),
  }
}

const ATRIBUTOS = Object.keys(NOME_ATRIBUTO) as Atributo[]
const ehAtributo = (a: unknown): a is Atributo => ATRIBUTOS.includes(a as Atributo)

function problemaNoTalento(t: TalentoDeLivro): string | null {
  if (!t || typeof t.id !== 'string' || !t.id || typeof t.nome !== 'string' || !t.nome || typeof t.resumo !== 'string') return 'dados incompletos'
  if (t.categoria !== undefined && !ehCategoriaDeTalento(t.categoria)) return 'categoria desconhecida'
  if (t.aumento !== undefined && (!Array.isArray(t.aumento) || !t.aumento.length || !t.aumento.every(ehAtributo))) return 'atributo desconhecido'
  const r = t.requisito
  if (r !== undefined) {
    if (typeof r?.texto !== 'string' || !r.texto) return 'pré-requisito sem texto'
    if (r.racas !== undefined && (!Array.isArray(r.racas) || !r.racas.every((x) => typeof x === 'string'))) return 'raças inválidas'
    if (r.atributos !== undefined && (!Array.isArray(r.atributos) || !r.atributos.every(ehAtributo))) return 'atributo desconhecido'
  }
  return null
}

/** Só as mecânicas bem formadas entram; as outras vão para o relatório. */
function mecanicasValidas(lista: unknown, dono: string, relatorio: RelatorioDoRegistro): MecanicaDeLivro[] {
  if (lista === undefined) return []
  if (!Array.isArray(lista)) {
    relatorio.ignorados.push(`${dono}: mecânicas inválidas`)
    return []
  }
  return lista.filter((m: MecanicaDeLivro) => {
    const motivo = problemaNaMecanica(m)
    if (motivo) relatorio.ignorados.push(`${dono}: ${motivo}`)
    return !motivo
  })
}

function converterOpcao(o: OpcaoDeLivro & { regras?: unknown }, dono: string, relatorio: RelatorioDoRegistro): OpcaoDeEscolha {
  const { mecanicas, regras: _regras, ...resto } = o
  const validas = mecanicasValidas(mecanicas, `${dono}/${o.id}`, relatorio)
  return validas.length ? { ...resto, regras: regrasDasMecanicas(validas) } : resto
}

function converterEscolhas(escolhas: EscolhaDeClasse[], dono: string, relatorio: RelatorioDoRegistro): EscolhaDeClasse[] {
  return escolhas.map((e) => ({ ...e, opcoes: (e.opcoes ?? []).map((o) => converterOpcao(o, `${dono}/${e.id}`, relatorio)) }))
}

const opcaoSimples = (nome: string): OpcaoDeEscolha => ({ id: nome, nome, resumo: '' })
/** Listas de magias de conjurador que talentos de 2014 deixam escolher, com o atributo de conjuração de cada uma. */
const LISTAS_DE_CONJURADOR: [string, string, Atributo][] = [
  ['bardo', 'Bardo', 'car'],
  ['bruxo', 'Bruxo', 'car'],
  ['clerigo', 'Clérigo', 'sab'],
  ['druida', 'Druida', 'sab'],
  ['feiticeiro', 'Feiticeiro', 'car'],
  ['mago', 'Mago', 'int'],
]
const OUTRAS_FERRAMENTAS = ['Ferramentas de ladrão', 'Ferramentas de navegador', 'Kit de disfarce', 'Kit de falsificação', 'Kit de herbalismo', 'Kit de venenos']

function opcoesDaEscolhaDeTalento(e: EscolhaDeTalentoDeLivro): EscolhaDeTalento['opcoes'] {
  switch (e.tipo) {
    case 'pericia':
      return () => PERICIAS.map((x) => ({ id: x.id, nome: x.nome, resumo: '' }))
    case 'idioma':
      return () => [...IDIOMAS.padrao, ...IDIOMAS.exoticos].map(opcaoSimples)
    case 'artesao':
      return () => FERRAMENTAS_DE_ARTESAO.map((x) => opcaoSimples(x.nome))
    case 'arma':
      return () => ARMAS.map((a) => ({ id: a.id, nome: a.nome, resumo: '' }))
    case 'lista':
      return () => LISTAS_DE_CONJURADOR.map(([id, nome, atributo]) => ({ id, nome, resumo: `Conjura com ${NOME_ATRIBUTO[atributo]}.` }))
    case 'ferramenta':
      return () => [...FERRAMENTAS_DE_ARTESAO, ...INSTRUMENTOS, ...KITS_DE_JOGO].map((x) => x.nome).concat(OUTRAS_FERRAMENTAS).map(opcaoSimples)
    case 'magia': {
      const f = e.magia ?? { nivel: 0 }
      return (escolhas) => {
        const classe = f.classe?.startsWith('escolha:') ? escolhas[f.classe.slice(8)] : f.classe
        // Filtro que depende de uma escolha ainda não feita (a lista): mostra as magias de todas as listas.
        return MAGIAS.filter(
          (m) =>
            m.nivel === f.nivel &&
            (!classe || m.classes.includes(classe)) &&
            (!f.escolas?.length || f.escolas.includes(m.escola)) &&
            (f.ritual === undefined || m.ritual === f.ritual) &&
            (!f.ids?.length || f.ids.includes(m.id)),
        ).map((m) => ({ id: m.id, nome: m.nome, resumo: m.resumo, ...(m.fonte ? { fonte: m.fonte } : {}) }))
      }
    }
    default: {
      const opcoes = e.opcoes ?? []
      return () => opcoes
    }
  }
}

function nomeDaOpcao(e: EscolhaDeTalento, valor: string, escolhas: Record<string, string>): string {
  return e.opcoes(escolhas).find((o) => o.id === valor)?.nome ?? MAGIA_POR_ID[valor]?.nome ?? valor
}

function montarTalento(t: TalentoDeLivro, livro: LivroId, relatorio: RelatorioDoRegistro): Talento {
  const aumento = t.aumento ?? []
  const base: Talento = {
    id: t.id,
    nome: t.nome,
    pagina: t.pagina,
    resumo: t.resumo,
    fonte: livro,
    ...(t.categoria ? { categoria: t.categoria } : {}),
    ...(t.requisito
      ? {
          requisito: {
            texto: t.requisito.texto,
            ...(typeof t.requisito.nivel === 'number' ? { nivel: t.requisito.nivel } : {}),
            ...(t.requisito.racas?.length ? { racas: [...t.requisito.racas] } : {}),
            ...(t.requisito.atributos?.length && typeof t.requisito.minimo === 'number'
              ? { atributos: [...t.requisito.atributos], minimo: t.requisito.minimo }
              : {}),
            ...(t.requisito.conjurador ? { conjurador: true } : {}),
            ...(t.requisito.armadura && ['leve', 'media', 'pesada', 'escudo'].includes(t.requisito.armadura) ? { armadura: t.requisito.armadura } : {}),
          },
        }
      : {}),
    ...(t.repetivel ? { repetivel: true } : {}),
    ...(vantagensValidas(t.vantagens) ? { vantagens: vantagensValidas(t.vantagens) } : {}),
  }
  const escolhas: EscolhaDeTalento[] = []
  if (aumento.length > 1) {
    escolhas.push({ id: 'atributo', rotulo: 'Atributo (+1)', opcoes: () => aumento.map((a) => ({ id: a, nome: NOME_ATRIBUTO[a], resumo: '' })) })
  }
  const conjuracao = (t.conjuracao ?? []).filter(ehAtributo)
  if (conjuracao.length > 1) {
    escolhas.push({ id: 'conjuracao', rotulo: 'Atributo de conjuração', opcoes: () => conjuracao.map((a) => ({ id: a, nome: NOME_ATRIBUTO[a], resumo: '' })) })
  }
  const proprias: EscolhaDeTalento[] = (t.escolhas ?? [])
    .filter((e) => e && typeof e.id === 'string' && typeof e.rotulo === 'string' && e.id !== 'atributo' && e.id !== 'conjuracao')
    .map((e) => ({ id: e.id, rotulo: e.rotulo, opcoes: opcoesDaEscolhaDeTalento(e), ...(e.tipo === 'idioma' ? { idioma: true } : {}) }))
  escolhas.push(...proprias)
  const mecanicas = mecanicasValidas(t.mecanicas, t.id, relatorio)
  const magias = (t.magias ?? []).filter((m) => m && typeof m.id === 'string' && ['truque', 'diaria', 'ritual'].includes(m.uso))
  const atributoDe = (m: MagiaDeTalentoDeLivro, e: Record<string, string>): Atributo | null => {
    if (m.atributo === 'aumento') return aumento.length === 1 ? aumento[0]! : ehAtributo(e.atributo) ? e.atributo : null
    if (m.atributo === 'lista') return LISTAS_DE_CONJURADOR.find(([id]) => id === e.lista)?.[2] ?? null
    if (m.atributo === 'conjuracao') return conjuracao.length === 1 ? conjuracao[0]! : ehAtributo(e.conjuracao) && conjuracao.includes(e.conjuracao) ? e.conjuracao : null
    return ehAtributo(m.atributo) ? m.atributo : null
  }
  const idDaMagia = (m: MagiaDeTalentoDeLivro, e: Record<string, string>) => (m.id.startsWith('escolha:') ? e[m.id.slice(8)] : m.id)
  const recursoId = (i: number) => magias[i]?.recursoId ?? `talento-${t.id}-${i}`

  const efeitos = (e: Record<string, string>, ctx?: Parameters<NonNullable<Talento['efeitos']>>[1]): EfeitosDeTalento => {
    const saida: EfeitosDeTalento = efeitosDasMecanicas(mecanicas, e, ctx)
    if (aumento.length === 1) saida.aumentos = { [aumento[0]!]: 1 }
    else if (aumento.length > 1 && e.atributo && aumento.includes(e.atributo as Atributo)) saida.aumentos = { [e.atributo]: 1 }
    const recursos: Recurso[] = magias.flatMap((m, i) => {
      const id = idDaMagia(m, e)
      if (m.uso !== 'diaria' || !id) return []
      return [{ id: recursoId(i), nome: MAGIA_POR_ID[id]?.nome ?? id, maximo: 1, recarga: m.recarga ?? 'longo', detalhe: t.nome, pagina: t.pagina }]
    })
    if (recursos.length) saida.recursos = [...(saida.recursos ?? []), ...recursos]
    const detalhes = proprias.filter((x) => e[x.id]).map((x) => `${x.rotulo}: ${nomeDaOpcao(x, e[x.id]!, e)}`)
    if (conjuracao.length > 1 && ehAtributo(e.conjuracao) && conjuracao.includes(e.conjuracao)) {
      detalhes.push(`Atributo de conjuração: ${NOME_ATRIBUTO[e.conjuracao]}`)
    }
    if (detalhes.length) saida.detalhes = detalhes
    return saida
  }
  const temEfeitos = aumento.length > 0 || mecanicas.length > 0 || magias.length > 0 || proprias.length > 0 || conjuracao.length > 1
  return {
    ...base,
    ...(escolhas.length ? { escolhas } : {}),
    ...(temEfeitos ? { efeitos } : {}),
    ...(magias.length
      ? {
          magias: (e: Record<string, string>): MagiaDoTalento[] =>
            magias.flatMap((m, i) => {
              const id = idDaMagia(m, e)
              if (!id || !MAGIA_POR_ID[id]) return []
              return [{ id, uso: m.uso, atributo: atributoDe(m, e), ...(m.uso === 'diaria' ? { recursoId: recursoId(i) } : {}), ...(m.comEspaco ? { comEspaco: true } : {}) }]
            }),
        }
      : {}),
  }
}
