/**
 * Formatação simples das anotações. O texto guardado é texto puro; aqui ele vira uma árvore
 * (blocos e trechos) que a tela desenha com elementos React, sem HTML cru.
 */

import { normalizar } from './busca'
import { marcarTermos, type IndiceDeTermos, type Termo } from './termos'

/** Com o que `@Nome` e `[[Título]]` podem se ligar. */
export interface Alvos {
  personagens: { nome: string; href: string }[]
  notas: { titulo: string; href: string }[]
  /** Termos do jogo (magias, condições, monstros) que viram botão de resumo. */
  termos?: IndiceDeTermos
}

/** `link`: menção a personagem ou anotação (href null = nome ou título que não existe). */
/** `termo`: magia, condição ou monstro do livro, que abre o resumo. */
export type Trecho =
  | { t: 'termo'; v: string; termo: Termo }
  | { t: 'texto'; v: string }
  | { t: 'link'; v: string; href: string | null }
  | { t: 'negrito'; filhos: Trecho[] }
  | { t: 'italico'; filhos: Trecho[] }

export interface ItemDeLista {
  filhos: Trecho[]
  /** undefined = item comum; boolean = caixa de marcar (marcada ou não). */
  marcado?: boolean
  /** Linha do texto original, para alternar a caixa. */
  linha: number
}

/** `imagem`: foto ou mapa guardado com a anotação (`![legenda](img:ID)` numa linha só). */
export type Bloco =
  | { t: 'imagem'; id: string; legenda: string }
  | { t: 'titulo'; nivel: 1 | 2 | 3; filhos: Trecho[] }
  | { t: 'paragrafo'; filhos: Trecho[] }
  | { t: 'lista'; ordenada: boolean; itens: ItemDeLista[] }

/** Negrito (`**x**`) e itálico (`*x*`), um dentro do outro. */
export function lerTrechos(texto: string, alvos?: Alvos): Trecho[] {
  const saida: Trecho[] = []
  const puro = (v: string): Trecho[] => (alvos ? ligar(v, alvos) : [{ t: 'texto', v }])
  let resto = texto
  const acha = /\*\*(?=\S)([^]*?\S)\*\*|\*(?=[^\s*])([^*]*?[^\s*])\*/
  for (;;) {
    const m = acha.exec(resto)
    if (!m) break
    if (m.index > 0) saida.push(...puro(resto.slice(0, m.index)))
    if (m[1] !== undefined) saida.push({ t: 'negrito', filhos: lerTrechos(m[1], alvos) })
    else saida.push({ t: 'italico', filhos: lerTrechos(m[2] ?? '', alvos) })
    resto = resto.slice(m.index + m[0].length)
  }
  if (resto) saida.push(...puro(resto))
  return saida
}

const ANTES_DO_ARROBA = /[\s([{"'“-]/

/** Troca `[[Título]]` e `@Nome` (o maior nome conhecido que bater) por links. */
function ligar(texto: string, alvos: Alvos): Trecho[] {
  const saida: Trecho[] = []
  let corrente = ''
  const soltar = () => {
    if (!corrente) return
    if (alvos.termos) {
      for (const p of marcarTermos(corrente, alvos.termos)) saida.push('termo' in p ? { t: 'termo', v: p.v, termo: p.termo } : { t: 'texto', v: p.v })
    } else saida.push({ t: 'texto', v: corrente })
    corrente = ''
  }
  const nomes = [...alvos.personagens].sort((a, b) => b.nome.length - a.nome.length)
  let i = 0
  while (i < texto.length) {
    if (texto.startsWith('[[', i)) {
      const fim = texto.indexOf(']]', i + 2)
      const titulo = fim > i + 2 ? texto.slice(i + 2, fim) : ''
      if (titulo && !titulo.includes('\n') && !titulo.includes('[')) {
        const alvo = alvos.notas.find((n) => normalizar(n.titulo.trim()) === normalizar(titulo.trim()))
        soltar()
        saida.push({ t: 'link', v: titulo.trim(), href: alvo?.href ?? null })
        i = fim + 2
        continue
      }
    }
    if (texto[i] === '@' && (i === 0 || ANTES_DO_ARROBA.test(texto[i - 1] ?? ''))) {
      const resto = normalizar(texto.slice(i + 1))
      const alvo = nomes.find((p) => {
        const n = normalizar(p.nome.trim())
        return n && resto.startsWith(n) && !/[\p{L}\p{N}]/u.test(resto[n.length] ?? ' ')
      })
      if (alvo) {
        const tam = alvo.nome.trim().length
        soltar()
        saida.push({ t: 'link', v: texto.slice(i, i + 1 + tam), href: alvo.href })
        i += 1 + tam
        continue
      }
    }
    corrente += texto[i]
    i++
  }
  soltar()
  return saida
}

const IMAGEM = /^\s*!\[([^\]]*)\]\(img:([\w-]+)\)\s*$/
const TITULO = /^(#{1,3})\s+(.*\S)\s*$/
const MARCADOR = /^\s*(?:[-*]|\d+[.)])\s+/
const ITEM = /^\s*(?:([-*])|\d+[.)])\s+(?:\[( |x|X)\]\s+)?(.*)$/

export function lerBlocos(texto: string, alvos?: Alvos): Bloco[] {
  const linhas = texto.split('\n')
  const blocos: Bloco[] = []
  let paragrafo: string[] = []
  const fecharParagrafo = () => {
    if (paragrafo.length) blocos.push({ t: 'paragrafo', filhos: lerTrechos(paragrafo.join('\n'), alvos) })
    paragrafo = []
  }
  linhas.forEach((linha, i) => {
    if (!linha.trim()) return fecharParagrafo()
    const foto = IMAGEM.exec(linha)
    if (foto) {
      fecharParagrafo()
      blocos.push({ t: 'imagem', id: foto[2] ?? '', legenda: foto[1] ?? '' })
      return
    }
    const titulo = TITULO.exec(linha)
    if (titulo) {
      fecharParagrafo()
      blocos.push({ t: 'titulo', nivel: (titulo[1] ?? '').length as 1 | 2 | 3, filhos: lerTrechos(titulo[2] ?? '', alvos) })
      return
    }
    const item = MARCADOR.test(linha) ? ITEM.exec(linha) : null
    if (item) {
      fecharParagrafo()
      const ordenada = !item[1]
      const ultimo = blocos[blocos.length - 1]
      const novo: ItemDeLista = {
        filhos: lerTrechos(item[3] ?? '', alvos),
        linha: i,
        ...(item[2] !== undefined ? { marcado: item[2] !== ' ' } : {}),
      }
      if (ultimo?.t === 'lista' && ultimo.ordenada === ordenada) ultimo.itens.push(novo)
      else blocos.push({ t: 'lista', ordenada, itens: [novo] })
      return
    }
    paragrafo.push(linha)
  })
  fecharParagrafo()
  return blocos
}

/** Marca ou desmarca a caixa da linha dada (0 = primeira linha). Devolve o texto novo. */
export function alternarCaixa(texto: string, linha: number): string {
  const linhas = texto.split('\n')
  const atual = linhas[linha]
  if (atual === undefined) return texto
  linhas[linha] = atual.replace(/\[( |x|X)\]/, (_, c: string) => (c === ' ' ? '[x]' : '[ ]'))
  return linhas.join('\n')
}

export type Formato = 'negrito' | 'italico' | 'titulo' | 'lista' | 'caixa'

/** Aplica um formato à seleção [ini, fim) do texto; devolve o texto e a seleção nova. */
export function aplicarFormato(texto: string, ini: number, fim: number, formato: Formato): { texto: string; ini: number; fim: number } {
  if (formato === 'negrito' || formato === 'italico') {
    const m = formato === 'negrito' ? '**' : '*'
    const miolo = texto.slice(ini, fim)
    const cercado = texto.slice(ini - m.length, ini) === m && texto.slice(fim, fim + m.length) === m && m === '**'
    if (cercado) {
      return { texto: texto.slice(0, ini - m.length) + miolo + texto.slice(fim + m.length), ini: ini - m.length, fim: fim - m.length }
    }
    return { texto: texto.slice(0, ini) + m + miolo + m + texto.slice(fim), ini: ini + m.length, fim: fim + m.length }
  }
  const prefixo = formato === 'titulo' ? '## ' : formato === 'lista' ? '- ' : '- [ ] '
  const comeco = texto.lastIndexOf('\n', ini - 1) + 1
  let fimLinha = texto.indexOf('\n', Math.max(fim, ini))
  if (fimLinha < 0) fimLinha = texto.length
  const bloco = texto.slice(comeco, fimLinha)
  const tira = /^(?:#{1,3}\s+|(?:[-*]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)/
  const novo = bloco
    .split('\n')
    .map((l) => prefixo + l.replace(tira, ''))
    .join('\n')
  return { texto: texto.slice(0, comeco) + novo + texto.slice(fimLinha), ini: comeco, fim: comeco + novo.length }
}

export function marcaDeImagem(id: string, legenda: string): string {
  return `![${legenda
    .replace(/[\][\n]/g, '')
    .replace(/\s+/g, ' ')
    .trim()}](img:${id})`
}

/** Tira do texto a linha que mostra a imagem (ao apagar a imagem). */
export function tirarImagem(texto: string, id: string): string {
  return texto
    .split('\n')
    .filter((l) => !(IMAGEM.exec(l)?.[2] === id))
    .join('\n')
}
