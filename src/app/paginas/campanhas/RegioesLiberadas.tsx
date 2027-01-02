/** Aba Mapas do jogador: os mapas de região e de cidade que o mestre liberou, só para olhar. */
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type MouseEvent } from 'react'
import { alturaDa, larguraDa, numeradasDa, pecaEm, type Cidade } from '../../../mapas/cidade'
import { desenharCidade } from '../../../mapas/desenhoCidade'
import { CELULA, desenharRegiao } from '../../../mapas/desenhoRegiao'
import { colunasDe, linhasDe, lugarEm, numerados, type Regiao } from '../../../mapas/regiao'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { listarRegioesLiberadas, ouvirRegioes } from '../../../nuvem/mapas'
import { Icone } from '../../componentes/Icone'
import { useMouseNoMapa, usePinca } from './gestosDoMapa'
import { BotoesDoMapa, TopoDoMapa } from './TelaDoMapa'
import { useCarga } from './usarCarga'
import { RosaDosVentos } from './RosaDosVentos'
import { ListaDeNumeros } from './ListaDeNumeros'
import { caminho } from '../../rotas'
import { InterioresDaCidade, semTeto } from './InterioresDaCidade'
import '../../estilos/mapas.css'
import { LupaDaCidade } from './LupaDaCidade'

export function RegioesLiberadas({ c, abrir }: { c: MinhaCampanha; abrir: string | null }) {
  const { dados: regioes, erro, recarregar } = useCarga(() => listarRegioesLiberadas(c.id), [c.id])
  const aberta = regioes?.find((r) => r.id === abrir)
  // O que o mestre revela aparece sem recarregar a página.
  const atualizar = useRef(recarregar)
  atualizar.current = recarregar
  useEffect(() => ouvirRegioes(c.id, () => void atualizar.current()), [c.id])

  if (aberta) return <Folha key={aberta.id} voltar={caminho.campanha(c.id, 'mapas')} nome={aberta.nome} mapa={aberta.dados} />

  return (
    <section className="bloco mapas" aria-labelledby="t-mapas">
      <h2 id="t-mapas">Mapas</h2>
      {erro && (
        <p className="aviso" role="alert">
          {erro}
        </p>
      )}
      {!regioes ? (
        !erro && <p className="suave">Carregando os mapas…</p>
      ) : !regioes.length ? (
        <p className="suave">O mestre ainda não liberou nenhum mapa.</p>
      ) : (
        <ul className="mapas__lista">
          {regioes.map((r) => (
            <li key={r.id}>
              <a className="mapas__item" href={caminho.campanha(c.id, 'mapas', r.id)}>
                <strong>{r.nome}</strong>
                <span className="suave">{'cidade' in r.dados ? 'Cidade' : 'Região'}</span>
              </a>
            </li>
          ))}
        </ul>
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
  if (!('cidade' in mapa)) return lugarEm(mapa, { x: fx * colunasDe(mapa), y: fy * linhasDe(mapa) })
  const p = pecaEm(mapa, { x: fx * larguraDa(mapa), y: fy * alturaDa(mapa) })
  // Só o que o mestre revelou tem o que mostrar.
  return p && (p.nome || p.descricao) ? p : null
}

function desenhar(tela: HTMLCanvasElement, mapa: Regiao | Cidade, marcado: Marcado | null, perto: boolean) {
  if ('cidade' in mapa) desenharCidade(tela, mapa, mapa.pecas.find((p) => p === marcado) ?? null, false, semTeto(mapa.interiores ?? {}))
  else desenharRegiao(tela, mapa, mapa.lugares.find((l) => l === marcado) ?? null, undefined, false, perto)
}

function Folha({ voltar, nome, mapa }: { voltar: string; nome: string; mapa: Regiao | Cidade }) {
  const [pronto, setPronto] = useState(false)
  const [marcado, setMarcado] = useState<Marcado | null>(null)
  const [zoom, setZoom] = useState(1)
  const perto = mapa.nomes === 'zoom' && zoom >= 1.5
  // Na cidade, de perto o desenho recebe o mapa sem o modo, e escreve todos os nomes.
  const desenhada = useMemo(() => ('cidade' in mapa && perto ? { ...mapa, nomes: undefined } : mapa), [mapa, perto])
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
    if (pronto) desenhar(tela.current!, desenhada, escolhido, perto)
  }, [desenhada, pronto, escolhido, perto])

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

  const [largura, altura] = 'cidade' in mapa ? [larguraDa(mapa), alturaDa(mapa)] : [colunasDe(mapa) * CELULA, linhasDe(mapa) * CELULA]
  const zoomMaximo = 3 * Math.max(1, largura / 1000, altura / 1300)
  return (
    <section className="bloco mapas regiao editor-mapa" aria-label={`Mapa ${nome}`}>
      <TopoDoMapa voltar={voltar} nome={nome}>
        <BotoesDoMapa
          podeDiminuir={zoom > 1}
          aoDiminuir={() => setZoom((z) => Math.max(1, z - 0.5))}
          podeAumentar={zoom < zoomMaximo}
          aoAumentar={() => setZoom((z) => Math.min(zoomMaximo, z + 0.5))}
        />
      </TopoDoMapa>
      <div className="editor-mapa__corpo">
        <div className="editor-mapa__area">
          <div className="regiao__janela">
            <div className="regiao__quadro regiao__quadro--mao" ref={quadro}>
              <div className="regiao__folha" ref={folha} style={{ '--proporcao': largura / altura, '--zoom': zoom } as CSSProperties}>
                <canvas ref={tela} className="regiao__tela" width={largura} height={altura} role="img" aria-label={`Mapa ${nome}`} onClick={tocar} />
                {'cidade' in mapa && (
                  <LupaDaCidade
                    quadro={quadro}
                    folha={folha}
                    cidade={desenhada as Cidade}
                    marcada={mapa.pecas.find((p) => p === escolhido) ?? null}
                    semDesenho={semTeto(mapa.interiores ?? {})}
                    zoom={zoom}
                  />
                )}
                {'cidade' in mapa && <InterioresDaCidade cidade={mapa} interiores={mapa.interiores ?? {}} />}
              </div>
            </div>
            {!('cidade' in mapa) && <RosaDosVentos estilo={mapa.estilo} pronto={pronto} />}
          </div>
          <ListaDeNumeros<Marcado>
            lugares={mapa.nomes !== 'numeros' ? [] : 'cidade' in mapa ? numeradasDa(mapa) : numerados(mapa)}
            marcado={escolhido}
            aoTocar={setMarcado}
          />
        </div>
        {escolhido && (
          <div className="mapa__controles">
            <div className="regiao__ficha" role="region" aria-label={escolhido.nome || 'Lugar sem nome'}>
              <div className="regiao__titulo">
                <h3>{escolhido.nome || 'Lugar sem nome'}</h3>
                <button type="button" className="botao botao--fantasma botao--icone" aria-label="Fechar o lugar" onClick={() => setMarcado(null)}>
                  <Icone nome="fechar" />
                </button>
              </div>
              {escolhido.descricao && <p>{escolhido.descricao}</p>}
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
