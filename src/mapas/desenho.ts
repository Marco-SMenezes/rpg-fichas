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
  /** Pedaços que um vão tira do muro, ao longo dele (de -15 a 15 é o próprio trecho). */
  cortes: Corte[]
}

export interface Corte {
  de: number
  ate: number
  /** Metade da grossura que sai, a partir do meio do muro. */
  meia: number
}

/** Onde a porta ou a janela termina: quanto passa da casa e o que a segura ali. */
export interface Ombreira {
  folga: number
  junto: 'batente' | 'poste'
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

/** Quanto o vão passa da casa para cada lado, para caber a folha aberta e ainda passar alguém. */
export const FOLGA_DA_PORTA = 6

/** Quanto a janela fica para dentro de cada face do muro. */
export const RECUO_DA_JANELA = 1.5

const ehVao = (m: Mapa, chave: string) => m.bordas[chave] === 'porta' || m.bordas[chave] === 'janela'

/** Os trechos vizinhos na mesma linha: o de antes e o de depois. */
function emLinha(chave: string): [string, string] {
  const [sx, sy, d] = chave.split(',')
  const [x, y] = [Number(sx), Number(sy)]
  return d === 'h' ? [`${x - 1},${y},h`, `${x + 1},${y},h`] : [`${x},${y - 1},v`, `${x},${y + 1},v`]
}

/** Se chega na quina algum muro, porta ou janela atravessado (ou na diagonal). */
function atravessado(m: Mapa, muros: Set<string>, x: number, y: number, d: string): boolean {
  const retos = d === 'h' ? [`${x},${y},v`, `${x},${y - 1},v`] : [`${x},${y},h`, `${x - 1},${y},h`]
  const diagonais = [`${x},${y},d`, `${x - 1},${y - 1},d`, `${x},${y - 1},e`, `${x - 1},${y},e`]
  return [...retos, ...diagonais].some((k) => muros.has(k) || ehVao(m, k))
}

/**
 * As duas pontas de uma porta ou janela. No meio de uma parede o vão avança sobre os vizinhos; onde há
 * muro atravessado ele para na quina, com o poste de batente; ao lado de outro vão, para na divisa.
 */
export function ombreiras(m: Mapa, chave: string, muros = new Set(paredes(m))): [Ombreira, Ombreira] {
  const [sx, sy, d] = chave.split(',') as [string, string, string]
  const [x, y] = [Number(sx), Number(sy)]
  const quinasDoVao: [number, number][] =
    d === 'h'
      ? [
          [x, y],
          [x + 1, y],
        ]
      : [
          [x, y],
          [x, y + 1],
        ]
  return emLinha(chave).map((vizinho, i): Ombreira => {
    const [px, py] = quinasDoVao[i]!
    if (atravessado(m, muros, px, py, d)) return { folga: 0, junto: 'poste' }
    return { folga: ehVao(m, vizinho) ? 0 : FOLGA_DA_PORTA, junto: 'batente' }
  }) as [Ombreira, Ombreira]
}

/** O que os vãos tiram de um trecho de muro: a porta leva o muro inteiro; a janela, mais fina, só o miolo. */
function cortesDe(m: Mapa, muros: Set<string>, chave: string): Corte[] {
  if (!/,[hv]$/.test(chave)) return []
  const miolo = grossuraDoMuro(muroEm(m, chave)) / 2 - RECUO_DA_JANELA
  const meio = U / 2
  if (m.bordas[chave] === 'janela') {
    const [ini, fim] = ombreiras(m, chave, muros)
    return [{ de: -meio - ini.folga, ate: meio + fim.folga, meia: miolo }]
  }
  return emLinha(chave).flatMap((vizinho, i) => {
    if (!ehVao(m, vizinho)) return []
    // A ponta do vizinho que encosta neste trecho é a contrária.
    const { folga } = ombreiras(m, vizinho, muros)[1 - i]!
    if (!folga) return []
    const meia = m.bordas[vizinho] === 'porta' ? 10 * AFINAR : miolo
    const [de, ate] = i === 0 ? [-23, -meio + folga] : [meio - folga, 23]
    return [{ de, ate, meia }]
  })
}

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
  const muros = new Set(segmentos)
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
    p.muros.push({ chave, transform, variante: variante(cx, cy, d), diagonal, muro: muroEm(m, chave), cortes: cortesDe(m, muros, chave) })
  }

  // Na cantaria, sem pilar ao lado do batente: as portas contam como muro.
  const portas = Object.keys(m.bordas).filter((k) => m.bordas[k] === 'porta')
  const nasPortas = new Set(quinas([...segmentos, ...portas]).map(String))
  const comPoste = new Set(
    quinas(segmentos)
      .map(String)
      .filter((q) => nasPortas.has(q)),
  )
  // Onde o vão para numa parede atravessada, o poste é o batente.
  for (const chave of [...portas, ...segmentos.filter((k) => m.bordas[k] === 'janela')]) {
    const [sx, sy, d] = chave.split(',') as [string, string, string]
    ombreiras(m, chave, muros).forEach((o, i) => {
      if (o.junto === 'poste') comPoste.add(`${Number(sx) + (d === 'h' ? i : 0)},${Number(sy) + (d === 'v' ? i : 0)}`)
    })
  }
  p.postes = [...comPoste].map((q) => {
    const [x, y] = q.split(',').map(Number) as [number, number]
    // O poste é do muro que chega nele; havendo mais de um tipo, vale o primeiro diferente do comum.
    const aqui = [`${x},${y},h`, `${x - 1},${y},h`, `${x},${y},v`, `${x},${y - 1},v`].filter((k) => muros.has(k))
    const chave = aqui.find((k) => m.muros?.[k]) ?? aqui[0]
    return { x: x * U, y: y * U, muro: muroEm(m, chave ?? '') }
  })
  return p
}
