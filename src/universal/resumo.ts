/** O que uma ficha personalizada mostra no resumo da lista de personagens. Função pura. */
import { atualDoRecurso, calcularFichaLivre, type FichaLivre, type Modelo } from './modelo'

export interface ResumoDaFicha {
  /** Primeiro texto curto preenchido (um conceito, uma ocupação…), ou null. */
  subtitulo: string | null
  /** Recursos (vida, esforço, sanidade…) com atual e máximo, até 3. */
  recursos: { rotulo: string; atual: number; maximo: number }[]
  /** Números e fórmulas da primeira seção, já formatados, até 8. */
  valores: { rotulo: string; valor: string }[]
}

const MAX_RECURSOS = 3
const MAX_VALORES = 8

export function camposDoResumo(modelo: Modelo, ficha: FichaLivre): ResumoDaFicha {
  const calc = calcularFichaLivre(modelo, ficha.valores)
  const primeira = modelo.secoes[0]

  const texto = modelo.campos.find((c) => c.tipo === 'texto' && typeof ficha.valores[c.id] === 'string' && (ficha.valores[c.id] as string).trim())
  const recursos = modelo.campos
    .filter((c) => c.tipo === 'recurso')
    .slice(0, MAX_RECURSOS)
    .map((c) => ({ rotulo: c.rotulo, atual: atualDoRecurso(c, ficha.valores), maximo: Math.max(0, Math.trunc(calc.expressoes[c.id] ?? 0)) }))
  const valores = modelo.campos
    .filter((c) => c.secao === primeira && (c.tipo === 'numero' || c.tipo === 'formula'))
    .slice(0, MAX_VALORES)
    .map((c) => {
      const n = c.tipo === 'numero' ? calc.porChave[c.chave] : calc.erros[c.id] ? undefined : calc.expressoes[c.id]
      return { rotulo: c.rotulo, valor: n === undefined || !Number.isFinite(n) ? '—' : String(Math.round(n * 100) / 100) }
    })

  return { subtitulo: texto ? (ficha.valores[texto.id] as string).trim() : null, recursos, valores }
}
