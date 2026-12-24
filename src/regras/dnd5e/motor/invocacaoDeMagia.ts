/** Contas das magias que chamam criaturas: ficha do espírito pelo círculo e quantidade por ND. Puro, para testar. */
import { INVOCACOES_DO_SRD } from '../dados/invocacoesDeMagia'
import { ndComoNumero } from '../dados/monstros/busca'
import type { Monstro } from '../dados/monstros/tipos'
import type { FormaSelvagemAtiva, InvocacaoDeMagia, Magia, ModeloDeEspirito, RegraDoBestiario } from '../tipos'

type Chave = Pick<Magia, 'id' | 'invocacao'>

/** O que a magia chama: o que vem nos dados dela ou, no SRD, a tabela do código. */
export const invocacaoDaMagia = (m: Chave): InvocacaoDeMagia | null => m.invocacao ?? INVOCACOES_DO_SRD[m.id] ?? null
export const espiritoDaMagia = (m: Chave): ModeloDeEspirito | null => invocacaoDaMagia(m)?.espirito ?? null
export const bestiarioDaMagia = (m: Chave): RegraDoBestiario | null => invocacaoDaMagia(m)?.bestiario ?? null
export const chamaCriatura = (m: Chave): boolean => invocacaoDaMagia(m) !== null

type Solto = Record<string, unknown>
const texto = (x: unknown, max = 400) => typeof x === 'string' && x.length <= max
const numero = (x: unknown, min: number, max: number) => typeof x === 'number' && Number.isFinite(x) && x >= min && x <= max
const lista = (x: unknown, max: number): x is unknown[] => Array.isArray(x) && x.length <= max
const DADO = /^\d{1,2}d\d{1,3}$/
const porOpcaoValido = (v: unknown, opcoes: string[], vale: (x: unknown) => boolean) =>
  vale(v) || (!!v && typeof v === 'object' && opcoes.every((o) => vale((v as Solto)[o])))

function bestiarioValido(b: Solto): boolean {
  const q = b.porQuantidade
  const nd = b.ndPorCirculo
  return (
    lista(b.tipos, 10) &&
    b.tipos.length > 0 &&
    b.tipos.every((t) => texto(t, 40)) &&
    numero(b.circuloBase, 1, 9) &&
    (b.subtipo === undefined || texto(b.subtipo, 40)) &&
    (q === undefined || (lista(q, 10) && q.every((o) => texto((o as Solto)?.nd, 5) && numero((o as Solto)?.qtd, 1, 20)))) &&
    (b.multiplica === undefined || (lista(b.multiplica, 10) && b.multiplica.every((c) => numero(c, 1, 9)))) &&
    (nd === undefined || (lista(nd, 12) && nd.length > 0 && nd.every((n) => numero(n, 0, 30)))) &&
    (q !== undefined || nd !== undefined)
  )
}

function espiritoValido(e: Solto): boolean {
  if (!lista(e.opcoes, 10) || e.opcoes.length === 0 || !e.opcoes.every((o) => texto(o, 40))) return false
  const ops = e.opcoes as string[]
  const pv = (e.pv ?? {}) as Solto
  const at = (e.atributos ?? {}) as Solto
  return (
    texto(e.nome, 80) &&
    texto(e.rotulo, 40) &&
    texto(e.sentidos) &&
    numero(e.circuloBase, 1, 9) &&
    numero(((e.ca ?? {}) as Solto).base, 0, 40) &&
    porOpcaoValido(pv.base, ops, (v) => numero(v, 1, 2000)) &&
    numero(pv.porCirculo, 0, 100) &&
    numero(pv.acima, 0, 9) &&
    porOpcaoValido(e.deslocamento, ops, (v) => texto(v, 80)) &&
    ['for', 'des', 'con'].every((a) => numero(at[a], 1, 30)) &&
    lista(e.ataques, 10) &&
    e.ataques.every((a) => {
      const x = (a ?? {}) as Solto
      return (
        texto(x.nome, 80) &&
        typeof x.dado === 'string' &&
        DADO.test(x.dado) &&
        numero(x.fixo, -20, 50) &&
        porOpcaoValido(x.tipo, ops, (v) => texto(v, 40))
      )
    }) &&
    lista(e.tracos, 20) &&
    e.tracos.every((t) => texto(((t ?? {}) as Solto).nome, 80) && texto(((t ?? {}) as Solto).texto, 600))
  )
}

/** Confere a `invocacao` que vem dos dados de um livro: um valor torto não pode derrubar a ficha. */
export function invocacaoValida(x: unknown): x is InvocacaoDeMagia {
  if (!x || typeof x !== 'object') return false
  const { espirito, bestiario } = x as Solto
  if (!!espirito === !!bestiario) return false
  const alvo = (espirito ?? bestiario) as unknown
  if (!alvo || typeof alvo !== 'object') return false
  return espirito ? espiritoValido(alvo as Solto) : bestiarioValido(alvo as Solto)
}

const porOpcao = <T>(v: T | Record<string, T>, opcao: string): T =>
  typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, T>)[opcao]! : (v as T)

const sinalDe = (n: number) => (n < 0 ? `${n}` : `+${n}`)

/** Troca `{n}`, `{n/2}` e `{cd}` pelos valores do círculo e da CD. */
const preencher = (t: string, n: number, cd: number) =>
  t
    .replace(/\{n\/2\}/g, String(Math.floor(n / 2)))
    .replace(/\{n\}/g, String(n))
    .replace(/\{cd\}/g, String(cd))

/** A ficha do espírito já com o círculo do espaço gasto; os ataques usam o bônus de ataque de magia do conjurador. */
export function montarEspirito(modelo: ModeloDeEspirito, opcao: string, circulo: number, ctx: { ataque: number; cd: number }): FormaSelvagemAtiva {
  const n = Math.max(circulo, modelo.circuloBase)
  const acima = Math.max(0, n - modelo.pv.acima)
  const pv = porOpcao(modelo.pv.base, opcao) + modelo.pv.porCirculo * acima
  const valeAqui = (so?: string[]) => !so || so.includes(opcao)
  return {
    monstroId: `espirito:${modelo.nome}`,
    nome: `${modelo.nome} (${opcao})`,
    nd: '—',
    ca: modelo.ca.base + n + (modelo.ca.extra?.[opcao] ?? 0),
    pv,
    pvMaximo: pv,
    deslocamento: porOpcao(modelo.deslocamento, opcao),
    sentidos: modelo.sentidos,
    atributos: modelo.atributos,
    ataques: modelo.ataques
      .filter((a) => valeAqui(a.so))
      .map((a) => ({ nome: a.nome, bonus: ctx.ataque, dano: `${a.dado}${sinalDe(a.fixo + n)}`, tipo: porOpcao(a.tipo, opcao) })),
    tracos: modelo.tracos.filter((t) => valeAqui(t.so)).map((t) => ({ nome: t.nome, texto: preencher(t.texto, n, ctx.cd) })),
  }
}

/** Quantas criaturas de cada ND a magia chama com este espaço (várias linhas) ou o ND máximo de uma só. */
export function opcoesDoBestiario(r: RegraDoBestiario, circulo: number): { nd: string; qtd: number }[] {
  const n = Math.max(circulo, r.circuloBase)
  if (r.ndPorCirculo) return [{ nd: String(r.ndPorCirculo[Math.min(n - r.circuloBase, r.ndPorCirculo.length - 1)]), qtd: 1 }]
  const mult = 1 + (r.multiplica ?? []).filter((c) => n >= c).length
  return (r.porQuantidade ?? []).map((o) => ({ nd: o.nd, qtd: o.qtd * mult }))
}

/** Criaturas do bestiário que a magia aceita nesse ND (de ND igual ou menor). */
export function criaturasDaMagia(r: RegraDoBestiario, ndMaximo: string, todos: Monstro[]): Monstro[] {
  const teto = ndComoNumero(ndMaximo)
  return todos
    .filter((m) => r.tipos.includes(m.tipo) && (!r.subtipo || m.subtipo.toLowerCase().includes(r.subtipo)) && ndComoNumero(m.nd) <= teto)
    .sort((a, b) => ndComoNumero(b.nd) - ndComoNumero(a.nd) || a.nome.localeCompare(b.nome, 'pt-BR'))
}
