/** Jeito de ver as anotações, escolhido pela pessoa e guardado no aparelho. */
export type Fundo = 'liso' | 'pautado' | 'pontilhado' | 'quadriculado' | 'pergaminho'
export type Letra = 'pequena' | 'media' | 'grande'
export type Largura = 'estreita' | 'larga'

export type VisualDeAnotacoes = { fundo: Fundo; letra: Letra; largura: Largura; mostrarData: boolean }

export const FUNDOS: [Fundo, string][] = [
  ['liso', 'Liso'],
  ['pautado', 'Pautado'],
  ['pontilhado', 'Pontilhado'],
  ['quadriculado', 'Quadriculado'],
  ['pergaminho', 'Pergaminho'],
]
export const LETRAS: [Letra, string][] = [
  ['pequena', 'Pequena'],
  ['media', 'Média'],
  ['grande', 'Grande'],
]
export const LARGURAS: [Largura, string][] = [
  ['estreita', 'Estreita'],
  ['larga', 'Larga'],
]

export const VISUAL_PADRAO: VisualDeAnotacoes = { fundo: 'liso', letra: 'media', largura: 'larga', mostrarData: true }

const em = <T extends string>(lista: [T, string][], v: unknown, padrao: T): T => (lista.some(([id]) => id === v) ? (v as T) : padrao)

/** Lê o que foi guardado; qualquer coisa estranha volta ao padrão. */
export function lerVisual(texto: string | null): VisualDeAnotacoes {
  try {
    const o = texto ? (JSON.parse(texto) as Partial<Record<keyof VisualDeAnotacoes, unknown>>) : {}
    return {
      fundo: em(FUNDOS, o.fundo, VISUAL_PADRAO.fundo),
      letra: em(LETRAS, o.letra, VISUAL_PADRAO.letra),
      largura: em(LARGURAS, o.largura, VISUAL_PADRAO.largura),
      mostrarData: o.mostrarData === false ? false : true,
    }
  } catch {
    return VISUAL_PADRAO
  }
}
