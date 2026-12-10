/**
 * Põe o conteúdo de um livro (baixado da nuvem) junto das regras do Livro do Jogador:
 * subclasses entram na lista da classe e magias na lista de magias, todas com a `fonte` do livro.
 * As telas escondem o que é de livro desligado (`filtrarPorLivros`).
 * Só entra dado simples (texto e números); regras que exigem cálculo próprio ficam como texto até terem código.
 */
import { CLASSES } from './dados'
import { MAGIAS } from './dados/magias'
import type { LivroId } from './livros'
import type { EscolhaDeClasse, HabilidadeDeClasse, Magia, Subclasse } from './tipos'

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

export interface DadosDoLivro {
  subclasses?: SubclasseDeLivro[]
  magias?: Magia[]
  /** Classes que passam a ter uma magia que já existe (ex.: Tasha acrescenta o artífice). */
  listasExtras?: Record<string, string[]>
}

export interface RelatorioDoRegistro {
  subclasses: number
  magias: number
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
  for (let i = MAGIAS.length - 1; i >= 0; i--) if (MAGIAS[i]!.fonte === livro) MAGIAS.splice(i, 1)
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
  const relatorio: RelatorioDoRegistro = { subclasses: 0, magias: 0, ignorados: [] }

  for (const m of dados.magias ?? []) {
    if (MAGIAS.some((x) => x.id === m.id)) {
      relatorio.ignorados.push(`${m.id}: id de magia já existe`)
      continue
    }
    MAGIAS.push({ ...m, fonte: livro })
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
