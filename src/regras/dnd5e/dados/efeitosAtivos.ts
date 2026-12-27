/**
 * Efeitos temporários que a ficha soma sozinha enquanto estão ligados: magias de aliados (Bênção),
 * magias de defesa (Escudo da Fé) e auras. Acabam ao descansar ou quando a pessoa desliga.
 */
import type { VantagemDeTraco } from '../tipos'

export type RolagemComExtra = 'ataque' | 'resistencia' | 'teste'

export interface EfeitoAtivoDef {
  id: string
  nome: string
  /** De onde vem (magia, habilidade). */
  origem: string
  resumo: string
  /** Bônus somado na CA. */
  ca?: number
  /** CA de 13 + Des quando está sem armadura (Armadura Arcana). */
  caBase13?: boolean
  /** A CA não fica abaixo deste valor (Pele-Casca: 17). */
  caMinima?: number
  /** O piso da ficha de 2024, quando muda. */
  caMinima2024?: number
  /** O deslocamento vale o dobro. */
  dobraDeslocamento?: boolean
  /** Dura horas: o descanso curto não o encerra. */
  atravessaDescansoCurto?: boolean
  /** Bônus fixo somado em todas as resistências. */
  resistencias?: number
  /** Dado (ou valor) somado em cada rolagem destes tipos; negativo desconta. `{v}` vira o valor escolhido. */
  d20?: { em: RolagemComExtra[]; expressao: string; /** Só vale nestas perícias (ids). */ pericias?: string[] }
  /** Vantagens em d20 enquanto o efeito está ligado (a rolagem já sai com vantagem). */
  vantagem?: VantagemDeTraco[]
  /** O número que a pessoa escolhe (lado do dado da Inspiração, bônus da Aura). */
  valor?: { rotulo: string; opcoes: number[]; padrao: number }
}

export const EFEITOS_ATIVOS: EfeitoAtivoDef[] = [
  {
    id: 'bencao',
    nome: 'Bênção',
    origem: 'Bênção (magia)',
    resumo: '+1d4 nas jogadas de ataque e nas resistências.',
    d20: { em: ['ataque', 'resistencia'], expressao: '+1d4' },
  },
  {
    id: 'perdicao',
    nome: 'Perdição',
    origem: 'Perdição (magia)',
    resumo: '−1d4 nas jogadas de ataque e nas resistências.',
    d20: { em: ['ataque', 'resistencia'], expressao: '-1d4' },
  },
  {
    id: 'orientacao',
    nome: 'Orientação',
    origem: 'Orientação (truque)',
    resumo: '+1d4 em um teste de habilidade; desligue depois de usar.',
    d20: { em: ['teste'], expressao: '+1d4' },
  },
  {
    id: 'inspiracao-bardo',
    nome: 'Inspiração de Bardo recebida',
    origem: 'Inspiração de Bardo',
    resumo: 'Um dado para somar em um ataque, teste ou resistência; desligue depois de usar.',
    d20: { em: ['ataque', 'resistencia', 'teste'], expressao: '+1d{v}' },
    valor: { rotulo: 'Dado da inspiração', opcoes: [6, 8, 10, 12], padrao: 6 },
  },
  {
    id: 'aura-de-protecao',
    nome: 'Aura de Proteção de um aliado',
    origem: 'Aura de Proteção (Paladino aliado)',
    resumo: 'Soma o Carisma do Paladino em todas as resistências, perto dele.',
    resistencias: 1,
    valor: { rotulo: 'Bônus nas resistências', opcoes: [1, 2, 3, 4, 5], padrao: 2 },
  },
  {
    id: 'arma-sagrada',
    nome: 'Arma Sagrada',
    origem: 'Canalizar Divindade (Paladino)',
    resumo: 'Soma o Carisma nas jogadas de ataque com a arma por 10 minutos.',
    d20: { em: ['ataque'], expressao: '+{v}' },
    valor: { rotulo: 'Bônus de Carisma', opcoes: [1, 2, 3, 4, 5], padrao: 3 },
  },
  {
    id: 'ataque-dirigido',
    nome: 'Ataque Dirigido',
    origem: 'Canalizar Divindade (Guerra)',
    resumo: '+10 numa jogada de ataque, seu ou, pela Bênção do Deus da Guerra, de um aliado; desligue depois de usar.',
    d20: { em: ['ataque'], expressao: '+10' },
  },
  {
    id: 'emissario-da-paz',
    nome: 'Emissário da Paz',
    origem: 'Canalizar Divindade (Redenção)',
    resumo: '+5 nos testes de Persuasão por 10 minutos.',
    d20: { em: ['teste'], expressao: '+5', pericias: ['persuasao'] },
  },
  {
    id: 'atleta-inigualavel',
    nome: 'Atleta Inigualável',
    origem: 'Canalizar Divindade (Glória)',
    resumo: 'Vantagem em Atletismo e Acrobacia e +3 m em saltos por 1 hora.',
    vantagem: [{ em: 'teste', pericias: ['atletismo', 'acrobacia'] }],
  },
  { id: 'escudo-da-fe', nome: 'Escudo da Fé', origem: 'Escudo da Fé (magia)', resumo: '+2 na CA.', ca: 2 },
  { id: 'escudo-arcano', nome: 'Escudo Arcano', origem: 'Escudo Arcano (magia)', resumo: '+5 na CA até o início do seu próximo turno.', ca: 5 },
  {
    id: 'velocidade',
    nome: 'Velocidade',
    origem: 'Velocidade (magia)',
    resumo: '+2 na CA, vantagem em resistências de Destreza e deslocamento dobrado.',
    vantagem: [{ em: 'resistencia', atributos: ['des'] }],
    dobraDeslocamento: true,
    ca: 2,
  },
  { id: 'pele-casca', nome: 'Pele-Casca', origem: 'Pele-Casca (magia)', resumo: 'A CA não fica abaixo de 16 (17 na ficha de 2024), seja qual for a armadura.', caMinima: 16, caMinima2024: 17 },
  { id: 'armadura-arcana', nome: 'Armadura Arcana', origem: 'Armadura Arcana (magia)', resumo: 'Sem armadura, a CA vira 13 + Des.', caBase13: true, atravessaDescansoCurto: true },
]

export const EFEITO_ATIVO_POR_ID: Record<string, EfeitoAtivoDef> = Object.fromEntries(EFEITOS_ATIVOS.map((e) => [e.id, e]))
