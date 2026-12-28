/** Aba Mapas do jogador: os mapas de região que o mestre liberou, só para olhar. */
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { ALTURA, LARGURA, carregarImagens, desenharRegiao, type Imagens } from '../../../mapas/desenhoRegiao'
import { COLUNAS, LINHAS, lugarEm, type Lugar, type Regiao } from '../../../mapas/regiao'
import type { MinhaCampanha } from '../../../nuvem/campanhas'
import { listarRegioesLiberadas, ouvirRegioes } from '../../../nuvem/mapas'
import { Icone } from '../../componentes/Icone'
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
          <Folha key={aberta.id} nome={aberta.nome} regiao={aberta.dados} />
        </>
      )}
    </section>
  )
}

function Folha({ nome, regiao }: { nome: string; regiao: Regiao }) {
  const [imagens, setImagens] = useState<Imagens | null>(null)
  const [marcado, setMarcado] = useState<Lugar | null>(null)
  const [zoom, setZoom] = useState(1)
  const tela = useRef<HTMLCanvasElement>(null)
  const escolhido = marcado && regiao.lugares.includes(marcado) ? marcado : null

  useEffect(() => {
    let vivo = true
    void Promise.all([carregarImagens(), document.fonts.load('700 30px Alegreya'), document.fonts.load('italic 400 30px Alegreya')]).then(
      ([i]) => vivo && setImagens(i),
    )
    return () => {
      vivo = false
    }
  }, [])
  useEffect(() => {
    if (imagens) desenharRegiao(tela.current!, regiao, imagens, escolhido)
  }, [regiao, imagens, escolhido])

  // Um clique, e não um toque qualquer: arrastar para andar pelo mapa não marca nada.
  const tocar = (e: MouseEvent) => {
    const q = tela.current!.getBoundingClientRect()
    setMarcado(lugarEm(regiao, { x: ((e.clientX - q.left) / q.width) * COLUNAS, y: ((e.clientY - q.top) / q.height) * LINHAS }))
  }

  return (
    <>
      <div className="regiao__quadro">
        <div className="regiao__folha" style={{ width: `${zoom * 100}%` }}>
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
            onClick={() => setZoom((z) => z - 0.5)}
          >
            <Icone nome="menos" />
          </button>
          <button type="button" className="botao" aria-label="Aumentar o zoom" disabled={zoom >= 3} onClick={() => setZoom((z) => z + 0.5)}>
            <Icone nome="mais" />
          </button>
        </div>
      </div>
    </>
  )
}
