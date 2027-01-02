/**
 * A construção enquanto o dedo a leva. Redesenhar o mapa a cada movimento travava; aqui ele não é tocado: um
 * remendo, desenhado uma vez, tira a peça do lugar de onde saiu, e ela segue o dedo numa tela só dela, que só
 * é deslocada. O mapa inteiro é refeito quando a peça é solta.
 */
import { useLayoutEffect, useRef, type RefObject } from 'react'
import { alturaDa, anguloDa, larguraDa, porteDaPeca, raioDaPeca, type Cidade, type Peca } from '../../../mapas/cidade'
import { alcanceDaPeca, desenharPeca } from '../../../mapas/casas'
import { brilho, desenharCidade, escalaDa, marcarPeca } from '../../../mapas/desenhoCidade'
import { ensolarar, escurecer, telhaEscura, texturasProntas } from '../../../mapas/escuro'
import { anoitecerSolta } from '../../../mapas/noiteDaCidade'
import { imagemDo, nivelPara, quadroDo, temModelo } from '../../../mapas/predios3d'

/** O mesmo teto da lupa: acima disto o celular engasga. */
const MAIS_PIXELS = 5e6

interface Props {
  folha: RefObject<HTMLDivElement | null>
  cidade: Cidade
  /** A peça como está no mapa, antes de sair do lugar. */
  de: Peca
  /** Onde o dedo a tem agora. */
  onde: Peca
  /** A tela da peça, que a tela do editor desloca sem redesenhar. */
  solta: RefObject<HTMLCanvasElement | null>
  comGrade?: boolean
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

export function ArrastoNaCidade({ folha, cidade, de, onde, solta, comGrade, semDesenho, deNoite }: Props) {
  const remendo = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const [largura, altura] = [larguraDa(cidade), alturaDa(cidade)]
    const porUnidade = folha.current!.getBoundingClientRect().width / largura
    // Metade do lado do quadro: cabem a construção, a sombra dela e o contorno de escolhida.
    const anel = Math.max(26, raioDaPeca(de)) * 1.9 + 24
    const meio = Math.ceil(Math.max(alcanceDaPeca(de), temModelo(de) ? quadroDo(de).lado / 2 : 0, anel))
    const pedida = porUnidade * Math.min(window.devicePixelRatio || 1, 2)
    const escala = Math.min(Math.max(escalaDa(cidade), pedida), Math.sqrt(MAIS_PIXELS) / (2 * meio))
    const pct = (v: number, de: number) => `${(v / de) * 100}%`
    const pos = (tela: HTMLCanvasElement, x: number, y: number, l: number, a: number) =>
      Object.assign(tela.style, { left: pct(x, largura), top: pct(y, altura), width: pct(l, largura), height: pct(a, altura) })

    // O remendo: o lugar de onde a peça saiu, sem ela.
    const x = Math.floor(Math.max(0, de.x - meio - 30))
    const y = Math.floor(Math.max(0, de.y - meio - 30))
    const l = Math.ceil(Math.min(largura, de.x + meio + 30)) - x
    const a = Math.ceil(Math.min(altura, de.y + meio + 30)) - y
    desenharCidade(remendo.current!, cidade, null, comGrade, semDesenho, false, deNoite, { x, y, largura: l, altura: a, escala }, de)
    pos(remendo.current!, x, y, l, a)

    // A peça solta, com o contorno de escolhida.
    const tela = solta.current!
    tela.width = tela.height = Math.round(2 * meio * escala)
    tela.dataset.lado = String(2 * meio)
    pos(tela, de.x - meio, de.y - meio, 2 * meio, 2 * meio)
    const g = tela.getContext('2d')
    if (!g) return
    const noMapa = () => g.setTransform(escala, 0, 0, escala, (meio - de.x) * escala, (meio - de.y) * escala)
    const escuro = cidade.visao === 'escuro'
    const sombreada = !!semDesenho?.(de)
    const pronta = !sombreada && escuro && temModelo(de) ? imagemDo(de, !!cidade.deCima, 'dia') : undefined
    g.lineCap = g.lineJoin = 'round'
    noMapa()
    if (pronta) {
      const q = quadroDo(de)
      const sombra = !deNoite && imagemDo(de, !!cidade.deCima, 'sombra')
      if (sombra) g.drawImage(sombra, q.x, q.y, q.lado, q.lado)
      g.drawImage(nivelPara(pronta, q.lado * escala), q.x, q.y, q.lado, q.lado)
      if (de.tipo === 'poste' && !de.apagado && !deNoite) brilho(g, de, !!cidade.deCima)
    } else if (de.tipo === 'praca') {
      g.beginPath()
      g.ellipse(de.x, de.y, raioDaPeca(de), raioDaPeca(de) * 0.8, 0, 0, 7)
      g.fillStyle = cidade.visao === 'mao' ? '#d4bd8c' : escuro ? '#6d675d' : '#bfa67a'
      g.fill()
    } else {
      const porte = porteDaPeca(de.tipo)
      const telhas = escuro && texturasProntas() ? telhaEscura : undefined
      g.save()
      g.translate(de.x, de.y)
      g.scale(porte, porte)
      desenharPeca(g, de, anguloDa(cidade), 0, 0, escala, telhas)
      g.restore()
      if (telhas) escurecer(g, new DOMMatrix(), !deNoite)
    }
    // O sol do Realista vale também para a peça no dedo, só nela: o resto da tela é transparente.
    if (escuro && !deNoite) {
      const forma = document.createElement('canvas')
      forma.width = forma.height = tela.width
      forma.getContext('2d')!.drawImage(tela, 0, 0)
      ensolarar(g)
      g.save()
      g.setTransform(1, 0, 0, 1, 0, 0)
      g.globalCompositeOperation = 'destination-in'
      g.drawImage(forma, 0, 0)
      g.restore()
    }
    if (deNoite) {
      anoitecerSolta(g)
      const luz = pronta && !de.apagado ? imagemDo(de, !!cidade.deCima, 'luz') : undefined
      if (luz) {
        // A imagem das luzes tem fundo preto: só vale dentro da silhueta da construção.
        const q = quadroDo(de)
        const so = document.createElement('canvas')
        so.width = so.height = tela.width
        const s = so.getContext('2d')!
        s.setTransform(g.getTransform())
        s.drawImage(luz, q.x, q.y, q.lado, q.lado)
        s.globalCompositeOperation = 'destination-in'
        s.drawImage(pronta!, q.x, q.y, q.lado, q.lado)
        g.save()
        g.setTransform(1, 0, 0, 1, 0, 0)
        g.globalCompositeOperation = 'lighter'
        g.drawImage(so, 0, 0)
        g.restore()
      }
    }
    // Por baixo do que já está desenhado, como no mapa.
    g.globalCompositeOperation = 'destination-over'
    noMapa()
    const marca = document.createElement('canvas')
    marca.width = marca.height = tela.width
    const m = marca.getContext('2d')!
    m.setTransform(g.getTransform())
    marcarPeca(m, de, tela, sombreada)
    g.setTransform(1, 0, 0, 1, 0, 0)
    g.drawImage(marca, 0, 0)
    deslocar(tela, de, onde)
    // Desenhado uma vez por arrasto: depois só `deslocar` mexe na tela.
  }, [de])

  return (
    <div className="cidade__arrasto" aria-hidden="true">
      <canvas ref={remendo} />
      <canvas ref={solta} className="cidade__levada" />
    </div>
  )
}
