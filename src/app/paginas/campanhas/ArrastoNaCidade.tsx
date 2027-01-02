/**
 * O que muda numa construção aparece na hora, por cima do mapa, sem redesenhá-lo: um remendo tira a peça do lugar
 * onde o mapa ainda a mostra, e ela vai numa tela só dela (no arrasto, só deslocada). A sombra, o chão e a luz
 * chegam quando o desenhista entrega o mapa novo.
 */
import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { alturaDa, larguraDa, raioDaPeca, type Cidade, type Peca } from '../../../mapas/cidade'
import { alcanceDaPeca } from '../../../mapas/casas'
import { escalaDa, type Janela } from '../../../mapas/desenhoCidade'
import { carregarPeca, esperandoModelo, quadroDo, temModelo } from '../../../mapas/predios3d'
import { desenharSolta } from './pecaSolta'

/** O mesmo teto da lupa: acima disto o celular engasga. */
const MAIS_PIXELS = 5e6

/** Um pedaço do mapa sem a peça, já desenhado. */
export interface Remendo {
  imagem: CanvasImageSource & { width: number; height: number }
  janela: Janela
}

/** O pedaço do mapa que cobre a peça: a construção, a sombra dela e o contorno de escolhida. */
export function janelaDoRemendo(folha: HTMLElement, cidade: Cidade, de: Peca): Janela & { meio: number } {
  const [largura, altura] = [larguraDa(cidade), alturaDa(cidade)]
  const porUnidade = folha.getBoundingClientRect().width / largura
  const anel = Math.max(26, raioDaPeca(de)) * 1.9 + 24
  const meio = Math.ceil(Math.max(alcanceDaPeca(de), temModelo(de) ? quadroDo(de).lado / 2 : 0, anel))
  const pedida = porUnidade * Math.min(window.devicePixelRatio || 1, 2)
  const escala = Math.min(Math.max(escalaDa(cidade), pedida), Math.sqrt(MAIS_PIXELS) / (2 * meio))
  const x = Math.floor(Math.max(0, de.x - meio - 30))
  const y = Math.floor(Math.max(0, de.y - meio - 30))
  return {
    x,
    y,
    largura: Math.ceil(Math.min(largura, de.x + meio + 30)) - x,
    altura: Math.ceil(Math.min(altura, de.y + meio + 30)) - y,
    escala,
    meio,
  }
}

const pct = (v: number, de: number) => `${(v / de) * 100}%`
function posicionar(tela: HTMLCanvasElement, cidade: Cidade, x: number, y: number, l: number, a: number) {
  const [largura, altura] = [larguraDa(cidade), alturaDa(cidade)]
  Object.assign(tela.style, { left: pct(x, largura), top: pct(y, altura), width: pct(l, largura), height: pct(a, altura) })
}

interface Props {
  folha: RefObject<HTMLDivElement | null>
  cidade: Cidade
  /** A peça que o mapa ainda mostra e não devia; nada quando é uma peça nova. */
  de: Peca | null
  /** A peça como ficou; nada quando foi tirada. */
  peca: Peca | null
  /** Onde o dedo a tem agora. */
  onde: Peca | null
  /** A tela da peça, que a tela do editor desloca sem redesenhar. */
  solta: RefObject<HTMLCanvasElement | null>
  /** Pede o mapa sem `de`; chega quando o desenhista entregar. */
  pedirRemendo: (de: Peca) => Promise<Remendo | null>
  semDesenho?: (p: Peca) => boolean
  deNoite?: boolean
}

/** Leva a tela da peça de onde saiu até onde o dedo está. */
export function deslocar(tela: HTMLCanvasElement | null, de: Peca, onde: Peca) {
  if (!tela) return
  const lado = Number(tela.dataset.lado)
  // A porcentagem de `translate` é do tamanho da própria tela, que cobre `lado` unidades do mapa.
  tela.style.translate = `${((onde.x - de.x) / lado) * 100}% ${((onde.y - de.y) / lado) * 100}%`
}

export function ArrastoNaCidade({ folha, cidade, de, peca, onde, solta, pedirRemendo, semDesenho, deNoite }: Props) {
  const remendo = useRef<HTMLCanvasElement>(null)
  // A imagem em 3D da peça (na cor e na vista dela) ainda não chegou: o mapa fica como está até ela chegar, em vez
  // de mostrar o desenho por código ou um buraco no lugar.
  const espera = !!peca && cidade.visao === 'escuro' && !semDesenho?.(peca) && esperandoModelo(peca, !!cidade.deCima)
  const [chegadas, setChegadas] = useState(0)
  useEffect(() => {
    if (!espera) return
    let vivo = true
    const chegou = () => vivo && setChegadas((n) => n + 1)
    carregarPeca(peca!, !!cidade.deCima).then(chegou, chegou)
    return () => {
      vivo = false
    }
  }, [espera, peca])

  // Escolhida sem mudar de lugar: não há o que tirar, só o contorno a pôr.
  const tirar = de !== peca && !espera ? de : null

  useEffect(() => {
    const tela = remendo.current!
    tela.hidden = true
    if (!tirar) return
    let vivo = true
    void pedirRemendo(tirar).then((r) => {
      if (!vivo || !r) return
      const { x, y, largura, altura } = r.janela
      ;[tela.width, tela.height] = [r.imagem.width, r.imagem.height]
      tela.getContext('2d')?.drawImage(r.imagem, 0, 0)
      posicionar(tela, cidade, x, y, largura, altura)
      tela.hidden = false
    })
    return () => {
      vivo = false
    }
    // Um remendo vale enquanto for a mesma peça a tirar.
  }, [tirar])

  useLayoutEffect(() => {
    const tela = solta.current!
    tela.hidden = !peca || espera
    if (!peca || espera) return
    const { meio, escala } = janelaDoRemendo(folha.current!, cidade, peca)
    const de = peca
    // A peça solta, com o contorno de escolhida.
    tela.width = tela.height = Math.round(2 * meio * escala)
    tela.dataset.lado = String(2 * meio)
    posicionar(tela, cidade, de.x - meio, de.y - meio, 2 * meio, 2 * meio)
    const g = tela.getContext('2d')
    if (!g) return
    const noMapa = () => g.setTransform(escala, 0, 0, escala, (meio - de.x) * escala, (meio - de.y) * escala)
    desenharSolta(g, cidade, de, escala, noMapa, { deNoite, sombreada: !!semDesenho?.(de) })
    deslocar(tela, de, onde ?? de)
    // Desenhado uma vez por peça: no arrasto, depois só `deslocar` mexe na tela.
  }, [peca, espera, chegadas])

  return (
    <div className="cidade__arrasto" aria-hidden="true">
      <canvas ref={remendo} hidden />
      <canvas ref={solta} className="cidade__levada" />
    </div>
  )
}
