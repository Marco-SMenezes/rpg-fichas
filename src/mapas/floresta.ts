/**
 * Floresta do mapa de cidade: muitas árvores plantadas de uma vez, por onde o dedo passa. Elas são chão: não se
 * escolhem uma a uma, não contam no limite de peças e só aparecem onde não há outra coisa.
 */
import { ALTURA_DA_CIDADE, CONSTRUCOES, LARGURA_DA_CIDADE, larguraDoTraco, naMuralha, noMar, raioDaPeca, type Cidade } from './cidade'
import { distanciaAoTraco, type Ponto } from './regiao'

export const PINCEIS_DA_MATA = [
  { nome: 'Pequeno', raio: 35 },
  { nome: 'Médio', raio: 70 },
  { nome: 'Grande', raio: 120 },
] as const

export const MAX_ARVORES_DA_MATA = 1200
/** De quanto em quanto há uma árvore, para os lados e de uma fileira à outra. */
const PASSO = { x: 27, y: 22 }

/** Sempre o mesmo número para o mesmo lugar. */
const sorte = (i: number, j: number, k: number) => (((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) >>> 0) % 1000

/** O pé da árvore de cada casa de uma malha fixa: assim repassar o dedo não amontoa. */
function pe(i: number, j: number): Ponto {
  const x = i * PASSO.x + (j % 2 ? PASSO.x / 2 : 0) + (sorte(i, j, 1) % 15) - 7
  const y = j * PASSO.y + (sorte(i, j, 2) % 11) - 5
  return { x: Math.max(0, Math.min(LARGURA_DA_CIDADE, Math.round(x))), y: Math.max(0, Math.min(ALTURA_DA_CIDADE, Math.round(y))) }
}

export function porMata(c: Cidade, caminho: Ponto[], raio: number): Cidade {
  if (!caminho.length) return c
  const linha = caminho.length > 1 ? caminho : [caminho[0]!, caminho[0]!]
  const ja = new Set((c.mata ?? []).map((a) => `${a.x} ${a.y}`))
  const novas: Ponto[] = []
  const xs = linha.map((p) => p.x)
  const ys = linha.map((p) => p.y)
  for (let j = Math.floor((Math.min(...ys) - raio) / PASSO.y); j <= (Math.max(...ys) + raio) / PASSO.y; j++)
    for (let i = Math.floor((Math.min(...xs) - raio) / PASSO.x); i <= (Math.max(...xs) + raio) / PASSO.x; i++) {
      if (i < 0 || j < 0 || i * PASSO.x > LARGURA_DA_CIDADE || j * PASSO.y > ALTURA_DA_CIDADE) continue
      const a = pe(i, j)
      // A beira irregular, para a floresta não sair com o contorno do pincel.
      if (ja.has(`${a.x} ${a.y}`) || distanciaAoTraco(a, linha) > raio * (0.82 + (sorte(i, j, 3) % 36) / 100)) continue
      novas.push(a)
    }
  const cabem = novas.slice(0, Math.max(0, MAX_ARVORES_DA_MATA - (c.mata?.length ?? 0)))
  return cabem.length ? { ...c, mata: [...(c.mata ?? []), ...cabem] } : c
}

/**
 * As árvores que aparecem: nenhuma em cima de rua, rio, mar, praça, muralha ou construção, nem na frente de uma,
 * tapando. O desenho passa os traços já curvados.
 */
export function mataVisivel(
  c: Pick<Cidade, 'mata' | 'ruas' | 'rios' | 'muralhas' | 'pecas' | 'mar'>,
  ruas: Ponto[][] = c.ruas,
  rios: Ponto[][] = c.rios,
): Ponto[] {
  if (!c.mata) return []
  const aguas = [
    ...ruas.map((l, n) => ({ l, folga: larguraDoTraco('ruas', c.ruas[n]!) / 2 + 12 })),
    ...rios.map((l, n) => ({ l, folga: larguraDoTraco('rios', c.rios[n]!) / 2 + 17 })),
  ]
  const pecas = c.pecas.map((p) => ({
    x: p.x,
    y: p.y,
    raio: raioDaPeca(p),
    praca: p.tipo === 'praca',
    alta: CONSTRUCOES.includes(p.tipo) || p.tipo === 'horta' || p.tipo === 'banca' || p.tipo === 'poco',
  }))
  return c.mata.filter(
    (a) =>
      !noMar(c, a, 18) &&
      !aguas.some((t) => distanciaAoTraco(a, t.l) < t.folga) &&
      !naMuralha(c, { ...a, tipo: 'arvore', tamanho: 'm' }) &&
      !pecas.some((p) => {
        if (p.praca) return Math.hypot(a.x - p.x, (a.y - p.y) / 0.8) < p.raio + 10
        if (Math.hypot(a.x - p.x, a.y - p.y) < p.raio + 10) return true
        // Logo abaixo, a copa taparia o que está ali.
        return p.alta && a.y > p.y && a.y - p.y < p.raio + 34 && Math.abs(a.x - p.x) < p.raio + 8
      }),
  )
}

/** A borracha na floresta: o pedaço em volta do toque, ou (`inteiro`) a mancha toda em que ele caiu. */
export function apagarMata(c: Cidade, p: Ponto, inteiro: boolean): Cidade {
  const perto = (a: Ponto, b: Ponto, d: number) => Math.hypot(a.x - b.x, a.y - b.y) <= d
  if (!mataVisivel(c).some((a) => perto(a, p, 30))) return c
  let sobra = c.mata!.filter((a) => !perto(a, p, 32))
  if (inteiro) {
    const fila = c.mata!.filter((a) => perto(a, p, 32))
    for (let i = 0; i < fila.length; i++) {
      const vizinhas = sobra.filter((a) => perto(a, fila[i]!, 42))
      if (!vizinhas.length) continue
      fila.push(...vizinhas)
      sobra = sobra.filter((a) => !vizinhas.includes(a))
    }
  }
  const nova = { ...c, mata: sobra }
  if (!sobra.length) delete (nova as Partial<Cidade>).mata
  return nova
}
