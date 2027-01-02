/**
 * As construções renderizadas em 3D (Blender) que substituem o desenho por código no visual Realista. Cada uma
 * tem, por vista e giro, o desenho de dia, a sombra no chão e as luzes de noite, num quadro de LADOS unidades do
 * desenho com a origem da peça no meio. Os modelos ficam fora do repositório do código; aqui só entram as imagens.
 * Quem aceita cor tem também a máscara `masc` (telhado em vermelho, paredes em verde), usada sobre o desenho de dia.
 */
import { PAREDES, TELHADOS, hexDaPeca, porteDaPeca, vezesDa, type Cidade, type Peca, type TipoDePeca } from './cidade'
import { tingir } from './tingir'
import { carregarImagem, type Imagem } from './imagem'

export type Passe = 'dia' | 'sombra' | 'luz'
type Arquivo = Passe | 'masc'
const PASSES: readonly Passe[] = ['dia', 'sombra', 'luz']
/** Quantas unidades cabem no quadro de cada modelo. */
const LADOS: Partial<Record<TipoDePeca, number>> = { taverna: 230, poste: 128, templo: 330 }
/** Os modelos que têm a máscara de cor. Um prédio novo com telhado e paredes entra aqui. */
const COM_MASCARA: ReadonlySet<TipoDePeca> = new Set(['taverna', 'templo'])
/** Onde fica o lampião no modelo: na ponta do braço, e a que altura. */
const LAMPIAO = { u: 9.6, z: 26.6 }
/** De quantos em quantos graus há imagem: o mesmo passo de girar à mão. A capela tem só os oito giros. */
const PASSO_DO_GIRO = 15
const PASSOS: Partial<Record<TipoDePeca, number>> = { templo: 45 }
const passoDo = (tipo: TipoDePeca) => PASSOS[tipo] ?? PASSO_DO_GIRO

/** No quadriculado o desenho gira de 90 em 90; quem tem imagem em 3D gira também nas diagonais. */
export const passoNaGrade = (p: Pick<Peca, 'tipo' | 'formato'>) => (temModelo(p) ? 45 : 90)

/** No Realista, fora do quadriculado o giro vai de 15 em 15; um modelo com menos imagens gira no passo delas. */
export const passoSolto = (p: Pick<Peca, 'tipo' | 'formato'>) => (temModelo(p) ? passoDo(p.tipo) : PASSO_DO_GIRO)

/** Muda quando as imagens são renderizadas de novo: o aparelho não mistura as antigas com as novas. */
const VERSAO_DAS_IMAGENS = 2

export const giroDoModelo = (giro: number, passo = PASSO_DO_GIRO) => (((Math.round(giro / passo) * passo) % 360) + 360) % 360

/** O poste, a taverna alta e o templo em capela (os formatos com anexo e redonda continuam desenhados). */
export const temModelo = (p: Pick<Peca, 'tipo' | 'formato'> & Partial<Peca>) =>
  p.tipo === 'poste' || ((p.tipo === 'taverna' || p.tipo === 'templo') && (p.formato === 'simples' || p.formato === 'sobrado'))

/**
 * O tom com que as paredes claras do menu são pintadas no 3D. Ao sol e no luar, o creme, a cal, o rosado, o
 * esverdeado e o azul claro do menu saíam quase iguais: aqui cada um puxa mais para a sua cor.
 */
const TOM_DA_PAREDE: Record<string, string> = {
  '#efdcb4': '#efd08a', // creme
  '#f3ead2': '#f1f0ec', // cal
  '#e2a98a': '#e8928c', // rosada
  '#cdd0b8': '#b4cc9a', // esverdeada
  '#9db7c9': '#86b4dc', // azul claro
}

/** As cores escolhidas para uma peça que tem máscara; sem cor, ou sem máscara, nada. */
export function coresDa(p: Peca) {
  if (!COM_MASCARA.has(p.tipo)) return null
  const telhado = hexDaPeca(TELHADOS, p.telhado)
  const doMenu = hexDaPeca(PAREDES, p.parede)
  const parede = doMenu && (TOM_DA_PAREDE[doMenu] ?? doMenu)
  return telhado || parede ? { telhado, parede } : null
}

const arquivoDo = (p: Peca, deCima: boolean, passe: Arquivo) =>
  `${import.meta.env.BASE_URL}mapas/realista/${p.tipo}/${deCima ? 'cima' : 'frente'}-${giroDoModelo(p.giro, passoDo(p.tipo))}-${passe}.webp?v=${VERSAO_DAS_IMAGENS}`

const imagens = new Map<string, Imagem>()
const pedidas = new Map<string, Promise<void>>()

/** Cada desenho de dia reduzido pela metade, até perto de 256 px: de longe, reduzir tudo de uma vez serrilha. */
const reducoes = new WeakMap<Desenho, HTMLCanvasElement[]>()
type Desenho = Imagem | HTMLCanvasElement
const MENOR_REDUCAO = 200
function reduzir(img: Desenho) {
  const niveis: HTMLCanvasElement[] = []
  let antes = img
  for (let lado = img.width / 2; lado >= MENOR_REDUCAO; lado /= 2) {
    const c = document.createElement('canvas')
    c.width = c.height = Math.round(lado)
    const g = c.getContext('2d')
    if (!g) break
    g.imageSmoothingQuality = 'high'
    g.drawImage(antes, 0, 0, c.width, c.height)
    niveis.push((antes = c))
  }
  reducoes.set(img, niveis)
}

/** A menor redução que ainda tem pelo menos os `pixels` que a construção vai ocupar; de perto, a original. */
export function nivelPara(img: Desenho, pixels: number): CanvasImageSource {
  const niveis = reducoes.get(img) ?? []
  for (let i = niveis.length - 1; i >= 0; i--) if (niveis[i]!.width >= pixels) return niveis[i]!
  return img
}

/** Os desenhos de dia já pintados, por arquivo (prédio, vista e giro) e cores. Os menos usados saem primeiro. */
const pintados = new Map<string, HTMLCanvasElement>()
const MAXIMO_DE_PINTADOS = 32

function pintar(dia: Imagem, masc: Imagem, telhado?: string, parede?: string) {
  const [l, a] = [dia.width, dia.height]
  const tela = () => {
    const c = document.createElement('canvas')
    c.width = l
    c.height = a
    return c
  }
  const saida = tela()
  const g = saida.getContext('2d')
  const m = tela().getContext('2d', { willReadFrequently: true })
  if (!g || !m) return null
  g.drawImage(dia, 0, 0)
  // A máscara vem na metade da resolução do desenho de dia.
  m.drawImage(masc, 0, 0, l, a)
  const pixels = g.getImageData(0, 0, l, a)
  tingir(pixels.data, m.getImageData(0, 0, l, a).data, telhado, parede)
  g.putImageData(pixels, 0, 0)
  return saida
}

/** As paredes pintadas, já no tom da noite, por desenho de dia pintado. */
const paredesDeNoite = new WeakMap<Desenho, HTMLCanvasElement>()
/** O tom que a noite dá à parede: escurece e esfria bem menos que o resto, para as cores continuarem diferentes. */
const LUAR = [0.5, 0.5, 0.6]
const VIVA = 1.5

/**
 * Só as paredes da construção com cor escolhida, como devem aparecer de noite. O luar do mapa é um azul só, que
 * apagaria a diferença entre as cores claras: isto vai por cima dele.
 */
export function paredesDe(p: Peca, deCima: boolean): HTMLCanvasElement | undefined {
  if (!coresDa(p)?.parede) return undefined
  const dia = imagemDo(p, deCima, 'dia')
  if (!dia) return undefined
  let paredes = paredesDeNoite.get(dia)
  if (paredes) return paredes
  const masc = imagens.get(arquivoDo(maisPerto(p, deCima, arquivosDa) ?? p, deCima, 'masc'))
  if (!masc) return undefined
  paredes = document.createElement('canvas')
  paredes.width = dia.width
  paredes.height = dia.height
  const g = paredes.getContext('2d', { willReadFrequently: true })
  if (!g) return undefined
  g.drawImage(masc, 0, 0, dia.width, dia.height)
  const m = g.getImageData(0, 0, dia.width, dia.height).data
  g.clearRect(0, 0, dia.width, dia.height)
  g.drawImage(dia, 0, 0)
  const pixels = g.getImageData(0, 0, dia.width, dia.height)
  const d = pixels.data
  for (let i = 0; i < d.length; i += 4) {
    const y = 0.2126 * d[i]! + 0.7152 * d[i + 1]! + 0.0722 * d[i + 2]!
    for (let k = 0; k < 3; k++) d[i + k] = (y + (d[i + k]! - y) * VIVA) * LUAR[k]!
    d[i + 3] = (d[i + 3]! * m[i + 1]!) / 255
  }
  g.putImageData(pixels, 0, 0)
  paredesDeNoite.set(dia, paredes)
  return paredes
}

/** Os arquivos que a peça usa num giro: os três passes e, com cor escolhida, a máscara. */
const arquivosDa = (p: Peca, deCima: boolean) => [...PASSES, ...(coresDa(p) ? (['masc'] as const) : [])].map((passe) => arquivoDo(p, deCima, passe))

/** A peça no giro mais perto do dela que já tem todos os arquivos: desenho, sombra e cor do mesmo ângulo. */
function maisPerto(p: Peca, deCima: boolean, arquivos: (q: Peca, deCima: boolean) => string[]) {
  const giro = giroDoModelo(p.giro, passoDo(p.tipo))
  for (let passo = 0; passo <= 180; passo += passoDo(p.tipo))
    for (const lado of [giro - passo, giro + passo]) {
      const q = { ...p, giro: lado }
      if (arquivos(q, deCima).every((a) => imagens.has(a))) return q
    }
  return undefined
}
const semMascara = (p: Peca, deCima: boolean) => PASSES.map((passe) => arquivoDo(p, deCima, passe))

/** Arquivos que não carregaram há pouco: sem rede vale o que houver, e depois se tenta de novo. */
const falharam = new Map<string, number>()
const ESPERA_DA_FALHA = 10_000
const falhouHaPouco = (arquivo: string) => Date.now() - (falharam.get(arquivo) ?? -Infinity) < ESPERA_DA_FALHA

/**
 * A imagem da peça no giro dela; a de dia sai já na cor escolhida. Enquanto ela não chega, a do giro mais perto
 * que já chegou: girar nunca volta ao desenho por código. Sem a máscara (falhou), vale a cor original.
 */
export function imagemDo(p: Peca, deCima: boolean, passe: Passe): Desenho | undefined {
  const cores = coresDa(p)
  const q = maisPerto(p, deCima, arquivosDa) ?? (cores && falhouHaPouco(arquivoDo(p, deCima, 'masc')) ? maisPerto(p, deCima, semMascara) : undefined)
  if (!q) return undefined
  const arquivo = arquivoDo(q, deCima, passe)
  const original = imagens.get(arquivo)
  if (!original || !cores || passe !== 'dia') return original
  const chave = `${arquivo} ${cores.telhado} ${cores.parede}`
  let pintado = pintados.get(chave)
  if (pintado) pintados.delete(chave)
  else {
    const masc = imagens.get(arquivoDo(q, deCima, 'masc'))
    const novo = masc && pintar(original, masc, cores.telhado, cores.parede)
    if (!novo) return original
    reduzir(novo)
    pintado = novo
    if (pintados.size >= MAXIMO_DE_PINTADOS) pintados.delete(pintados.keys().next().value!)
  }
  pintados.set(chave, pintado)
  return pintado
}

/** A imagem ainda está a caminho: a peça espera por ela em vez de aparecer com o desenho antigo. */
export const esperandoModelo = (p: Peca, deCima: boolean) => temModelo(p) && !imagemDo(p, deCima, 'dia') && !arquivosDa(p, deCima).some(falhouHaPouco)

function carregar(arquivo: string) {
  let pedido = pedidas.get(arquivo)
  if (!pedido) {
    pedido = carregarImagem(arquivo).then(
      (img) => {
        // A luz também: de longe, a casa acesa cintila se for reduzida de uma vez.
        if (/-(dia|luz)\.webp/.test(arquivo)) reduzir(img)
        imagens.set(arquivo, img)
      },
      (erro) => {
        // Sem rede: a próxima vez tenta de novo.
        falharam.set(arquivo, Date.now())
        pedidas.delete(arquivo)
        throw erro
      },
    )
    pedidas.set(arquivo, pedido)
  }
  return pedido
}

/** Os giros que um toque alcança a partir deste: o passo fino dos dois lados e os quatro lados. */
const vizinhosDe = (p: Peca) => [0, passoDo(p.tipo), -passoDo(p.tipo), 90, -90, 180]
const arquivosDe = (p: Peca, deCima: boolean, giros: number[]) => giros.flatMap((g) => arquivosDa({ ...p, giro: p.giro + g }, deCima))
/** Traz de antemão os giros vizinhos, para girar trocar de imagem na hora. Uma falha aqui não importa. */
const adiantar = (p: Peca, deCima: boolean) => {
  // A máscara é pequena: vem junto mesmo sem cor, para a troca de cor ser na hora.
  const mascaras = COM_MASCARA.has(p.tipo) ? vizinhosDe(p).map((g) => arquivoDo({ ...p, giro: p.giro + g }, deCima, 'masc')) : []
  for (const a of new Set([...arquivosDe(p, deCima, vizinhosDe(p)), ...mascaras]))
    if (!imagens.has(a) && !falhouHaPouco(a)) carregar(a).catch(() => undefined)
}

/** As imagens de uma peça ainda por pôr, para a prévia. */
export function carregarPeca(p: Peca, deCima: boolean) {
  adiantar(p, deCima)
  return Promise.all(arquivosDe(p, deCima, [0]).map(carregar))
}

/** Pede o que falta para desenhar a cidade. Devolve nada quando já está tudo aqui. */
export function carregarModelos(c: Cidade): Promise<unknown> | null {
  const pecas = c.pecas.filter(temModelo)
  for (const p of pecas) adiantar(p, !!c.deCima)
  const faltam = pecas.flatMap((p) => arquivosDe(p, !!c.deCima, [0])).filter((a) => !imagens.has(a) && !falhouHaPouco(a))
  // Espera por todas, mesmo que uma falhe: desenhar no meio deixaria construções de fora.
  return faltam.length ? Promise.allSettled(faltam.map(carregar)) : null
}

/** Traz a outra vista (com fachada ↔ de cima) antes de ser pedida, para a troca não passar por um quadro incompleto. */
export function adiantarOutraVista(c: Cidade) {
  for (const p of c.pecas.filter(temModelo))
    for (const a of arquivosDe(p, !c.deCima, [0])) if (!imagens.has(a) && !falhouHaPouco(a)) carregar(a).catch(() => undefined)
}

/** O canto e o lado do quadro da imagem, em unidades do mapa. */
export function quadroDo(p: Pick<Peca, 'x' | 'y' | 'tipo' | 'tamanho'>) {
  const lado = LADOS[p.tipo]! * porteDaPeca(p.tipo) * vezesDa(p)
  return { x: p.x - lado / 2, y: p.y - lado / 2, lado }
}

/** No mapa, o ponto do chão embaixo do lampião de um poste e o ponto da chama. */
export function lampiaoDo(p: Peca, deCima: boolean) {
  const k = porteDaPeca(p.tipo) * vezesDa(p)
  const a = (giroDoModelo(p.giro) * Math.PI) / 180
  const elevacao = ((deCima ? 90 : 37) * Math.PI) / 180
  const chao = { x: p.x + LAMPIAO.u * k * Math.cos(a), y: p.y + LAMPIAO.u * k * Math.sin(a) * Math.sin(elevacao) }
  return { chao, chama: { x: chao.x, y: chao.y - LAMPIAO.z * k * Math.cos(elevacao) }, escala: k }
}
