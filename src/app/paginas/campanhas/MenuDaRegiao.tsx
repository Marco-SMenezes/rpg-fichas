/**
 * As ferramentas do mapa de região, com os desenhos como ícones. No computador, um menu sobre o mapa,
 * como o do mapa de batalha; no celular, uma barra embaixo, com o nome em cada ícone.
 */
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

export const PINCEIS = [
  { raio: 1, nome: 'Fino', lado: 8 },
  { raio: 2.2, nome: 'Médio', lado: 16 },
  { raio: 4.5, nome: 'Largo', lado: 28 },
]

/** Os desenhos dos botões, iguais nos dois menus. */
function desenhosDe(p: Props) {
  // Os recortes saem do próprio desenho: ferramentas/icones-regiao.mjs.
  const amostra = (nome: string) => <img className="mapa__amostra" src={`${mapas}icones/${p.estilo}-${nome}.webp`} alt="" />
  const pincel = (t: Terreno | PorCima) => (t === 'limpar' ? <Simbolo tipo="apagar" /> : amostra(t))
  const lugar = (t: TipoDeLugar) =>
    t === 'nome' ? (
      <span className="mapa__amostra mapa__amostra--simbolo regiao__letras" aria-hidden="true">
        Aa
      </span>
    ) : (
      <AmostraDeLugar tipo={t} visao={p.visao} />
    )
  const ferramenta = (f: FerramentaDeRegiao): ReactNode => {
    if (f === 'mover' || f === 'apagar') return <Simbolo tipo={f} />
    if (f === 'terreno') return pincel(p.terreno)
    if (f === 'lugar') return lugar(p.tipo)
    return amostra(f)
  }
  return { amostra, pincel, lugar, ferramenta }
}

export function MenuDaRegiao(p: Props) {
  const [lista, setLista] = useState<'terreno' | 'lugar' | null>(null)
  const { amostra, pincel, lugar, ferramenta: desenho } = desenhosDe(p)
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
            // As opções só abrem no segundo toque, como nos outros mapas.
            setLista((f.id === 'terreno' || f.id === 'lugar') && p.ferramenta === f.id && lista !== f.id ? f.id : null)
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

interface PropsDaBarra extends Props {
  /** A gaveta de opções da ferramenta escolhida. */
  aberta: boolean
  aoAbrir: (aberta: boolean) => void
  raio: number
  aoEscolherRaio: (raio: number) => void
}

export function BarraDaRegiao(p: PropsDaBarra) {
  const { amostra, pincel, lugar, ferramenta } = desenhosDe(p)
  const item = (chave: string, nome: string, marcado: boolean, desenho: ReactNode, tocar: () => void, curto = nome) => (
    <button key={chave} type="button" className="regiao__item" aria-label={nome} aria-pressed={marcado} onClick={tocar}>
      {desenho}
      <span>{curto}</span>
    </button>
  )
  const comPincel = p.ferramenta === 'terreno' || p.ferramenta === 'apagar'
  const fechar = () => p.aoAbrir(false)

  return (
    <div className="regiao__barra">
      {p.aberta && (comPincel || p.ferramenta === 'lugar') && (
        <div className="regiao__gaveta">
          {p.ferramenta === 'terreno' && (
            <>
              <div className="regiao__grade" role="group" aria-label="Terreno">
                {TERRENOS.map((t) =>
                  item(t.letra, t.nome, p.terreno === t.letra, amostra(t.letra), () => {
                    p.aoEscolherTerreno(t.letra)
                    fechar()
                  }),
                )}
              </div>
              <span aria-hidden="true">Por cima do terreno</span>
              <div className="regiao__grade" role="group" aria-label="Por cima">
                {POR_CIMA.map((t) =>
                  item(
                    t.tipo,
                    t.nome,
                    p.terreno === t.tipo,
                    pincel(t.tipo),
                    () => {
                      p.aoEscolherTerreno(t.tipo)
                      fechar()
                    },
                    t.tipo === 'limpar' ? 'Tirar' : t.nome,
                  ),
                )}
              </div>
            </>
          )}
          {p.ferramenta === 'lugar' && (
            <div className="regiao__grade regiao__grade--lugares" role="group" aria-label="Tipo de lugar">
              {TIPOS_DE_LUGAR.map((t) =>
                item(t.tipo, t.nome, p.tipo === t.tipo, lugar(t.tipo), () => {
                  p.aoEscolherTipo(t.tipo)
                  fechar()
                }),
              )}
            </div>
          )}
          {comPincel && (
            <div className="regiao__pinceis" role="group" aria-label="Pincel">
              {PINCEIS.map((t) => (
                <button
                  key={t.nome}
                  type="button"
                  className="regiao__item"
                  aria-label={t.nome}
                  aria-pressed={p.raio === t.raio}
                  onClick={() => p.aoEscolherRaio(t.raio)}
                >
                  <i style={{ width: t.lado, height: t.lado }} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="regiao__ferramentas" role="group" aria-label="Ferramentas">
        {p.ferramentas.map((f) =>
          item(f.id, f.nome, p.ferramenta === f.id, ferramenta(f.id), () => {
            // Como no mapa de cidade: as opções só abrem no segundo toque.
            p.aoAbrir(f.id === p.ferramenta && !p.aberta)
            p.aoEscolher(f.id)
          }),
        )}
        {p.estilo !== 'hexagonos' &&
          item(
            'grade',
            'Quadriculado',
            p.grade,
            <svg className="mapa__amostra mapa__amostra--simbolo" viewBox="0 0 30 30" aria-hidden="true">
              <path d="M11 4v22M19 4v22M4 11h22M4 19h22" stroke="currentColor" strokeWidth={2} />
            </svg>,
            p.aoQuadricular,
            'Grade',
          )}
      </div>
    </div>
  )
}
