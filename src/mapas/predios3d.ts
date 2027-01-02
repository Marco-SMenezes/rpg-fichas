/**
 * As construções renderizadas em 3D (Blender) que substituem o desenho por código no visual Realista. Cada uma
 * tem, por vista e giro, o desenho de dia, a sombra no chão e as luzes de noite, num quadro de LADOS unidades do
 * desenho com a origem da peça no meio. Os modelos ficam fora do repositório do código; aqui só entram as imagens.
 * Quem aceita cor tem também a máscara `masc` (telhado em vermelho, paredes em verde), usada sobre o desenho de dia.
 */
import { PAREDES, TELHADOS, hexDaPeca, porteDaPeca, vezesDa, type Cidade, type Peca, type TipoDePeca } from './cidade'
import { tingir } from './tingir'

export type Passe = 'dia' | 'sombra' | 'luz'
type Arquivo = Passe | 'masc'
const PASSES: readonly Passe[] = ['dia', 'sombra', 'luz']
/** Quantas unidades cabem no quadro de cada modelo. */
const LADOS: Partial<Record<TipoDePeca, number>> = { taverna: 230, poste: 128 }
/** Os modelos que têm a máscara de cor. Um prédio novo com telhado e paredes entra aqui. */
const COM_MASCARA: ReadonlySet<TipoDePeca> = new Set(['taverna'])
/** Onde fica o lampião no modelo: na ponta do braço, e a que altura. */
const LAMPIAO = { u: 9.6, z: 26.6 }
/** De quantos em quantos graus há imagem: o mesmo passo de girar à mão. */
const PASSO_DO_GIRO = 15

export const giroDoModelo = (giro: number) => (((Math.round(giro / PASSO_DO_GIRO) * PASSO_DO_GIRO) % 360) + 360) % 360

/** O poste e a taverna alta. */
export const temModelo = (p: Peca) => p.tipo === 'poste' || (p.tipo === 'taverna' && (p.formato === 'simples' || p.formato === 'sobrado'))

/** As cores escolhidas para uma peça que tem máscara; sem cor, ou sem máscara, nada. */
export function coresDa(p: Peca) {
  if (!COM_MASCARA.has(p.tipo)) return null
  const telhado = hexDaPeca(TELHADOS, p.telhado)
  const parede = hexDaPeca(PAREDES, p.parede)
  return telhado || parede ? { telhado, parede } : null
}

const arquivoDo = (p: Peca, deCima: boolean, passe: Arquivo) =>
  `${import.meta.env.BASE_URL}mapas/realista/${p.tipo}/${deCima ? 'cima' : 'frente'}-${giroDoModelo(p.giro)}-${passe}.webp`

const imagens = new Map<string, HTMLImageElement>()
const pedidas = new Map<string, Promise<void>>()

/** Cada desenho de dia reduzido pela metade, até perto de 256 px: de longe, reduzir tudo de uma vez serrilha. */
const reducoes = new WeakMap<Desenho, HTMLCanvasElement[]>()
type Desenho = HTMLImageElement | HTMLCanvasElement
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
const MAXIMO_DE_PINTADOS = 64

function pintar(dia: HTMLImageElement, masc: HTMLImageElement, telhado?: string, parede?: string) {
  const [l, a] = [dia.naturalWidth, dia.naturalHeight]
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
  // A máscara vem na metade da resolução.
  m.drawImage(masc, 0, 0, l, a)
  const pixels = g.getImageData(0, 0, l, a)
  tingir(pixels.data, m.getImageData(0, 0, l, a).data, telhado, parede)
  g.putImageData(pixels, 0, 0)
  return saida
}

/** A imagem pronta de uma peça. A de dia sai já na cor escolhida; enquanto a máscara não chega, na cor original. */
export function imagemDo(p: Peca, deCima: boolean, passe: Passe): Desenho | undefined {
  const arquivo = arquivoDo(p, deCima, passe)
  const original = imagens.get(arquivo)
  const cores = passe === 'dia' ? coresDa(p) : null
  if (!original || !cores) return original
  const chave = `${arquivo} ${cores.telhado} ${cores.parede}`
  let pintado = pintados.get(chave)
  if (pintado) pintados.delete(chave)
  else {
    const masc = imagens.get(arquivoDo(p, deCima, 'masc'))
    const novo = masc && pintar(original, masc, cores.telhado, cores.parede)
    if (!novo) return original
    reduzir(novo)
    pintado = novo
    if (pintados.size >= MAXIMO_DE_PINTADOS) pintados.delete(pintados.keys().next().value!)
  }
  pintados.set(chave, pintado)
  return pintado
}

const arquivosDa = (p: Peca, deCima: boolean) => [...PASSES, ...(coresDa(p) ? (['masc'] as const) : [])].map((passe) => arquivoDo(p, deCima, passe))

function carregar(arquivo: string) {
  let pedido = pedidas.get(arquivo)
  if (!pedido) {
    const img = new Image()
    img.src = arquivo
    pedido = img.decode().then(
      () => {
        if (arquivo.endsWith('-dia.webp')) reduzir(img)
        imagens.set(arquivo, img)
      },
      (erro) => {
        // Sem rede: a próxima vez tenta de novo.
        pedidas.delete(arquivo)
        throw erro
      },
    )
    pedidas.set(arquivo, pedido)
  }
  return pedido
}

/** As imagens de uma peça ainda por pôr, para a prévia. */
export const carregarPeca = (p: Peca, deCima: boolean) => Promise.all(arquivosDa(p, deCima).map(carregar))

/** Pede o que falta para desenhar a cidade. Devolve nada quando já está tudo aqui. */
export function carregarModelos(c: Cidade): Promise<unknown> | null {
  const faltam = c.pecas
    .filter(temModelo)
    .flatMap((p) => arquivosDa(p, !!c.deCima))
    .filter((a) => !imagens.has(a))
  return faltam.length ? Promise.all(faltam.map(carregar)) : null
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
