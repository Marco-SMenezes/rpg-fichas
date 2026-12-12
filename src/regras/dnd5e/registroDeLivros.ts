/**
 * Põe o conteúdo de um livro (baixado da nuvem) junto das regras do Livro do Jogador:
 * subclasses entram na lista da classe e magias na lista de magias, todas com a `fonte` do livro.
 * As telas escondem o que é de livro desligado (`filtrarPorLivros`).
 * Só entra dado simples (texto e números); regras que exigem cálculo próprio ficam como texto até terem código.
 */
import { CLASSES } from './dados'
import { NOME_ATRIBUTO } from './dados/atributos'
import { MAGIAS, MAGIA_POR_ID } from './dados/magias'
import { TALENTOS, TALENTO_POR_ID } from './dados/talentos'
import type { LivroId } from './livros'
import type { Atributo, EscolhaDeClasse, HabilidadeDeClasse, Magia, Subclasse, Talento } from './tipos'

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
}

/** Talento de livro: texto, pré-requisito e, se houver, +1 num atributo. O resto do efeito fica no resumo. */
export interface TalentoDeLivro {
  id: string
  nome: string
  pagina: number | null
  resumo: string
  requisito?: { texto: string; racas?: string[]; atributos?: Atributo[]; minimo?: number; conjurador?: boolean }
  /** +1 num destes atributos (com um só, entra direto; com vários, a pessoa escolhe). */
  aumento?: Atributo[]
  repetivel?: boolean
}

export interface DadosDoLivro {
  subclasses?: SubclasseDeLivro[]
  magias?: Magia[]
  talentos?: TalentoDeLivro[]
  /** Classes que passam a ter uma magia que já existe (ex.: Tasha acrescenta o artífice). */
  listasExtras?: Record<string, string[]>
}

export interface RelatorioDoRegistro {
  subclasses: number
  magias: number
  talentos: number
  /** Itens recusados, com o motivo. */
  ignorados: string[]
}

const originais = new Map<string, string[]>()
const carregados = new Set<LivroId>()

export const livrosCarregados = (): LivroId[] => [...carregados]

/** Tira do site tudo o que veio deste livro. */
export function descarregarLivro(livro: LivroId): void {
  for (const c of CLASSES) {
    for (let i = c.subclasses.length - 1; i >= 0; i--) if (c.subclasses[i]!.fonte === livro) c.subclasses.splice(i, 1)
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

const subclasseValida = (s: SubclasseDeLivro) =>
  typeof s.id === 'string' && !!s.id && typeof s.nome === 'string' && !!s.nome && Array.isArray(s.habilidades) && s.habilidades.length > 0

/** Registra (ou troca) o conteúdo do livro. Item inválido é recusado e listado no relatório; o resto entra. */
export function registrarLivro(livro: LivroId, dados: DadosDoLivro): RelatorioDoRegistro {
  descarregarLivro(livro)
  const relatorio: RelatorioDoRegistro = { subclasses: 0, magias: 0, talentos: 0, ignorados: [] }

  for (const m of dados.magias ?? []) {
    if (MAGIAS.some((x) => x.id === m.id)) {
      relatorio.ignorados.push(`${m.id}: id de magia já existe`)
      continue
    }
    const nova = { ...m, fonte: livro }
    MAGIAS.push(nova)
    // A ficha procura magias pelo id: sem isto, magia de livro escolhida sumiria da lista do personagem.
    MAGIA_POR_ID[nova.id] = nova
    relatorio.magias++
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
    if (CLASSES.some((c) => c.subclasses.some((x) => x.id === s.id))) {
      relatorio.ignorados.push(`${s.id}: id já existe`)
      continue
    }
    const { classe: _classe, magiasSempre, listaExpandida, magiasPorEscolha, listasDeClasseExtras, ...resto } = s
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
      ...(sempre ? { magiasSempre: sempre } : {}),
      ...(expandida ? { listaExpandida: expandida } : {}),
      ...(porEscolha ? { magiasPorEscolha: porEscolha } : {}),
      ...(classesExtras.length ? { listasDeClasseExtras: classesExtras } : {}),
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
    const novo = montarTalento(t, livro)
    TALENTOS.push(novo)
    TALENTO_POR_ID[novo.id] = novo
    relatorio.talentos++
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

  carregados.add(livro)
  return relatorio
}

const ATRIBUTOS = Object.keys(NOME_ATRIBUTO) as Atributo[]
const ehAtributo = (a: unknown): a is Atributo => ATRIBUTOS.includes(a as Atributo)

function problemaNoTalento(t: TalentoDeLivro): string | null {
  if (!t || typeof t.id !== 'string' || !t.id || typeof t.nome !== 'string' || !t.nome || typeof t.resumo !== 'string') return 'dados incompletos'
  if (t.aumento !== undefined && (!Array.isArray(t.aumento) || !t.aumento.length || !t.aumento.every(ehAtributo))) return 'atributo desconhecido'
  const r = t.requisito
  if (r !== undefined) {
    if (typeof r?.texto !== 'string' || !r.texto) return 'pré-requisito sem texto'
    if (r.racas !== undefined && (!Array.isArray(r.racas) || !r.racas.every((x) => typeof x === 'string'))) return 'raças inválidas'
    if (r.atributos !== undefined && (!Array.isArray(r.atributos) || !r.atributos.every(ehAtributo))) return 'atributo desconhecido'
  }
  return null
}

function montarTalento(t: TalentoDeLivro, livro: LivroId): Talento {
  const aumento = t.aumento ?? []
  const base: Talento = {
    id: t.id,
    nome: t.nome,
    pagina: t.pagina,
    resumo: t.resumo,
    fonte: livro,
    ...(t.requisito
      ? {
          requisito: {
            texto: t.requisito.texto,
            ...(t.requisito.racas?.length ? { racas: [...t.requisito.racas] } : {}),
            ...(t.requisito.atributos?.length && typeof t.requisito.minimo === 'number'
              ? { atributos: [...t.requisito.atributos], minimo: t.requisito.minimo }
              : {}),
            ...(t.requisito.conjurador ? { conjurador: true } : {}),
          },
        }
      : {}),
    ...(t.repetivel ? { repetivel: true } : {}),
  }
  if (aumento.length === 1) return { ...base, efeitos: () => ({ aumentos: { [aumento[0]!]: 1 } }) }
  if (aumento.length > 1) {
    return {
      ...base,
      escolhas: [{ id: 'atributo', rotulo: 'Atributo (+1)', opcoes: () => aumento.map((a) => ({ id: a, nome: NOME_ATRIBUTO[a], resumo: '' })) }],
      efeitos: (e) => (e.atributo && aumento.includes(e.atributo as Atributo) ? { aumentos: { [e.atributo]: 1 } } : {}),
    }
  }
  return base
}
