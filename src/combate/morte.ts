/**
 * Morte no combate: com três falhas nos testes contra a morte e 0 PV a pessoa está morta neste combate. A linha
 * dela fica apagada e qualquer pessoa pode apertar "Trazer de volta" para devolver 1 PV e zerar os testes.
 */

interface LinhaDoCombate {
  tipo: 'jogador' | 'monstro'
  pv?: number | null
  morte_falhas?: number | null
  morto?: boolean | null
}

/**
 * Jogador: três falhas e 0 PV. Com PV de volta já não conta, mesmo que as falhas ainda não tenham zerado na linha.
 * Monstro: a marca que o banco põe na linha quando a vida secreta chega a 0 (monstro não faz testes contra a morte).
 */
export function mortoNaLinha(l: LinhaDoCombate): boolean {
  if (l.tipo === 'monstro') return !!l.morto
  return (l.morte_falhas ?? 0) >= 3 && (l.pv ?? 0) === 0
}

/** Monstro morto: quem conhece a vida (o mestre) decide por ela, na hora; a mesa, pela marca da linha. */
export function monstroMorto(l: LinhaDoCombate, vida: { pv: number; pv_temp: number } | null): boolean {
  if (l.tipo !== 'monstro') return false
  return vida ? vida.pv + vida.pv_temp <= 0 : !!l.morto
}

/** Testes contra a morte guardados na linha (aliado criado pelo mestre: não tem ficha, a linha é a fonte da verdade). */
export interface MarcasDeMorte {
  sucessos: number
  falhas: number
}

export type ResultadoDoTeste = { marcas: MarcasDeMorte; pv?: 1 }

/**
 * Um teste contra a morte na linha, com as mesmas regras da ficha: 10 ou mais é sucesso, menos é falha, 1 conta duas
 * falhas, 20 devolve 1 PV, e o terceiro sucesso estabiliza (aqui já devolvendo 1 PV, como a ficha). Quem tem três falhas não rola.
 */
export function testeNaLinha(marcas: MarcasDeMorte, d20: number): ResultadoDoTeste {
  const { sucessos, falhas } = marcas
  if (falhas >= 3 || sucessos >= 3) return { marcas }
  if (d20 >= 20) return { marcas: { sucessos: 0, falhas: 0 }, pv: 1 }
  if (d20 <= 1) return { marcas: { sucessos, falhas: Math.min(3, falhas + 2) } }
  if (d20 < 10) return { marcas: { sucessos, falhas: falhas + 1 } }
  return marcarNaLinha({ sucessos, falhas }, 'sucessos', sucessos + 1)
}

/** Marca à mão (o mestre rolou): de 0 a 3. O terceiro sucesso devolve 1 PV e zera as marcas. */
export function marcarNaLinha(marcas: MarcasDeMorte, tipo: 'sucessos' | 'falhas', quantidade: number): ResultadoDoTeste {
  const novas = { ...marcas, [tipo]: Math.max(0, Math.min(3, quantidade)) }
  if (novas.falhas < 3 && novas.sucessos >= 3) return { marcas: { sucessos: 0, falhas: 0 }, pv: 1 }
  return { marcas: novas }
}
