/**
 * De perto, o mapa inteiro esticado fica borrado. Esta tela, por cima dele, redesenha só a parte que está à
 * vista, com os pixels que o aparelho mostra. O mapa inteiro continua por baixo: nada some ao arrastar.
 */
import { useEffect, useRef, type RefObject } from 'react'
import { alturaDa, larguraDa, type Cidade, type Peca } from '../../../mapas/cidade'
import { desenharCidade, escalaDa } from '../../../mapas/desenhoCidade'
import { colar, haDesenhista, pedirDesenho, TROCADO } from '../../../mapas/pintor'

/** Acima disto o celular engasga: o pedaço perde um pouco de nitidez em vez de travar. */
const MAIS_PIXELS = 5e6

interface Props {
  /** O quadro que rola e a folha que cresce com o zoom. */
  quadro: RefObject<HTMLDivElement | null>
  folha: RefObject<HTMLDivElement | null>
  cidade: Cidade
  marcada: Peca | null
  comGrade?: boolean
  semDesenho?: (p: Peca) => boolean
  deNoite?: boolean
  /** Muda quando o que `semDesenho` esconde muda. */
  interiores?: unknown
  zoom: number
  /** Fica verdadeiro enquanto o pedaço à vista é o de antes de uma mudança. */
  atrasada?: RefObject<boolean>
  /** O pedaço novo está na tela (ou a lupa saiu). */
  aoPintar?: () => void
}

export function LupaDaCidade({ quadro, folha, cidade, marcada, comGrade, semDesenho, deNoite, interiores, zoom, atrasada, aoPintar }: Props) {
  const tela = useRef<HTMLCanvasElement>(null)
  const pintar = useRef(() => {})
  /** O que está pintado agora, para não refazer enquanto ainda cobre o que se vê. */
  const pintado = useRef<{ x: number; y: number; x2: number; y2: number; escala: number } | null>(null)
  const espera = useRef(0)
  /** O último pedaço pedido: o que chegar atrasado não é colado. */
  const pedido = useRef(0)
  const depois = () => {
    clearTimeout(espera.current)
    espera.current = window.setTimeout(() => pintar.current(), 180)
  }

  const emDia = () => {
    if (!atrasada?.current) return
    atrasada.current = false
    aoPintar?.()
  }

  pintar.current = () => {
    const c = tela.current
    if (!c || !quadro.current || !folha.current) return
    const q = quadro.current.getBoundingClientRect()
    const f = folha.current.getBoundingClientRect()
    const [largura, altura] = [larguraDa(cidade), alturaDa(cidade)]
    const porUnidade = f.width / largura
    const pedida = porUnidade * Math.min(window.devicePixelRatio || 1, 2)
    // O que se vê: o cruzamento do quadro, da folha e da janela do navegador.
    const vx = Math.max(0, (Math.max(q.left, 0) - f.left) / porUnidade)
    const vy = Math.max(0, (Math.max(q.top, 0) - f.top) / porUnidade)
    const vx2 = Math.min(largura, (Math.min(q.right, window.innerWidth) - f.left) / porUnidade)
    const vy2 = Math.min(altura, (Math.min(q.bottom, window.innerHeight) - f.top) / porUnidade)
    if (pedida <= escalaDa(cidade) * 1.15 || vx2 <= vx || vy2 <= vy) {
      c.hidden = true
      pintado.current = null
      emDia()
      return
    }
    const folga = Math.max(40, (vx2 - vx) * 0.12)
    const x = Math.floor(Math.max(0, vx - folga))
    const y = Math.floor(Math.max(0, vy - folga))
    const x2 = Math.ceil(Math.min(largura, vx2 + folga))
    const y2 = Math.ceil(Math.min(altura, vy2 + folga))
    // Em degraus, para os desenhos guardados servirem de um zoom ao outro.
    const escala = Math.min(Math.ceil(pedida / 0.4) * 0.4, Math.sqrt(MAIS_PIXELS / ((x2 - x) * (y2 - y))))
    const p = pintado.current
    if (p && p.x <= vx && p.y <= vy && p.x2 >= vx2 && p.y2 >= vy2 && Math.abs(p.escala - escala) < 0.01) return
    const janela = { x, y, largura: x2 - x, altura: y2 - y, escala }
    const mostrar = () => {
      c.hidden = false
      Object.assign(c.style, {
        left: `${(x / largura) * 100}%`,
        top: `${(y / altura) * 100}%`,
        width: `${((x2 - x) / largura) * 100}%`,
        height: `${((y2 - y) / altura) * 100}%`,
      })
      pintado.current = { x, y, x2, y2, escala }
      emDia()
    }
    const aqui = () => {
      desenharCidade(c, cidade, marcada, comGrade, semDesenho, false, deNoite, janela)
      mostrar()
    }
    const este = ++pedido.current
    if (!haDesenhista()) return aqui()
    pedirDesenho('lupa', { cidade, marcada, comGrade: !!comGrade, semDesenho, interiores, deNoite: !!deNoite }, c, janela).then(
      (imagem) => {
        if (este !== pedido.current) return imagem.close()
        colar(c, imagem)
        mostrar()
      },
      (e: Error) => {
        if (e.message !== TROCADO && este === pedido.current) aqui()
      },
    )
  }

  // A cidade mudou: o pedaço pintado é o de antes, mas fica até o novo ficar pronto, para a tela não piscar.
  useEffect(() => {
    if (atrasada) atrasada.current = !!tela.current && !tela.current.hidden
    pintado.current = null
    pedido.current++
    depois()
  }, [cidade, marcada, comGrade, deNoite, interiores])

  useEffect(depois, [zoom])

  useEffect(() => {
    const el = quadro.current
    el?.addEventListener('scroll', depois, { passive: true })
    window.addEventListener('scroll', depois, { passive: true })
    window.addEventListener('resize', depois)
    return () => {
      clearTimeout(espera.current)
      el?.removeEventListener('scroll', depois)
      window.removeEventListener('scroll', depois)
      window.removeEventListener('resize', depois)
    }
  }, [])

  return <canvas ref={tela} className="cidade__lupa" aria-hidden="true" hidden />
}
