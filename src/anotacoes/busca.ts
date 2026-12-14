/** Busca no título e no texto das anotações, sem ligar para maiúsculas nem acentos. */

export function normalizar(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
}

export interface Achado<T> {
  nota: T
  /** Trecho do texto em volta do achado (vazio se só o título bateu). */
  trecho: string
}

interface Buscavel {
  titulo: string
  texto: string
}

/** Tira a marcação do texto para mostrar o trecho limpo. */
function limpar(t: string): string {
  return t.replace(/\*\*?|^#{1,3}\s+|^\s*(?:[-*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?/gm, '').replace(/\s+/g, ' ')
}

/** Primeira linha com texto da anotação, sem as marcas, para mostrar na lista. */
export function previa(texto: string, titulo = '', maximo = 90): string {
  const igualAoTitulo = (l: string) => !!titulo.trim() && normalizar(l.trim()) === normalizar(titulo.trim())
  const linha = texto
    .split('\n')
    .map(limpar)
    .find((l) => l.trim() && !igualAoTitulo(l) && !/^!\[[^\]]*\]\(img:/.test(l.trim()))
  const t = (linha ?? '').trim()
  return t.length > maximo ? `${t.slice(0, maximo).trimEnd()}…` : t
}

/** Quem tem todas as palavras do termo (no título ou no texto), com título primeiro. */
export function buscar<T extends Buscavel>(notas: T[], termo: string, folga = 40): Achado<T>[] {
  const palavras = normalizar(termo).split(/\s+/).filter(Boolean)
  if (!palavras.length) return []
  const achados: (Achado<T> & { noTitulo: boolean })[] = []
  for (const nota of notas) {
    const titulo = normalizar(nota.titulo)
    const limpo = limpar(nota.texto)
    const texto = normalizar(limpo)
    if (!palavras.every((p) => titulo.includes(p) || texto.includes(p))) continue
    const noTitulo = palavras.every((p) => titulo.includes(p))
    const pos = texto.indexOf(palavras.find((p) => texto.includes(p)) ?? '')
    let trecho = ''
    if (pos >= 0) {
      const ini = Math.max(0, pos - folga)
      trecho = (ini > 0 ? '…' : '') + limpo.slice(ini, pos + folga + 20).trim() + (pos + folga + 20 < limpo.length ? '…' : '')
    }
    achados.push({ nota, trecho, noTitulo })
  }
  return achados.sort((a, b) => Number(b.noTitulo) - Number(a.noTitulo)).map(({ nota, trecho }) => ({ nota, trecho }))
}
