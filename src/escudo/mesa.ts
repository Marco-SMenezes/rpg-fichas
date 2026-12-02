/**
 * Organização da parte Mesa do escudo: quais blocos aparecem e em que ordem. É uma preferência do aparelho
 * (cada pessoa arruma o seu escudo); os dados de cada bloco ficam onde sempre ficaram. Puro, para testar.
 */

export type IdDaSecao = 'combate' | 'rolagens' | 'notas'

export const SECOES: { id: IdDaSecao; titulo: string }[] = [
  { id: 'combate', titulo: 'Combate em andamento' },
  { id: 'rolagens', titulo: 'Rolagens secretas' },
  { id: 'notas', titulo: 'Anotações' },
]

export interface OrganizacaoDaMesa {
  ordem: IdDaSecao[]
  ocultos: IdDaSecao[]
}

export const ORGANIZACAO_PADRAO: OrganizacaoDaMesa = { ordem: SECOES.map((s) => s.id), ocultos: [] }

const ids = new Set<string>(SECOES.map((s) => s.id))
const valido = (x: unknown): x is IdDaSecao => typeof x === 'string' && ids.has(x)

/** Lixo ou versão antiga → o que der para aproveitar; blocos que faltam entram no fim, sem repetir. */
export function normalizarOrganizacao(x: unknown): OrganizacaoDaMesa {
  const bruto = (x && typeof x === 'object' ? x : {}) as { ordem?: unknown; ocultos?: unknown }
  const ordem: IdDaSecao[] = []
  for (const id of Array.isArray(bruto.ordem) ? bruto.ordem : []) if (valido(id) && !ordem.includes(id)) ordem.push(id)
  for (const s of SECOES) if (!ordem.includes(s.id)) ordem.push(s.id)
  const ocultos = (Array.isArray(bruto.ocultos) ? bruto.ocultos : []).filter((id): id is IdDaSecao => valido(id))
  return { ordem, ocultos: [...new Set(ocultos)] }
}

export function moverSecao(o: OrganizacaoDaMesa, id: IdDaSecao, direcao: -1 | 1): OrganizacaoDaMesa {
  const i = o.ordem.indexOf(id)
  const j = i + direcao
  if (i < 0 || j < 0 || j >= o.ordem.length) return o
  const ordem = [...o.ordem]
  ;[ordem[i], ordem[j]] = [ordem[j]!, ordem[i]!]
  return { ...o, ordem }
}

export function alternarOculta(o: OrganizacaoDaMesa, id: IdDaSecao): OrganizacaoDaMesa {
  return { ...o, ocultos: o.ocultos.includes(id) ? o.ocultos.filter((x) => x !== id) : [...o.ocultos, id] }
}
