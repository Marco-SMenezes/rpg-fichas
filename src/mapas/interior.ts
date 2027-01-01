/**
 * O interior de uma construção do mapa de cidade: um mapa de combate comum, gerado pelo tipo dela como ponto
 * de partida. A porta fica embaixo, do lado da frente da construção, e o mestre muda o que quiser depois.
 */
import { CONSTRUCOES, type Peca } from './cidade'
import { mapaVazio, type Mapa, type Objeto } from './mapa'

type Obj = [Objeto['tipo'], number, number, (1 | 2 | 3)?]
interface Planta {
  l: number
  a: number
  piso: string
  muro: NonNullable<Mapa['muro']>
  /** Paredes de dentro, portas e janelas, pelas chaves das bordas do mapa (com uma casa de margem). */
  paredes?: string[]
  portas: string[]
  janelas: string[]
  objetos: Obj[]
  /** Construção redonda: os quatro cantos cortados. */
  redonda?: boolean
}

const emPe = (x: number, ys: number[]) => ys.map((y) => `${x},${y},v`)
const deitada = (y: number, xs: number[]) => xs.map((x) => `${x},${y},h`)

const PLANTAS: Record<string, Planta> = {
  casa: {
    l: 8,
    a: 7,
    piso: 'm',
    muro: 'madeira',
    paredes: [...emPe(6, [1, 2, 3]), ...deitada(4, [6, 7, 8])],
    portas: ['6,2,v', '3,8,h'],
    janelas: ['2,1,h', '1,4,v', '9,2,v', '9,6,v', '6,8,h'],
    objetos: [
      ['lareira', 2, 1],
      ['mesa', 3, 4],
      ['cadeira', 2, 4, 3],
      ['cadeira', 5, 5, 1],
      ['cama', 7, 1],
      ['bau', 8, 1],
      ['tapete', 6, 5, 1],
      ['estante', 1, 7],
      ['barril', 8, 7],
      ['tocha', 1, 2],
    ],
  },
  mansao: {
    l: 14,
    a: 10,
    piso: 'w',
    muro: 'tijolo',
    paredes: [...emPe(5, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), ...emPe(11, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), ...deitada(6, [1, 2, 3, 4, 11, 12, 13, 14])],
    portas: ['5,3,v', '5,8,v', '11,3,v', '11,8,v', '7,11,h', '8,11,h'],
    janelas: ['2,1,h', '7,1,h', '13,1,h', '1,3,v', '1,8,v', '15,3,v', '15,8,v', '2,11,h', '13,11,h'],
    objetos: [
      ['cama', 1, 1],
      ['bau', 2, 1],
      ['estante', 3, 1],
      ['tapete', 2, 3],
      ['mesa-comprida', 1, 7],
      ['cadeira-nobre', 1, 9],
      ['cadeira-nobre', 2, 9],
      ['lareira', 7, 1],
      ['tapete', 7, 4],
      ['poltrona', 6, 3, 3],
      ['poltrona', 9, 3, 1],
      ['vaso', 5, 10],
      ['vaso', 10, 10],
      ['estante', 11, 1],
      ['estante', 13, 1],
      ['mesa-redonda', 12, 3],
      ['cadeira-nobre', 12, 5, 2],
      ['balcao', 14, 7],
      ['balcao', 14, 8],
      ['barril', 14, 10],
      ['barril', 13, 10],
      ['mesa', 11, 8],
    ],
  },
  taverna: {
    l: 12,
    a: 9,
    piso: 'm',
    muro: 'madeira',
    paredes: [...emPe(10, [1, 2, 3, 4, 5, 6, 7, 8, 9]), ...deitada(6, [10, 11, 12])],
    portas: ['10,3,v', '10,8,v', '11,6,h', '5,10,h', '6,10,h'],
    janelas: ['2,1,h', '7,1,h', '1,3,v', '1,7,v', '13,2,v', '13,8,v', '2,10,h', '8,10,h'],
    objetos: [
      ['lareira', 4, 1],
      ['mesa-redonda', 1, 3],
      ['cadeira-rustica', 3, 3, 1],
      ['mesa-redonda', 5, 4],
      ['cadeira-rustica', 4, 4, 3],
      ['cadeira-rustica', 7, 5, 1],
      ['mesa-comprida', 2, 7],
      ['banco', 2, 6],
      ['balcao', 8, 2],
      ['balcao', 8, 3],
      ['balcao', 8, 4],
      ['balcao', 8, 5],
      ['banqueta', 7, 2],
      ['banqueta', 7, 4],
      ['barril', 12, 1],
      ['estante', 10, 1],
      ['mesa', 11, 3],
      ['escada', 12, 7],
      ['barril', 10, 9],
      ['bau', 10, 6],
    ],
  },
  loja: {
    l: 8,
    a: 7,
    piso: 'w',
    muro: 'madeira',
    paredes: deitada(3, [1, 2, 3, 4, 5, 6, 7, 8]),
    portas: ['7,3,h', '4,8,h'],
    janelas: ['2,8,h', '7,8,h', '1,5,v', '9,5,v'],
    objetos: [
      ['estante', 1, 1],
      ['estante', 3, 1],
      ['estante', 5, 1],
      ['bau', 8, 1],
      ['barril', 8, 2],
      ['balcao', 2, 4],
      ['balcao', 3, 4],
      ['balcao', 4, 4],
      ['balcao', 5, 4],
      ['estante', 1, 5, 1],
      ['mesa', 7, 5],
      ['vaso', 8, 7],
    ],
  },
  ferraria: {
    l: 9,
    a: 7,
    piso: 'p',
    muro: 'pedra',
    paredes: emPe(7, [1, 2, 3, 4, 5, 6, 7]),
    portas: ['7,4,v', '3,8,h', '4,8,h'],
    janelas: ['1,3,v', '10,2,v', '10,6,v', '6,8,h'],
    objetos: [
      ['lareira', 2, 1],
      ['balcao', 4, 3],
      ['balcao', 5, 3],
      ['barril', 1, 1],
      ['barril', 4, 1],
      ['bau', 6, 1],
      ['mesa', 1, 5],
      ['banqueta', 3, 3],
      ['cama', 9, 1],
      ['bau', 7, 1],
      ['mesa', 8, 5],
      ['tocha', 6, 6],
    ],
  },
  templo: {
    l: 9,
    a: 13,
    piso: 'r',
    muro: 'cantaria',
    paredes: deitada(4, [1, 2, 3, 4, 5, 6, 7, 8, 9]),
    portas: ['5,4,h', '5,14,h'],
    janelas: ['3,1,h', '7,1,h', '1,6,v', '1,9,v', '1,12,v', '10,6,v', '10,9,v', '10,12,v'],
    objetos: [
      ['mesa-comprida', 4, 1],
      ['tocha', 3, 1],
      ['tocha', 7, 1],
      ['estante', 1, 1],
      ['bau', 9, 1],
      ['tapete', 4, 4],
      ['tapete', 4, 7],
      ['tapete', 4, 10],
      ['banco', 2, 6],
      ['banco', 2, 8],
      ['banco', 2, 10],
      ['banco', 7, 6],
      ['banco', 7, 8],
      ['banco', 7, 10],
      ['pilar', 1, 4],
      ['pilar', 9, 4],
      ['pilar', 1, 13],
      ['pilar', 9, 13],
    ],
  },
  moinho: {
    l: 7,
    a: 7,
    piso: 'w',
    muro: 'pedra',
    portas: ['4,8,h'],
    janelas: ['4,1,h', '1,4,v', '8,4,v'],
    objetos: [
      ['pilar', 4, 3],
      ['mesa-redonda', 2, 4],
      ['barril', 2, 1],
      ['barril', 6, 1],
      ['barril', 7, 2],
      ['barril', 1, 2],
      ['escada', 7, 4],
      ['bau', 1, 6],
    ],
    redonda: true,
  },
  torre: {
    l: 6,
    a: 6,
    piso: 'p',
    muro: 'pedra',
    portas: ['3,7,h'],
    janelas: ['3,1,h', '1,3,v', '7,3,v'],
    objetos: [
      ['escada', 6, 3],
      ['mesa', 2, 2],
      ['cadeira', 2, 4, 2],
      ['barril', 2, 6],
      ['bau', 2, 1],
      ['tocha', 1, 3],
    ],
    redonda: true,
  },
}

export const temInterior = (p: Pick<Peca, 'tipo'>) => CONSTRUCOES.includes(p.tipo)

/** O puxado da casa de fora: um cômodo a mais do lado direito, do mesmo jeito que aparece na cidade. */
const ANEXO = { l: 3, a: 4 }

/** `vazio`: só o contorno, a porta da rua e as janelas, para o mestre montar por dentro. */
export function gerarInterior(p: Pick<Peca, 'tipo' | 'formato'>, vazio = false): Mapa {
  const planta = PLANTAS[p.tipo] ?? PLANTAS.casa!
  const { l, a, piso } = planta
  const puxado = p.formato === 'puxado' && !planta.redonda
  const m = mapaVazio(l + 2 + (puxado ? ANEXO.l : 0), a + 2)
  /** A primeira fileira do puxado. */
  const ay = Math.floor((a - ANEXO.a) / 2) + 1
  const noAnexo = (x: number, y: number) => puxado && x > l && x <= l + ANEXO.l && y >= ay && y < ay + ANEXO.a
  const redonda = planta.redonda || p.formato === 'redonda'
  const cantos: [number, number][] = [
    [1, 1],
    [l, 1],
    [1, a],
    [l, a],
  ]
  let chao = ''
  let materiais = ''
  for (let y = 0; y < m.altura; y++)
    for (let x = 0; x < m.largura; x++) {
      const dentro = (x >= 1 && x <= l && y >= 1 && y <= a) || noAnexo(x, y)
      chao += dentro ? 'p' : ' '
      materiais += dentro && piso !== 'p' ? piso : ' '
    }
  // A porta da rua e as janelas ficam no contorno; o resto é de dentro.
  const noContorno = (k: string) => {
    const [x, y, lado] = k.split(',')
    return lado === 'v' ? +x! === 1 || +x! === l + 1 : +y! === 1 || +y! === a + 1
  }
  const bordas: Mapa['bordas'] = {}
  if (!vazio) for (const k of planta.paredes ?? []) bordas[k] = 'parede'
  for (const k of planta.portas) if (!vazio || noContorno(k)) bordas[k] = 'porta'
  for (const k of planta.janelas) bordas[k] = 'janela'
  const objetos = vazio ? [] : [...planta.objetos]
  if (puxado) {
    // O que havia na parede que agora dá para o puxado sai; entra a porta dele.
    for (let y = ay; y < ay + ANEXO.a; y++) delete bordas[`${l + 1},${y},v`]
    for (let y = ay; y < ay + ANEXO.a; y++) bordas[`${l + 1},${y},v`] = 'parede'
    bordas[`${l + 1},${ay + 1},v`] = 'porta'
    bordas[`${l + ANEXO.l + 1},${ay + 1},v`] = 'janela'
    if (!vazio) objetos.push(['barril', l + ANEXO.l, ay], ['bau', l + ANEXO.l, ay + ANEXO.a - 1])
  }
  // O que ficaria no canto cortado sai.
  const noCanto = (x: number, y: number) => redonda && cantos.some(([cx, cy]) => cx === x && cy === y)
  return {
    ...m,
    chao,
    ...(piso !== 'p' && { materiais }),
    bordas,
    objetos: objetos.filter(([, x, y]) => !noCanto(x, y)).map(([tipo, x, y, giro]) => ({ tipo, x, y, ...(giro && { giro }) })),
    ...(redonda && { cantos: cantos.map(([x, y]) => `${x},${y}`) }),
    muro: planta.muro,
    fundo: 'grama',
    estilo: 'pintado',
  }
}
