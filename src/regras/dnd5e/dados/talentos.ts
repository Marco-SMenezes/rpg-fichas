import type { Talento } from '../tipos'

/*
 * Talentos (regra opcional, LdJ p. 167–172): só o do SRD 5.1. Os outros vêm da nuvem, no livro `phb14`.
 * Resumos em palavras próprias.
 */

export const TALENTOS: Talento[] = [
  {
    id: 'imobilizador',
    nome: 'Imobilizador',
    pagina: 169,
    resumo: 'Vantagem para atacar quem você agarra e pode tentar imobilizar a criatura agarrada.',
    requisito: { texto: 'Força 13', atributos: ['for'], minimo: 13 },
  },
]

export const TALENTO_POR_ID: Record<string, Talento> = Object.fromEntries(TALENTOS.map((t) => [t.id, t]))
