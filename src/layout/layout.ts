/**
 * Layout de blocos da ficha em colunas: cada bloco tem aba (seção), coluna, ordem e visibilidade, e a largura é
 * da coluna (todos os blocos de uma coluna têm a mesma). Dentro de uma coluna os blocos ficam um embaixo do outro,
 * cada um com a própria altura, então não sobram buracos. Funções puras, sem interface. Cada tela (estreita/larga)
 * tem o próprio layout.
 */

export type Tela = 'estreita' | 'larga'

/** Colunas da grade em cada tela: a largura de uma coluna é uma fração disso. */
export const COLUNAS: Record<Tela, number> = { estreita: 6, larga: 12 }

/** Larguras que uma coluna pode ter (em doze avos no computador, em sextos no celular). */
export const LARGURAS: Record<Tela, number[]> = {
  estreita: [3, 6],
  larga: [3, 4, 6, 8, 9, 12],
}

/** Quantas colunas cabem lado a lado em cada tela. */
export const MAX_COLUNAS: Record<Tela, number> = { estreita: 2, larga: 4 }

/** Largura de uma coluna nova. */
const LARGURA_NOVA: Record<Tela, number> = { estreita: 3, larga: 4 }

export interface ItemLayout {
  id: string
  /** Largura da coluna em que o bloco está. */
  largura: number
  oculto: boolean
  /** Aba da ficha em que o bloco aparece. */
  secao: string
  /** Coluna dentro da aba (0 é a da esquerda). */
  coluna: number
}

export type Layout = ItemLayout[]

export interface DefinicaoBloco {
  id: string
  /** Largura padrão da coluna do bloco em cada tela. */
  largura: Record<Tela, number>
  /** Aba padrão do bloco. */
  secao: string
  /** Coluna padrão em cada tela (sem valor: a primeira). */
  coluna?: Partial<Record<Tela, number>>
}

function larguraValida(largura: number, tela: Tela): number {
  const opcoes = LARGURAS[tela]
  if (opcoes.includes(largura)) return largura
  // Arredonda para a opção mais próxima.
  return opcoes.reduce((melhor, x) => (Math.abs(x - largura) < Math.abs(melhor - largura) ? x : melhor))
}

/**
 * Deixa as colunas de cada aba coerentes: numeradas de 0 em diante sem buracos, no máximo `max` (as de sobra se
 * juntam na última) e com uma largura só por coluna (a do primeiro bloco dela).
 */
function arrumar(layout: Layout, max = MAX_COLUNAS.larga): Layout {
  const porSecao = new Map<string, number[]>()
  for (const x of layout) porSecao.set(x.secao, [...(porSecao.get(x.secao) ?? []), x.coluna])
  const indice = new Map<string, Map<number, number>>()
  for (const [secao, cols] of porSecao) {
    const ordenadas = [...new Set(cols)].sort((a, b) => a - b)
    indice.set(secao, new Map(ordenadas.map((c, i) => [c, Math.min(i, max - 1)])))
  }
  const renumerado = layout.map((x) => ({ ...x, coluna: indice.get(x.secao)!.get(x.coluna)! }))
  const largura = new Map<string, number>()
  for (const x of renumerado) if (!largura.has(`${x.secao}|${x.coluna}`)) largura.set(`${x.secao}|${x.coluna}`, x.largura)
  return renumerado.map((x) => ({ ...x, largura: largura.get(`${x.secao}|${x.coluna}`)! }))
}

const itemPadrao = (b: DefinicaoBloco, tela: Tela): ItemLayout => ({
  id: b.id,
  largura: b.largura[tela],
  oculto: false,
  secao: b.secao,
  coluna: b.coluna?.[tela] ?? 0,
})

export function layoutPadrao(blocos: DefinicaoBloco[], tela: Tela): Layout {
  return arrumar(
    blocos.map((b) => itemPadrao(b, tela)),
    MAX_COLUNAS[tela],
  )
}

/**
 * Junta um layout salvo com os blocos que existem agora: descarta blocos que sumiram e encaixa os novos na
 * posição padrão relativa (logo depois do bloco que vem antes dele no padrão), na coluna padrão.
 * Layouts de antes das colunas (sem `coluna`) são convertidos: no computador, os blocos estreitos (até ⅓)
 * vão para uma coluna de ⅓ à direita e os outros para uma de ⅔; no celular, tudo numa coluna.
 */
export function normalizarLayout(salvo: unknown, blocos: DefinicaoBloco[], tela: Tela, secoes?: string[]): Layout {
  if (!Array.isArray(salvo)) return layoutPadrao(blocos, tela)
  const existentes = new Map(blocos.map((b) => [b.id, b]))
  const vistos = new Set<string>()
  const resultado: Layout = []
  for (const bruto of salvo) {
    const item = bruto as Partial<ItemLayout>
    if (typeof item?.id !== 'string' || !existentes.has(item.id) || vistos.has(item.id)) continue
    vistos.add(item.id)
    const def = existentes.get(item.id)!
    const larguraSalva = typeof item.largura === 'number' ? item.largura : def.largura[tela]
    const antigo = typeof item.coluna !== 'number'
    const coluna = antigo ? (tela === 'larga' && larguraSalva <= 4 ? 1 : 0) : Math.max(0, Math.trunc(item.coluna!))
    const largura = antigo ? (tela === 'larga' ? (coluna === 1 ? 4 : 8) : COLUNAS.estreita) : larguraSalva
    resultado.push({
      id: item.id,
      largura: larguraValida(largura, tela),
      oculto: item.oculto === true,
      // Layouts antigos não tinham seção: o bloco vai para a aba padrão dele.
      secao: typeof item.secao === 'string' && (!secoes || secoes.includes(item.secao)) ? item.secao : def.secao,
      coluna,
    })
  }
  blocos.forEach((b, indice) => {
    if (vistos.has(b.id)) return
    const anterior = blocos
      .slice(0, indice)
      .reverse()
      .find((x) => vistos.has(x.id))
    const posicao = anterior ? resultado.findIndex((x) => x.id === anterior.id) + 1 : 0
    resultado.splice(posicao, 0, itemPadrao(b, tela))
    vistos.add(b.id)
  })
  return arrumar(resultado, MAX_COLUNAS[tela])
}

/** As colunas de uma aba, da esquerda para a direita, com os blocos visíveis de cada uma (colunas vazias ficam de fora). */
export function colunasDaSecao(layout: Layout, secao: string): { coluna: number; largura: number; itens: ItemLayout[] }[] {
  const visiveis = layout.filter((x) => x.secao === secao && !x.oculto)
  const numeros = [...new Set(visiveis.map((x) => x.coluna))].sort((a, b) => a - b)
  return numeros.map((coluna) => {
    const itens = visiveis.filter((x) => x.coluna === coluna)
    return { coluna, largura: itens[0]!.largura, itens }
  })
}

/** Move o bloco `id` para a posição do bloco `alvo` (como num arrastar e soltar), entrando na coluna do alvo. */
export function moverPara(layout: Layout, id: string, alvo: string): Layout {
  const de = layout.findIndex((x) => x.id === id)
  const para = layout.findIndex((x) => x.id === alvo)
  if (de < 0 || para < 0 || de === para) return layout
  const destino = layout[para]!
  const novo = [...layout]
  const [item] = novo.splice(de, 1)
  novo.splice(para, 0, { ...item!, coluna: destino.coluna, largura: destino.largura, secao: destino.secao })
  return arrumar(novo)
}

/** Põe o bloco `id` logo acima do bloco `alvo`, na coluna dele (é o que acontece ao soltar um bloco sobre outro). */
export function moverAntesDe(layout: Layout, id: string, alvo: string): Layout {
  const item = layout.find((x) => x.id === id)
  const destino = layout.find((x) => x.id === alvo)
  if (!item || !destino || id === alvo) return layout
  const resto = layout.filter((x) => x.id !== id)
  const novo = [...resto]
  novo.splice(resto.indexOf(destino), 0, { ...item, coluna: destino.coluna, largura: destino.largura, secao: destino.secao })
  return arrumar(novo)
}

/**
 * Leva o bloco para o fim de outra coluna da mesma aba. Uma coluna além da última cria uma nova à direita,
 * se ainda couber na tela; se não couber, o bloco vai para a última.
 */
export function moverParaColuna(layout: Layout, id: string, coluna: number, tela: Tela): Layout {
  const item = layout.find((x) => x.id === id)
  if (!item) return layout
  const resto = layout.filter((x) => x.id !== id)
  const daSecao = resto.filter((x) => x.secao === item.secao)
  const existentes = [...new Set(daSecao.map((x) => x.coluna))].sort((a, b) => a - b)
  const nova = coluna >= existentes.length && existentes.length < MAX_COLUNAS[tela]
  const alvo = nova ? (existentes.at(-1) ?? -1) + 1 : existentes[Math.min(coluna, existentes.length - 1)]
  if (alvo === undefined) return layout
  const daColuna = daSecao.filter((x) => x.coluna === alvo)
  const ultimo = (daColuna.length ? daColuna : daSecao).at(-1)
  const posicao = ultimo ? resto.indexOf(ultimo) + 1 : resto.length
  const novo = [...resto]
  novo.splice(posicao, 0, { ...item, coluna: alvo, largura: nova ? LARGURA_NOVA[tela] : daColuna[0]!.largura })
  return arrumar(novo, MAX_COLUNAS[tela])
}

/** Move uma posição para cima (-1) ou para baixo (+1) dentro da mesma coluna, pulando blocos ocultos. */
export function moverUmPasso(layout: Layout, id: string, direcao: -1 | 1): Layout {
  const item = layout.find((x) => x.id === id)
  if (!item) return layout
  const vizinhos = layout.filter((x) => !x.oculto && x.secao === item.secao && x.coluna === item.coluna)
  const i = vizinhos.findIndex((x) => x.id === id)
  const vizinho = vizinhos[i + direcao]
  return vizinho ? moverPara(layout, id, vizinho.id) : layout
}

/** Muda a largura da coluna do bloco (vale para todos os blocos dela). */
export function mudarLargura(layout: Layout, id: string, largura: number, tela: Tela): Layout {
  const item = layout.find((x) => x.id === id)
  if (!item) return layout
  const nova = larguraValida(largura, tela)
  return layout.map((x) => (x.secao === item.secao && x.coluna === item.coluna ? { ...x, largura: nova } : x))
}

export function alternarOculto(layout: Layout, id: string): Layout {
  return layout.map((x) => (x.id === id ? { ...x, oculto: !x.oculto } : x))
}

/** Leva o bloco para outra aba, no fim da primeira coluna dela. */
export function moverParaSecao(layout: Layout, id: string, secao: string): Layout {
  const item = layout.find((x) => x.id === id)
  if (!item || item.secao === secao) return layout
  const resto = layout.filter((x) => x.id !== id)
  const primeira = resto.filter((x) => x.secao === secao && x.coluna === 0)
  const ultimo = primeira.at(-1) ?? resto.filter((x) => x.secao === secao).at(-1)
  const novo = [...resto]
  novo.splice(ultimo ? resto.indexOf(ultimo) + 1 : resto.length, 0, { ...item, secao, coluna: 0, largura: primeira[0]?.largura ?? item.largura })
  return arrumar(novo)
}

/** Id da aba montada pelo jogador. */
export const ABA_PERSONALIZADA = 'personalizada'

/**
 * Aba Personalizada: os mesmos blocos, numa lista própria em que `oculto`
 * diz se o bloco aparece nela. Sem nada salvo, mostra só `padraoVisiveis`.
 * Blocos que surgirem depois (ex.: Magias ao virar conjurador) entram escondidos.
 */
export function normalizarPersonalizada(salvo: unknown, blocos: DefinicaoBloco[], tela: Tela, padraoVisiveis: string[]): Layout {
  const comoAba = blocos.map((b) => ({ ...b, secao: ABA_PERSONALIZADA }))
  const layout = normalizarLayout(salvo, comoAba, tela)
  const salvos = new Set(Array.isArray(salvo) ? salvo.map((x) => (x as { id?: unknown })?.id) : [])
  return layout.map((x) => ({
    ...x,
    secao: ABA_PERSONALIZADA,
    oculto: Array.isArray(salvo) ? (salvos.has(x.id) ? x.oculto : true) : !padraoVisiveis.includes(x.id),
  }))
}

/** Mostra ou esconde todos os blocos de uma vez. */
export function definirTodosOcultos(layout: Layout, oculto: boolean): Layout {
  return layout.map((x) => ({ ...x, oculto }))
}
