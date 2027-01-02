/** O que vai e volta entre o editor e o desenhista (pintor.worker.ts). */
import type { Janela } from './desenhoCidade'
import type { Cidade } from './cidade'

export interface Pedido {
  id: number
  /** De quem é o pedido: de cada um só o último interessa. */
  alvo: 'mapa' | 'lupa' | 'remendo'
  cidade: Cidade
  /** Índices em `cidade.pecas`. */
  marcada: number
  semTeto: number[]
  levada: number
  comGrade: boolean
  deNoite: boolean
  /** Muda quando os interiores mudam. */
  interiores: number
  janela?: Janela
  /** A cor do tema, que o desenhista não tem como ler. */
  acento: string
}

export type Resposta = { id: number; imagem: ImageBitmap } | { id: number; erro: string }
