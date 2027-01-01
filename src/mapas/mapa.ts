/**
 * Mapa de batalha em grade: regras puras. Uma casa vale 1,5 m.
 * `chao` tem uma letra por casa, linha a linha: ' ' rocha, 'p' piso, 'a' água e '?' escondida (só na vista da mesa).
 */
export const MIN_LADO = 5
export const MAX_LADO = 40
export const METROS_POR_CASA = 1.5

export type Chao = ' ' | 'p' | 'a' | '?'
/** 'aberta' é um trecho do contorno em que o mestre tirou o muro. */
export type TipoDeBorda = 'parede' | 'porta' | 'janela' | 'aberta'
/** Tamanho em casas de 1,5 m: a cama tem 3 m de comprimento, a mesa com cadeiras ocupa 3 × 3 m. */
export const OBJETOS = [
  { tipo: 'pilar', nome: 'Pilar', l: 1, a: 1 },
  { tipo: 'bau', nome: 'Baú', l: 1, a: 1 },
  { tipo: 'escada', nome: 'Escada', l: 1, a: 2 },
  { tipo: 'mesa', nome: 'Mesa', l: 2, a: 2 },
  { tipo: 'armadilha', nome: 'Armadilha', l: 2, a: 2 },
  { tipo: 'cama', nome: 'Cama', l: 1, a: 2 },
  { tipo: 'barril', nome: 'Barril', l: 1, a: 1 },
  { tipo: 'tocha', nome: 'Tocha', l: 1, a: 1 },
  { tipo: 'cadeira', nome: 'Cadeira', l: 1, a: 1 },
  { tipo: 'cadeira-nobre', nome: 'Cadeira de nobre', l: 1, a: 1 },
  { tipo: 'cadeira-rustica', nome: 'Cadeira rústica', l: 1, a: 1 },
  { tipo: 'banqueta', nome: 'Banqueta', l: 1, a: 1 },
  { tipo: 'poltrona', nome: 'Poltrona', l: 1, a: 1 },
  { tipo: 'banco', nome: 'Banco', l: 2, a: 1 },
  { tipo: 'mesa-redonda', nome: 'Mesa redonda', l: 2, a: 2 },
  { tipo: 'mesa-comprida', nome: 'Mesa comprida', l: 3, a: 2 },
  { tipo: 'balcao', nome: 'Balcão', l: 1, a: 1 },
  { tipo: 'balcao-canto', nome: 'Canto do balcão', l: 1, a: 1 },
  { tipo: 'lareira', nome: 'Lareira', l: 2, a: 1 },
  { tipo: 'estante', nome: 'Estante', l: 2, a: 1 },
  { tipo: 'tapete', nome: 'Tapete', l: 2, a: 3 },
  { tipo: 'vaso', nome: 'Vaso de planta', l: 1, a: 1 },
  { tipo: 'arvore', nome: 'Árvore', l: 3, a: 3 },
  { tipo: 'arbusto', nome: 'Arbusto', l: 1, a: 1 },
  { tipo: 'caneca', nome: 'Caneca', l: 1, a: 1, miudo: true },
  { tipo: 'jarra', nome: 'Jarra', l: 1, a: 1, miudo: true },
  { tipo: 'garrafa', nome: 'Garrafa', l: 1, a: 1, miudo: true },
  { tipo: 'prato', nome: 'Prato de carne', l: 1, a: 1, miudo: true },
  { tipo: 'sopa', nome: 'Tigela de sopa', l: 1, a: 1, miudo: true },
  { tipo: 'pao', nome: 'Pão', l: 1, a: 1, miudo: true },
  { tipo: 'vela', nome: 'Vela', l: 1, a: 1, miudo: true },
  { tipo: 'livro', nome: 'Livro aberto', l: 1, a: 1, miudo: true },
  { tipo: 'pergaminho', nome: 'Pergaminho', l: 1, a: 1, miudo: true },
  { tipo: 'moedas', nome: 'Moedas', l: 1, a: 1, miudo: true },
  { tipo: 'adaga', nome: 'Adaga', l: 1, a: 1, miudo: true },
  { tipo: 'pocao', nome: 'Poção', l: 1, a: 1, miudo: true },
] as const
export type TipoDeObjeto = (typeof OBJETOS)[number]['tipo']

/**
 * Objeto miúdo: vai em cima da mesa (ou no chão), no meio do quadrado tocado. Mapas antigos podem ter `x` e `y`
 * de quarto em quarto de casa; a casa dele é a que tem o centro do objeto.
 */
export const miudo = (tipo: TipoDeObjeto) => 'miudo' in tamanhoDoObjeto(tipo)
const DE_APOIO: readonly string[] = ['mesa', 'mesa-redonda', 'mesa-comprida', 'balcao', 'balcao-canto']
/**
 * O lugar do miúdo tocado no ponto dado, em casas: no chão, o meio do quadrado; em cima de mesa ou balcão,
 * onde o dedo tocou, de quarto em quarto de casa, para caber mais de um.
 */
export function lugarDoMiudo(m: Pick<Mapa, 'objetos'>, fx: number, fy: number): Casa {
  const casa = { x: Math.floor(fx), y: Math.floor(fy) }
  const apoio = m.objetos.some((o) => DE_APOIO.includes(o.tipo) && casasDoObjeto(o).some((k) => k.x === casa.x && k.y === casa.y))
  return apoio ? { x: Math.round((fx - 0.5) * 4) / 4, y: Math.round((fy - 0.5) * 4) / 4 } : casa
}

/** Estilo da arte do mapa inteiro. Sem valor no mapa, é o pintado. */
export const ESTILOS = [
  { tipo: 'pintado', nome: 'Pintado' },
  { tipo: 'semi', nome: 'Semirrealista' },
  { tipo: 'realista', nome: 'Realista' },
] as const
export type TipoDeEstilo = (typeof ESTILOS)[number]['tipo']

/** O que aparece em volta das salas. */
export const FUNDOS = [
  { tipo: 'rocha', nome: 'Rocha' },
  { tipo: 'grama', nome: 'Grama' },
  { tipo: 'terra', nome: 'Terra' },
  { tipo: 'agua', nome: 'Água' },
  { tipo: 'neve', nome: 'Neve' },
  { tipo: 'preto', nome: 'Preto liso' },
] as const
export type TipoDeFundo = (typeof FUNDOS)[number]['tipo']

/** Materiais do chão e dos líquidos. No mapa, `chao` segue dizendo só piso ('p') ou líquido ('a'); a variação fica em `materiais`. */
export const PISOS = [
  { letra: 'p', nome: 'Pedra' },
  { letra: 'm', nome: 'Madeira' },
  { letra: 't', nome: 'Terra batida' },
  { letra: 'r', nome: 'Mármore' },
  { letra: 'e', nome: 'Areia' },
  { letra: 'g', nome: 'Grama' },
  { letra: 'w', nome: 'Tábuas corridas' },
  { letra: 'd', nome: 'Ladrilho' },
] as const
export const LIQUIDOS = [
  { letra: 'a', nome: 'Água' },
  { letra: 'c', nome: 'Ácido' },
  { letra: 'v', nome: 'Veneno' },
  { letra: 'l', nome: 'Lava' },
  { letra: 's', nome: 'Sangue' },
  { letra: 'b', nome: 'Lama' },
] as const
export type Material = (typeof PISOS)[number]['letra'] | (typeof LIQUIDOS)[number]['letra']
export const PAREDES = [
  { tipo: 'pedra', nome: 'Pedra' },
  { tipo: 'cantaria', nome: 'Pedra com pilares' },
  { tipo: 'tijolo', nome: 'Tijolo' },
  { tipo: 'madeira', nome: 'Madeira' },
  { tipo: 'caverna', nome: 'Caverna' },
  { tipo: 'sebe', nome: 'Sebe' },
] as const
export type TipoDeParede = (typeof PAREDES)[number]['tipo']
export const PORTAS = [
  { tipo: 'madeira', nome: 'Madeira' },
  { tipo: 'ferro', nome: 'Ferro' },
  { tipo: 'dupla', nome: 'Dupla' },
  { tipo: 'grade', nome: 'Grade' },
  { tipo: 'secreta', nome: 'Secreta' },
] as const
export type TipoDePorta = (typeof PORTAS)[number]['tipo']
export const JANELAS = [
  { tipo: 'arco', nome: 'Janela em arco' },
  { tipo: 'folhas', nome: 'Janela com folhas' },
  { tipo: 'grade', nome: 'Janela com grade' },
] as const
export type TipoDeJanela = (typeof JANELAS)[number]['tipo']
/** A paleta para pintar uma peça, porta, janela ou parede; sem cor, fica o desenho original. */
export const CORES = [
  { tipo: 'vermelho', nome: 'Vinho', hex: '#8e3036' },
  { tipo: 'laranja', nome: 'Terracota', hex: '#b5643c' },
  { tipo: 'amarelo', nome: 'Mostarda', hex: '#c29a3c' },
  { tipo: 'verde', nome: 'Musgo', hex: '#5f7a45' },
  { tipo: 'petroleo', nome: 'Petróleo', hex: '#2f6f73' },
  { tipo: 'azul', nome: 'Azul', hex: '#3b5379' },
  { tipo: 'roxo', nome: 'Ameixa', hex: '#6b4a72' },
  { tipo: 'marrom', nome: 'Carvalho', hex: '#8a5f3c' },
  { tipo: 'branco', nome: 'Marfim', hex: '#d9cfb8' },
  { tipo: 'preto', nome: 'Grafite', hex: '#55555c' },
] as const
/** Uma da paleta, ou a que o mestre escolher, como "#3a7f9c". */
export type Cor = (typeof CORES)[number]['tipo'] | `#${string}`
const ehCor = (c: unknown): c is Cor => CORES.some((k) => k.tipo === c) || (typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c))
export const hexDaCor = (c: Cor) => CORES.find((k) => k.tipo === c)?.hex ?? c
/** As cores que o mapa usa, sem repetir. */
export const coresUsadas = (m: Mapa): Cor[] => [...new Set([...m.objetos.flatMap((o) => (o.cor ? [o.cor] : [])), ...Object.values(m.pinturas ?? {})])]

/** Sem valor, a porta é de madeira e está fechada. */
export interface Porta {
  tipo?: TipoDePorta
  aberta?: boolean
}
const ehLiquido = (m: Material) => LIQUIDOS.some((l) => l.letra === m)

export interface Casa {
  x: number
  y: number
}
export interface Objeto extends Casa {
  tipo: TipoDeObjeto
  /** Quartos de volta no sentido do relógio; sem valor, a posição de origem. */
  giro?: 1 | 2 | 3
  cor?: Cor
}
export interface Mapa {
  largura: number
  altura: number
  chao: string
  /** "x,y,h" é a borda de cima da casa (x, y); "x,y,v" é a da esquerda. */
  bordas: Record<string, TipoDeBorda>
  objetos: Objeto[]
  /** Sem valor, é o pintado. */
  estilo?: TipoDeEstilo
  /** Sem valor, é rocha. */
  fundo?: TipoDeFundo
  /** Material de cada casa que não é o comum (pedra ou água); ' ' é o comum. */
  materiais?: string
  /** Sem valor, a parede é de pedra. */
  muro?: TipoDeParede
  /** Só os trechos de parede diferentes de `muro`; a chave é a mesma de `paredes`. */
  muros?: Record<string, TipoDeParede>
  /** Só as portas que não são de madeira fechada; a chave é a mesma de `bordas`. */
  portas?: Record<string, Porta>
  /** Só as janelas que não são em arco; a chave é a mesma de `bordas`. */
  janelas?: Record<string, TipoDeJanela>
  /** Casas ("x,y") com o canto cortado na diagonal; a orientação sai dos vizinhos vazios. */
  cantos?: string[]
  /** Cor das portas, janelas e paredes pintadas; a chave é "porta:x,y,h", "janela:x,y,v" ou "muro:x,y,h". */
  pinturas?: Record<string, Cor>
}
/** O que a mesa recebe: o mapa filtrado e, quando há área escondida, o que já foi revelado. */
export interface VistaDaMesa extends Mapa {
  revelado: string | null
}

export const tamanhoDoObjeto = (tipo: TipoDeObjeto) => OBJETOS.find((o) => o.tipo === tipo)!

/** As casas que o objeto ocupa, a partir da de cima à esquerda. */
export function casasDoObjeto(o: Objeto): Casa[] {
  const t = tamanhoDoObjeto(o.tipo)
  if (miudo(o.tipo)) return [{ x: Math.floor(o.x + 0.5), y: Math.floor(o.y + 0.5) }]
  const [l, a] = (o.giro ?? 0) % 2 ? [t.a, t.l] : [t.l, t.a]
  return Array.from({ length: l * a }, (_, i) => ({ x: o.x + (i % l), y: o.y + Math.floor(i / l) }))
}

const lado = (n: unknown) => Math.min(MAX_LADO, Math.max(MIN_LADO, Math.trunc(Number(n)) || MIN_LADO))

export function mapaVazio(largura = 20, altura = 20): Mapa {
  const l = lado(largura)
  const a = lado(altura)
  return { largura: l, altura: a, chao: ' '.repeat(l * a), bordas: {}, objetos: [] }
}

export const dentro = (m: Mapa, c: Casa) => c.x >= 0 && c.y >= 0 && c.x < m.largura && c.y < m.altura
export const chaoEm = (m: Mapa, c: Casa): Chao => (dentro(m, c) ? (m.chao[c.y * m.largura + c.x] as Chao) : ' ')
export const andavel = (m: Mapa, c: Casa) => chaoEm(m, c) === 'p' || chaoEm(m, c) === 'a'

/** O material desenhado numa casa de piso ou líquido; ' ' na rocha e '?' na escondida. */
export function materialEm(m: Mapa, c: Casa): Material | ' ' | '?' {
  const chao = chaoEm(m, c)
  if (chao !== 'p' && chao !== 'a') return chao
  const v = m.materiais?.[c.y * m.largura + c.x] as Material | ' ' | undefined
  return v && v !== ' ' && ehLiquido(v) === (chao === 'a') ? v : chao
}

/** `materiais` só existe quando alguma casa foge do comum. */
function comMateriais(m: Mapa, materiais: string): Mapa {
  const { materiais: _, ...resto } = m
  return materiais.trim() ? { ...resto, materiais } : resto
}
/** Os lados vazios que formam o canto: "no" é o de cima à esquerda. */
export type Canto = 'no' | 'ne' | 'so' | 'se'
export function cantoPossivel(m: Mapa, c: Casa): Canto | null {
  if (!andavel(m, c)) return null
  const vazio = (dx: number, dy: number) => chaoEm(m, { x: c.x + dx, y: c.y + dy }) === ' '
  const [n, s, o, l] = [vazio(0, -1), vazio(0, 1), vazio(-1, 0), vazio(1, 0)]
  return n && o ? 'no' : n && l ? 'ne' : s && o ? 'so' : s && l ? 'se' : null
}
export const cantoEm = (m: Mapa, c: Casa): Canto | null => (m.cantos?.includes(`${c.x},${c.y}`) ? cantoPossivel(m, c) : null)

/** `cantos` só guarda casa que continua sendo canto. */
function comCantos(m: Mapa, cantos: string[] = m.cantos ?? []): Mapa {
  const { cantos: _, ...resto } = m
  const ficam = cantos.filter((k) => {
    const [x, y] = k.split(',').map(Number)
    return cantoPossivel(m, { x: x!, y: y! }) !== null
  })
  return ficam.length ? { ...resto, cantos: ficam } : resto
}

export function alternarCanto(m: Mapa, c: Casa): Mapa {
  const k = `${c.x},${c.y}`
  const cantos = m.cantos ?? []
  return comCantos(m, cantos.includes(k) ? cantos.filter((v) => v !== k) : [...cantos, k])
}

const materiaisDe = (m: Mapa) => (m.materiais ?? '').padEnd(m.largura * m.altura)

export const portaEm = (m: Mapa, chave: string) => ({
  tipo: m.portas?.[chave]?.tipo ?? 'madeira',
  aberta: !!m.portas?.[chave]?.aberta,
})

export const janelaEm = (m: Mapa, chave: string): TipoDeJanela => m.janelas?.[chave] ?? 'arco'

/** Mantém em `janelas` só o que ainda é janela e foge do comum. */
function comJanelas(m: Mapa, janelas: Record<string, TipoDeJanela> = m.janelas ?? {}): Mapa {
  const { janelas: _, ...resto } = m
  const ficam = Object.entries(janelas).filter(([k, v]) => m.bordas[k] === 'janela' && v !== 'arco' && JANELAS.some((j) => j.tipo === v))
  return ficam.length ? { ...resto, janelas: Object.fromEntries(ficam) } : resto
}

/** Mantém em `portas` só o que ainda é porta e foge do comum. */
function comPortas(m: Mapa, portas: Record<string, Porta> = m.portas ?? {}): Mapa {
  const { portas: _, ...resto } = m
  const ficam = Object.entries(portas).flatMap(([k, v]) => {
    const tipo = PORTAS.find((p) => p.tipo === v?.tipo)?.tipo
    const porta: Porta = { ...(tipo && tipo !== 'madeira' && { tipo }), ...(v?.aberta === true && { aberta: true }) }
    return m.bordas[k] === 'porta' && Object.keys(porta).length ? [[k, porta] as const] : []
  })
  return comJanelas(ficam.length ? { ...resto, portas: Object.fromEntries(ficam) } : resto)
}

export function normalizarMapa(x: unknown): Mapa {
  const d = (x ?? {}) as Partial<Mapa>
  const base = mapaVazio(d.largura, d.altura)
  const n = base.largura * base.altura
  const chao = String(d.chao ?? '')
    .replace(/[^ pa?]/g, ' ')
    .padEnd(n)
    .slice(0, n)
  const bordas = Object.fromEntries(
    Object.entries(d.bordas ?? {}).filter(
      ([k, v]) => /^\d+,\d+,[hv]$/.test(k) && (v === 'parede' || v === 'porta' || v === 'janela' || v === 'aberta'),
    ),
  )
  const objetos = (Array.isArray(d.objetos) ? d.objetos : [])
    .filter((o) => !!o && OBJETOS.some((t) => t.tipo === o.tipo) && dentro(base, casasDoObjeto(o)[0]!))
    .map(({ giro, cor, ...o }) => ({ ...o, ...((giro === 1 || giro === 2 || giro === 3) && { giro }), ...(ehCor(cor) && { cor }) }))
  const fundo = FUNDOS.find((f) => f.tipo === d.fundo)?.tipo
  const muro = PAREDES.find((p) => p.tipo === d.muro)?.tipo
  const estilo = ESTILOS.find((e) => e.tipo === d.estilo)?.tipo
  const materiais = String(d.materiais ?? '')
    .replace(/[^ mtregwdcvlsb]/g, ' ')
    .padEnd(n)
    .slice(0, n)
  const lido = comMateriais(
    {
      ...base,
      chao,
      bordas,
      objetos,
      ...(estilo && estilo !== 'pintado' && { estilo }),
      ...(fundo && fundo !== 'rocha' && { fundo }),
      ...(muro && muro !== 'pedra' && { muro }),
    },
    materiais,
  )
  const cantos = (Array.isArray(d.cantos) ? d.cantos : []).filter((k) => typeof k === 'string' && /^\d+,\d+$/.test(k))
  const pronto = comMuros(comCantos(comJanelas(comPortas(lido, d.portas ?? {}), d.janelas ?? {}), cantos), d.muros ?? {})
  return limparPinturas({ ...pronto, ...(d.pinturas && { pinturas: d.pinturas }) })
}

export function casasDaArea(m: Mapa, a: Casa, b: Casa): Casa[] {
  const casas: Casa[] = []
  for (let y = Math.min(a.y, b.y); y <= Math.max(a.y, b.y); y++)
    for (let x = Math.min(a.x, b.x); x <= Math.max(a.x, b.x); x++) if (dentro(m, { x, y })) casas.push({ x, y })
  return casas
}

function trocar(texto: string, m: Mapa, casas: Casa[], letra: string): string {
  const t = texto.split('')
  for (const c of casas) t[c.y * m.largura + c.x] = letra
  return t.join('')
}

export function pintarArea(m: Mapa, a: Casa, b: Casa, material: Material): Mapa {
  const casas = casasDaArea(m, a, b)
  const liquido = ehLiquido(material)
  const comum = material === 'p' || material === 'a'
  const pintado = comMateriais(
    { ...m, chao: trocar(m.chao, m, casas, liquido ? 'a' : 'p') },
    trocar(materiaisDe(m), m, casas, comum ? ' ' : material),
  )
  return comCantos(pintado)
}

/** As quatro bordas de uma casa. */
const bordasDa = ({ x, y }: Casa) => [`${x},${y},h`, `${x},${y + 1},h`, `${x},${y},v`, `${x + 1},${y},v`]

export const muroEm = (m: Mapa, chave: string): TipoDeParede => m.muros?.[chave] ?? m.muro ?? 'pedra'

/** Mantém em `muros` só o que ainda é parede (ou porta) e foge do comum. */
function comMuros(m: Mapa, muros: Record<string, TipoDeParede> = m.muros ?? {}): Mapa {
  const { muros: _, ...resto } = m
  const de = new Set(paredes(resto))
  const ficam = Object.entries(muros).filter(
    ([k, v]) => (de.has(k) || m.bordas[k] === 'porta') && v !== (m.muro ?? 'pedra') && PAREDES.some((p) => p.tipo === v),
  )
  return ficam.length ? { ...resto, muros: Object.fromEntries(ficam) } : resto
}

/** Os muros que a mudança criou nascem do tipo escolhido; os que já existiam ficam como estão. */
export function vestir(antes: Mapa, depois: Mapa, muro: TipoDeParede): Mapa {
  if (depois === antes) return antes
  const havia = new Set([...paredes(antes), ...Object.keys(antes.bordas).filter((k) => antes.bordas[k] === 'porta')])
  const novos = [...paredes(depois), ...Object.keys(depois.bordas).filter((k) => depois.bordas[k] === 'porta')].filter((k) => !havia.has(k))
  return comMuros(depois, { ...depois.muros, ...Object.fromEntries(novos.map((k) => [k, muro])) })
}

/** Apaga tudo o que está na área: peças, paredes, portas, janelas e o chão. */
export function apagarArea(m: Mapa, a: Casa, b: Casa): Mapa {
  const casas = casasDaArea(m, a, b)
  const chao = trocar(m.chao, m, casas, ' ')
  const novo = comMateriais({ ...m, chao }, trocar(materiaisDe(m), m, casas, ' '))
  const tocadas = new Set(casas.flatMap(bordasDa))
  const apagadas = new Set(casas.map((c) => `${c.x},${c.y}`))
  // Some a porta que ficou sem piso de um dos lados; a janela fica enquanto houver piso de um deles.
  const fica = ([k, v]: [string, TipoDeBorda]) => !tocadas.has(k) || vizinhasDaBorda(k)[v === 'janela' ? 'some' : 'every']((c) => andavel(novo, c))
  const depois = comCantos(
    comPortas({
      ...novo,
      bordas: Object.fromEntries(Object.entries(m.bordas).filter(fica)),
      objetos: m.objetos.filter((o) => !casasDoObjeto(o).some((k) => apagadas.has(`${k.x},${k.y}`))),
    }),
  )
  // O contorno que sobra em volta do buraco segue o muro que estava ali.
  const tirados = paredes(m).filter((k) => tocadas.has(k))
  const contagem = new Map<TipoDeParede, number>()
  for (const k of tirados) contagem.set(muroEm(m, k), (contagem.get(muroEm(m, k)) ?? 0) + 1)
  const [vizinho] = [...contagem].sort((x, y) => y[1] - x[1])
  return vizinho ? vestir(m, depois, vizinho[0]) : comMuros(depois)
}

/** Um toque com o apagador tira uma coisa por vez: a peça, o muro (porta ou janela) e, por último, o chão. */
export function apagarEm(m: Mapa, p: Casa & { fx: number; fy: number }): Mapa {
  const semPeca = tirarObjeto(m, p)
  if (semPeca !== m) return semPeca
  const { chave, distancia } = bordaPerto(p)
  if (distancia <= 0.25) {
    const tipo = m.bordas[chave]
    const contorno = vizinhasDaBorda(chave).filter((c) => andavel(m, c)).length === 1
    if (tipo === 'porta' || tipo === 'janela' || paredes(m).includes(chave)) {
      const bordas = { ...m.bordas }
      // O contorno do piso é automático: para ficar sem muro, fica marcado.
      if (contorno && tipo !== 'porta' && tipo !== 'janela') bordas[chave] = 'aberta'
      else delete bordas[chave]
      return comMuros(comPortas({ ...m, bordas }))
    }
  }
  return apagarArea(m, p, p)
}

/** Toque com a ferramenta de parede: põe o muro, troca o tipo do trecho ou, se já é o mesmo, tira o que foi posto. */
export function usarParede(m: Mapa, chave: string, muro: TipoDeParede): Mapa {
  const existe = paredes(m).includes(chave)
  const trocarTipo = (de: Mapa) => comMuros(de, { ...de.muros, [chave]: muro })
  if (existe && muroEm(m, chave) !== muro) return trocarTipo(m)
  if (m.bordas[chave] === 'aberta') {
    const bordas = { ...m.bordas }
    delete bordas[chave]
    return trocarTipo({ ...m, bordas })
  }
  const depois = marcarBorda(m, chave, 'parede')
  return depois.bordas[chave] === 'parede' ? trocarTipo(depois) : comMuros(depois)
}

export type Lado = 'norte' | 'sul' | 'oeste' | 'leste'
export function bordaEntre({ x, y }: Casa, lado: Lado): string {
  return lado === 'norte' ? `${x},${y},h` : lado === 'sul' ? `${x},${y + 1},h` : lado === 'oeste' ? `${x},${y},v` : `${x + 1},${y},v`
}

/** As duas casas separadas por uma borda. */
export function vizinhasDaBorda(chave: string): [Casa, Casa] {
  const [x, y, d] = chave.split(',')
  const c = { x: Number(x), y: Number(y) }
  return [c, d === 'h' ? { x: c.x, y: c.y - 1 } : { x: c.x - 1, y: c.y }]
}

export function marcarBorda(m: Mapa, chave: string, tipo: TipoDeBorda): Mapa {
  const bordas = { ...m.bordas }
  if (bordas[chave] === tipo) delete bordas[chave]
  else if (vizinhasDaBorda(chave).some((c) => andavel(m, c))) bordas[chave] = tipo
  return comPortas({ ...m, bordas })
}

/** Toque com uma janela escolhida: põe; tocar de novo com a mesma tira; com outra, troca. */
export function usarJanela(m: Mapa, chave: string, tipo: TipoDeJanela): Mapa {
  const jaTem = m.bordas[chave] === 'janela'
  if (jaTem && janelaEm(m, chave) === tipo) return marcarBorda(m, chave, 'janela')
  const com = jaTem ? m : marcarBorda(m, chave, 'janela')
  if (com.bordas[chave] !== 'janela') return m
  return comJanelas(com, { ...com.janelas, [chave]: tipo })
}

/** Toque com a ferramenta de porta: põe a porta; tocar de novo abre e fecha; com outro tipo escolhido, troca. */
export function usarPorta(m: Mapa, chave: string, tipo: TipoDePorta): Mapa {
  const nova = m.bordas[chave] !== 'porta'
  const com = nova ? marcarBorda(m, chave, 'porta') : m
  if (com.bordas[chave] !== 'porta') return m
  const atual = portaEm(m, chave)
  const aberta = nova ? false : atual.tipo === tipo ? !atual.aberta : atual.aberta
  return comPortas(com, { ...com.portas, [chave]: { tipo, aberta } })
}

/** O que se põe numa borda: um tipo de porta, um de janela ou o apagar das duas. */
export type Abertura = TipoDePorta | `janela-${TipoDeJanela}`

/** O toque com a ferramenta de porta ou de janela numa borda. */
export function usarAbertura(m: Mapa, chave: string, abertura: Abertura): Mapa {
  const janela = JANELAS.find((j) => `janela-${j.tipo}` === abertura)
  return janela ? usarJanela(m, chave, janela.tipo) : usarPorta(m, chave, abertura as TipoDePorta)
}

/** O que o toque em `p` vai pôr, para mostrar antes: a peça, ou o mapa com a porta ou janela nova (null: ali não cabe). */
export type Previa = { peca: Objeto; cabe: boolean } | { borda: string; mapa: Mapa | null }

export function previaDoToque(
  m: Mapa,
  p: Casa & { fx: number; fy: number },
  escolha: { objeto: TipoDeObjeto } | { abertura: Abertura },
): Previa | null {
  if ('objeto' in escolha) {
    const depois = porObjeto(m, p, escolha.objeto)
    const peca = depois.objetos.find((o) => !m.objetos.includes(o))
    return peca ? { peca, cabe: true } : { peca: { x: p.x, y: p.y, tipo: escolha.objeto }, cabe: false }
  }
  const borda = bordaPerto(p).chave
  const depois = usarAbertura(m, borda, escolha.abertura)
  if (depois === m) return { borda, mapa: null }
  // Tocar de novo na mesma janela a tira: não há o que mostrar.
  return depois.bordas[borda] === 'porta' || depois.bordas[borda] === 'janela' ? { borda, mapa: depois } : null
}

/** A borda mais perto de um ponto dentro da casa (fx e fy em casas), e a que distância. */
export function bordaPerto(p: Casa & { fx: number; fy: number }): { chave: string; distancia: number } {
  const dx = p.fx - p.x
  const dy = p.fy - p.y
  const lados: [number, Lado][] = [
    [dx, 'oeste'],
    [1 - dx, 'leste'],
    [dy, 'norte'],
    [1 - dy, 'sul'],
  ]
  const [distancia, lado] = lados.sort((a, b) => a[0] - b[0])[0]!
  return { chave: bordaEntre(p, lado), distancia }
}

/** Árvore e arbusto ficam também fora das salas; o resto precisa de piso. */
const cabe = (m: Mapa, tipo: TipoDeObjeto, casa: Casa) => (tipo === 'arvore' || tipo === 'arbusto' ? dentro(m, casa) : andavel(m, casa))

/** O tapete é chão: os outros móveis ficam em cima dele, e os miúdos em cima dos móveis. */
const camada = (tipo: TipoDeObjeto) => (tipo === 'tapete' ? 0 : miudo(tipo) ? 2 : 1)

type Toque = Casa & { fx?: number; fy?: number }
/** O miúdo debaixo do ponto (o de cima, se houver dois); sem o ponto exato, o de qualquer lugar da casa. */
function miudoEm(objetos: Objeto[], p: Toque, raio: number): Objeto | undefined {
  const perto = objetos
    .filter((o) => miudo(o.tipo))
    .map((o) => ({ o, d: p.fx === undefined ? (ocupa(o, p) ? 0 : Infinity) : Math.hypot(o.x + 0.5 - p.fx, o.y + 0.5 - p.fy!) }))
    .filter((c) => c.d <= raio)
  return perto.reverse().sort((a, b) => a.d - b.d)[0]?.o
}
/** O que está debaixo do ponto, de cima para baixo: o miúdo tocado e, senão, o móvel da casa. */
const objetoEm = (objetos: Objeto[], p: Toque): Objeto | undefined =>
  miudoEm(objetos, p, 0.35) ?? objetos.filter((o) => !miudo(o.tipo) && ocupa(o, p)).sort((a, b) => camada(b.tipo) - camada(a.tipo))[0]
const ocupa = (o: Objeto, casa: Casa) => casasDoObjeto(o).some((k) => k.x === casa.x && k.y === casa.y)

/**
 * Põe o objeto a partir da casa tocada; ele precisa caber inteiro no piso e toma o lugar do que estiver na mesma camada.
 * Tocar num objeto igual gira um quarto de volta, pulando a posição que não cabe.
 */
export function porObjeto(m: Mapa, c: Toque, tipo: TipoDeObjeto): Mapa {
  if (miudo(tipo)) return porMiudo(m, c, tipo)
  const vizinhos = m.objetos.filter((o) => camada(o.tipo) === camada(tipo))
  const tocado = vizinhos.find((o) => ocupa(o, c))
  if (tocado?.tipo === tipo) {
    const outros = vizinhos.filter((o) => o !== tocado)
    for (let i = 1; i < 4; i++) {
      const giro = ((tocado.giro ?? 0) + i) % 4
      const { giro: _, ...base } = tocado
      const girado: Objeto = giro ? { ...base, giro: giro as 1 | 2 | 3 } : base
      if (casasDoObjeto(girado).every((k) => cabe(m, tipo, k) && !outros.some((o) => ocupa(o, k))))
        return { ...m, objetos: m.objetos.map((o) => (o === tocado ? girado : o)) }
    }
    return m
  }
  const novo: Objeto = { x: c.x, y: c.y, tipo }
  const casas = casasDoObjeto(novo)
  if (!casas.every((k) => cabe(m, tipo, k))) return m
  return { ...m, objetos: [...m.objetos.filter((o) => !vizinhos.includes(o) || !casas.some((k) => ocupa(o, k))), novo] }
}

/** O miúdo entra no quadrado tocado; em cima de outro, troca; num igual, gira um quarto de volta. */
function porMiudo(m: Mapa, c: Toque, tipo: TipoDeObjeto): Mapa {
  if (!andavel(m, c)) return m
  const lugar = lugarDoMiudo(m, c.fx ?? c.x + 0.5, c.fy ?? c.y + 0.5)
  const tocado = miudoEm(m.objetos, c.fx === undefined ? c : { ...c, fx: lugar.x + 0.5, fy: lugar.y + 0.5 }, 0.3)
  if (tocado?.tipo === tipo) return girarObjeto(m, tocado).mapa
  return { ...m, objetos: [...m.objetos.filter((o) => o !== tocado), { ...lugar, tipo }] }
}

/** Tira o que está no ponto: primeiro o que fica por cima. */
export function tirarObjeto(m: Mapa, c: Toque): Mapa {
  const alvo = objetoEm(m.objetos, c)
  return alvo ? { ...m, objetos: m.objetos.filter((o) => o !== alvo) } : m
}

/** Leva as chaves de casas e bordas ("x,y" ou "x,y,lado") para o lugar novo; o que passa da beira sai. */
function mover<T>(mapa: Record<string, T> | undefined, dx: number, dy: number): Record<string, T> {
  return Object.fromEntries(
    Object.entries(mapa ?? {}).flatMap(([k, v]) => {
      const [x, y, ...resto] = k.split(',')
      const [nx, ny] = [Number(x) + dx, Number(y) + dy]
      return nx < 0 || ny < 0 ? [] : [[[nx, ny, ...resto].join(','), v] as const]
    }),
  )
}

/**
 * Muda o tamanho. `dx` e `dy` são as casas que o desenho anda: positivos quando o mapa cresce pela
 * esquerda ou por cima, negativos quando diminui por esses lados.
 */
export function redimensionar(m: Mapa, largura: number, altura: number, dx = 0, dy = 0): Mapa {
  const novo = mapaVazio(largura, altura)
  const antes = casasDaArea(novo, { x: 0, y: 0 }, { x: novo.largura - 1, y: novo.altura - 1 }).map((c) => ({ x: c.x - dx, y: c.y - dy }))
  const chao = antes.map((c) => chaoEm(m, c)).join('')
  const materiais = antes.map((c) => (dentro(m, c) ? materiaisDe(m)[c.y * m.largura + c.x] : ' ')).join('')
  const muros = mover(m.muros, dx, dy)
  const r = comMateriais(
    {
      ...novo,
      chao,
      ...(m.estilo && { estilo: m.estilo }),
      ...(m.fundo && { fundo: m.fundo }),
      ...(m.muro && { muro: m.muro }),
      ...(Object.keys(muros).length && { muros }),
    },
    materiais,
  )
  const cantos = Object.keys(mover(Object.fromEntries((m.cantos ?? []).map((k) => [k, true])), dx, dy)).filter((k) => {
    const [x, y] = k.split(',').map(Number)
    return dentro(r, { x: x!, y: y! })
  })
  // Fica a borda que encosta em piso, e a parede solta na rocha que continua dentro do mapa.
  const bordas = Object.fromEntries(
    Object.entries(mover(m.bordas, dx, dy)).filter(([k]) => {
      const casas = vizinhasDaBorda(k)
      const solta = casas.every((c) => !andavel(m, { x: c.x - dx, y: c.y - dy }))
      return casas.some((c) => (solta ? dentro(r, c) : andavel(r, c)))
    }),
  )
  const objetos = m.objetos.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy })).filter((o) => casasDoObjeto(o).every((k) => cabe(r, o.tipo, k)))
  const janelas = mover(m.janelas, dx, dy)
  const pinturas = Object.fromEntries(
    Object.entries(m.pinturas ?? {}).flatMap(([k, v]) => {
      const [de, chave] = k.split(':')
      return Object.keys(mover({ [chave!]: v }, dx, dy)).map((nova) => [`${de}:${nova}`, v] as const)
    }),
  )
  const feito = comCantos(comPortas({ ...r, bordas, objetos, ...(Object.keys(janelas).length && { janelas }) }, mover(m.portas, dx, dy)), cantos)
  return limparPinturas({ ...feito, pinturas })
}

/** Ao trocar `antes` por `depois`, algum chão, parede, porta ou peça fica de fora? */
export function perdeDesenho(antes: Mapa, depois: Mapa): boolean {
  const contar = (m: Mapa) => [m.chao.replace(/ /g, '').length, Object.keys(m.bordas).length, m.objetos.length]
  const d = contar(depois)
  return contar(antes).some((n, i) => d[i]! < n)
}

/** Segmentos de parede: o contorno do piso com a rocha, mais as paredes desenhadas. Porta substitui a parede. */
export function paredes(m: Mapa): string[] {
  const r = new Set<string>()
  for (let y = 0; y < m.altura; y++)
    for (let x = 0; x < m.largura; x++) {
      if (!andavel(m, { x, y })) continue
      for (const k of bordasDa({ x, y })) if (vizinhasDaBorda(k).some((c) => chaoEm(m, c) === ' ')) r.add(k)
    }
  for (const [k, v] of Object.entries(m.bordas)) if (v === 'parede' || v === 'janela') r.add(k)
  for (const [k, v] of Object.entries(m.bordas)) if (v === 'porta' || v === 'aberta') r.delete(k)
  // No canto cortado, uma diagonal ("d" é \ e "e" é /) toma o lugar dos dois lados vazios.
  for (const k of m.cantos ?? []) {
    const [x, y] = k.split(',').map(Number)
    const c = { x: x!, y: y! }
    const canto = cantoPossivel(m, c)
    if (!canto) continue
    r.delete(bordaEntre(c, canto[0] === 'n' ? 'norte' : 'sul'))
    r.delete(bordaEntre(c, canto[1] === 'o' ? 'oeste' : 'leste'))
    r.add(`${k},${canto === 'no' || canto === 'se' ? 'e' : 'd'}`)
  }
  return [...r]
}

/** Casas aonde dá para chegar com esse deslocamento (diagonal conta 1,5 m, como na regra básica de 2014). */
export function alcance(m: Mapa, origem: Casa, metros: number): Casa[] {
  const passos = Math.floor(metros / METROS_POR_CASA)
  const fechada = (a: Casa, b: Casa) => {
    if (a.x !== b.x && a.y !== b.y) return false
    const k = a.x === b.x ? `${a.x},${Math.max(a.y, b.y)},h` : `${Math.max(a.x, b.x)},${a.y},v`
    return m.bordas[k] === 'parede' || m.bordas[k] === 'janela'
  }
  const passa = (a: Casa, b: Casa) => {
    if (!andavel(m, b)) return false
    if (a.x === b.x || a.y === b.y) return !fechada(a, b)
    // Diagonal: precisa de um dos dois caminhos retos livre (não corta quina de parede).
    return [
      { x: a.x, y: b.y },
      { x: b.x, y: a.y },
    ].every((q) => andavel(m, q) && !fechada(a, q) && !fechada(q, b))
  }
  const vistas = new Set([`${origem.x},${origem.y}`])
  const r: Casa[] = []
  let frente = [origem]
  for (let p = 0; p < passos; p++) {
    const proxima: Casa[] = []
    for (const a of frente)
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const b = { x: a.x + dx, y: a.y + dy }
          const k = `${b.x},${b.y}`
          if (vistas.has(k) || !passa(a, b)) continue
          vistas.add(k)
          proxima.push(b)
          r.push(b)
        }
    frente = proxima
  }
  return r
}

export function metrosDoTexto(texto: string | undefined): number | null {
  const n = /(\d+(?:[.,]\d+)?)\s*m\b/.exec(texto ?? '')
  return n ? Number(n[1]!.replace(',', '.')) : null
}

export function revelarArea(revelado: string, m: Mapa, a: Casa, b: Casa, mostrar: boolean): string {
  return trocar(revelado.padEnd(m.largura * m.altura, '0'), m, casasDaArea(m, a, b), mostrar ? '1' : '0')
}

/** O que já foi revelado, depois de o mapa mudar de largura ou altura (e de o desenho andar `dx`, `dy`). */
export function revelarNoTamanhoNovo(revelado: string, larguraAntes: number, m: Mapa, dx = 0, dy = 0): string {
  return Array.from({ length: m.largura * m.altura }, (_, i) => {
    const x = (i % m.largura) - dx
    const y = Math.floor(i / m.largura) - dy
    return x >= 0 && x < larguraAntes && y >= 0 && revelado[y * larguraAntes + x] === '1' ? '1' : '0'
  }).join('')
}

/** Porta secreta fechada chega aos jogadores como parede. */
function esconderSecretas(m: Mapa): Mapa {
  const bordas = { ...m.bordas }
  for (const k of Object.keys(bordas)) {
    const porta = portaEm(m, k)
    if (bordas[k] === 'porta' && porta.tipo === 'secreta' && !porta.aberta) bordas[k] = 'parede'
  }
  return limparPinturas(comPortas({ ...m, bordas }))
}

/** O mapa como os jogadores recebem. `revelado` nulo: nada escondido. */
export function vistaDaMesa(m: Mapa, revelado: string | null): VistaDaMesa {
  if (revelado === null) return { ...esconderSecretas(m), revelado }
  const visto = (c: Casa) => dentro(m, c) && revelado[c.y * m.largura + c.x] === '1'
  const encostaNoVisto = (c: Casa) =>
    [
      { x: c.x - 1, y: c.y },
      { x: c.x + 1, y: c.y },
      { x: c.x, y: c.y - 1 },
      { x: c.x, y: c.y + 1 },
    ].some((v) => visto(v) && andavel(m, v))
  const chao = casasDaArea(m, { x: 0, y: 0 }, { x: m.largura - 1, y: m.altura - 1 })
    .map((c) => (visto(c) ? chaoEm(m, c) : chaoEm(m, c) === ' ' && encostaNoVisto(c) ? ' ' : '?'))
    .join('')
  // O material de casa escondida não vai.
  const materiais = casasDaArea(m, { x: 0, y: 0 }, { x: m.largura - 1, y: m.altura - 1 })
    .map((c) => (visto(c) ? materiaisDe(m)[c.y * m.largura + c.x] : ' '))
    .join('')
  const vista = esconderSecretas({
    ...comMateriais(m, materiais),
    chao,
    bordas: Object.fromEntries(Object.entries(m.bordas).filter(([k]) => vizinhasDaBorda(k).some(visto))),
    // Só vai o objeto que já aparece inteiro.
    objetos: m.objetos.filter((o) => casasDoObjeto(o).every(visto)),
  })
  const cantos = (m.cantos ?? []).filter((k) => {
    const [x, y] = k.split(',').map(Number)
    return visto({ x: x!, y: y! })
  })
  return { ...comCantos(vista, cantos), revelado }
}

/** O que dá para pegar no mapa: um objeto, ou a porta ou janela numa borda. */
export type Peca = { objeto: Objeto } | { chave: string }

/** A peça debaixo do dedo: a porta ou janela se o toque foi junto da borda dela, senão o objeto de cima. */
export function pecaEm(m: Mapa, p: Casa & { fx: number; fy: number }): Peca | null {
  const { chave, distancia } = bordaPerto(p)
  const abertura = m.bordas[chave] === 'porta' || m.bordas[chave] === 'janela'
  const parede = !abertura && paredes(m).includes(chave)
  // Bem em cima do muro, é o muro, mesmo com uma peça encostada nele.
  if ((abertura && distancia <= 0.25) || (parede && distancia <= 0.15)) return { chave }
  const objeto = objetoEm(m.objetos, p)
  if (objeto) return { objeto }
  return abertura || (parede && distancia <= 0.25) ? { chave } : null
}

/** Que coisa está na borda. */
export const naBorda = (m: Mapa, chave: string): 'porta' | 'janela' | 'muro' | null =>
  m.bordas[chave] === 'porta' ? 'porta' : m.bordas[chave] === 'janela' ? 'janela' : paredes(m).includes(chave) ? 'muro' : null

/** Tira a cor do que não existe mais; sem nada a tirar, devolve o mesmo mapa. */
export function limparPinturas(m: Mapa): Mapa {
  if (!m.pinturas) return m
  const muros = new Set(paredes(m))
  const todas = Object.entries(m.pinturas)
  const ficam = todas.filter(([k, v]) => {
    const [de, chave] = k.split(':')
    return ehCor(v) && (de === 'muro' ? muros.has(chave!) : (de === 'porta' || de === 'janela') && m.bordas[chave!] === de)
  })
  if (ficam.length === todas.length && ficam.length) return m
  const { pinturas: _, ...resto } = m
  return ficam.length ? { ...resto, pinturas: Object.fromEntries(ficam) } : resto
}

export function corDaPeca(m: Mapa, peca: Peca): Cor | undefined {
  if ('objeto' in peca) return peca.objeto.cor
  return m.pinturas?.[`${naBorda(m, peca.chave)}:${peca.chave}`]
}

/** Pinta a peça (sem cor, volta ao desenho original). Numa parede, `todas` pinta o mapa inteiro. */
export function pintarPeca(m: Mapa, peca: Peca, cor: Cor | undefined, todas = false): { mapa: Mapa; peca: Peca } {
  if (corDaPeca(m, peca) === cor && !todas) return { mapa: m, peca }
  if ('objeto' in peca) {
    const { cor: _, ...base } = peca.objeto
    const objeto: Objeto = cor ? { ...base, cor } : base
    return { mapa: trocarObjeto(m, peca.objeto, objeto), peca: { objeto } }
  }
  const de = naBorda(m, peca.chave)
  if (!de) return { mapa: m, peca }
  const pinturas = { ...m.pinturas }
  for (const chave of de === 'muro' && todas ? paredes(m) : [peca.chave]) {
    if (cor) pinturas[`${de}:${chave}`] = cor
    else delete pinturas[`${de}:${chave}`]
  }
  return { mapa: limparPinturas({ ...m, pinturas }), peca }
}

/** Inteiro no piso e sem subir em outra peça da mesma camada. */
const livre = (m: Mapa, o: Objeto, menos: Objeto) =>
  casasDoObjeto(o).every(
    (k) => cabe(m, o.tipo, k) && (miudo(o.tipo) || !m.objetos.some((v) => v !== menos && camada(v.tipo) === camada(o.tipo) && ocupa(v, k))),
  )

const trocarObjeto = (m: Mapa, de: Objeto, por: Objeto): Mapa => ({ ...m, objetos: m.objetos.map((o) => (o === de ? por : o)) })

/** Leva o objeto para outra casa; onde ele não cabe, o mapa fica como está. */
export function moverObjeto(m: Mapa, o: Objeto, para: Casa): Mapa {
  if (para.x === o.x && para.y === o.y) return m
  const novo = { ...o, x: para.x, y: para.y }
  return livre(m, novo, o) ? trocarObjeto(m, o, novo) : m
}

/**
 * Um quarto de volta. Se deitada a peça não cabe a partir da mesma casa (encostada no muro, por exemplo),
 * ela chega para o lado, sem sair de cima de onde estava.
 */
export function girarObjeto(m: Mapa, o: Objeto): { mapa: Mapa; objeto: Objeto } {
  const antes = casasDoObjeto(o)
  for (let i = 1; i < 4; i++) {
    const giro = ((o.giro ?? 0) + i) % 4
    const { giro: _, ...base } = o
    const girado: Objeto = giro ? { ...base, giro: giro as 1 | 2 | 3 } : base
    const alcance = [0, -1, 1, -2, 2]
    const lugares = alcance.flatMap((dy) => alcance.map((dx) => ({ ...girado, x: o.x + dx, y: o.y + dy })))
    lugares.sort((a, b) => Math.abs(a.x - o.x) + Math.abs(a.y - o.y) - (Math.abs(b.x - o.x) + Math.abs(b.y - o.y)))
    const cabivel = lugares.find((n) => casasDoObjeto(n).some((k) => antes.some((c) => c.x === k.x && c.y === k.y)) && livre(m, n, o))
    if (cabivel) return { mapa: trocarObjeto(m, o, cabivel), objeto: cabivel }
  }
  return { mapa: m, objeto: o }
}

/** O trecho de parede reto mais perto do ponto, para a porta ou a janela escorregar até ele. */
export function paredePerto(m: Mapa, fx: number, fy: number, atual: string): string | null {
  const distancia = (k: string) => {
    const [x, y, d] = k.split(',')
    return Math.hypot(fx - Number(x) - (d === 'h' ? 0.5 : 0), fy - Number(y) - (d === 'h' ? 0 : 0.5))
  }
  const [perto] = [atual, ...paredes(m).filter((k) => /[hv]$/.test(k) && m.bordas[k] !== 'janela')].sort((a, b) => distancia(a) - distancia(b))
  return distancia(perto!) <= 1 ? perto! : null
}

/** Leva a porta ou a janela para outro trecho de parede, com o tipo e o estado dela. */
export function moverAbertura(m: Mapa, de: string, para: string): Mapa {
  const tipo = m.bordas[de]
  if (de === para || (tipo !== 'porta' && tipo !== 'janela')) return m
  if (!paredes(m).includes(para) || m.bordas[para] === 'janela') return m
  const bordas: Mapa['bordas'] = { ...m.bordas, [para]: tipo }
  delete bordas[de]
  // No meio das salas, a parede volta ao lugar de onde a peça saiu se havia parede continuando ao lado.
  const [x, y, d] = de.split(',')
  const aoLado = [-1, 1].map((i) => (d === 'h' ? `${Number(x) + i},${y},h` : `${x},${Number(y) + i},v`))
  const linha = new Set([...paredes(m), ...Object.keys(m.bordas).filter((k) => m.bordas[k] === 'porta')])
  if (vizinhasDaBorda(de).every((c) => andavel(m, c)) && aoLado.some((k) => linha.has(k))) bordas[de] = 'parede'
  const levar = <T>(de_: Record<string, T> | undefined) => {
    const r = { ...de_ }
    delete r[para]
    if (r[de] !== undefined) r[para] = r[de]
    delete r[de]
    return r
  }
  const muros = { ...m.muros, [de]: muroEm(m, de), [para]: muroEm(m, para) }
  const movido = comMuros(comPortas({ ...m, bordas, janelas: levar(m.janelas) }, levar(m.portas)), muros)
  // A cor vai junto, e a parede que reaparece fica da cor da que estava no lugar de destino.
  const pinturas = { ...m.pinturas }
  const propria = pinturas[`${tipo}:${de}`]
  const doMuro = pinturas[`muro:${para}`]
  delete pinturas[`${tipo}:${de}`]
  if (propria) pinturas[`${tipo}:${para}`] = propria
  if (doMuro) pinturas[`muro:${de}`] = doMuro
  return limparPinturas({ ...movido, pinturas })
}
