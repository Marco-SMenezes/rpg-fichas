/** A estrada que liga dois lugares do mapa de região: reta, com curvas, seguindo o terreno ou riscada à mão. */
import { suave } from './desenhoRegiao'
import { colunasDe, linhasDe, distancia, distanciaAoTraco, porCimaEm, simplificar, type Ponto, type Regiao } from './regiao'

export const TRACADOS = [
  { tipo: 'reta', nome: 'Reta' },
  { tipo: 'curvas', nome: 'Com curvas' },
  { tipo: 'terreno', nome: 'Pelo terreno' },
  { tipo: 'livre', nome: 'À mão livre' },
] as const
export type Tracado = (typeof TRACADOS)[number]['tipo']

/** O quanto custa passar por cada terreno. O mar só em último caso: a estrada vira uma ponte comprida. */
const CUSTO: Record<string, number> = { c: 1, m: 2, h: 3, s: 10, b: 6, a: 40 }

const casaDe = (r: Regiao, p: Ponto) =>
  Math.min(linhasDe(r) - 1, Math.max(0, Math.floor(p.y))) * colunasDe(r) + Math.min(colunasDe(r) - 1, Math.max(0, Math.floor(p.x)))
const meioDa = (r: Regiao, i: number): Ponto => ({ x: (i % colunasDe(r)) + 0.5, y: Math.floor(i / colunasDe(r)) + 0.5 })
const dentro = (r: Regiao, p: Ponto): Ponto => ({ x: Math.min(colunasDe(r), Math.max(0, p.x)), y: Math.min(linhasDe(r), Math.max(0, p.y)) })
const noMar = (r: Regiao, p: Ponto) => r.terreno[casaDe(r, p)] === 'a'

/** O custo de cada casa: o terreno, os picos e morros postos por cima, os rios e as estradas que já existem. */
function custos(r: Regiao): number[] {
  return Array.from({ length: colunasDe(r) * linhasDe(r) }, (_, i) => {
    const cima = r.porCima ? porCimaEm(r.porCima, i) : 0
    const meio = meioDa(r, i)
    let c = CUSTO[r.terreno[i]!] ?? 1
    if (cima & 32) c += 8
    if (cima & 16) c += 2
    // Atravessar um rio pede uma ponte; andar por cima dele, várias.
    if (r.rios.some((l) => distanciaAoTraco(meio, l) < 0.8)) c += 7
    else if (r.estradas.some((l) => distanciaAoTraco(meio, l) < 0.7)) c *= 0.6
    return c
  })
}

/** O custo de ir em linha reta de um ponto a outro. */
function custoDaReta(r: Regiao, c: number[], a: Ponto, b: Ponto): number {
  const d = Math.hypot(b.x - a.x, b.y - a.y)
  const n = Math.max(1, Math.ceil(d * 4))
  let s = 0
  for (let i = 0; i < n; i++) s += c[casaDe(r, { x: a.x + ((b.x - a.x) * (i + 0.5)) / n, y: a.y + ((b.y - a.y) * (i + 0.5)) / n })]!
  return (s / n) * d
}

/** O caminho mais barato entre duas casas (Dijkstra; o mapa é pequeno). */
function maisBarato(r: Regiao, c: number[], de: number, ate: number): number[] {
  const total = new Array<number>(c.length).fill(Infinity)
  const veio = new Array<number>(c.length).fill(-1)
  const abertas = new Set([de])
  total[de] = 0
  while (abertas.size) {
    let i = -1
    for (const k of abertas) if (i < 0 || total[k]! < total[i]!) i = k
    if (i === ate) break
    abertas.delete(i)
    const x = i % colunasDe(r)
    const y = Math.floor(i / colunasDe(r))
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const [nx, ny] = [x + dx, y + dy]
        if ((!dx && !dy) || nx < 0 || ny < 0 || nx >= colunasDe(r) || ny >= linhasDe(r)) continue
        const j = ny * colunasDe(r) + nx
        const novo = total[i]! + ((c[i]! + c[j]!) / 2) * Math.hypot(dx, dy)
        if (novo < total[j]!) {
          total[j] = novo
          veio[j] = i
          abertas.add(j)
        }
      }
  }
  const caminho = [ate]
  while (caminho[0] !== de) caminho.unshift(veio[caminho[0]!]!)
  return caminho
}

/** Pontos a cada `passo` casas, empurrados para um lado e para o outro. Onde cairiam no mar, ficam na linha. */
function serpentear(r: Regiao, linha: Ponto[], passo: number, folga: number, comeca = 1): Ponto[] {
  const saida = linha.slice(0, 1)
  let lado = comeca
  for (let i = 1; i < linha.length; i++) {
    const a = linha[i - 1]!
    const b = linha[i]!
    const d = Math.hypot(b.x - a.x, b.y - a.y)
    const n = Math.max(1, Math.round(d / passo))
    for (let j = 1; j < n; j++) {
      const p = { x: a.x + ((b.x - a.x) * j) / n, y: a.y + ((b.y - a.y) * j) / n }
      // Curvas de tamanhos diferentes, sempre iguais para o mesmo trecho.
      const forca = folga * lado * (0.65 + 0.35 * Math.abs(Math.sin(p.x * 12.9 + p.y * 7.7)))
      const q = dentro(r, { x: p.x - ((b.y - a.y) / d) * forca, y: p.y + ((b.x - a.x) / d) * forca })
      saida.push(noMar(r, q) ? p : q)
      lado = -lado
    }
    saida.push(b)
  }
  return saida
}

const arredondada = (l: Ponto[]): Ponto[] => suave(l.map((p) => [p.x, p.y] as [number, number])).map(([x, y]) => ({ x, y }))

/** Onde a estrada nova corre junto de uma que já existe, as duas viram uma só, sem fios trançados. */
function emendar(r: Regiao, l: Ponto[]): Ponto[] {
  if (!r.estradas.length) return l
  const antigas = r.estradas.flatMap(arredondada)
  let colou = false
  const pontos = arredondada(l).map((p, i, todos) => {
    if (!i || i === todos.length - 1) return p
    let perto = p
    let d = 1.8
    for (const q of antigas) {
      const n = Math.hypot(q.x - p.x, q.y - p.y)
      if (n < d) [perto, d] = [q, n]
    }
    if (perto !== p) colou = true
    return perto
  })
  return colou ? simplificar(pontos, 0.12) : l
}

function peloTerreno(r: Regiao, a: Ponto, b: Ponto): Ponto[] {
  const c = custos(r)
  const casas = maisBarato(r, c, casaDe(r, a), casaDe(r, b)).map((i) => meioDa(r, i))
  const pontos = [a, ...casas.slice(1, -1), b]
  // Corta os degraus da grade: segue reto enquanto a reta não sair mais cara que o caminho achado.
  const acumulado = [0]
  for (let i = 1; i < pontos.length; i++) acumulado.push(acumulado[i - 1]! + custoDaReta(r, c, pontos[i - 1]!, pontos[i]!))
  const retas = [a]
  for (let i = 0; i < pontos.length - 1;) {
    let j = pontos.length - 1
    while (j > i + 1 && custoDaReta(r, c, pontos[i]!, pontos[j]!) > (acumulado[j]! - acumulado[i]!) * 1.02) j--
    retas.push(pontos[j]!)
    i = j
  }
  return emendar(r, serpentear(r, simplificar(retas, 0.3), 5, 0.45))
}

/** Quanto da curva, já arredondada como no desenho, passa sobre o mar. */
function sobreOMar(r: Regiao, l: Ponto[]): number {
  return arredondada(l).filter((p) => noMar(r, p)).length
}

/** Curvas largas, começando pelo lado que molha menos. */
function comCurvas(r: Regiao, a: Ponto, b: Ponto): Ponto[] {
  const folga = Math.min(2.4, Math.hypot(b.x - a.x, b.y - a.y) * 0.14)
  const um = serpentear(r, [a, b], 6, folga)
  const outro = serpentear(r, [a, b], 6, folga, -1)
  return sobreOMar(r, outro) < sobreOMar(r, um) ? outro : um
}

/** A ponta riscada perto de um lugar vai até ele, sem as voltinhas do dedo ali em volta. */
function grudar(caminho: Ponto[], lugares: Ponto[]): Ponto[] {
  const inicio = caminho[0]!
  const longe = (p: Ponto, q: Ponto) => Math.hypot(p.x - q.x, p.y - q.y)
  const lugar = lugares.filter((l) => longe(l, inicio) <= 3.5).sort((a, b) => longe(a, inicio) - longe(b, inicio))[0]
  if (!lugar) return caminho
  const perto = Math.max(1, longe(lugar, inicio))
  const sai = caminho.findIndex((p) => longe(lugar, p) > perto)
  return sai < 0 ? caminho : [lugar, ...caminho.slice(sai)]
}

/** O ponto de uma estrada que já existe perto de `p`, para uma ligar na outra. */
export function naEstrada(r: Regiao, p: Ponto, raio = 2.2): Ponto | null {
  let perto: Ponto | null = null
  let d = raio
  for (const q of r.estradas.flatMap(arredondada)) {
    const n = Math.hypot(q.x - p.x, q.y - p.y)
    if (n < d) [perto, d] = [q, n]
  }
  return perto
}

/** O risco do dedo com as pontas presas aos lugares em que começa e termina, ou à estrada ali do lado. */
export function aMao(caminho: Ponto[], lugares: Ponto[], r?: Regiao): Ponto[] {
  const l = grudar(grudar(caminho, lugares).reverse(), lugares).reverse()
  if (!r || l.length < 2) return l
  for (const i of [0, l.length - 1]) {
    if (lugares.includes(l[i]!)) continue
    l[i] = naEstrada(r, l[i]!) ?? l[i]!
  }
  return l
}

export function ligar(r: Regiao, a: Ponto, b: Ponto, tracado: Exclude<Tracado, 'livre'>): Ponto[] {
  if (distancia(a, b, b) < 1) return []
  if (tracado === 'reta') return [a, b]
  if (tracado === 'curvas') return comCurvas(r, a, b)
  return peloTerreno(r, a, b)
}
