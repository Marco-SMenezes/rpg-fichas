import type { Modo } from '../../../rolagem/rolagem'
import type { Atributo, VantagemDeTraco } from '../tipos'

/** Uma vantagem de d20 que a ficha tem, com o nome da habilidade que a dá. */
export interface VantagemAtiva extends Omit<VantagemDeTraco, 'em'> {
  /** `ataque` só vem de condição (Invisível); traços não dão. */
  em: VantagemDeTraco['em'] | 'ataque'
  origem: string
}

/** O que está sendo rolado, para saber quais vantagens se aplicam. */
export interface AlvoDeRolagem {
  em: VantagemDeTraco['em']
  atributo?: Atributo
  /** Id da perícia, quando for teste de perícia. */
  pericia?: string
}

export interface VantagensDaRolagem {
  /** Valem sempre: a rolagem já sai com vantagem. */
  sempre: VantagemAtiva[]
  /** Valem só numa situação: o jogador diz se é o caso. */
  condicionais: VantagemAtiva[]
}

/** Só aceita vantagens bem formadas (os livros vêm da nuvem). */
export function vantagensValidas(v: unknown): VantagemDeTraco[] | undefined {
  if (!Array.isArray(v)) return undefined
  const ok = v.filter(
    (x): x is VantagemDeTraco =>
      !!x &&
      ['resistencia', 'teste', 'iniciativa', 'morte'].includes(x.em) &&
      (x.contra === undefined || typeof x.contra === 'string') &&
      (x.quando === undefined || x.quando === 'furia'),
  )
  return ok.length ? ok : undefined
}

/** Junta as vantagens de todas as habilidades da ficha. */
export function vantagensDaFicha(habilidades: { nome: string; vantagens?: unknown }[], estados: { furia?: boolean } = {}): VantagemAtiva[] {
  return habilidades.flatMap((h) =>
    (vantagensValidas(h.vantagens) ?? []).flatMap((v): VantagemAtiva[] => {
      if (!v.quando) return [{ ...v, origem: h.nome }]
      // Vantagem presa a um estado da ficha: com o estado ligado vale sem perguntar; desligado, não vale.
      if (!estados[v.quando]) return []
      const { quando: _, ...resto } = v
      return [{ ...resto, origem: h.nome }]
    }),
  )
}

function serve(v: VantagemAtiva, alvo: AlvoComDesvantagem): boolean {
  if (v.em !== alvo.em) return false
  if (v.em === 'iniciativa' || v.em === 'morte') return true
  if (v.em === 'resistencia') return !v.atributos || (alvo.atributo !== undefined && v.atributos.includes(alvo.atributo))
  // teste de atributo ou de perícia
  if (!v.pericias && !v.atributos) return true
  if (v.pericias && alvo.pericia !== undefined && v.pericias.includes(alvo.pericia)) return true
  return !!v.atributos && alvo.atributo !== undefined && v.atributos.includes(alvo.atributo)
}

export function vantagensPara(lista: VantagemAtiva[], alvo: AlvoComDesvantagem): VantagensDaRolagem {
  const servem = lista.filter((v) => serve(v, alvo))
  return { sempre: servem.filter((v) => !v.contra), condicionais: servem.filter((v) => v.contra) }
}

/** Uma desvantagem de d20 que a ficha tem (armadura, sobrecarga, condição…), com o que a causa. */
export interface DesvantagemAtiva {
  em: VantagemDeTraco['em'] | 'ataque'
  /** Atributos em que vale. Ausente = todos. */
  atributos?: Atributo[]
  /** Só vale nestas perícias (armadura que atrapalha a Furtividade). */
  pericias?: string[]
  /** Só vale numa situação (ex.: "vê a fonte do medo"). Ausente = sempre vale. */
  contra?: string
  origem: string
}

/** O que está sendo rolado, incluindo ataques (só as desvantagens afetam ataques por aqui). */
export interface AlvoComDesvantagem extends Omit<AlvoDeRolagem, 'em'> {
  em: AlvoDeRolagem['em'] | 'ataque'
}

export interface DesvantagensDaRolagem {
  sempre: DesvantagemAtiva[]
  condicionais: DesvantagemAtiva[]
}

export function desvantagensPara(lista: DesvantagemAtiva[], alvo: AlvoComDesvantagem): DesvantagensDaRolagem {
  // A iniciativa é um teste de Destreza.
  const em = alvo.em === 'iniciativa' ? 'teste' : alvo.em
  const atributo = alvo.em === 'iniciativa' ? 'des' : alvo.atributo
  const servem = lista.filter((d) => {
    if (d.em === 'iniciativa') return alvo.em === 'iniciativa'
    // O teste contra a morte é uma salvaguarda: leva as desvantagens que valem para todas elas.
    const paraTodas = em === 'morte' && d.em === 'resistencia' && !d.atributos
    if (d.em !== em && !paraTodas) return false
    if (d.pericias && !(alvo.pericia !== undefined && d.pericias.includes(alvo.pericia))) return false
    return !d.atributos || (atributo !== undefined && d.atributos.includes(atributo))
  })
  return { sempre: servem.filter((d) => !d.contra), condicionais: servem.filter((d) => d.contra) }
}

/** Vantagem e desvantagem se anulam, qualquer que seja o número de cada uma (LdJ p. 173). */
export function modoDeD20(manual: Modo, comVantagem: boolean, comDesvantagem: boolean): Modo {
  const vant = comVantagem || manual === 'vantagem'
  const desv = comDesvantagem || manual === 'desvantagem'
  if (vant && desv) return 'normal'
  return vant ? 'vantagem' : desv ? 'desvantagem' : 'normal'
}

/** Soma uma vantagem ao modo manual (atalho de `modoDeD20`). */
export function combinarModo(manual: Modo, comVantagem: boolean): Modo {
  return modoDeD20(manual, comVantagem, false)
}
