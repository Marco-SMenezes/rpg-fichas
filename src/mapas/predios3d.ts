/**
 * As construções renderizadas em 3D (Blender) que substituem o desenho por código no visual Realista. Cada uma
 * tem, por vista e giro, o desenho de dia, a sombra no chão e as luzes de noite, num quadro de LADO unidades do
 * desenho com a origem da peça no meio. Os modelos ficam fora do repositório do código; aqui só entram as imagens.
 */
import { porteDaPeca, TAMANHOS, type Cidade, type Peca } from './cidade'

export type Passe = 'dia' | 'sombra' | 'luz'
const PASSES: readonly Passe[] = ['dia', 'sombra', 'luz']
const LADO = 230
/** De quantos em quantos graus há imagem: o mesmo passo de girar à mão. */
const PASSO_DO_GIRO = 15

export const giroDoModelo = (giro: number) => (((Math.round(giro / PASSO_DO_GIRO) * PASSO_DO_GIRO) % 360) + 360) % 360

/** Por enquanto só a taverna alta. Cor escolhida continua no desenho por código: a imagem não troca de cor. */
export const temModelo = (p: Peca) =>
  p.tipo === 'taverna' && (p.formato === 'simples' || p.formato === 'sobrado') && p.telhado === undefined && p.parede === undefined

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

export const imagemDo = (p: Peca, deCima: boolean, passe: Passe) => imagens.get(arquivoDo(p, deCima, passe))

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

/*
 * A versão grande do desenho de dia (`-dia-2x.webp`, o dobro do lado) só vem de perto, e só do que está à vista.
 * Uma imagem serve a todos os prédios iguais no mesmo giro, e a que sai da tela é solta.
 */
const grandes = new Map<string, HTMLImageElement>()
const pedindo = new Set<string>()
/** As que não vieram (ainda não existem, ou sem rede): fica a normal, sem pedir de novo a cada arrasto. */
const semGrande = new Set<string>()
let emUso = new Set<string>()

const arquivoGrandeDo = (p: Peca, deCima: boolean) => arquivoDo(p, deCima, 'dia').replace('.webp', '-2x.webp')

export const imagemGrandeDo = (p: Peca, deCima: boolean) => grandes.get(arquivoGrandeDo(p, deCima))

/**
 * Fica só com as grandes destas peças e pede as que faltam. Devolve nada quando não há o que esperar; senão, se
 * chegou alguma que ainda serve.
 */
export function usarGrandes(pecas: Peca[], deCima: boolean): Promise<boolean> | null {
  emUso = new Set(pecas.map((p) => arquivoGrandeDo(p, deCima)))
  for (const arquivo of grandes.keys()) if (!emUso.has(arquivo)) grandes.delete(arquivo)
  const faltam = [...emUso].filter((a) => !grandes.has(a) && !pedindo.has(a) && !semGrande.has(a))
  if (!faltam.length) return null
  const pedidos = faltam.map((arquivo) => {
    pedindo.add(arquivo)
    const img = new Image()
    img.src = arquivo
    return img.decode().then(
      () => {
        pedindo.delete(arquivo)
        // A tela pode ter andado enquanto a imagem vinha.
        if (!emUso.has(arquivo)) return false
        grandes.set(arquivo, img)
        return true
      },
      () => {
        pedindo.delete(arquivo)
        semGrande.add(arquivo)
        return false
      },
    )
  })
  return Promise.all(pedidos).then((vieram) => vieram.includes(true))
}

/** Pede o que falta para desenhar a cidade. Devolve nada quando já está tudo aqui. */
export function carregarModelos(c: Cidade): Promise<unknown> | null {
  const faltam = c.pecas
    .filter(temModelo)
    .flatMap((p) => PASSES.map((passe) => arquivoDo(p, !!c.deCima, passe)))
    .filter((a) => !imagens.has(a))
  return faltam.length ? Promise.all(faltam.map(carregar)) : null
}

/** O canto e o lado do quadro da imagem, em unidades do mapa. */
export function quadroDo(p: Pick<Peca, 'x' | 'y' | 'tipo' | 'tamanho'>) {
  const lado = LADO * porteDaPeca(p.tipo) * TAMANHOS.find((t) => t.tipo === p.tamanho)!.vezes
  return { x: p.x - lado / 2, y: p.y - lado / 2, lado }
}
