/**
 * Conta do efeito de uma magia: o que rolar (ataque, dano, cura) e a resistência do alvo,
 * já com o aumento pelo espaço usado e pelo nível do personagem (truques). Puro, para testar.
 */
import { EFEITOS_DE_MAGIA } from '../dados/efeitosDeMagia'
import type { Atributo, EfeitoDeMagia, Magia } from '../tipos'

/** O efeito da magia: o que vem nos dados dela ou, no SRD, a tabela do código. */
export const efeitoDaMagia = (m: Pick<Magia, 'id' | 'efeito'>): EfeitoDeMagia | null => m.efeito ?? EFEITOS_DE_MAGIA[m.id] ?? null

const DADOS = /^(?:[1-9]\d*d\d+|[1-9]\d*)(?:\+(?:[1-9]\d*d\d+|\d+))*$/
const ATRIBUTOS_VALIDOS = ['for', 'des', 'con', 'int', 'sab', 'car']

/** Confere o `efeito` que vem dos dados de um livro: um valor torto não pode derrubar a ficha. */
export function efeitoValido(e: unknown): e is EfeitoDeMagia {
  if (!e || typeof e !== 'object') return false
  const x = e as Record<string, unknown>
  for (const campo of ['dano', 'cura', 'porNivel'])
    if (x[campo] !== undefined && !(typeof x[campo] === 'string' && DADOS.test(x[campo] as string))) return false
  if (x.dano === undefined && x.cura === undefined) return false
  if (x.teste !== undefined && !ATRIBUTOS_VALIDOS.includes(x.teste as string)) return false
  for (const campo of ['acada', 'primeiroEm', 'maxExtras', 'projeteis', 'projeteisPorNivel'])
    if (x[campo] !== undefined && !(Number.isInteger(x[campo]) && (x[campo] as number) >= 0 && (x[campo] as number) <= 20)) return false
  if (x.somaModNaCura !== undefined && typeof x.somaModNaCura !== 'boolean') return false
  if (x.truque !== undefined && x.truque !== 'dados' && x.truque !== 'raios') return false
  for (const campo of ['rotuloDano', 'rotuloCura'])
    if (x[campo] !== undefined && !(typeof x[campo] === 'string' && (x[campo] as string).length <= 40)) return false
  if (x.limitePv !== undefined && !(Number.isInteger(x.limitePv) && (x.limitePv as number) > 0 && (x.limitePv as number) < 10000)) return false
  if (x.segundo !== undefined) {
    const g = x.segundo as Record<string, unknown> | null
    if (
      !g ||
      typeof g !== 'object' ||
      typeof g.dano !== 'string' ||
      !DADOS.test(g.dano) ||
      typeof g.tipoDano !== 'string' ||
      typeof g.rotulo !== 'string'
    )
      return false
    if (g.porNivel !== undefined && !(typeof g.porNivel === 'string' && DADOS.test(g.porNivel))) return false
    if (g.truque !== undefined && typeof g.truque !== 'boolean') return false
    if (g.acada !== undefined && !(Number.isInteger(g.acada) && (g.acada as number) >= 1 && (g.acada as number) <= 9)) return false
  }
  return true
}

export interface ContextoDoEfeito {
  /** Nível do espaço gasto (ignorado nos truques). */
  espaco: number
  nivelDoPersonagem: number
  /** Modificador do atributo de conjuração. */
  mod: number
  cd: number
  ataque: number
  /** Somado em cada projétil (Explosão Agonizante). */
  bonusPorProjetil?: number
  /** Somado na cura de pontos de vida (Discípulo da Vida). */
  bonusNaCura?: number
  /** Somado uma vez no dano (Evocação Potencializada, Afinidade Elemental…). */
  bonusNoDano?: number
  /** Cura Suprema: cada dado de cura vale o máximo. */
  curaMaxima?: boolean
}

export interface PlanoDeMagia {
  /** Bônus da jogada de ataque, ou null se a magia não ataca. */
  ataque: number | null
  teste: { atributo: Atributo; cd: number; metade: boolean } | null
  /** Expressão do dano (cada projétil já somado), ou null. */
  dano: string | null
  tipoDano: string
  cura: string | null
  /** Como chamar o que a rolagem dá: "Dano" e "Cura", salvo quando a magia diz outra coisa. */
  rotuloDano: string
  rotuloCura: string
  /** Quantos projéteis saem (1 se não for de projéteis). */
  projeteis: number
  /** Segundo dano da magia, já com o aumento pelo espaço. */
  segundo: { dano: string; tipoDano: string; rotulo: string } | null
  /** Alvo com este tanto de PV ou menos morre. */
  limitePv: number | null
}

const FORMA = /^(\d+)d(\d+)(?:([+-]\d+))?$/

/** Junta termos de dados e valores fixos: "8d6" + "2d6" → "10d6"; "1d4+1" × 3 → "3d4+3". */
export function somarExpressoes(...partes: string[]): string {
  const porLado = new Map<number, number>()
  let fixo = 0
  for (const parte of partes) {
    for (const termo of parte.replace(/\s+/g, '').match(/[+-]?[^+-]+/g) ?? []) {
      const m = /^([+-]?)(\d*)d(\d+)$/.exec(termo)
      if (m) {
        const n = (m[2] === '' ? 1 : Number(m[2])) * (m[1] === '-' ? -1 : 1)
        porLado.set(Number(m[3]), (porLado.get(Number(m[3])) ?? 0) + n)
      } else fixo += Number(termo)
    }
  }
  const dados = [...porLado.entries()]
    .filter(([, n]) => n !== 0)
    .sort((a, b) => b[0] - a[0])
    .map(([lados, n]) => `${n}d${lados}`)
  const resto = fixo === 0 ? '' : fixo > 0 ? `+${fixo}` : `${fixo}`
  const texto = dados.join('+') + resto
  return texto.startsWith('+') ? texto.slice(1) : texto || '0'
}

/** Repete a expressão `vezes` vezes ("1d4+1" × 3 = "3d4+3"). */
export const repetir = (expressao: string, vezes: number): string => somarExpressoes(...Array.from({ length: vezes }, () => expressao))

/** Dados extras de um truque conforme o nível do personagem: 1 até o 4º, 2 do 5º, 3 do 11º, 4 do 17º. */
export const multiplicadorDeTruque = (nivel: number): number => 1 + (nivel >= 5 ? 1 : 0) + (nivel >= 11 ? 1 : 0) + (nivel >= 17 ? 1 : 0)

export function planoDaMagia(m: Pick<Magia, 'id' | 'nivel' | 'efeito'>, ctx: ContextoDoEfeito): PlanoDeMagia | null {
  const e = efeitoDaMagia(m)
  if (!e) return null
  const acima = m.nivel === 0 ? 0 : Math.max(0, ctx.espaco - m.nivel)
  const semTeto = e.primeiroEm
    ? acima >= e.primeiroEm
      ? 1 + Math.floor((acima - e.primeiroEm) / (e.acada ?? 1))
      : 0
    : Math.floor(acima / (e.acada ?? 1))
  const extras = Math.min(semTeto, e.maxExtras ?? semTeto)
  const somaMod = e.somaMod ? ctx.mod : 0

  let projeteis = e.projeteis ?? 1
  if (e.truque === 'raios') projeteis = multiplicadorDeTruque(ctx.nivelDoPersonagem)
  else projeteis += (e.projeteisPorNivel ?? 0) * acima

  const partes = (base: string, vezes: number, mod = somaMod) => {
    const lista = [vezes > 1 ? repetir(base, vezes) : base]
    if (e.porNivel && extras > 0) lista.push(repetir(e.porNivel, extras))
    if (mod) lista.push(String(mod))
    return somarExpressoes(...lista)
  }
  const porProjetil = e.projeteis !== undefined || e.truque === 'raios'
  const dano = e.dano
    ? somarExpressoes(
        partes(e.truque === 'dados' ? repetirDados(e.dano, multiplicadorDeTruque(ctx.nivelDoPersonagem)) : e.dano, porProjetil ? projeteis : 1),
        String((ctx.bonusPorProjetil ?? 0) * projeteis),
        String(ctx.bonusNoDano ?? 0),
      )
    : null
  // PV temporários (rótulo próprio) não são cura: ficam sem o bônus.
  const bonusNaCura = e.rotuloCura ? 0 : (ctx.bonusNaCura ?? 0)
  const curaRolada = e.cura ? somarExpressoes(partes(e.cura, 1, e.somaModNaCura ? ctx.mod : somaMod), String(bonusNaCura)) : null
  const cura = curaRolada && ctx.curaMaxima && !e.rotuloCura ? noMaximo(curaRolada) : curaRolada

  return {
    ataque: e.ataque ? ctx.ataque : null,
    teste: e.teste ? { atributo: e.teste, cd: ctx.cd, metade: !!e.metade } : null,
    dano,
    tipoDano: e.tipoDano ?? '',
    cura,
    rotuloDano: e.rotuloDano ?? 'Dano',
    rotuloCura: e.rotuloCura ?? 'Cura',
    projeteis,
    segundo: e.segundo
      ? {
          dano:
            e.segundo.truque && m.nivel === 0
              ? repetirDados(e.segundo.dano, multiplicadorDeTruque(ctx.nivelDoPersonagem))
              : e.segundo.porNivel && acima > 0
                ? somarExpressoes(e.segundo.dano, repetir(e.segundo.porNivel, Math.floor(acima / (e.segundo.acada ?? 1))))
                : e.segundo.dano,
          tipoDano: e.segundo.tipoDano,
          rotulo: e.segundo.rotulo,
        }
      : null,
    limitePv: e.limitePv ?? null,
  }
}

/** Troca cada dado pelo seu valor máximo ("2d8+3" → "19"). */
const noMaximo = (expressao: string): string => somarExpressoes(expressao.replace(/(\d+)d(\d+)/g, (_, n, lados) => String(Number(n) * Number(lados))))

/** Multiplica só a quantidade de dados ("1d8" × 2 = "2d8"), sem mexer em valores fixos. */
function repetirDados(expressao: string, vezes: number): string {
  const m = FORMA.exec(expressao.replace(/\s+/g, ''))
  if (!m) return expressao
  return `${Number(m[1]) * vezes}d${m[2]}${m[3] ?? ''}`
}
