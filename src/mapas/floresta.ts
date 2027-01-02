/**
 * Floresta do mapa de cidade: muitas árvores plantadas de uma vez, por onde o dedo passa. Elas são chão: não se
 * escolhem uma a uma, não contam no limite de peças e só aparecem onde não há outra coisa.
 */
import {
  alturaDa,
  cobreAConstrucao,
  CONSTRUCOES,
  larguraDa,
  larguraDoTraco,
  naMuralha,
  noMar,
  plantaDaPeca,
  raioDaPeca,
  type ArvoreDaMata,
  type Cidade,
  type ModeloDeArvore,
} from './cidade'
import { distanciaAoTraco, type Ponto } from './regiao'

/** Quantas árvores o dedo deixa: `uma` é o lado da quadra da malha em que nasce uma só. */
export const QUANTIDADES = [
  // Uma é árvore avulsa, posta como peça (dá para mover); as outras entram na floresta.
  { tipo: 'uma', nome: 'Uma', uma: 1 },
  { tipo: 'algumas', nome: 'Algumas', uma: 2 },
  { tipo: 'muitas', nome: 'Muitas', uma: 1 },
] as const
export type Quantidade = (typeof QUANTIDADES)[number]['tipo']
/** Metade da largura do que o dedo cobre. */
export const RAIO_DO_PINCEL = 70

export const MAX_ARVORES_DA_MATA = 1200
/** De quanto em quanto há uma árvore, para os lados e de uma fileira à outra. */
const PASSO = { x: 27, y: 22 }

/** Sempre o mesmo número para o mesmo lugar. */
const sorte = (i: number, j: number, k: number) => (((i * 73856093) ^ (j * 19349663) ^ (k * 83492791)) >>> 0) % 1000

/** O pé da árvore de cada casa de uma malha fixa: assim repassar o dedo não amontoa. */
function pe(c: Cidade, i: number, j: number): Ponto {
  const x = i * PASSO.x + (j % 2 ? PASSO.x / 2 : 0) + (sorte(i, j, 1) % 15) - 7
  const y = j * PASSO.y + (sorte(i, j, 2) % 11) - 5
  return { x: Math.max(0, Math.min(larguraDa(c), Math.round(x))), y: Math.max(0, Math.min(alturaDa(c), Math.round(y))) }
}

export function porMata(c: Cidade, caminho: Ponto[], quantidade: Quantidade = 'muitas', modelo: ModeloDeArvore = 'simples'): Cidade {
  if (!caminho.length) return c
  const linha = caminho.length > 1 ? caminho : [caminho[0]!, caminho[0]!]
  const ja = new Set((c.mata ?? []).map((a) => `${a.x} ${a.y}`))
  const novas: ArvoreDaMata[] = []
  const raio = RAIO_DO_PINCEL
  const { uma } = QUANTIDADES.find((q) => q.tipo === quantidade)!
  const xs = linha.map((p) => p.x)
  const ys = linha.map((p) => p.y)
  for (let j = Math.floor((Math.min(...ys) - raio) / PASSO.y); j <= (Math.max(...ys) + raio) / PASSO.y; j++)
    for (let i = Math.floor((Math.min(...xs) - raio) / PASSO.x); i <= (Math.max(...xs) + raio) / PASSO.x; i++) {
      if (i < 0 || j < 0 || i * PASSO.x > larguraDa(c) || j * PASSO.y > alturaDa(c)) continue
      // Poucas: uma por quadra de casas, sorteada. Ficam soltas sem formar fileiras, e um toque só sempre planta.
      if (uma > 1 && sorte(Math.floor(i / uma), Math.floor(j / uma), 4) % (uma * uma) !== (i % uma) + (j % uma) * uma) continue
      const a = pe(c, i, j)
      // A beira irregular, para a floresta não sair com o contorno do pincel.
      if (ja.has(`${a.x} ${a.y}`) || distanciaAoTraco(a, linha) > raio * (0.82 + (sorte(i, j, 3) % 36) / 100)) continue
      novas.push(modelo === 'simples' ? a : { ...a, m: modelo })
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
): ArvoreDaMata[] {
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
  const plantas = c.pecas.filter((p) => CONSTRUCOES.includes(p.tipo)).map(plantaDaPeca)
  return c.mata.filter(
    (a) =>
      !noMar(c, a, 18) &&
      !aguas.some((t) => distanciaAoTraco(a, t.l) < t.folga) &&
      !naMuralha(c, { ...a, tipo: 'arvore', tamanho: 'm' }) &&
      !plantas.some((r) => cobreAConstrucao(r, a)) &&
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
  // A primeira conta é barata e poupa a segunda a cada passo da borracha.
  if (!c.mata?.some((a) => perto(a, p, 30)) || !mataVisivel(c).some((a) => perto(a, p, 30))) return c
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
