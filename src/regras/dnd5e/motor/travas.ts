/** Travas do livro: quanto cabe em cada categoria de magia, o que pode entrar e sair, e quando. */
import { MAGIA_POR_ID } from '../dados/magias'
import { obterClasse } from '../dados'
import { encerrarLiberacao, gastarLiberacao, temLiberacao } from '../../liberacoes'
import { LIBERAR_COPIA, LIBERAR_MAGIAS } from '../campanha'
import type { Magia, Personagem } from '../tipos'
import { calcularFicha, regrasAtivas, regrasDeCalculo } from './ficha'
import {
  comMagias,
  contagemDeMagias,
  daListaDoPersonagem,
  magiasSempre,
  limitesDeMagia,
  magiasDoPersonagem,
  magiasValidas,
  nivelMaximoDeMagia,
  segredosMagicos,
} from './magias'

/**
 * De onde a mudança vem. `base` são as magias de quando a janela abriu: o que foi marcado depois disso ainda se desfaz.
 * `trocaDeTruque` é a opção da campanha.
 */
export type ContextoDeMagias =
  { tipo: 'criacao' } | { tipo: 'ficha'; base: Personagem['magias'] } | { tipo: 'nivel'; base: Personagem['magias']; trocaDeTruque?: boolean }

/** O mago (2014 e 2024) guarda as magias num grimório. */
export const temGrimorio = (p: Personagem) => p.classeId === 'mago' || p.classeId === 'mago-24'

/** Magias no grimório do mago por direito de nível: 6 no 1º e mais 2 por nível (LdJ p. 114). */
export function limiteDoGrimorio(p: Personagem): number | null {
  if (!temGrimorio(p)) return null
  // Versado em uma escola (LdJ 2024): as magias grátis não ocupam as vagas do grimório.
  const c = { nivel: p.nivel, escolhas: p.escolhasDeClasse ?? {}, proficiencia: 0, mod: { for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 } }
  return 6 + 2 * (p.nivel - 1) + regrasDeCalculo(p).reduce((n, r) => n + (r.grimorioExtra?.(c) ?? 0), 0)
}

/* ---------- Arcana Mística ---------- */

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

const arcanasNoCirculo = (p: Personagem, circulo: number) => magiasDoPersonagem(p).filter((m) => m.nivel === circulo && ehDaArcana(p, m)).length

/* ---------- Escola (Cavaleiro Arcano e Trapaceiro Arcano) ---------- */

/** Níveis em que uma magia pode vir de qualquer escola (LdJ p. 86 e 93). */
const NIVEIS_DE_ESCOLA_LIVRE = [3, 8, 14, 20]

export function regraDeEscola(p: Personagem): { escolas: string[]; livres: number } | null {
  const escolas = regrasAtivas(p).flatMap((r) => r.magias?.escolas ?? [])
  return escolas.length ? { escolas, livres: NIVEIS_DE_ESCOLA_LIVRE.filter((n) => n <= p.nivel).length } : null
}

const foraDaRegra = (p: Personagem, m: Magia) => {
  const regra = regraDeEscola(p)
  return !!regra && m.nivel > 0 && !regra.escolas.includes(m.escola)
}

/** Quantas magias de 1º círculo ou mais estão fora das escolas da subclasse. */
export function foraDaEscola(p: Personagem): number {
  return magiasDoPersonagem(p).filter((m) => foraDaRegra(p, m)).length
}

const nomesDasEscolas = (p: Personagem) => regraDeEscola(p)!.escolas.join(' e ')

/* ---------- Magias exigidas ---------- */

/**
 * As magias que a ficha é obrigada a manter (id da magia → quem exige): as de uma opção de classe já escolhida
 * e o truque que a subclasse sempre dá (Mãos Mágicas do Trapaceiro Arcano).
 */
export function magiasTravadas(
  classeId: string,
  subclasseId: string | null,
  nivel: number,
  escolhas: Record<string, string>,
): Record<string, string> {
  const classe = obterClasse(classeId)
  const sub = nivel >= classe.nivelSubclasse ? (classe.subclasses.find((s) => s.id === subclasseId) ?? null) : null
  const travadas: Record<string, string> = {}
  if (sub?.magias?.truqueFixo) travadas[sub.magias.truqueFixo] = sub.nome
  for (const e of [...(classe.escolhas ?? []), ...(sub?.escolhas ?? [])]) {
    const o = e.opcoes.find((x) => x.id === escolhas[e.id])
    if (o?.exigeMagia && e.nivel <= nivel) travadas[o.exigeMagia] = o.nome
  }
  return travadas
}

const exigidas = (p: Personagem) => magiasTravadas(p.classeId, p.subclasseId, p.nivel, p.escolhasDeClasse ?? {})

/* ---------- Círculo pelo caminho dos níveis ---------- */

/** Magias de direito e maior círculo em cada nível; só dependem da classe e da subclasse. */
const caminhos = new Map<string, { quantas: number; circulo: number }>()

function noNivel(p: Personagem, nivel: number): { quantas: number; circulo: number } {
  if (nivel < 1) return { quantas: 0, circulo: 0 }
  const chave = `${p.classeId}|${p.subclasseId}|${nivel}`
  let achado = caminhos.get(chave)
  if (!achado) {
    const c = calcularFicha({ ...p, nivel }).conjuracao
    // O grimório inclui as magias grátis de Versado (LdJ 2024), que chegam junto de cada círculo novo.
    achado = { quantas: limiteDoGrimorio({ ...p, nivel }) ?? c?.conhecidas ?? 0, circulo: c?.espacos.length ?? 0 }
    caminhos.set(chave, achado)
  }
  return achado
}

/** Quem conhece magias (ou tem grimório) ganha vagas aos poucos; quem prepara da lista inteira, não. */
const ganhaAosPoucos = (p: Personagem) => temGrimorio(p) || limitesDeMagia(p).conhecidas !== null

/**
 * Quantas magias de cada círculo (ou mais) a ficha tem e quantas cabem, contando só as vagas abertas desde que o círculo apareceu
 * e, para quem conhece magias, uma troca por subida de lá para cá. Copiadas e Arcana Mística ficam fora.
 */
export function limitesPorCirculo(p: Personagem): { circulo: number; tem: number; maximo: number }[] {
  if (!ganhaAosPoucos(p)) return []
  const copiadas = new Set(p.magias.filter((x) => x.copiada).map((x) => x.id))
  const minhas = magiasDoPersonagem(p).filter((m) => m.nivel > 0 && !copiadas.has(m.id) && !ehDaArcana(p, m))
  const maior = noNivel(p, p.nivel).circulo
  const niveis = Array.from({ length: p.nivel }, (_, i) => i + 1)
  const primeiroComVagas = niveis.find((n) => noNivel(p, n).quantas > 0) ?? p.nivel
  const limites: { circulo: number; tem: number; maximo: number }[] = []
  for (let circulo = 2; circulo <= maior; circulo++) {
    const desde = niveis.find((n) => noNivel(p, n).circulo >= circulo)!
    const novas = noNivel(p, p.nivel).quantas - noNivel(p, desde - 1).quantas
    const trocas = temGrimorio(p) ? 0 : Math.max(0, p.nivel - Math.max(desde, primeiroComVagas + 1) + 1)
    const maximo = Math.min(noNivel(p, p.nivel).quantas, novas + trocas)
    const tem = minhas.filter((m) => m.nivel >= circulo).length
    limites.push({ circulo, tem, maximo })
  }
  return limites
}

/** Os círculos em que a ficha passou do que cabe. */
export const excessoDeCirculo = (p: Personagem) => limitesPorCirculo(p).filter((x) => x.tem > x.maximo)

/* ---------- Marcar ---------- */

/** Por que a magia não pode entrar agora, ou null se pode. */
export function motivoParaMarcar(p: Personagem, id: string, ctx: ContextoDeMagias): string | null {
  const m = MAGIA_POR_ID[id]
  if (!m) return 'Magia desconhecida.'
  if (p.magias.some((x) => x.id === id)) return null
  if (magiasSempre(p).some((x) => x.id === id)) return 'Já está sempre preparada.'
  const limite = limitesDeMagia(p)
  const conta = contagemDeMagias(p)
  const naLista = daListaDoPersonagem(p, m)

  if (m.nivel === 0) {
    const max = limite.truques ?? 0
    if (!naLista && segredosMagicos(p) === 0) return 'Não é da sua lista de magias.'
    if (conta.truques >= max) return `Você já tem os ${max} truques deste nível.`
    const fixo = regrasAtivas(p).find((r) => r.magias?.truqueFixo)?.magias?.truqueFixo
    if (fixo && id !== fixo && !p.magias.some((x) => x.id === fixo) && conta.truques >= max - 1) {
      return `Guarde a última vaga de truque para ${MAGIA_POR_ID[fixo]?.nome ?? fixo}.`
    }
    return motivoDeSegredo(p, naLista, conta.segredos)
  }

  if (ehDaArcana(p, m)) {
    if (!circulosDeArcana(p).includes(m.nivel)) return `Arcana Mística de ${m.nivel}º círculo ainda não liberada.`
    if (!naLista) return 'Não é da sua lista de magias.'
    return arcanasNoCirculo(p, m.nivel) >= 1 ? `Arcana Mística: já há uma magia de ${m.nivel}º círculo.` : null
  }

  if (m.nivel > nivelMaximoDeMagia(p)) return `Você ainda não conjura magias de ${m.nivel}º círculo.`
  if (!naLista && segredosMagicos(p) === 0) return 'Não é da sua lista de magias.'
  const segredo = motivoDeSegredo(p, naLista, conta.segredos)
  if (segredo) return segredo
  if (limite.conhecidas !== null && conta.conhecidas >= limite.conhecidas) return `Você já tem as ${limite.conhecidas} magias conhecidas deste nível.`
  const grimorio = limiteDoGrimorio(p)
  if (grimorio !== null && conta.grimorio >= grimorio) return `O grimório já tem as ${grimorio} magias deste nível.`
  const regra = regraDeEscola(p)
  if (regra && foraDaRegra(p, m) && foraDaEscola(p) >= regra.livres) {
    return `Só ${regra.livres} ${regra.livres === 1 ? 'magia' : 'magias'} fora de ${nomesDasEscolas(p)} neste nível.`
  }
  const com = comMagias(p, [...p.magias, { id, preparada: false }])
  const circulo = excessoDeCirculo(com).find((x) => x.circulo <= m.nivel)
  if (circulo) return `Já são ${circulo.maximo} magias de ${circulo.circulo}º círculo ou mais, o máximo pelo caminho dos níveis.`
  return motivoDeEscolaNaTroca(com, ctx)
}

function motivoDeSegredo(p: Personagem, naLista: boolean, usados: number): string | null {
  const total = segredosMagicos(p)
  return !naLista && usados >= total ? `Segredos Mágicos: você já escolheu as ${total} magias de outras listas.` : null
}

/** Trocar uma magia da escola obrigatória por outra: a nova (ou uma das novas) também tem de ser da escola. */
function motivoDeEscolaNaTroca(depois: Personagem, ctx: ContextoDeMagias): string | null {
  if (ctx.tipo !== 'nivel' || !regraDeEscola(depois) || temLiberacao(depois, LIBERAR_MAGIAS)) return null
  const limite = limitesDeMagia(depois).conhecidas ?? 0
  if (contagemDeMagias(depois).conhecidas < limite) return null
  return trocaForaDaEscola(depois, ctx.base, depois.magias) ? `A magia que saiu era de ${nomesDasEscolas(depois)}: a nova também precisa ser.` : null
}

function trocaForaDaEscola(p: Personagem, antes: Personagem['magias'], novas: Personagem['magias']): boolean {
  const ids = new Set(novas.map((x) => x.id))
  const antigas = new Set(antes.map((x) => x.id))
  const magia = (x: { id: string }) => MAGIA_POR_ID[x.id]
  const saiuDaEscola = antes.some((x) => !ids.has(x.id) && (magia(x)?.nivel ?? 0) > 0 && !foraDaRegra(p, magia(x)!))
  if (!saiuDaEscola) return false
  return !novas.some((x) => !antigas.has(x.id) && (magia(x)?.nivel ?? 0) > 0 && !foraDaRegra(p, magia(x)!))
}

/* ---------- Desmarcar ---------- */

type Categoria = 'truque' | 'arcana' | 'grimorio' | 'conhecida' | 'lista'

function categoriaDe(p: Personagem, m: Magia): Categoria {
  if (m.nivel === 0) return 'truque'
  if (ehDaArcana(p, m)) return 'arcana'
  if (temGrimorio(p)) return 'grimorio'
  return limitesDeMagia(p).conhecidas !== null ? 'conhecida' : 'lista'
}

/** A magia está sobrando (passa de um limite ou não vale para a ficha): pode sair em qualquer contexto. */
function sobra(p: Personagem, m: Magia): boolean {
  if (magiasValidas(p, [{ id: m.id, preparada: false }]).length === 0) return true
  const limite = limitesDeMagia(p)
  const conta = contagemDeMagias(p)
  const categoria = categoriaDe(p, m)
  if (!daListaDoPersonagem(p, m) && conta.segredos > segredosMagicos(p)) return true
  if (categoria === 'truque') return conta.truques > (limite.truques ?? 0)
  if (categoria === 'arcana') return arcanasNoCirculo(p, m.nivel) > 1
  const regra = regraDeEscola(p)
  if (regra && foraDaRegra(p, m) && foraDaEscola(p) > regra.livres) return true
  if (excessoDeCirculo(p).some((x) => x.circulo <= m.nivel)) return true
  if (categoria === 'grimorio') return conta.grimorio > limiteDoGrimorio(p)! && !p.magias.find((x) => x.id === m.id)?.copiada
  return categoria === 'conhecida' && conta.conhecidas > limite.conhecidas!
}

/** Magias da referência que já saíram, na mesma categoria. */
function jaSairam(p: Personagem, base: Personagem['magias'], categoria: Categoria): number {
  const ids = new Set(p.magias.map((x) => x.id))
  return base.filter((x) => !ids.has(x.id) && MAGIA_POR_ID[x.id] && categoriaDe(p, MAGIA_POR_ID[x.id]!) === categoria).length
}

/** Por que a magia não pode sair agora, ou null se pode. */
export function motivoParaDesmarcar(p: Personagem, id: string, ctx: ContextoDeMagias): string | null {
  const m = MAGIA_POR_ID[id]
  if (!m || !p.magias.some((x) => x.id === id)) return null
  const exigida = exigidas(p)[id]
  if (exigida) return `Exigida por ${exigida}.`
  if (ctx.tipo === 'criacao' || temLiberacao(p, LIBERAR_MAGIAS)) return null
  if (!ctx.base.some((x) => x.id === id) || sobra(p, m)) return null
  const categoria = categoriaDe(p, m)
  if (categoria === 'lista') return null
  if (categoria === 'grimorio') return 'O que está no grimório não sai.'
  if (categoria === 'arcana') return 'A magia da Arcana Mística não se troca.'
  if (categoria === 'truque') {
    if (ctx.tipo !== 'nivel' || !ctx.trocaDeTruque) return 'Truque não se troca.'
    return jaSairam(p, ctx.base, categoria) >= 1 ? 'Só um truque pode ser trocado por subida de nível.' : null
  }
  if (ctx.tipo !== 'nivel') return 'Magia conhecida só se troca ao subir de nível.'
  return jaSairam(p, ctx.base, categoria) >= 1 ? 'Só uma troca de magia por subida de nível.' : null
}

/* ---------- Preparar ---------- */

/** Por que a magia não pode ser preparada agora. Desfazer a preparação é sempre livre. */
export function motivoParaPreparar(p: Personagem, id: string): string | null {
  const atual = p.magias.find((x) => x.id === id)
  const max = limitesDeMagia(p).preparadas
  if (!atual || atual.preparada || max === null) return null
  if (contagemDeMagias(p).preparadas < max) return null
  return max === 1 ? 'Você já preparou a magia deste nível.' : `Você já preparou as ${max} magias deste nível.`
}

/* ---------- Excessos ---------- */

function excessosDaArcana(p: Personagem): string[] {
  const liberados = circulosDeArcana(p)
  const minhas = magiasDoPersonagem(p).filter((m) => ehDaArcana(p, m))
  return Array.from(new Set(minhas.map((m) => m.nivel))).flatMap((circulo) => {
    const tem = arcanasNoCirculo(p, circulo)
    const max = liberados.includes(circulo) ? 1 : 0
    return tem > max ? [`Arcana Mística (${circulo}º) ${tem}/${max}: há magias a mais.`] : []
  })
}

/** O que já passa das regras, em frases para mostrar na tela. Vazio se está tudo certo. */
export function excessos(p: Personagem): string[] {
  const limite = limitesDeMagia(p)
  const conta = contagemDeMagias(p)
  const passou = (nome: string, tem: number, max: number | null) => (max !== null && tem > max ? [`${nome} ${tem}/${max}: há magias a mais.`] : [])
  const regra = regraDeEscola(p)
  const invalidas = p.magias.length - magiasValidas(p, p.magias).length
  return [
    ...passou('Truques', conta.truques, limite.truques),
    ...passou('Conhecidas', conta.conhecidas, limite.conhecidas),
    ...passou('Grimório', conta.grimorio, limiteDoGrimorio(p)),
    ...passou('Preparadas', conta.preparadas, limite.preparadas),
    ...excessosDaArcana(p),
    ...(segredosMagicos(p) > 0 ? passou('Segredos Mágicos', conta.segredos, segredosMagicos(p)) : []),
    ...(regra ? passou(`Fora de ${nomesDasEscolas(p)}`, foraDaEscola(p), regra.livres) : []),
    ...excessoDeCirculo(p).map((x) => `${x.circulo}º círculo ou mais ${x.tem}/${x.maximo}: há magias a mais.`),
    ...(invalidas > 0 ? [`${invalidas} ${invalidas === 1 ? 'magia não vale' : 'magias não valem'} para esta ficha.`] : []),
  ]
}

/* ---------- Subida de nível ---------- */

/**
 * Por que as magias não podem ficar assim depois da subida: `depois` é a ficha já no novo nível,
 * `antes` as magias que ela tinha e `novas` as escolhidas. Null se está tudo certo.
 */
export function problemaNasMagiasDoNivel(
  depois: Personagem,
  antes: Personagem['magias'],
  novas: Personagem['magias'],
  trocaDeTruque = false,
): string | null {
  const antiga = { ...depois, magias: antes }
  const nova = { ...depois, magias: novas }
  const ids = new Set(novas.map((x) => x.id))
  const antigas = new Set(antes.map((x) => x.id))
  if (ids.size !== novas.length) return 'Há magia repetida.'
  const livre = temLiberacao(depois, LIBERAR_MAGIAS)

  if (!livre) {
    const exigida = antes.find((x) => !ids.has(x.id) && exigidas(depois)[x.id])
    if (exigida) return `Exigida por ${exigidas(depois)[exigida.id]}.`
    // O que não vale mais para a ficha pode sair sem contar como troca.
    const sairam = magiasValidas(depois, antes)
      .filter((x) => !ids.has(x.id))
      .map((x) => MAGIA_POR_ID[x.id]!)
    const conta = contagemDeMagias(antiga)
    const limite = limitesDeMagia(depois)
    const quantas = (c: Categoria) => sairam.filter((m) => categoriaDe(antiga, m) === c).length
    const excesso = (tem: number, max: number | null) => (max === null ? 0 : Math.max(0, tem - max))
    if (quantas('truque') > excesso(conta.truques, limite.truques ?? 0) + (trocaDeTruque ? 1 : 0)) {
      return trocaDeTruque ? 'Só um truque pode ser trocado por subida de nível.' : 'Truque não se troca.'
    }
    if (quantas('grimorio') > excesso(conta.grimorio, limiteDoGrimorio(depois))) return 'O que está no grimório não sai.'
    if (quantas('conhecida') > excesso(conta.conhecidas, limite.conhecidas) + 1) return 'Só uma troca de magia por subida de nível.'
    if (sairam.some((m) => categoriaDe(antiga, m) === 'arcana' && arcanasNoCirculo(antiga, m.nivel) <= 1)) {
      return 'A magia da Arcana Mística não se troca.'
    }
  }

  for (const x of novas.filter((n) => !antigas.has(n.id))) {
    const motivo = motivoParaMarcar({ ...depois, magias: novas.filter((y) => y.id !== x.id) }, x.id, { tipo: 'criacao' })
    if (motivo) return `${MAGIA_POR_ID[x.id]?.nome ?? x.id}: ${motivo}`
  }
  const max = limitesDeMagia(depois).preparadas
  const preparadas = contagemDeMagias(nova).preparadas
  if (max !== null && preparadas > max && preparadas > contagemDeMagias(antiga).preparadas) return `Só dá para preparar ${max} magias neste nível.`
  if (!livre && trocaForaDaEscola(depois, antes, novas)) return `A magia que saiu era de ${nomesDasEscolas(depois)}: a nova também precisa ser.`
  return null
}

/* ---------- Cópia no grimório (LdJ p. 114) ---------- */

const semAcento = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '')

/** Ouro e horas para copiar: 50 po e 2 h por círculo, metade na escola da tradição (a partir do 2º nível). */
export function custoDaCopia(p: Personagem, id: string): { po: number; horas: number } {
  const m = MAGIA_POR_ID[id]
  const circulo = m?.nivel ?? 0
  const daTradicao = !!m && p.nivel >= 2 && semAcento(m.escola) === p.subclasseId
  return { po: (50 * circulo) / (daTradicao ? 2 : 1), horas: (2 * circulo) / (daTradicao ? 2 : 1) }
}

/** Por que a magia não pode ser copiada agora, ou null se pode. */
export function motivoParaCopiar(p: Personagem, id: string): string | null {
  const m = MAGIA_POR_ID[id]
  if (!temGrimorio(p)) return 'Só o mago copia magias para o grimório.'
  if (!temLiberacao(p, LIBERAR_COPIA)) return 'Peça ao mestre para liberar a cópia.'
  if (!m || m.nivel === 0 || !daListaDoPersonagem(p, m)) return 'Só dá para copiar magia de mago de 1º círculo ou mais.'
  if (p.magias.some((x) => x.id === id)) return 'Essa magia já está no grimório.'
  if (m.nivel > nivelMaximoDeMagia(p)) return `Você ainda não conjura magias de ${m.nivel}º círculo.`
  const falta = custoDaCopia(p, id).po - p.moedas.po
  return falta > 0 ? `Faltam ${falta} po. Troque outras moedas por ouro no inventário.` : null
}

export function copiarParaGrimorio(p: Personagem, id: string): Personagem {
  if (motivoParaCopiar(p, id)) return p
  const vaga = limitesDeMagia(p).preparadas
  const preparada = vaga === null || contagemDeMagias(p).preparadas < vaga
  return gastarLiberacao(
    {
      ...p,
      moedas: { ...p.moedas, po: p.moedas.po - custoDaCopia(p, id).po },
      magias: [...p.magias, { id, preparada, copiada: true, aprendidaNo: p.nivel }],
    },
    LIBERAR_COPIA,
  )
}

/** O jogador termina a edição que o mestre liberou. */
export function concluirEdicaoDeMagias(p: Personagem): Personagem {
  return encerrarLiberacao(p, LIBERAR_MAGIAS)
}
