/** Aba Mapas do jogador: os mapas de região e de cidade que o mestre liberou, só para olhar. */
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { ALTURA_DA_CIDADE, LARGURA_DA_CIDADE, pecaEm, type Cidade } from '../../../mapas/cidade'
import { desenharCidade } from '../../../mapas/desenhoCidade'
import { ALTURA, LARGURA, desenharRegiao } from '../../../mapas/desenhoRegiao'
import { COLUNAS, LINHAS, lugarEm, type Regiao } from '../../../mapas/regiao'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { listarRegioesLiberadas, ouvirRegioes } from '../../../nuvem/mapas'
import { Icone } from '../../componentes/Icone'
import { useMouseNoMapa, usePinca } from './gestosDoMapa'
import { useCarga } from './usarCarga'
import '../../estilos/mapas.css'

export function RegioesLiberadas({ c }: { c: MinhaCampanha }) {
  const { dados: regioes, erro, recarregar } = useCarga(() => listarRegioesLiberadas(c.id), [c.id])
  const [escolhida, setEscolhida] = useState('')
  const aberta = regioes?.find((r) => r.id === escolhida) ?? regioes?.[0]
  // O que o mestre revela aparece sem recarregar a página.
  const atualizar = useRef(recarregar)
  atualizar.current = recarregar
  useEffect(() => ouvirRegioes(c.id, () => void atualizar.current()), [c.id])

  return (
    <section className="bloco mapas regiao" aria-labelledby="t-mapas">
      <h2 id="t-mapas">Mapas</h2>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {!regioes ? (
        !erro && <p className="suave">Carregando os mapas…</p>
      ) : !aberta ? (
        <p className="suave">O mestre ainda não liberou nenhum mapa.</p>
      ) : (
        <>
          {regioes.length > 1 && (
            <div className="segmentos regiao__opcoes" role="group" aria-label="Qual mapa">
              {regioes.map((r) => (
                <button key={r.id} type="button" aria-pressed={r.id === aberta.id} onClick={() => setEscolhida(r.id)}>
                  {r.nome}
                </button>
              ))}
            </div>
          )}
          <Folha key={aberta.id} nome={aberta.nome} mapa={aberta.dados} />
        </>
      )}
    </section>
  )
}

/** O lugar ou a construção tocada. */
interface Marcado {
  nome: string
  descricao?: string
}

function marcadoEm(mapa: Regiao | Cidade, fx: number, fy: number): Marcado | null {
  if (!('cidade' in mapa)) return lugarEm(mapa, { x: fx * COLUNAS, y: fy * LINHAS })
  const p = pecaEm(mapa, { x: fx * LARGURA_DA_CIDADE, y: fy * ALTURA_DA_CIDADE })
  // Só o que o mestre revelou tem o que mostrar.
  return p && (p.nome || p.descricao) ? p : null
}

function desenhar(tela: HTMLCanvasElement, mapa: Regiao | Cidade, marcado: Marcado | null) {
  if ('cidade' in mapa) desenharCidade(tela, mapa, mapa.pecas.find((p) => p === marcado) ?? null)
  else desenharRegiao(tela, mapa, mapa.lugares.find((l) => l === marcado) ?? null)
}

function Folha({ nome, mapa }: { nome: string; mapa: Regiao | Cidade }) {
  const [pronto, setPronto] = useState(false)
  const [marcado, setMarcado] = useState<Marcado | null>(null)
  const [zoom, setZoom] = useState(1)
  const tela = useRef<HTMLCanvasElement>(null)
  const itens: Marcado[] = 'cidade' in mapa ? mapa.pecas : mapa.lugares
  const escolhido = marcado && itens.includes(marcado) ? marcado : null
  const quadro = useRef<HTMLDivElement>(null)
  const folha = useRef<HTMLDivElement>(null)
  // Rodinha: o ponto embaixo do mouse continua embaixo dele.
  const ancora = useRef<{ fx: number; fy: number; x: number; y: number; dedo: boolean } | null>(null)
  const zoomDeAgora = useRef(zoom)
  zoomDeAgora.current = zoom
  const aproximar = (vezes: number, x: number, y: number, dedo = false) => {
    const novo = Math.min(3, Math.max(1, zoomDeAgora.current * vezes))
    if (Math.abs(novo - zoomDeAgora.current) < 0.001) return false
    const r = folha.current!.getBoundingClientRect()
    ancora.current = { fx: (x - r.left) / r.width, fy: (y - r.top) / r.height, x, y, dedo }
    zoomDeAgora.current = novo
    setZoom(novo)
    return true
  }
  const mouse = useMouseNoMapa(quadro, folha, { arrasta: true, zoom: aproximar })
  // Como no editor: dois dedos ou dois toques aproximam o mapa, não a página.
  const toque = useRef<{ x: number; y: number; t: number } | null>(null)
  usePinca(quadro, { aoComecar: () => (toque.current = null), zoom: (vezes, x, y) => aproximar(vezes, x, y, true) })
  useLayoutEffect(() => {
    const a = ancora.current
    ancora.current = null
    // Afastado de todo, o mapa volta para o lugar.
    if (zoom === 1) return mouse.centrar()
    if (!a) return
    const r = folha.current!.getBoundingClientRect()
    const [dx, dy] = [a.x - (r.left + a.fx * r.width), a.y - (r.top + a.fy * r.height)]
    if (!a.dedo) mouse.deslocar(dx, dy)
    else {
      quadro.current!.scrollLeft -= dx
      quadro.current!.scrollTop -= dy
    }
  }, [zoom])

  useEffect(() => {
    let vivo = true
    void Promise.all([document.fonts.load('700 30px Alegreya'), document.fonts.load('italic 400 30px Alegreya')]).then(() => vivo && setPronto(true))
    return () => {
      vivo = false
    }
  }, [])
  useEffect(() => {
    if (pronto) desenhar(tela.current!, mapa, escolhido)
  }, [mapa, pronto, escolhido])

  // Um clique, e não um toque qualquer: arrastar para andar pelo mapa não marca nada.
  const tocar = (e: MouseEvent) => {
    const a = toque.current
    if (a && e.timeStamp - a.t < 300 && Math.hypot(e.clientX - a.x, e.clientY - a.y) < 48) {
      toque.current = null
      aproximar(zoom > 1 ? 1 / zoom : 2.5, e.clientX, e.clientY, true)
    } else toque.current = { x: e.clientX, y: e.clientY, t: e.timeStamp }
    const q = tela.current!.getBoundingClientRect()
    setMarcado(marcadoEm(mapa, (e.clientX - q.left) / q.width, (e.clientY - q.top) / q.height))
  }

  return (
    <>
      <div className="regiao__quadro regiao__quadro--mao" ref={quadro}>
        <div className="regiao__folha" ref={folha} style={{ width: `${zoom * 100}%` }}>
          <canvas ref={tela} className="regiao__tela" width={LARGURA} height={ALTURA} role="img" aria-label={`Mapa ${nome}`} onClick={tocar} />
        </div>
      </div>
      {escolhido && (
        <div className="regiao__ficha" role="region" aria-label={escolhido.nome || 'Lugar sem nome'}>
          <h3>{escolhido.nome || 'Lugar sem nome'}</h3>
          {escolhido.descricao && <p>{escolhido.descricao}</p>}
        </div>
      )}
      <div className="mapa__controles">
        <div className="mapa__linha">
          <button
            type="button"
            className="botao mapa__zoom"
            aria-label="Diminuir o zoom"
            disabled={zoom <= 1}
            onClick={() => setZoom((z) => Math.max(1, z - 0.5))}
          >
            <Icone nome="menos" />
          </button>
          <button
            type="button"
            className="botao"
            aria-label="Aumentar o zoom"
            disabled={zoom >= 3}
            onClick={() => setZoom((z) => Math.min(3, z + 0.5))}
          >
            <Icone nome="mais" />
          </button>
        </div>
      </div>
    </>
  )
}
