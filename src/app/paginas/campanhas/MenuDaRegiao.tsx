/** No computador, as ferramentas do mapa de região: um menu de ícones sobre o mapa, como o do mapa de batalha. */
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LADOS, desenharPovoado, type TipoDesenhado, type Visao } from '../../../mapas/casas'
import { POR_CIMA, TERRENOS, TIPOS_DE_LUGAR, type EstiloDeRegiao, type PorCima, type Terreno, type TipoDeLugar } from '../../../mapas/regiao'
import { Simbolo } from './IconesDoMapa'

export type FerramentaDeRegiao = 'mover' | 'terreno' | 'rios' | 'estradas' | 'lugar' | 'apagar'

interface Props {
  ferramentas: readonly { id: FerramentaDeRegiao; nome: string }[]
  ferramenta: FerramentaDeRegiao
  terreno: Terreno | PorCima
  tipo: TipoDeLugar
  estilo: EstiloDeRegiao
  visao: Visao
  aoEscolher: (f: FerramentaDeRegiao) => void
  aoEscolherTerreno: (t: Terreno | PorCima) => void
  aoEscolherTipo: (t: TipoDeLugar) => void
  grade: boolean
  aoQuadricular: () => void
}

const mapas = `${import.meta.env.BASE_URL}mapas/regiao/`

/** O próprio desenho do lugar, encolhido para caber no botão. */
function AmostraDeLugar({ tipo, visao }: { tipo: TipoDesenhado; visao: Visao }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const g = ref.current?.getContext('2d')
    if (!g) return
    const escala = 84 / LADOS[tipo]
    g.clearRect(0, 0, 84, 84)
    g.setTransform(escala, 0, 0, escala, 0, 0)
    desenharPovoado(g, tipo, visao, LADOS[tipo] / 2, LADOS[tipo] / 2, 4242, escala)
  }, [tipo, visao])
  return <canvas ref={ref} className="mapa__amostra" width={84} height={84} aria-hidden="true" />
}

export function MenuDaRegiao(p: Props) {
  const [lista, setLista] = useState<'terreno' | 'lugar' | null>(null)
  // Os recortes saem do próprio desenho: ferramentas/icones-regiao.mjs.
  const amostra = (nome: string) => <img className="mapa__amostra" src={`${mapas}icones/${p.estilo}-${nome}.webp`} alt="" />
  const pincel = (t: Terreno | PorCima) => (t === 'limpar' ? <Simbolo tipo="apagar" /> : amostra(t))
  const lugar = (t: TipoDeLugar) => (t === 'nome' ? <span aria-hidden="true">Aa</span> : <AmostraDeLugar tipo={t} visao={p.visao} />)
  const desenho = (f: FerramentaDeRegiao): ReactNode => {
    if (f === 'mover' || f === 'apagar') return <Simbolo tipo={f} />
    if (f === 'terreno') return pincel(p.terreno)
    if (f === 'lugar') return lugar(p.tipo)
    return amostra(f)
  }
  const botao = (chave: string, nome: string, marcado: boolean, conteudo: ReactNode, tocar: () => void) => (
    <button key={chave} type="button" className="mapa__item" aria-label={nome} title={nome} aria-pressed={marcado} onClick={tocar}>
      {conteudo}
    </button>
  )

  return (
    <div className="mapa__menu">
      <div className="mapa__coluna" role="group" aria-label="Ferramentas">
        {p.ferramentas.map((f) =>
          botao(f.id, f.nome, p.ferramenta === f.id, desenho(f.id), () => {
            p.aoEscolher(f.id)
            setLista((f.id === 'terreno' || f.id === 'lugar') && lista !== f.id ? f.id : null)
          }),
        )}
        {p.estilo !== 'hexagonos' && (
          <button
            type="button"
            className="mapa__item"
            data-separado
            aria-label="Quadriculado"
            title="Quadriculado"
            aria-pressed={p.grade}
            onClick={p.aoQuadricular}
          >
            <svg className="mapa__amostra mapa__amostra--simbolo" viewBox="0 0 30 30" aria-hidden="true">
              <path d="M11 4v22M19 4v22M4 11h22M4 19h22" stroke="currentColor" strokeWidth={2} />
            </svg>
          </button>
        )}
      </div>
      {lista && lista === p.ferramenta && (
        <div className="mapa__coluna" role="group" aria-label={lista === 'terreno' ? 'Terreno' : 'Tipo de lugar'}>
          {lista === 'terreno'
            ? TERRENOS.map((t) =>
                botao(t.letra, t.nome, p.terreno === t.letra, amostra(t.letra), () => {
                  p.aoEscolherTerreno(t.letra)
                  setLista(null)
                }),
              )
            : TIPOS_DE_LUGAR.map((t) =>
                botao(t.tipo, t.nome, p.tipo === t.tipo, lugar(t.tipo), () => {
                  p.aoEscolherTipo(t.tipo)
                  setLista(null)
                }),
              )}
        </div>
      )}
      {lista === 'terreno' && p.ferramenta === 'terreno' && (
        <div className="mapa__coluna" role="group" aria-label="Por cima">
          {POR_CIMA.map((t) =>
            botao(t.tipo, t.nome, p.terreno === t.tipo, pincel(t.tipo), () => {
              p.aoEscolherTerreno(t.tipo)
              setLista(null)
            }),
          )}
        </div>
      )}
    </div>
  )
}
