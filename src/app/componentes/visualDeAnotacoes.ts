import { useSyncExternalStore } from 'react'
import { lerVisual, type VisualDeAnotacoes } from '../../anotacoes/visual'

const CHAVE = 'tomo:anotacoes:visual:v1'

function ler(): VisualDeAnotacoes {
  try {
    return lerVisual(localStorage.getItem(CHAVE))
  } catch {
    return lerVisual(null)
  }
}

let atual = ler()
const ouvintes = new Set<() => void>()

/** Põe o que foi escolhido como atributos do <html>, que o CSS das anotações lê. */
export function aplicarVisual(v: VisualDeAnotacoes) {
  const raiz = document.documentElement
  raiz.dataset.anotFundo = v.fundo
  raiz.dataset.anotLetra = v.letra
  raiz.dataset.anotLargura = v.largura
  raiz.dataset.anotData = v.mostrarData ? 'on' : 'off'
}
export function limparVisual() {
  const raiz = document.documentElement
  delete raiz.dataset.anotFundo
  delete raiz.dataset.anotLetra
  delete raiz.dataset.anotLargura
  delete raiz.dataset.anotData
}

function definir(v: VisualDeAnotacoes) {
  atual = v
  aplicarVisual(v)
  try {
    localStorage.setItem(CHAVE, JSON.stringify(v))
  } catch {
    /* sem armazenamento: vale só nesta visita */
  }
  ouvintes.forEach((f) => f())
}

/** O jeito de ver as anotações (fundo, letra, largura, data), igual em todos os lugares que o usam. */
export function useVisualDeAnotacoes() {
  const v = useSyncExternalStore(
    (f) => {
      ouvintes.add(f)
      return () => ouvintes.delete(f)
    },
    () => atual,
  )
  return [v, definir] as const
}
