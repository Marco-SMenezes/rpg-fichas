/** Travas do livro: quanto cabe em cada categoria de magia, o que pode entrar e sair, e quando. */
import type { Magia, Personagem } from '../tipos'
import { regrasAtivas } from './ficha'
import { contagemDeMagias, limitesDeMagia, magiasDoPersonagem } from './magias'

/** Magias no grimório do mago por direito de nível: 6 no 1º e mais 2 por nível (LdJ p. 114). */
export function limiteDoGrimorio(p: Personagem): number | null {
  return p.classeId === 'mago' ? 6 + 2 * (p.nivel - 1) : null
}

/** Círculos acima dos espaços de pacto: a Arcana Mística começa no 6º. */
const PRIMEIRO_CIRCULO_DA_ARCANA = 6

/** Círculos da Arcana Mística que o personagem já tem: uma magia em cada (LdJ p. 59). */
export function circulosDeArcana(p: Personagem): number[] {
  const ate = Math.max(0, ...regrasAtivas(p).map((r) => r.magias?.nivelMaximoExtra?.(p.nivel) ?? 0))
  return Array.from({ length: Math.max(0, ate - PRIMEIRO_CIRCULO_DA_ARCANA + 1) }, (_, i) => PRIMEIRO_CIRCULO_DA_ARCANA + i)
}

/** A magia ocupa uma vaga da Arcana Mística, e não das conhecidas. */
export function ehDaArcana(p: Personagem, m: Magia): boolean {
  return m.nivel >= PRIMEIRO_CIRCULO_DA_ARCANA && regrasAtivas(p).some((r) => r.magias?.nivelMaximoExtra)
}

function excessosDaArcana(p: Personagem): string[] {
  const liberados = circulosDeArcana(p)
  const minhas = magiasDoPersonagem(p).filter((m) => ehDaArcana(p, m))
  return Array.from(new Set(minhas.map((m) => m.nivel))).flatMap((circulo) => {
    const tem = minhas.filter((m) => m.nivel === circulo).length
    const max = liberados.includes(circulo) ? 1 : 0
    return tem > max ? [`Arcana Mística (${circulo}º) ${tem}/${max}: há magias a mais.`] : []
  })
}

/** O que já passa das regras, em frases para mostrar na tela. Vazio se está tudo certo. */
export function excessos(p: Personagem): string[] {
  const limite = limitesDeMagia(p)
  const conta = contagemDeMagias(p)
  const grimorio = limiteDoGrimorio(p)
  const passou = (nome: string, tem: number, max: number | null) => (max !== null && tem > max ? [`${nome} ${tem}/${max}: há magias a mais.`] : [])
  return [
    ...passou('Truques', conta.truques, limite.truques),
    ...passou('Conhecidas', conta.conhecidas, limite.conhecidas),
    ...passou('Grimório', conta.grimorio, grimorio),
    ...passou('Preparadas', conta.preparadas, limite.preparadas),
    ...excessosDaArcana(p),
  ]
}
