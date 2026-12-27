/**
 * O que as condições do alvo mudam no ataque contra ele (LdJ p. 290–293). Puro, para testar.
 * `corpoACorpo` nulo é quando não se sabe o alcance (ataque fora da ficha): o caído fica por conta de quem ataca.
 */
const VANTAGEM = ['Atordoado', 'Cego', 'Impedido', 'Inconsciente', 'Paralisado', 'Petrificado']

export interface EfeitoDoAlvo {
  /** Motivos para atacar com vantagem. */
  vantagem: string[]
  desvantagem: string[]
  /** Paralisado ou inconsciente a 1,5 m: o acerto é crítico. */
  acertoCritico: boolean
}

const origem = (c: string) => `alvo ${c.toLowerCase()}`

export function efeitoDasCondicoesDoAlvo(condicoes: string[], corpoACorpo: boolean | null): EfeitoDoAlvo {
  const vantagem = condicoes.filter((c) => VANTAGEM.includes(c)).map(origem)
  const desvantagem = condicoes.includes('Invisível') ? [origem('Invisível')] : []
  if (condicoes.includes('Caído') && corpoACorpo !== null) (corpoACorpo ? vantagem : desvantagem).push(origem('Caído'))
  return { vantagem, desvantagem, acertoCritico: corpoACorpo === true && condicoes.some((c) => c === 'Paralisado' || c === 'Inconsciente') }
}

/** O aviso para o mestre, que rola na mesa; vazio se as condições não mudam o ataque. */
export function avisoDoAlvo(condicoes: string[]): string {
  const { vantagem, desvantagem } = efeitoDasCondicoesDoAlvo(condicoes, null)
  const frases: string[] = []
  if (vantagem.length) frases.push(`Vantagem no ataque (${vantagem.join(', ')}).`)
  if (desvantagem.length) frases.push(`Desvantagem no ataque (${desvantagem.join(', ')}).`)
  if (condicoes.includes('Caído')) frases.push('Alvo caído: vantagem a até 1,5 m, desvantagem de mais longe.')
  if (condicoes.some((c) => c === 'Paralisado' || c === 'Inconsciente')) frases.push('Acerto a até 1,5 m é crítico.')
  return frases.join(' ')
}
