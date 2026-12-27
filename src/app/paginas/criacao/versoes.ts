import { edicaoDoItem } from '../../../regras/dnd5e/edicoes'
import { NOME_ATRIBUTO } from '../../../regras/dnd5e/dados/atributos'
import type { Antecedente, Classe, Raca } from '../../../regras/dnd5e/tipos'

type Item = { id: string; fonte?: Parameters<typeof edicaoDoItem>[0]['fonte'] }

/** Item com as versões que existem dele: a de E5 (2014) e a de E5.5 (2024), quando há as duas. */
export interface GrupoDeVersoes<T> {
  chave: string
  versoes: T[]
}

/**
 * Junta o item de 2024 (id com sufixo `-24`) com o de 2014 de mesmo id, para o jogador escolher entre as duas
 * versões. Item sem par fica sozinho. A ordem da lista é mantida (o grupo fica onde está o primeiro item) e,
 * dentro do grupo, a E5 vem antes da E5.5.
 */
export function agruparPorVersao<T extends Item>(lista: T[]): GrupoDeVersoes<T>[] {
  const porId = new Map(lista.map((x) => [x.id, x]))
  const grupos: GrupoDeVersoes<T>[] = []
  const indice = new Map<string, GrupoDeVersoes<T>>()
  for (const item of lista) {
    const base = item.id.endsWith('-24') && edicaoDoItem(item) === '2024' && porId.has(item.id.slice(0, -3)) ? item.id.slice(0, -3) : item.id
    let g = indice.get(base)
    if (!g) {
      g = { chave: base, versoes: [] }
      indice.set(base, g)
      grupos.push(g)
    }
    g.versoes.push(item)
  }
  for (const g of grupos) g.versoes.sort((a, b) => Number(edicaoDoItem(a) === '2024') - Number(edicaoDoItem(b) === '2024'))
  return grupos
}

const norma = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
const so = (nomes: string[], outros: string[]) => {
  const t = new Set(outros.map(norma))
  return [...new Set(nomes)].filter((n) => !t.has(norma(n)))
}
const lista = (nomes: string[]) => (nomes.length > 3 ? `${nomes.slice(0, 3).join(', ')} e mais ${nomes.length - 3}` : nomes.join(', '))

/** O que cada versão tem de próprio, para mostrar embaixo dela. */
export interface DiferencasDeVersoes {
  e5: string[]
  e55: string[]
}

function dosNomes(antigo: string[], novo: string[], d: DiferencasDeVersoes) {
  const so14 = so(antigo, novo)
  const so24 = so(novo, antigo)
  if (so14.length) d.e5.push(`Só nesta: ${lista(so14)}`)
  if (so24.length) d.e55.push(`Só nesta: ${lista(so24)}`)
}

const vazio = (): DiferencasDeVersoes => ({ e5: [], e55: [] })

/** O que muda de uma versão da classe para a outra, lido dos dados dos dois livros. */
export function diferencasDaClasse(c14: Classe, c24: Classe): DiferencasDeVersoes {
  const d = vazio()
  if (c14.dadoDeVida !== c24.dadoDeVida) {
    d.e5.push(`Dado de vida d${c14.dadoDeVida}`)
    d.e55.push(`Dado de vida d${c24.dadoDeVida}`)
  }
  const r = (c: Classe) => c.resistencias.map((a) => NOME_ATRIBUTO[a]).join(' e ')
  if (r(c14) !== r(c24)) {
    d.e5.push(`Resistências: ${r(c14)}`)
    d.e55.push(`Resistências: ${r(c24)}`)
  }
  if (c14.nivelSubclasse !== c24.nivelSubclasse) {
    d.e5.push(`${c14.nomeSubclasse} no nível ${c14.nivelSubclasse}`)
    d.e55.push(`${c24.nomeSubclasse} no nível ${c24.nivelSubclasse}`)
  }
  dosNomes(c14.habilidades.map((h) => h.nome), c24.habilidades.map((h) => h.nome), d)
  return d
}

export function diferencasDaEspecie(e14: Raca, e24: Raca): DiferencasDeVersoes {
  const d = vazio()
  if (e14.deslocamento !== e24.deslocamento) {
    d.e5.push(`Deslocamento ${String(e14.deslocamento).replace('.', ',')} m`)
    d.e55.push(`Deslocamento ${String(e24.deslocamento).replace('.', ',')} m`)
  }
  d.e5.push('Aumentos de atributo na espécie')
  d.e55.push('Aumentos de atributo no antecedente')
  dosNomes(e14.tracos.map((t) => t.nome), e24.tracos.map((t) => t.nome), d)
  return d
}

export function diferencasDoAntecedente(a14: Antecedente, a24: Antecedente, somaAtributos = true): DiferencasDeVersoes {
  const d = vazio()
  d.e5.push(`Característica: ${a14.caracteristica.nome}`)
  d.e55.push(`Característica: ${a24.caracteristica.nome}`)
  if (a24.talento) d.e55.push(somaAtributos ? 'Dá aumentos de atributo e um talento de Origem' : 'Dá um talento de Origem')
  return d
}
