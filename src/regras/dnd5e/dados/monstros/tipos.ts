/** Monstros do bestiário: os do SRD 5.1 (traduzidos) e os criados pelo mestre. */
import type { Atributo } from '../../tipos'

export interface TextoDeMonstro {
  nome: string
  texto: string
}

/** Papel de um personagem do mestre: inimigo e aliado entram no combate; NPC é só de consulta. */
export type PapelDePersonagem = 'inimigo' | 'aliado' | 'npc'

export interface Monstro {
  id: string
  nome: string
  /** Nome em inglês (SRD), para a busca. */
  nomeOriginal: string
  tamanho: string
  tipo: string
  subtipo: string
  tendencia: string
  ca: number
  caDescricao: string
  pv: number
  dadosDeVida: string
  deslocamento: string
  atributos: Record<Atributo, number>
  salvaguardas: Partial<Record<Atributo, number>>
  pericias: { nome: string; bonus: number }[]
  vulnerabilidades: string
  resistencias: string
  imunidades: string
  imunidadesACondicao: string
  sentidos: string
  idiomas: string
  nd: string
  xp: number
  tracos: TextoDeMonstro[]
  acoes: TextoDeMonstro[]
  acoesBonus: TextoDeMonstro[]
  reacoes: TextoDeMonstro[]
  lendarias: TextoDeMonstro[]
  descricaoLendaria: string
  foto?: string
  /** Só em blocos de 2024: o bônus de iniciativa impresso (sem ele, vale a Destreza). */
  iniciativa?: number
  /** Linha do tipo como o livro imprime ("Fera Média (exemplo), sem tendência"), no lugar da montada. */
  linhaDoTipo?: string
  equipamento?: string
  /** XP do monstro enfrentado no próprio covil, só para mostrar. */
  xpNoCovil?: number
  /** Só nos personagens do mestre (origem 'meu'); os do SRD são sempre inimigos e não têm o campo. */
  papel?: PapelDePersonagem
  /** Só nos personagens do mestre: classe de um NPC ou aliado (Mago, Guerreiro...). */
  classe?: string
  /** Só nos personagens feitos por raça, classe e nível: o pedido que o motor usou, para refazer. */
  geradoPor?: {
    edicao: '2014' | '2024'
    racaId: string
    subracaId: string | null
    classeId: string
    antecedenteId: string
    nivel: number
    subclasseId: string | null
  }
  origem: 'srd' | 'meu'
  criadoEm: string
  atualizadoEm: string
}

export const TIPOS_DE_MONSTRO = [
  'Aberração',
  'Besta',
  'Celestial',
  'Constructo',
  'Dragão',
  'Elemental',
  'Fada',
  'Corruptor',
  'Gigante',
  'Humanoide',
  'Monstruosidade',
  'Limo',
  'Planta',
  'Morto-vivo',
]
