/**
 * Habilidades de classe que entram nas rolagens: dano extra no ataque (Destruição Divina, Golpe Divino,
 * Marca do Caçador), curas e reduções com dado (Retomar o Fôlego, Defletir Projéteis) e Evasão. Puro, para testar.
 */
import { dadoDeInspiracao } from '../dados/bardo'
import type { ArmasDoEfeito, DicaDeAtaque } from '../tipos'
import type { Ataque } from './ficha'

export interface DanoExtra {
  id: string
  nome: string
  /** Dados somados ao dano (e dobrados no crítico). */
  expressao: string
  detalhe: string
  /** Gasta um espaço de magia: o dano cresce com o nível dele. */
  porEspaco?: { minimo: number; maximo: number; dadosBase: number; maximoDeDados: number }
  /** Dado a mais contra um tipo de alvo (mortos-vivos e corruptores). */
  contra?: { rotulo: string; expressao: string }
  /** Já vem marcado (efeito que vale em todo ataque). */
  marcado?: boolean
  /** Soma na jogada de ataque quando é usado (−5 de trocar precisão por dano). */
  ataque?: number
  /** Só aparece nos ataques com este tipo de arma. */
  armas?: ArmasDoEfeito
  proficiente?: boolean
}

const semAcento = (t: string) =>
  t
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()

/** O efeito vale neste ataque? `armas` olha a arma (Pesada, à distância, corpo a corpo); `tipos`, o tipo de dano. */
export function efeitoServeAoAtaque(
  a: Pick<Ataque, 'propriedades' | 'tipoDano' | 'aDistancia' | 'proficiente' | 'arremessada'>,
  filtro: { armas?: ArmasDoEfeito; tipos?: string[]; proficiente?: boolean; ataque?: number },
): boolean {
  if (filtro.proficiente && !a.proficiente) return false
  if (filtro.armas === 'pesada' && !a.propriedades.includes('pesada')) return false
  if (filtro.armas === 'distancia' && (!a.aDistancia || a.arremessada)) return false
  // Trocar ataque por dano com arma pesada (Mestre de Armas Grandes de 2014) é só no corpo a corpo.
  if (filtro.armas === 'pesada' && (filtro.ataque ?? 0) < 0 && a.aDistancia) return false
  if (filtro.armas === 'corpo' && a.aDistancia) return false
  if (filtro.tipos?.length && !filtro.tipos.map(semAcento).includes(semAcento(a.tipoDano))) return false
  return true
}

/** Os lembretes de livro que cabem neste ataque. */
export const dicasDoAtaque = (a: Ataque, dicas: DicaDeAtaque[]): DicaDeAtaque[] => dicas.filter((d) => efeitoServeAoAtaque(a, d))

export interface AcaoRolavel {
  id: string
  nome: string
  expressao: string
  detalhe: string
  /** O resultado volta como PV para você. */
  cura?: boolean
  /** Recurso de classe que a ação gasta. */
  recursoId?: string
}

export interface ContextoDeCombate {
  classeId: string
  subclasseId: string | null
  nivel: number
  modDes: number
  modCar: number
  concentracao: string | null
}

export function danosExtrasDe(c: ContextoDeCombate): DanoExtra[] {
  const lista: DanoExtra[] = []
  if (c.classeId === 'paladino' && c.nivel >= 2) {
    lista.push({
      id: 'destruicao-divina',
      nome: 'Destruição Divina',
      expressao: '2d8',
      detalhe: 'Gasta um espaço de magia: 2d8 radiante, +1d8 por nível do espaço acima do 1º (máximo 5d8).',
      porEspaco: { minimo: 1, maximo: 5, dadosBase: 2, maximoDeDados: 5 },
      armas: 'corpo',
      contra: { rotulo: 'Morto-vivo ou corruptor', expressao: '1d8' },
    })
  }
  if (c.classeId === 'paladino' && c.nivel >= 11) {
    lista.push({
      id: 'destruicao-aprimorada',
      nome: 'Destruição Divina Aprimorada',
      expressao: '1d8',
      detalhe: '+1d8 radiante em todo acerto corpo a corpo com arma.',
      marcado: true,
      armas: 'corpo',
    })
  }
  if (c.classeId === 'clerigo' && c.subclasseId === 'vida' && c.nivel >= 8) {
    lista.push({
      id: 'golpe-divino',
      nome: 'Golpe Divino',
      expressao: c.nivel >= 14 ? '2d8' : '1d8',
      detalhe: 'Uma vez por turno, ao acertar com arma: radiante.',
    })
  }
  if (c.concentracao === 'marca-do-cacador') {
    lista.push({
      id: 'marca-do-cacador',
      nome: 'Marca do Caçador',
      expressao: '1d6',
      detalhe: 'Contra a criatura marcada: +1d6 do tipo da arma.',
      marcado: true,
    })
  }
  // Bruxaria (2014) e Danação (2024): como a Marca do Caçador, valem pela concentração.
  const maldicao = c.concentracao === 'bruxaria' ? 'Bruxaria' : c.concentracao === 'danacao-24' ? 'Danação' : null
  if (maldicao) {
    lista.push({
      id: c.concentracao!,
      nome: maldicao,
      expressao: '1d6',
      detalhe: 'Contra o alvo amaldiçoado: +1d6 necrótico em cada acerto.',
      marcado: true,
    })
  }
  // Marca do Predador (2024): a magia é o que vale, não a classe; no 20º nível do guardião o dado vira d10.
  if (c.concentracao === 'marca-do-predador-24') {
    const dado = c.classeId === 'guardiao-24' && c.nivel >= 20 ? '1d10' : '1d6'
    lista.push({
      id: 'marca-do-predador-24',
      nome: 'Marca do Predador',
      expressao: dado,
      detalhe: `Contra a criatura marcada: +${dado} de energia.`,
      marcado: true,
    })
  }
  return lista
}

/** Quantos dados a Destruição Divina rola com um espaço do nível dado. */
export const dadosDaDestruicao = (nivelDoEspaco: number, d: NonNullable<DanoExtra['porEspaco']>): number =>
  Math.min(d.maximoDeDados, d.dadosBase + Math.max(0, nivelDoEspaco - d.minimo))

/** Classes de 2024 vêm com o sufixo `-24` (monge-24); as regras de combate tratam as duas edições. */
const semEdicao = (classeId: string): string => classeId.replace(/-24$/, '')

export function acoesRolaveisDe(c: ContextoDeCombate): AcaoRolavel[] {
  const lista: AcaoRolavel[] = []
  const classe = semEdicao(c.classeId)
  const de2024 = c.classeId.endsWith('-24')
  if (classe === 'guerreiro') {
    lista.push({
      id: 'retomar-folego',
      nome: 'Retomar o Fôlego',
      expressao: `1d10+${c.nivel}`,
      detalhe: 'Ação bônus: recupera estes PV.',
      cura: true,
      recursoId: de2024 ? 'folego24' : 'folego',
    })
  }
  if (classe === 'monge' && c.nivel >= 3) {
    lista.push({
      id: 'defletir-projeteis',
      nome: de2024 ? 'Defletir Ataques' : 'Defletir Projéteis',
      expressao: `1d10+${c.modDes + c.nivel}`.replace('+-', '-'),
      detalhe: de2024
        ? 'Reação: reduz o dano de um ataque que cause dano de concussão, cortante ou perfurante. Se zerar, gaste 1 Ponto de Foco para redirecionar.'
        : 'Reação: reduz o dano de um ataque à distância. Se zerar, gaste 1 chi para devolver.',
    })
  }
  if (classe === 'bardo') {
    lista.push({
      id: 'inspiracao-bardo',
      nome: 'Inspiração de Bardo',
      expressao: `1${dadoDeInspiracao(c.nivel)}`,
      detalhe: 'Dado entregue a um aliado (ação bônus).',
      recursoId: de2024 ? undefined : 'inspiracao-bardo',
    })
  }
  return lista
}

/** Evasão: sucesso na resistência de Destreza contra dano pela metade = nenhum dano, falha = metade. */
export const temEvasao = (c: Pick<ContextoDeCombate, 'classeId' | 'nivel'>): boolean =>
  (semEdicao(c.classeId) === 'monge' || semEdicao(c.classeId) === 'ladino') && c.nivel >= 7
