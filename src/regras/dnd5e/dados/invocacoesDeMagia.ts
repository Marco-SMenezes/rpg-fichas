/** Magias do SRD que chamam criaturas do bestiário por ND e quantidade (Conjurar Animais…). Os livros trazem a deles no campo `invocacao` da magia. */
import type { InvocacaoDeMagia } from '../tipos'

const TABELA_ND = [
  { nd: '2', qtd: 1 },
  { nd: '1', qtd: 2 },
  { nd: '1/2', qtd: 4 },
  { nd: '1/4', qtd: 8 },
]

export const INVOCACOES_DO_SRD: Record<string, InvocacaoDeMagia> = {
  'conjurar-animais': { bestiario: { tipos: ['Besta'], porQuantidade: TABELA_ND, multiplica: [5, 7, 9], circuloBase: 3 } },
  'conjurar-elementais-menores': { bestiario: { tipos: ['Elemental'], porQuantidade: TABELA_ND, multiplica: [6, 8], circuloBase: 4 } },
  'conjurar-seres-da-floresta': { bestiario: { tipos: ['Fada'], porQuantidade: TABELA_ND, multiplica: [6, 8], circuloBase: 4 } },
  'conjurar-elemental': { bestiario: { tipos: ['Elemental'], ndPorCirculo: [5, 6, 7, 8, 9], circuloBase: 5 } },
  'conjurar-fada': { bestiario: { tipos: ['Fada', 'Besta'], ndPorCirculo: [6, 7, 8, 9], circuloBase: 6 } },
  'conjurar-celestial': { bestiario: { tipos: ['Celestial'], ndPorCirculo: [4, 4, 5], circuloBase: 7 } },
}
