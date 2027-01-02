/**
 * As construções renderizadas em 3D (Blender) que substituem o desenho por código no visual Realista. Cada uma
 * tem, por vista e giro, o desenho de dia, a sombra no chão e as luzes de noite, num quadro de LADOS unidades do
 * desenho com a origem da peça no meio. Os modelos ficam fora do repositório do código; aqui só entram as imagens.
 */
import { porteDaPeca, vezesDa, type Cidade, type Peca, type TipoDePeca } from './cidade'

export type Passe = 'dia' | 'sombra' | 'luz'
const PASSES: readonly Passe[] = ['dia', 'sombra', 'luz']
/** Quantas unidades cabem no quadro de cada modelo. */
const LADOS: Partial<Record<TipoDePeca, number>> = { taverna: 230, poste: 128 }
/** Onde fica o lampião no modelo: na ponta do braço, e a que altura. */
const LAMPIAO = { u: 9.6, z: 26.6 }
/** De quantos em quantos graus há imagem: o mesmo passo de girar à mão. */
const PASSO_DO_GIRO = 15

export const giroDoModelo = (giro: number) => (((Math.round(giro / PASSO_DO_GIRO) * PASSO_DO_GIRO) % 360) + 360) % 360

/** O poste e a taverna alta. Cor escolhida continua no desenho por código: a imagem não troca de cor. */
export const temModelo = (p: Peca) =>
  p.tipo === 'poste' ||
  (p.tipo === 'taverna' && (p.formato === 'simples' || p.formato === 'sobrado') && p.telhado === undefined && p.parede === undefined)

const arquivoDo = (p: Peca, deCima: boolean, passe: Passe) =>
  `${import.meta.env.BASE_URL}mapas/realista/${p.tipo}/${deCima ? 'cima' : 'frente'}-${giroDoModelo(p.giro)}-${passe}.webp`

const imagens = new Map<string, HTMLImageElement>()
const pedidas = new Map<string, Promise<void>>()

/** Cada desenho de dia reduzido pela metade, até perto de 256 px: de longe, reduzir tudo de uma vez serrilha. */
const reducoes = new WeakMap<HTMLImageElement, HTMLCanvasElement[]>()
const MENOR_REDUCAO = 200
function reduzir(img: HTMLImageElement) {
  const niveis: HTMLCanvasElement[] = []
  let antes: HTMLImageElement | HTMLCanvasElement = img
  for (let lado = img.naturalWidth / 2; lado >= MENOR_REDUCAO; lado /= 2) {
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
export function nivelPara(img: HTMLImageElement, pixels: number): CanvasImageSource {
  const niveis = reducoes.get(img) ?? []
  for (let i = niveis.length - 1; i >= 0; i--) if (niveis[i]!.width >= pixels) return niveis[i]!
  return img
}

/** As três imagens de um giro já estão aqui: só então ele serve, para desenho e sombra serem do mesmo ângulo. */
const inteiro = (p: Peca, deCima: boolean) => PASSES.every((passe) => imagens.has(arquivoDo(p, deCima, passe)))

/**
 * A imagem da peça no giro dela. Enquanto ela não chega, a do giro mais perto que já chegou: girar nunca volta
 * ao desenho por código.
 */
export function imagemDo(p: Peca, deCima: boolean, passe: Passe) {
  const giro = giroDoModelo(p.giro)
  for (let passo = 0; passo <= 180; passo += PASSO_DO_GIRO)
    for (const lado of [giro - passo, giro + passo])
      if (inteiro({ ...p, giro: lado }, deCima)) return imagens.get(arquivoDo({ ...p, giro: lado }, deCima, passe))
  return undefined
}

/** Arquivos que não carregaram há pouco: sem rede vale o desenho por código, e depois se tenta de novo. */
const falharam = new Map<string, number>()
const ESPERA_DA_FALHA = 10_000
const falhouHaPouco = (arquivo: string) => Date.now() - (falharam.get(arquivo) ?? -Infinity) < ESPERA_DA_FALHA

/** A imagem ainda está a caminho: a peça espera por ela em vez de aparecer com o desenho antigo. */
export const esperandoModelo = (p: Peca, deCima: boolean) =>
  temModelo(p) && !imagemDo(p, deCima, 'dia') && !PASSES.some((passe) => falhouHaPouco(arquivoDo(p, deCima, passe)))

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
const VIZINHOS = [0, PASSO_DO_GIRO, -PASSO_DO_GIRO, 90, -90, 180]
const arquivosDe = (p: Peca, deCima: boolean, giros: number[]) =>
  giros.flatMap((g) => PASSES.map((passe) => arquivoDo({ ...p, giro: p.giro + g }, deCima, passe)))
/** Traz de antemão os giros vizinhos, para girar trocar de imagem na hora. Uma falha aqui não importa. */
const adiantar = (p: Peca, deCima: boolean) => {
  for (const a of arquivosDe(p, deCima, VIZINHOS)) if (!imagens.has(a) && !falhouHaPouco(a)) carregar(a).catch(() => undefined)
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
