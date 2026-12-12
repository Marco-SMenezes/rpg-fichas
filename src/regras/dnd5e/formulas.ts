/**
 * Contas curtas que vêm dos dados de livro (na nuvem), sem `eval`.
 *
 * Variáveis: `nivel` (nível de classe), `prof` (bônus de proficiência) e os modificadores
 * `for`, `des`, `con`, `int`, `sab`, `car`.
 * Operadores: + - * / e parênteses. Funções: `min`, `max`, `floor` (para baixo), `ceil` (para cima)
 * e `degrau(n1, v1, n2, v2, …)`: o valor do maior nível `n` já alcançado (0 antes do primeiro).
 * Textos com contas entre chaves: `"{degrau(1,2,6,3)}d6"` vira `"2d6"` no 1º nível e `"3d6"` do 6º em diante.
 */
import type { Atributo, ContextoClasse } from './tipos'

export type VariaveisDeFormula = Record<string, number>

const FUNCOES: Record<string, (args: number[], vars: VariaveisDeFormula) => number> = {
  min: (a) => Math.min(...a),
  max: (a) => Math.max(...a),
  floor: (a) => Math.floor(a[0] ?? 0),
  ceil: (a) => Math.ceil(a[0] ?? 0),
  degrau: (a, vars) => {
    const nivel = vars.nivel ?? 0
    let valor = 0
    for (let i = 0; i + 1 < a.length; i += 2) if (nivel >= a[i]!) valor = a[i + 1]!
    return valor
  },
}

type Token = { tipo: 'num'; valor: number } | { tipo: 'nome'; valor: string } | { tipo: 'op'; valor: string }

function tokens(expr: string): Token[] {
  const lista: Token[] = []
  let i = 0
  while (i < expr.length) {
    const c = expr[i]!
    if (/\s/.test(c)) {
      i++
      continue
    }
    if (/[0-9.]/.test(c)) {
      const m = /^[0-9]*\.?[0-9]+|^[0-9]+/.exec(expr.slice(i))!
      lista.push({ tipo: 'num', valor: Number(m[0]) })
      i += m[0].length
      continue
    }
    if (/[a-zA-Z_]/.test(c)) {
      const m = /^[a-zA-Z_][a-zA-Z_0-9]*/.exec(expr.slice(i))!
      lista.push({ tipo: 'nome', valor: m[0] })
      i += m[0].length
      continue
    }
    if ('+-*/(),'.includes(c)) {
      lista.push({ tipo: 'op', valor: c })
      i++
      continue
    }
    throw new Error(`caractere inesperado: ${c}`)
  }
  return lista
}

/** Calcula a conta. Conta malformada ou com nome desconhecido lança erro. */
export function avaliar(expr: string, vars: VariaveisDeFormula): number {
  const t = tokens(expr)
  let pos = 0
  const olhar = () => t[pos]
  const op = (v: string) => {
    const x = t[pos]
    if (x?.tipo === 'op' && x.valor === v) {
      pos++
      return true
    }
    return false
  }
  const soma = (): number => {
    let v = produto()
    for (;;) {
      if (op('+')) v += produto()
      else if (op('-')) v -= produto()
      else return v
    }
  }
  const produto = (): number => {
    let v = unario()
    for (;;) {
      if (op('*')) v *= unario()
      else if (op('/')) {
        const d = unario()
        v = d === 0 ? 0 : v / d
      } else return v
    }
  }
  const unario = (): number => (op('-') ? -unario() : op('+') ? unario() : primario())
  const primario = (): number => {
    const x = olhar()
    if (!x) throw new Error('conta incompleta')
    if (x.tipo === 'num') {
      pos++
      return x.valor
    }
    if (op('(')) {
      const v = soma()
      if (!op(')')) throw new Error('falta fechar parênteses')
      return v
    }
    if (x.tipo === 'nome') {
      pos++
      const f = FUNCOES[x.valor]
      if (f) {
        if (!op('(')) throw new Error(`${x.valor} sem parênteses`)
        const args: number[] = []
        if (!op(')')) {
          do args.push(soma())
          while (op(','))
          if (!op(')')) throw new Error('falta fechar parênteses')
        }
        return f(args, vars)
      }
      if (x.valor in vars) return vars[x.valor]!
      throw new Error(`nome desconhecido: ${x.valor}`)
    }
    throw new Error(`símbolo inesperado: ${x.valor}`)
  }
  const v = soma()
  if (pos < t.length) throw new Error('sobrou texto na conta')
  return Number.isFinite(v) ? v : 0
}

/** Troca cada `{conta}` do texto pelo resultado (inteiro). */
export function preencher(texto: string, vars: VariaveisDeFormula): string {
  return texto.replace(/\{([^{}]*)\}/g, (_, expr: string) => String(Math.trunc(avaliar(expr, vars))))
}

/** Número ou conta (texto) para número inteiro. */
export function valorDe(v: number | string, vars: VariaveisDeFormula): number {
  return typeof v === 'number' ? v : Math.trunc(avaliar(v, vars))
}

/** Confere se a conta (ou o texto com contas) é válida, sem depender dos valores. */
export function problemaNaFormula(v: number | string, comChaves = false): string | null {
  if (typeof v === 'number') return Number.isFinite(v) ? null : 'número inválido'
  if (typeof v !== 'string') return 'conta inválida'
  const vars: VariaveisDeFormula = { nivel: 1, prof: 2, for: 0, des: 0, con: 0, int: 0, sab: 0, car: 0 }
  try {
    if (comChaves) preencher(v, vars)
    else avaliar(v, vars)
    return null
  } catch (e) {
    return e instanceof Error ? e.message : 'conta inválida'
  }
}

export function variaveisDe(c: Pick<ContextoClasse, 'nivel' | 'proficiencia' | 'mod'>): VariaveisDeFormula {
  const mod = c.mod as Record<Atributo, number>
  return { nivel: c.nivel, prof: c.proficiencia, for: mod.for, des: mod.des, con: mod.con, int: mod.int, sab: mod.sab, car: mod.car }
}
