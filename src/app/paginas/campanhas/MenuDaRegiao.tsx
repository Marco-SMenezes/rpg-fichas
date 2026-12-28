/** No computador, as ferramentas do mapa de região: um menu de ícones sobre o mapa, como o do mapa de batalha. */
import { useState, type ReactNode } from 'react'
import { SPRITES } from '../../../mapas/desenhoRegiao'
import { TERRENOS, TIPOS_DE_LUGAR, type EstiloDeRegiao, type Terreno, type TipoDeLugar } from '../../../mapas/regiao'
import { Simbolo } from './IconesDoMapa'

export type FerramentaDeRegiao = 'mover' | 'terreno' | 'rios' | 'estradas' | 'lugar' | 'apagar'

interface Props {
  ferramentas: readonly { id: FerramentaDeRegiao; nome: string }[]
  ferramenta: FerramentaDeRegiao
  terreno: Terreno
  tipo: TipoDeLugar
  estilo: EstiloDeRegiao
  aoEscolher: (f: FerramentaDeRegiao) => void
  aoEscolherTerreno: (t: Terreno) => void
  aoEscolherTipo: (t: TipoDeLugar) => void
}

const mapas = `${import.meta.env.BASE_URL}mapas/regiao/`

export function MenuDaRegiao(p: Props) {
  const [lista, setLista] = useState<'terreno' | 'lugar' | null>(null)
  // Os recortes saem do próprio desenho: ferramentas/icones-regiao.mjs.
  const amostra = (nome: string) => <img className="mapa__amostra" src={`${mapas}icones/${p.estilo}-${nome}.webp`} alt="" />
  const lugar = (t: TipoDeLugar) =>
    t === 'nome' ? <span aria-hidden="true">Aa</span> : <img className="mapa__amostra" src={`${mapas}${SPRITES[t].arquivo}.webp`} alt="" />
  const desenho = (f: FerramentaDeRegiao): ReactNode => {
    if (f === 'mover' || f === 'apagar') return <Simbolo tipo={f} />
    if (f === 'terreno') return amostra(p.terreno)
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
    </div>
  )
}
