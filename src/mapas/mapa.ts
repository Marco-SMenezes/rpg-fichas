/**
 * Mapa de batalha em grade: regras puras. Uma casa vale 1,5 m.
 * `chao` tem uma letra por casa, linha a linha: ' ' rocha, 'p' piso, 'a' água e '?' escondida (só na vista da mesa).
 */
export const MIN_LADO = 5
export const MAX_LADO = 40
export const METROS_POR_CASA = 1.5

export type Chao = ' ' | 'p' | 'a' | '?'
export type TipoDeBorda = 'parede' | 'porta' | 'janela'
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
] as const
export type TipoDeObjeto = (typeof OBJETOS)[number]['tipo']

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
  /** Só as portas que não são de madeira fechada; a chave é a mesma de `bordas`. */
  portas?: Record<string, Porta>
  /** Só as janelas que não são em arco; a chave é a mesma de `bordas`. */
  janelas?: Record<string, TipoDeJanela>
  /** Casas ("x,y") com o canto cortado na diagonal; a orientação sai dos vizinhos vazios. */
  cantos?: string[]
}
/** O que a mesa recebe: o mapa filtrado e, quando há área escondida, o que já foi revelado. */
export interface VistaDaMesa extends Mapa {
  revelado: string | null
}

export const tamanhoDoObjeto = (tipo: TipoDeObjeto) => OBJETOS.find((o) => o.tipo === tipo)!

/** As casas que o objeto ocupa, a partir da de cima à esquerda. */
export function casasDoObjeto(o: Objeto): Casa[] {
  const t = tamanhoDoObjeto(o.tipo)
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
    Object.entries(d.bordas ?? {}).filter(([k, v]) => /^\d+,\d+,[hv]$/.test(k) && (v === 'parede' || v === 'porta' || v === 'janela')),
  )
  const objetos = (Array.isArray(d.objetos) ? d.objetos : [])
    .filter((o) => !!o && OBJETOS.some((t) => t.tipo === o.tipo) && dentro(base, o))
    .map(({ giro, ...o }) => (giro === 1 || giro === 2 || giro === 3 ? { ...o, giro } : o))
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
  return comCantos(comJanelas(comPortas(lido, d.portas ?? {}), d.janelas ?? {}), cantos)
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

export function apagarArea(m: Mapa, a: Casa, b: Casa): Mapa {
  const casas = casasDaArea(m, a, b)
  const chao = trocar(m.chao, m, casas, ' ')
  const novo = comMateriais({ ...m, chao }, trocar(materiaisDe(m), m, casas, ' '))
  const tocadas = new Set(casas.flatMap(bordasDa))
  // Some a porta que ficou sem piso de um dos lados; a janela fica enquanto houver piso de um deles.
  const fica = ([k, v]: [string, TipoDeBorda]) => !tocadas.has(k) || vizinhasDaBorda(k)[v === 'janela' ? 'some' : 'every']((c) => andavel(novo, c))
  return comCantos(
    comPortas({
      ...novo,
      bordas: Object.fromEntries(Object.entries(m.bordas).filter(fica)),
      objetos: m.objetos.filter((o) => casasDoObjeto(o).every((k) => andavel(novo, k))),
    }),
  )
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

/** O tapete é chão: os outros móveis ficam em cima dele. */
const camada = (tipo: TipoDeObjeto) => (tipo === 'tapete' ? 0 : 1)
const ocupa = (o: Objeto, casa: Casa) => casasDoObjeto(o).some((k) => k.x === casa.x && k.y === casa.y)

/**
 * Põe o objeto a partir da casa tocada; ele precisa caber inteiro no piso e toma o lugar do que estiver na mesma camada.
 * Tocar num objeto igual gira um quarto de volta, pulando a posição que não cabe.
 */
export function porObjeto(m: Mapa, c: Casa, tipo: TipoDeObjeto): Mapa {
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

/** Tira o que está na casa: primeiro o que fica por cima. */
export function tirarObjeto(m: Mapa, c: Casa): Mapa {
  const [alvo] = m.objetos.filter((o) => ocupa(o, c)).sort((a, b) => camada(b.tipo) - camada(a.tipo))
  return alvo ? { ...m, objetos: m.objetos.filter((o) => o !== alvo) } : m
}

/** Muda o tamanho mantendo o desenho no canto de cima à esquerda. */
export function redimensionar(m: Mapa, largura: number, altura: number): Mapa {
  const novo = mapaVazio(largura, altura)
  const chao = casasDaArea(novo, { x: 0, y: 0 }, { x: novo.largura - 1, y: novo.altura - 1 })
    .map((c) => chaoEm(m, c))
    .join('')
  const materiais = casasDaArea(novo, { x: 0, y: 0 }, { x: novo.largura - 1, y: novo.altura - 1 })
    .map((c) => (dentro(m, c) ? materiaisDe(m)[c.y * m.largura + c.x] : ' '))
    .join('')
  const r = comMateriais(
    { ...novo, chao, ...(m.estilo && { estilo: m.estilo }), ...(m.fundo && { fundo: m.fundo }), ...(m.muro && { muro: m.muro }) },
    materiais,
  )
  const dentroDoNovo = (m.cantos ?? []).filter((k) => {
    const [x, y] = k.split(',').map(Number)
    return dentro(r, { x: x!, y: y! })
  })
  return comCantos(
    comPortas(
      {
        ...r,
        bordas: Object.fromEntries(Object.entries(m.bordas).filter(([k]) => vizinhasDaBorda(k).some((c) => andavel(r, c)))),
        objetos: m.objetos.filter((o) => casasDoObjeto(o).every((k) => cabe(r, o.tipo, k))),
        ...(m.janelas && { janelas: m.janelas }),
      },
      m.portas,
    ),
    dentroDoNovo,
  )
}

/** Segmentos de parede: o contorno do piso com a rocha, mais as paredes desenhadas. Porta substitui a parede. */
export function paredes(m: Mapa): string[] {
  const r = new Set<string>()
  for (let y = 0; y < m.altura; y++)
    for (let x = 0; x < m.largura; x++) {
      if (!andavel(m, { x, y })) continue
      for (const k of bordasDa({ x, y })) if (vizinhasDaBorda(k).some((c) => chaoEm(m, c) === ' ')) r.add(k)
    }
  for (const [k, v] of Object.entries(m.bordas)) if (v !== 'porta') r.add(k)
  for (const [k, v] of Object.entries(m.bordas)) if (v === 'porta') r.delete(k)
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

/** O que já foi revelado, depois de o mapa mudar de largura ou altura. */
export function revelarNoTamanhoNovo(revelado: string, larguraAntes: number, m: Mapa): string {
  return Array.from({ length: m.largura * m.altura }, (_, i) => {
    const x = i % m.largura
    return x < larguraAntes && revelado[Math.floor(i / m.largura) * larguraAntes + x] === '1' ? '1' : '0'
  }).join('')
}

/** Porta secreta fechada chega aos jogadores como parede. */
function esconderSecretas(m: Mapa): Mapa {
  const bordas = { ...m.bordas }
  for (const k of Object.keys(bordas)) {
    const porta = portaEm(m, k)
    if (bordas[k] === 'porta' && porta.tipo === 'secreta' && !porta.aberta) bordas[k] = 'parede'
  }
  return comPortas({ ...m, bordas })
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
