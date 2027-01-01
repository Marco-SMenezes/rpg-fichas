/**
 * Região e cidade ligadas: o mapa de cidade é o pedaço da região em volta do lugar, ampliado. O que mudar de
 * rio, estrada ou mar num dos dois vai para o outro. Só o que mudou atravessa: abrir um mapa não mexe no outro.
 */
import { alturaDa, larguraDa, type Cidade, type LadoDoMar, type Medidas } from './cidade'
import { suave } from './desenhoRegiao'
import { colunasDe, linhasDe, simplificar, type Ponto, type Regiao } from './regiao'

/** Unidades da cidade por casa da região: a cidade de 1000 × 1300 cobre 5 × 6,5 casas. */
export const AMPLIACAO = 200
/** Quão perto da borda uma rua precisa chegar para ser uma estrada que sai da cidade. */
const NA_BORDA = 5

export interface Entorno {
  /** Em pontos do mapa de cidade. */
  rios: Ponto[][]
  estradas: Ponto[][]
  mar?: LadoDoMar
}

const meias = (m: Medidas) => ({ x: larguraDa(m) / AMPLIACAO / 2, y: alturaDa(m) / AMPLIACAO / 2 })
const naJanela = (lugar: Ponto, m: Medidas) => {
  const meia = meias(m)
  return (p: Ponto) => Math.abs(p.x - lugar.x) <= meia.x && Math.abs(p.y - lugar.y) <= meia.y
}
/** A mesma curva do desenho, em pontos bem juntos: o corte na borda da janela fica exato. */
function curva(l: Ponto[]): Ponto[] {
  const p = [...suave(l.map((q) => [q.x, q.y] as [number, number]), 8).map(([x, y]) => ({ x, y })), l[l.length - 1]!]
  return p.slice(1).reduce(
    (feito, b, i) => {
      const a = p[i]!
      const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.02))
      for (let k = 1; k <= n; k++) feito.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
      return feito
    },
    [p[0]!],
  )
}

/** Os trechos seguidos da linha em que o ponto serve. */
function trechos(l: Ponto[], serve: (p: Ponto) => boolean): Ponto[][] {
  const t: Ponto[][] = [[]]
  for (const p of l) {
    if (serve(p)) t[t.length - 1]!.push(p)
    else if (t[t.length - 1]!.length) t.push([])
  }
  return t.filter((q) => q.length > 1)
}

const FAIXAS: Record<LadoDoMar, (dx: number, dy: number) => boolean> = {
  cima: (_, dy) => dy < -0.34,
  baixo: (_, dy) => dy > 0.34,
  esquerda: (dx) => dx < -0.34,
  direita: (dx) => dx > 0.34,
}

/** As casas do terreno na faixa de um lado da janela. */
function casasDaFaixa(r: Regiao, lugar: Ponto, lado: LadoDoMar, m: Medidas): number[] {
  const meia = meias(m)
  const casas: number[] = []
  for (let y = 0; y < linhasDe(r); y++)
    for (let x = 0; x < colunasDe(r); x++) {
      const dx = (x + 0.5 - lugar.x) / meia.x
      const dy = (y + 0.5 - lugar.y) / meia.y
      if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && FAIXAS[lado](dx, dy)) casas.push(y * colunasDe(r) + x)
    }
  return casas
}

/** O que a região tem em volta do lugar, já nas medidas da cidade. */
export function daRegiao(r: Regiao, lugar: Ponto, m: Medidas = {}): Entorno {
  const dentro = naJanela(lugar, m)
  const paraCidade = (p: Ponto) => ({
    x: Math.round((p.x - lugar.x) * AMPLIACAO + larguraDa(m) / 2),
    y: Math.round((p.y - lugar.y) * AMPLIACAO + alturaDa(m) / 2),
  })
  const levar = (tracos: Ponto[][]) => tracos.flatMap((l) => trechos(curva(l), dentro).map((t) => simplificar(t.map(paraCidade), 6)))
  const [agua, lado] = (Object.keys(FAIXAS) as LadoDoMar[])
    .map((l) => {
      const casas = casasDaFaixa(r, lugar, l, m)
      return [casas.filter((i) => r.terreno[i] === 'a').length / (casas.length || 1), l] as const
    })
    .sort((a, b) => b[0] - a[0])[0]!
  return { rios: levar(r.rios), estradas: levar(r.estradas), ...(agua > 0.5 && { mar: lado }) }
}

/** A rua que chega à beira do mapa: é a estrada que a região também mostra. */
export const ehSaida = (c: Medidas, l: Ponto[]) =>
  [l[0]!, l[l.length - 1]!].some((p) => p.x <= NA_BORDA || p.y <= NA_BORDA || p.x >= larguraDa(c) - NA_BORDA || p.y >= alturaDa(c) - NA_BORDA)

export const daCidade = (c: Cidade): Entorno => ({ rios: c.rios, estradas: c.ruas.filter((l) => ehSaida(c, l)), ...(c.mar && { mar: c.mar }) })

const mudou = (a: unknown, b: unknown) => JSON.stringify(a) !== JSON.stringify(b)

/** A cidade depois do que mudou na região; ela mesma quando nada em volta do lugar mudou. */
export function naCidade(c: Cidade, antes: Entorno, depois: Entorno): Cidade {
  const rios = mudou(antes.rios, depois.rios)
  const estradas = mudou(antes.estradas, depois.estradas)
  const mar = antes.mar !== depois.mar
  if (!rios && !estradas && !mar) return c
  const nova: Cidade = {
    ...c,
    ligada: true,
    ...(rios && { rios: depois.rios }),
    ...(estradas && { ruas: [...c.ruas.filter((l) => !ehSaida(c, l)), ...depois.estradas] }),
  }
  if (mar) {
    if (depois.mar) nova.mar = depois.mar
    else delete nova.mar
  }
  return nova
}

/** Troca o que há na janela pelos trechos novos, emendando as pontas no que continua do lado de fora. */
function costurar(velhos: Ponto[][], novos: Ponto[][], dentro: (p: Ponto) => boolean): Ponto[][] {
  const fora = velhos.flatMap((l) => {
    const fina = curva(l)
    return fina.some(dentro) ? trechos(fina, (p) => !dentro(p)).map((t) => simplificar(t, 0.1)) : [l]
  })
  const perto = (a: Ponto, b: Ponto) => Math.hypot(a.x - b.x, a.y - b.y) < 1.2
  const resultado = [...fora]
  for (const novo of novos) {
    let linha = novo
    // Duas emendas: uma em cada ponta.
    for (let k = 0; k < 2; k++) {
      const i = resultado.findIndex((o) => [o[0]!, o[o.length - 1]!].some((p) => perto(p, linha[0]!) || perto(p, linha[linha.length - 1]!)))
      if (i < 0) break
      const o = resultado.splice(i, 1)[0]!
      const fim = o[o.length - 1]!
      // A ordem do traço velho fica: é ela que diz para que lado o rio engrossa.
      if (perto(fim, linha[0]!)) linha = [...o, ...linha]
      else if (perto(fim, linha[linha.length - 1]!)) linha = [...o, ...[...linha].reverse()]
      else if (perto(o[0]!, linha[linha.length - 1]!)) linha = [...linha, ...o]
      else linha = [...[...linha].reverse(), ...o]
    }
    resultado.push(linha)
  }
  return resultado
}

/** A região depois do que mudou na cidade daquele lugar. */
export function naRegiao(r: Regiao, lugar: Ponto, antes: Entorno, depois: Entorno, m: Medidas = {}): Regiao {
  const rios = mudou(antes.rios, depois.rios)
  const estradas = mudou(antes.estradas, depois.estradas)
  const mar = antes.mar !== depois.mar
  if (!rios && !estradas && !mar) return r
  const dentro = naJanela(lugar, m)
  const prender = (v: number, fim: number) => Math.round(Math.max(0, Math.min(fim, v)) * 10) / 10
  const paraRegiao = (p: Ponto) => ({
    x: prender(lugar.x + (p.x - larguraDa(m) / 2) / AMPLIACAO, colunasDe(r)),
    y: prender(lugar.y + (p.y - alturaDa(m) / 2) / AMPLIACAO, linhasDe(r)),
  })
  const trazer = (velhos: Ponto[][], novos: Ponto[][]) =>
    costurar(velhos, novos.map((l) => simplificar(curva(l.map(paraRegiao)), 0.08)), dentro)
      .map((l) => l.slice(0, 80).map((p) => ({ x: prender(p.x, colunasDe(r)), y: prender(p.y, linhasDe(r)) })))
      .slice(0, 60)
  let terreno = r.terreno
  if (mar) {
    const letras = [...terreno]
    if (antes.mar) for (const i of casasDaFaixa(r, lugar, antes.mar, m)) if (letras[i] === 'a') letras[i] = 'c'
    if (depois.mar) for (const i of casasDaFaixa(r, lugar, depois.mar, m)) letras[i] = 'a'
    terreno = letras.join('')
  }
  return {
    ...r,
    terreno,
    ...(rios && { rios: trazer(r.rios, depois.rios) }),
    ...(estradas && { estradas: trazer(r.estradas, depois.estradas) }),
  }
}
