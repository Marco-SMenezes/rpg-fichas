/**
 * Ponte entre o texto guardado da anotação (texto puro com marcas) e o documento do editor.
 * Cada linha do texto é um bloco do editor, e vice-versa: o que se guarda continua sendo o mesmo texto de sempre.
 */
import { lerTrechos, type Trecho } from './formatacao'

export type No = { type: string; attrs?: Record<string, unknown>; content?: No[]; text?: string; marks?: { type: string }[] }

const IMAGEM = /^\s*!\[([^\]]*)\]\(img:([\w-]+)\)\s*$/
const TITULO = /^(#{1,3})\s+(.*)$/
const ITEM = /^\s*(?:([-*])|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.*)$/

function textoComMarcas(trechos: Trecho[], marcas: string[] = []): No[] {
  return trechos.flatMap((t): No[] => {
    if (t.t === 'texto') return t.v ? [{ type: 'text', text: t.v, ...(marcas.length ? { marks: marcas.map((type) => ({ type })) } : {}) }] : []
    if (t.t === 'negrito') return textoComMarcas(t.filhos, [...marcas, 'bold'])
    if (t.t === 'italico') return textoComMarcas(t.filhos, [...marcas, 'italic'])
    return t.t === 'link' || t.t === 'termo' ? textoComMarcas([{ t: 'texto', v: t.v }], marcas) : []
  })
}

const inline = (texto: string): No[] => textoComMarcas(lerTrechos(texto))

type Grupo = 'marcador' | 'numerada' | 'tarefa'

/** Texto da anotação → documento do editor (formato JSON do ProseMirror). */
export function paraDocumento(texto: string): No {
  const content: No[] = []
  let lista: { grupo: Grupo; no: No } | null = null
  for (const linha of texto.split('\n')) {
    const foto = IMAGEM.exec(linha)
    const titulo = TITULO.exec(linha)
    const item = ITEM.exec(linha)
    if (foto) {
      lista = null
      content.push({ type: 'imagem', attrs: { id: foto[2] ?? '', legenda: foto[1] ?? '' } })
    } else if (titulo) {
      lista = null
      const conteudo = inline(titulo[2] ?? '')
      content.push({ type: 'heading', attrs: { level: (titulo[1] ?? '#').length }, ...(conteudo.length ? { content: conteudo } : {}) })
    } else if (item) {
      const grupo: Grupo = item[2] !== undefined ? 'tarefa' : item[1] ? 'marcador' : 'numerada'
      if (!lista || lista.grupo !== grupo) {
        const no: No = { type: grupo === 'tarefa' ? 'taskList' : grupo === 'marcador' ? 'bulletList' : 'orderedList', content: [] }
        lista = { grupo, no }
        content.push(no)
      }
      const conteudo = inline(item[3] ?? '')
      const par: No = { type: 'paragraph', ...(conteudo.length ? { content: conteudo } : {}) }
      lista.no.content!.push(
        grupo === 'tarefa' ? { type: 'taskItem', attrs: { checked: item[2] !== ' ' }, content: [par] } : { type: 'listItem', content: [par] },
      )
    } else {
      lista = null
      const conteudo = inline(linha)
      content.push({ type: 'paragraph', ...(conteudo.length ? { content: conteudo } : {}) })
    }
  }
  return { type: 'doc', content }
}

/** Texto de um bloco, com `**` e `*` nas pontas do que está em negrito ou itálico (espaço das pontas fica de fora). */
function linhaDeTexto(no: No): string {
  const partes: { v: string; b: boolean; i: boolean }[] = []
  for (const filho of no.content ?? []) {
    if (filho.type !== 'text' || !filho.text) continue
    const b = !!filho.marks?.some((m) => m.type === 'bold')
    const i = !!filho.marks?.some((m) => m.type === 'italic')
    const ultima = partes[partes.length - 1]
    if (ultima && ultima.b === b && ultima.i === i) ultima.v += filho.text
    else partes.push({ v: filho.text, b, i })
  }
  return partes
    .map(({ v, b, i }) => {
      if (!b && !i) return v
      const m = /^(\s*)([^]*?)(\s*)$/.exec(v)!
      if (!m[2]) return v
      const marca = b && i ? '***' : b ? '**' : '*'
      return `${m[1]}${marca}${m[2]}${marca}${m[3]}`
    })
    .join('')
}

/** Documento do editor → texto da anotação. */
export function paraTexto(doc: No): string {
  const linhas: string[] = []
  for (const bloco of doc.content ?? []) {
    switch (bloco.type) {
      case 'heading':
        linhas.push(`${'#'.repeat(Number(bloco.attrs?.level ?? 2))} ${linhaDeTexto(bloco)}`)
        break
      case 'imagem': {
        const legenda = String(bloco.attrs?.legenda ?? '')
          .replace(/[\][\n]/g, '')
          .replace(/\s+/g, ' ')
          .trim()
        linhas.push(`![${legenda}](img:${String(bloco.attrs?.id ?? '')})`)
        break
      }
      case 'bulletList':
      case 'orderedList':
      case 'taskList':
        ;(bloco.content ?? []).forEach((it, n) => {
          const par = it.content?.[0]
          const t = par ? linhaDeTexto(par) : ''
          const marca = bloco.type === 'bulletList' ? '- ' : bloco.type === 'orderedList' ? `${n + 1}. ` : it.attrs?.checked ? '- [x] ' : '- [ ] '
          linhas.push(marca + t)
        })
        break
      default:
        linhas.push(linhaDeTexto(bloco))
    }
  }
  return linhas.join('\n')
}
