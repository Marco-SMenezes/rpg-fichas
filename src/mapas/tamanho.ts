/** O tamanho dos mapas de região e de cidade, contado em quadrados do quadriculado. O de sempre é 20 × 26. */
export const TAMANHO_DE_SEMPRE = { l: 20, a: 26 }
export const LARGURAS = [10, 15, 20, 25, 30, 35, 40]
export const ALTURAS = [13, 20, 26, 32, 39, 45, 52]

export interface Quadrados {
  l: number
  a: number
}

export const prender = (n: unknown, opcoes: number[], padrao: number) =>
  Number.isFinite(n) ? Math.max(opcoes[0]!, Math.min(opcoes[opcoes.length - 1]!, Math.round(n as number))) : padrao

/** O lado que cresce ou encolhe. */
export type LadoX = 'esquerda' | 'direita'
export type LadoY = 'cima' | 'baixo'

interface XY {
  x: number
  y: number
}

/**
 * O que sobra de um caminho dentro do mapa novo, já andado. O trecho que atravessa a beira termina nela, em vez
 * de parar no último ponto de dentro. Cada ponto de dentro guarda o que mais tiver (a grossura do traço).
 */
export function recortar<T extends XY>(l: T[], largura: number, altura: number): T[][] {
  const fora = (p: XY) => p.x < 0 || p.y < 0 || p.x > largura || p.y > altura
  const pedacos: T[][] = [[]]
  const fim = () => {
    if (pedacos[pedacos.length - 1]!.length) pedacos.push([])
  }
  const por = (p: T) => {
    const u = pedacos[pedacos.length - 1]!
    const antes = u[u.length - 1]
    if (!antes || antes.x !== p.x || antes.y !== p.y) u.push(p)
  }
  if (l[0] && !fora(l[0])) por(l[0])
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1]!
    const b = l[i]!
    // Liang-Barsky: o pedaço [de, ate] do trecho que está dentro.
    let [de, ate] = [0, 1]
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    for (const [p, q] of [
      [-dx, a.x],
      [dx, largura - a.x],
      [-dy, a.y],
      [dy, altura - a.y],
    ] as const) {
      if (p === 0) {
        if (q < 0) ate = -1
      } else if (p < 0) de = Math.max(de, q / p)
      else ate = Math.min(ate, q / p)
    }
    if (de > ate) {
      fim()
      continue
    }
    const em = (t: number, base: T): T =>
      t === 0 ? a : t === 1 ? b : { ...base, x: Math.round((a.x + dx * t) * 10) / 10, y: Math.round((a.y + dy * t) * 10) / 10 }
    por(em(de, a))
    por(em(ate, b))
    if (ate < 1) fim()
  }
  return pedacos.filter((p) => p.length > 1)
}

/**
 * O caminho que ia até a beira continua até a beira nova, no mesmo rumo, quando o mapa cresce daquele lado.
 * `antes` é o mapa antigo já no lugar dele dentro do novo; `perto` é o quanto da beira ainda conta como nela.
 */
export function esticar<T extends XY>(
  l: T[],
  antes: { x0: number; y0: number; x1: number; y1: number },
  largura: number,
  altura: number,
  perto: number,
): T[] {
  const ponta = (p: T, q: T): T | null => {
    const lados = [
      { na: p.x <= antes.x0 + perto && antes.x0 > 0, eixo: 'x', fim: 0 },
      { na: p.x >= antes.x1 - perto && antes.x1 < largura, eixo: 'x', fim: largura },
      { na: p.y <= antes.y0 + perto && antes.y0 > 0, eixo: 'y', fim: 0 },
      { na: p.y >= antes.y1 - perto && antes.y1 < altura, eixo: 'y', fim: altura },
    ] as const
    const lado = lados.find((s) => s.na)
    if (!lado) return null
    const outro = lado.eixo === 'x' ? 'y' : 'x'
    const anda = lado.fim - p[lado.eixo]
    // Vindo quase de lado, segue reto em vez de sair de viés.
    const inclinado = Math.max(-1, Math.min(1, (p[outro] - q[outro]) / Math.abs(p[lado.eixo] - q[lado.eixo] || 1e-6)))
    const vai = p[outro] + inclinado * Math.abs(anda)
    const teto = outro === 'x' ? largura : altura
    return { ...p, [lado.eixo]: lado.fim, [outro]: Math.round(Math.max(0, Math.min(teto, vai)) * 10) / 10 }
  }
  if (l.length < 2) return l
  const de = ponta(l[0]!, l[1]!)
  const ate = ponta(l[l.length - 1]!, l[l.length - 2]!)
  return [...(de ? [de] : []), ...l, ...(ate ? [ate] : [])]
}
