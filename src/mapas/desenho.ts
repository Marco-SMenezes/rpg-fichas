/**
 * Geometria do desenho do mapa: onde vai cada piso, muro e poste. As imagens são de `arte.ts`.
 * A variante de cada trecho de muro sai da posição, então não muda quando o mapa é redesenhado.
 */
import { andavel, cantoEm, materialEm, muroEm, paredes, type Mapa, type Material, type TipoDeParede } from './mapa'

/** Lado de uma casa no desenho (unidades do SVG). */
export const U = 30

export interface Trecho {
  chave: string
  /** Leva a imagem do muro, centrada na origem e deitada, até o lugar dela. */
  transform: string
  variante: 1 | 2
  diagonal: boolean
  muro: TipoDeParede
}

export interface Desenho {
  /** Um caminho por material, com as casas dele. */
  chao: { material: Material; d: string }[]
  margens: string
  grade: string
  /** Metade de fora das casas de canto, pintada com o fundo. */
  fora: string
  muros: Trecho[]
  postes: { x: number; y: number; muro: TipoDeParede }[]
}

/** As imagens dos muros foram geradas mais grossas: o desenho as aperta por este fator na espessura. */
export const AFINAR = 0.72
export const grossuraDoMuro = (muro: TipoDeParede) => (muro === 'cantaria' ? 15 : 11) * AFINAR

const quadrado = (x: number, y: number) => `M${x} ${y}h${U}v${U}h${-U}z`
const variante = (x: number, y: number, d: string): 1 | 2 => ((x * 7 + y * 13 + (d === 'v' ? 5 : 0)) % 5 < 2 ? 2 : 1)

/** Onde o muro vira, cruza ou acaba. As portas contam como muro, para não ganhar pilar ao lado do batente. */
function quinas(chaves: string[]): [number, number][] {
  const pontas = new Map<string, string[]>()
  for (const chave of chaves) {
    const [sx, sy, d] = chave.split(',')
    const [x, y] = [Number(sx), Number(sy)]
    const [ax, ay, bx, by] = d === 'h' ? [x, y, x + 1, y] : d === 'v' ? [x, y, x, y + 1] : d === 'd' ? [x, y, x + 1, y + 1] : [x, y + 1, x + 1, y]
    for (const [px, py, qx, qy] of [
      [ax, ay, bx, by],
      [bx, by, ax, ay],
    ] as const) {
      const k = `${px},${py}`
      pontas.set(k, [...(pontas.get(k) ?? []), `${qx - px},${qy - py}`])
    }
  }
  const oposta = (v: string) =>
    v
      .split(',')
      .map((n) => -Number(n) || 0)
      .join()
  return [...pontas].filter(([, v]) => !(v.length === 2 && oposta(v[0]!) === v[1])).map(([k]) => k.split(',').map(Number) as [number, number])
}

export function desenharMapa(m: Mapa): Desenho {
  const chao = new Map<Material, string>()
  const p: Desenho = { chao: [], margens: '', grade: '', fora: '', muros: [], postes: [] }

  for (let y = 0; y < m.altura; y++)
    for (let x = 0; x < m.largura; x++) {
      const material = materialEm(m, { x, y })
      if (material === ' ' || material === '?') continue
      const [X, Y] = [x * U, y * U]
      p.grade += quadrado(X, Y)
      chao.set(material, (chao.get(material) ?? '') + quadrado(X, Y))
      if (!andavel(m, { x, y }) || m.chao[y * m.largura + x] !== 'a') continue
      // Margem onde o líquido encosta em outra coisa.
      const lados: [number, number, string][] = [
        [0, -1, `M${X} ${Y + 1.5}h${U}`],
        [0, 1, `M${X} ${Y + U - 1.5}h${U}`],
        [-1, 0, `M${X + 1.5} ${Y}v${U}`],
        [1, 0, `M${X + U - 1.5} ${Y}v${U}`],
      ]
      for (const [dx, dy, d] of lados) if (materialEm(m, { x: x + dx, y: y + dy }) !== material) p.margens += d
    }
  p.chao = [...chao].map(([material, d]) => ({ material, d }))

  const segmentos = paredes(m)
  for (const chave of segmentos) {
    const [sx, sy, d] = chave.split(',') as [string, string, string]
    const [cx, cy] = [Number(sx), Number(sy)]
    const [X, Y] = [cx * U, cy * U]
    const diagonal = d === 'd' || d === 'e'
    let transform: string
    if (diagonal) {
      const canto = cantoEm(m, { x: cx, y: cy })!
      const quina = `${canto[1] === 'o' ? X : X + U} ${canto[0] === 'n' ? Y : Y + U}`
      const [de, ate] = d === 'd' ? [`${X} ${Y}`, `${X + U} ${Y + U}`] : [`${X} ${Y + U}`, `${X + U} ${Y}`]
      p.fora += `M${de}L${quina}L${ate}z`
      transform = `translate(${X + U / 2} ${Y + U / 2}) rotate(${d === 'd' ? 45 : -45}) scale(${Math.SQRT2} 1)`
    } else
      // O muro em pé é o deitado espelhado na diagonal: assim a sombra continua caindo para o mesmo lado.
      transform = d === 'h' ? `translate(${X + U / 2} ${Y})` : `matrix(0 1 1 0 ${X} ${Y + U / 2})`
    p.muros.push({ chave, transform, variante: variante(cx, cy, d), diagonal, muro: muroEm(m, chave) })
  }

  // Na cantaria, sem pilar ao lado do batente: as portas contam como muro.
  const portas = Object.keys(m.bordas).filter((k) => m.bordas[k] === 'porta')
  const nasPortas = new Set(quinas([...segmentos, ...portas]).map(String))
  p.postes = quinas(segmentos)
    .filter((q) => nasPortas.has(String(q)))
    .map(([x, y]) => {
      // O poste é do muro que chega nele; havendo mais de um tipo, vale o primeiro diferente do comum.
      const aqui = [`${x},${y},h`, `${x - 1},${y},h`, `${x},${y},v`, `${x},${y - 1},v`].filter((k) => segmentos.includes(k))
      const chave = aqui.find((k) => m.muros?.[k]) ?? aqui[0]
      return { x: x * U, y: y * U, muro: muroEm(m, chave ?? '') }
    })
  return p
}
