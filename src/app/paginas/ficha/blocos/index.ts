import type { ComponentType } from 'react'
import type { FichaCalculada } from '../../../../regras/dnd5e/motor/ficha'
import type { DefinicaoBloco } from '../../../../layout/layout'
import type { PropsBloco } from '../contexto'
import { BlocoClasse } from './Classe'
import { BlocoCondicoes } from './Condicoes'
import { BlocoAtaques } from './Combate'
import { BlocoFormaSelvagem, temRecursoDeForma } from './FormaSelvagem'
import { BlocoConjuracao } from './Magias'
import { BlocoEvolucao } from './Evolucao'
import { BlocoHabilidades } from './Habilidades'
import { BlocoCarga, BlocoItens, BlocoMoedas } from './Inventario'
import { BlocoAnotacoes, BlocoAparencia, BlocoIdentidade, BlocoObjetivo, BlocoPersonalidade, BlocoProficiencias } from './Notas'
import { BlocoAtributos, BlocoPericias, BlocoResistencias } from './Pericias'
import { BlocoCA, BlocoDadosDeVida, BlocoDeslocamento, BlocoInspiracao, BlocoIniciativa, BlocoProficiencia, BlocoPV } from './Vitais'

export interface Bloco extends DefinicaoBloco {
  titulo: string
  componente: ComponentType<PropsBloco>
  /** Bloco que só existe em algumas fichas (ex.: conjuração). */
  disponivel?: (f: FichaCalculada) => boolean
  /** Blocos pequenos de um número só: título menor e sem margem extra. */
  compacto?: boolean
}

/** Abas da ficha, na ordem em que aparecem. */
export const SECOES = [
  { id: 'geral', titulo: 'Geral' },
  { id: 'combate', titulo: 'Combate' },
  { id: 'pericias', titulo: 'Perícias' },
  { id: 'magias', titulo: 'Magias' },
  { id: 'habilidades', titulo: 'Habilidades' },
  { id: 'inventario', titulo: 'Inventário' },
  { id: 'historia', titulo: 'História' },
] as const
export type IdSecao = (typeof SECOES)[number]['id']
export const IDS_SECOES: string[] = SECOES.map((s) => s.id)

/** O que a aba Personalizada mostra até o jogador escolher: o essencial da mesa. */
export const PADRAO_PERSONALIZADA = ['pv', 'ca', 'iniciativa', 'deslocamento', 'atributos', 'ataques', 'classe', 'condicoes']

const b = (
  secao: IdSecao,
  id: string,
  titulo: string,
  estreita: number,
  larga: number,
  componente: ComponentType<PropsBloco>,
  extra: Partial<Bloco> = {},
): Bloco => ({ id, titulo, secao, largura: { estreita, larga }, componente, ...extra })

/** Coluna da direita (⅓) no computador. */
const D = { coluna: { larga: 1 } }

/**
 * Ordem, coluna e largura padrão dos blocos. No computador, cada aba vem em duas colunas (⅔ e ⅓) pensadas para
 * fechar sem buracos; no celular, uma coluna só. Os blocos pequenos seguidos viram ladrilhos lado a lado.
 */
export const BLOCOS: Bloco[] = [
  // Geral: o que se olha o tempo todo na mesa.
  b('geral', 'pv', 'Pontos de vida', 6, 8, BlocoPV),
  b('geral', 'ca', 'CA', 6, 4, BlocoCA, { compacto: true, ...D }),
  b('geral', 'iniciativa', 'Iniciativa', 6, 4, BlocoIniciativa, { compacto: true, ...D }),
  b('geral', 'deslocamento', 'Deslocamento', 6, 4, BlocoDeslocamento, { compacto: true, ...D }),
  b('geral', 'proficiencia', 'Proficiência', 6, 4, BlocoProficiencia, { compacto: true, ...D }),
  b('geral', 'dadosDeVida', 'Dados de vida', 6, 4, BlocoDadosDeVida, { compacto: true, ...D }),
  b('geral', 'inspiracao', 'Inspiração', 6, 4, BlocoInspiracao, { compacto: true, ...D }),
  b('geral', 'atributos', 'Atributos', 6, 8, BlocoAtributos),
  b('geral', 'resistencias', 'Testes de resistência', 6, 4, BlocoResistencias, D),
  b('geral', 'condicoes', 'Condições e concentração', 6, 8, BlocoCondicoes),
  // Combate
  b('combate', 'ataques', 'Ataques', 6, 8, BlocoAtaques),
  b('combate', 'classe', 'Recursos de classe', 6, 4, BlocoClasse, D),
  b('combate', 'forma', 'Forma Selvagem', 6, 8, BlocoFormaSelvagem, { disponivel: temRecursoDeForma }),
  // Perícias
  b('pericias', 'pericias', 'Perícias', 6, 6, BlocoPericias),
  b('pericias', 'proficiencias', 'Proficiências e defesas', 6, 6, BlocoProficiencias, D),
  // Magias (só para quem conjura)
  b('magias', 'conjuracao', 'Magias', 6, 12, BlocoConjuracao, { disponivel: (f) => f.conjuracao !== null || f.magiasDeTalento > 0 }),
  // Habilidades
  b('habilidades', 'habilidades', 'Habilidades e traços', 6, 12, BlocoHabilidades),
  b('habilidades', 'evolucao', 'Evolução', 6, 12, BlocoEvolucao),
  // Inventário
  b('inventario', 'itens', 'Itens', 6, 8, BlocoItens),
  b('inventario', 'moedas', 'Moedas', 6, 4, BlocoMoedas, D),
  b('inventario', 'carga', 'Carga', 6, 4, BlocoCarga, D),
  // História
  b('historia', 'identidade', 'Identidade', 6, 4, BlocoIdentidade, D),
  b('historia', 'objetivo', 'Objetivo e passado', 6, 8, BlocoObjetivo),
  b('historia', 'personalidade', 'Personalidade', 6, 8, BlocoPersonalidade),
  b('historia', 'aparencia', 'Aparência', 6, 4, BlocoAparencia, D),
  b('historia', 'anotacoes', 'Anotações', 6, 8, BlocoAnotacoes),
]

export function blocosDisponiveis(f: FichaCalculada): Bloco[] {
  return BLOCOS.filter((x) => !x.disponivel || x.disponivel(f))
}
