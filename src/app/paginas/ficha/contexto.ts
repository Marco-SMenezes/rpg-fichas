import type { FichaCalculada } from '../../../regras/dnd5e/motor/ficha'
import type { Personagem } from '../../../regras/dnd5e/tipos'

export type DialogoFicha = 'descanso' | 'nivel'

export interface PropsBloco {
  p: Personagem
  /** Modo de jogo: o que é montar a ficha fica escondido ou só para ver. */
  jogando?: boolean
  f: FichaCalculada
  atualizar: (novo: Personagem) => void
  abrir: (dialogo: DialogoFicha) => void
  /** Sob XP automático e sem XP para o próximo nível (nem liberação do mestre): subir de nível fica travado. */
  travadoPeloXp: boolean
  /** Por que subir de nível ainda espera a resposta da campanha, ou null. */
  esperaDaCampanha: string | null
}
