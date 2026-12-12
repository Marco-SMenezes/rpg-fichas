/**
 * Categorias de talento das regras de 2024: de Origem (dados pelo antecedente), Gerais (substituem o aumento de atributo),
 * de Estilo de Luta e Dádivas Épicas (nível 19). Quem não declara categoria é talento de 2014, sem categoria.
 */
import { TALENTOS } from './dados/talentos'
import type { CategoriaDeTalento, Talento } from './tipos'

export const CATEGORIAS_DE_TALENTO: { id: CategoriaDeTalento; nome: string }[] = [
  { id: 'origem', nome: 'Talento de Origem' },
  { id: 'geral', nome: 'Talento Geral' },
  { id: 'estilo-de-luta', nome: 'Talento de Estilo de Luta' },
  { id: 'epica', nome: 'Dádiva Épica' },
]

export const ehCategoriaDeTalento = (c: unknown): c is CategoriaDeTalento => CATEGORIAS_DE_TALENTO.some((x) => x.id === c)

export const talentosDaCategoria = (categoria: CategoriaDeTalento): Talento[] => TALENTOS.filter((t) => t.categoria === categoria)
