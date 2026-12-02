import { useEffect, useRef, useState } from 'react'
import { centroDaRegiao, FORMATOS, regiaoDoRecorte, ZOOM_MAXIMO } from '../../imagem/recorte'
import { tamanhoReduzido } from '../../imagem/retrato'
import { Dialogo } from './Dialogo'

/** Lado maior da moldura na tela, em pixels. */
const MOLDURA = 320

interface Props {
  /** A imagem escolhida; `null` fecha a janela. */
  fonte: Blob | null
  /** Formato com que a janela abre (largura / altura). */
  proporcao: number
  /** Lado maior da imagem salva, em pixels. */
  lado: number
  aoConfirmar: (imagem: string) => void
  aoCancelar: () => void
}

/**
 * Janela de recorte: a imagem aparece numa moldura do formato escolhido; a pessoa arrasta para enquadrar e usa o zoom
 * (controle, roda do mouse ou pinça) até o pedaço ficar como quer. O que está na moldura é o que fica salvo.
 */
export function RecortarImagem({ fonte, proporcao, lado, aoConfirmar, aoCancelar }: Props) {
  const [imagem, setImagem] = useState<ImageBitmap | null>(null)
  const [erro, setErro] = useState('')
  const [formato, setFormato] = useState(proporcao)
  const [zoom, setZoom] = useState(1)
  const [centro, setCentro] = useState({ cx: 0, cy: 0 })
  const tela = useRef<HTMLCanvasElement>(null)
  const dedos = useRef(new Map<number, { x: number; y: number }>())
  const distanciaAntes = useRef(0)

  // Abre a imagem escolhida e recomeça o enquadramento.
  useEffect(() => {
    if (!fonte) {
      setImagem(null)
      return
    }
    let vivo = true
    let aberta: ImageBitmap | null = null
    setErro('')
    createImageBitmap(fonte)
      .then((b) => {
        if (!vivo) return b.close()
        aberta = b
        setImagem(b)
        setFormato(proporcao)
        setZoom(1)
        setCentro({ cx: b.width / 2, cy: b.height / 2 })
      })
      .catch(() => vivo && setErro('Não deu para abrir essa imagem. Tente JPG ou PNG.'))
    return () => {
      vivo = false
      aberta?.close()
    }
  }, [fonte, proporcao])

  const regiao = imagem ? regiaoDoRecorte(imagem.width, imagem.height, formato, zoom, centro.cx, centro.cy) : null
  const largura = formato >= 1 ? MOLDURA : Math.round(MOLDURA * formato)
  const altura = formato >= 1 ? Math.round(MOLDURA / formato) : MOLDURA

  useEffect(() => {
    const canvas = tela.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx || !imagem || !regiao) return
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(imagem, regiao.x, regiao.y, regiao.w, regiao.h, 0, 0, canvas.width, canvas.height)
  })

  const mudarZoom = (z: number) => {
    if (!imagem || !regiao) return
    // O zoom aproxima do meio da moldura: guarda o centro de agora para a região não pular.
    setCentro(centroDaRegiao(regiao))
    setZoom(Math.min(ZOOM_MAXIMO, Math.max(1, z)))
  }
  const mover = (dx: number, dy: number) => {
    if (!regiao) return
    const c = centroDaRegiao(regiao)
    setCentro({ cx: c.cx + dx, cy: c.cy + dy })
  }

  const aoPressionar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId)
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (dedos.current.size === 2) {
      const [a, b] = [...dedos.current.values()]
      distanciaAntes.current = Math.hypot(a!.x - b!.x, a!.y - b!.y)
    }
  }
  const aoArrastar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const antes = dedos.current.get(e.pointerId)
    if (!antes || !regiao) return
    const caixa = e.currentTarget.getBoundingClientRect()
    dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (dedos.current.size === 2) {
      const [a, b] = [...dedos.current.values()]
      const d = Math.hypot(a!.x - b!.x, a!.y - b!.y)
      if (distanciaAntes.current > 0) mudarZoom(zoom * (d / distanciaAntes.current))
      distanciaAntes.current = d
      return
    }
    // Arrastar a imagem para a direita faz a região andar para a esquerda.
    const porPixel = regiao.w / caixa.width
    mover(-(e.clientX - antes.x) * porPixel, -(e.clientY - antes.y) * porPixel)
  }
  const aoSoltar = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dedos.current.delete(e.pointerId)
    distanciaAntes.current = 0
  }
  const aoTecla = (e: React.KeyboardEvent<HTMLCanvasElement>) => {
    if (!regiao) return
    const passo = regiao.w * 0.05
    const teclas: Record<string, () => void> = {
      ArrowLeft: () => mover(-passo, 0),
      ArrowRight: () => mover(passo, 0),
      ArrowUp: () => mover(0, -passo),
      ArrowDown: () => mover(0, passo),
      '+': () => mudarZoom(zoom + 0.25),
      '=': () => mudarZoom(zoom + 0.25),
      '-': () => mudarZoom(zoom - 0.25),
    }
    const f = teclas[e.key]
    if (f) {
      e.preventDefault()
      f()
    }
  }

  function confirmar() {
    if (!imagem || !regiao) return
    const { largura: w, altura: h } = tamanhoReduzido(regiao.w, regiao.h, lado)
    const saida = document.createElement('canvas')
    saida.width = w
    saida.height = h
    const ctx = saida.getContext('2d')
    if (!ctx) {
      setErro('Seu navegador não conseguiu processar a imagem.')
      return
    }
    ctx.drawImage(imagem, regiao.x, regiao.y, regiao.w, regiao.h, 0, 0, w, h)
    aoConfirmar(saida.toDataURL('image/jpeg', 0.82))
  }

  return (
    <Dialogo
      aberto={!!fonte}
      titulo="Recortar imagem"
      aoFechar={aoCancelar}
      rodape={
        <>
          <button type="button" className="botao" onClick={aoCancelar}>
            Cancelar
          </button>
          <button type="button" className="botao botao--primario" onClick={confirmar} disabled={!imagem}>
            Usar este recorte
          </button>
        </>
      }
    >
      <div className="recorte">
        {erro && (
          <p className="aviso" role="alert">
            {erro}
          </p>
        )}
        <div className="segmentos" role="group" aria-label="Formato do recorte">
          {FORMATOS.map((f) => (
            <button key={f.id} type="button" aria-pressed={Math.abs(formato - f.proporcao) < 0.001} onClick={() => setFormato(f.proporcao)}>
              {f.nome}
            </button>
          ))}
        </div>
        <canvas
          ref={tela}
          className="recorte__moldura"
          width={largura * 2}
          height={altura * 2}
          style={{ aspectRatio: String(formato), inlineSize: `min(100%, ${largura}px)` }}
          tabIndex={0}
          role="img"
          aria-label="Imagem a recortar. Arraste para enquadrar; as setas movem e + e − dão zoom."
          onPointerDown={aoPressionar}
          onPointerMove={aoArrastar}
          onPointerUp={aoSoltar}
          onPointerCancel={aoSoltar}
          onWheel={(e) => {
            e.preventDefault()
            mudarZoom(zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))
          }}
          onKeyDown={aoTecla}
        />
        <label className="campo recorte__zoom">
          <span className="rotulo">Zoom</span>
          <input type="range" min={1} max={ZOOM_MAXIMO} step={0.05} value={zoom} onChange={(e) => mudarZoom(Number(e.target.value))} aria-label="Zoom" />
        </label>
        <p className="campo__ajuda">Arraste a imagem para enquadrar. O que aparece na moldura é o que fica.</p>
      </div>
    </Dialogo>
  )
}
