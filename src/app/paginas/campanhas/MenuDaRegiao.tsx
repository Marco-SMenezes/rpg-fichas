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

/** RASCUNHO (prévia B): barra de ícones embaixo, opções em grade. */
export function MenuEmbaixo(p: Props & { aberta: boolean; raio: number; aoEscolherRaio: (r: number) => void }) {
  const img = (n: string) => <img className="mapa__amostra" src={`${mapas}icones/${p.estilo}-${n}.webp`} alt="" />
  const lugar = (t: TipoDeLugar) => (t === 'nome' ? <span className="mapa__amostra mapa__amostra--simbolo previa__aa">Aa</span> : <AmostraDeLugar tipo={t} visao={p.visao} />)
  const item = (chave: string, nome: string, marcado: boolean, desenho: ReactNode, tocar: () => void) => (
    <button key={chave} type="button" className="previa__item" aria-pressed={marcado} onClick={tocar}>
      {desenho}
      <span>{nome}</span>
    </button>
  )
  const comPincel = p.ferramenta === 'terreno' || p.ferramenta === 'apagar'
  const temGaveta = p.aberta && (comPincel || p.ferramenta === 'lugar')
  return (
    <div className="previa">
      {temGaveta && (
        <div className="previa__gaveta">
          {p.ferramenta === 'terreno' && (
            <>
              <div className="previa__grade">{TERRENOS.map((t) => item(t.letra, t.nome, p.terreno === t.letra, img(t.letra), () => p.aoEscolherTerreno(t.letra)))}</div>
              <p>Por cima do terreno</p>
              <div className="previa__grade">
                {POR_CIMA.map((t) => item(t.tipo, t.tipo === 'limpar' ? 'Tirar' : t.nome, p.terreno === t.tipo, t.tipo === 'limpar' ? <Simbolo tipo="apagar" /> : img(t.tipo), () => p.aoEscolherTerreno(t.tipo)))}
              </div>
            </>
          )}
          {p.ferramenta === 'lugar' && <div className="previa__grade">{TIPOS_DE_LUGAR.map((t) => item(t.tipo, t.nome, p.tipo === t.tipo, lugar(t.tipo), () => p.aoEscolherTipo(t.tipo)))}</div>}
          {comPincel && (
            <div className="previa__pinceis">
              {[[1, 'Fino', 8], [2.2, 'Médio', 16], [4.5, 'Largo', 28]].map(([r, n, d]) => (
                <button key={n} type="button" className="previa__item" aria-label={String(n)} aria-pressed={p.raio === r} onClick={() => p.aoEscolherRaio(r as number)}>
                  <i style={{ width: d as number, height: d as number }} />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
      <div className="previa__barra">
        {p.ferramentas.map((f) =>
          item(
            f.id,
            f.nome,
            p.ferramenta === f.id,
            f.id === 'mover' || f.id === 'apagar' ? <Simbolo tipo={f.id} /> : f.id === 'terreno' ? (p.terreno.length === 1 ? img(p.terreno) : img('arvores')) : f.id === 'lugar' ? lugar(p.tipo) : img(f.id),
            () => p.aoEscolher(f.id),
          ),
        )}
      </div>
    </div>
  )
}
