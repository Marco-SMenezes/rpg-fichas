/** Menu vertical do editor: ferramentas em ícones sobre o canto do mapa; os objetos abrem ao lado. */
import { useState } from 'react'
import { FUNDOS, OBJETOS, type TipoDeFundo, type TipoDeObjeto } from '../../../mapas/mapa'
import { Icone } from '../../componentes/Icone'
import { IconeDoMapa, IconeDoObjeto } from './IconesDoMapa'
import { AmostraDoFundo } from './ObjetoDoMapa'

export type Ferramenta = 'mover' | 'sala' | 'agua' | 'parede' | 'porta' | 'objeto' | 'apagar'
const FERRAMENTAS: { id: Ferramenta; nome: string }[] = [
  { id: 'mover', nome: 'Mover' },
  { id: 'sala', nome: 'Sala' },
  { id: 'agua', nome: 'Água' },
  { id: 'parede', nome: 'Parede' },
  { id: 'porta', nome: 'Porta' },
  { id: 'objeto', nome: 'Objeto' },
  { id: 'apagar', nome: 'Apagar' },
]

export function MenuDoMapa({
  ferramenta,
  objeto,
  fundo,
  aoEscolher,
  aoEscolherObjeto,
  aoEscolherFundo,
}: {
  ferramenta: Ferramenta
  objeto: TipoDeObjeto
  aoEscolher: (f: Ferramenta) => void
  aoEscolherObjeto: (o: TipoDeObjeto) => void
  fundo: TipoDeFundo
  aoEscolherFundo: (f: TipoDeFundo) => void
}) {
  const [aberto, setAberto] = useState(true)
  // A segunda coluna: os objetos ou os fundos.
  const [lista, setLista] = useState<'objeto' | 'fundo' | null>(null)
  const atual = FERRAMENTAS.find((f) => f.id === ferramenta)!
  // O botão de objeto mostra o desenho do que está escolhido.
  const marca = (f: Ferramenta) => (f === 'objeto' ? <IconeDoObjeto tipo={objeto} /> : <IconeDoMapa tipo={f} />)

  const botao = (f: (typeof FERRAMENTAS)[number], aoTocar: () => void) => (
    <button key={f.id} type="button" className="mapa__item" aria-label={f.nome} title={f.nome} aria-pressed={ferramenta === f.id} onClick={aoTocar}>
      {marca(f.id)}
    </button>
  )

  return (
    <div className="mapa__menu">
      <div className="mapa__coluna" role="group" aria-label="Ferramentas">
        <button
          type="button"
          className="mapa__item"
          aria-label={aberto ? 'Esconder o menu' : 'Mostrar o menu'}
          title={aberto ? 'Esconder o menu' : 'Mostrar o menu'}
          aria-expanded={aberto}
          onClick={() => {
            setAberto(!aberto)
            setLista(null)
          }}
        >
          <Icone nome={aberto ? 'voltar' : 'avancar'} tamanho={24} />
        </button>
        {aberto ? (
          <>
            {FERRAMENTAS.map((f) =>
              botao(f, () => {
                aoEscolher(f.id)
                setLista(f.id === 'objeto' && lista !== 'objeto' ? 'objeto' : null)
              }),
            )}
            <button
              type="button"
              className="mapa__item mapa__item--fundo"
              aria-label="Fundo"
              title="Fundo"
              aria-expanded={lista === 'fundo'}
              onClick={() => setLista(lista === 'fundo' ? null : 'fundo')}
            >
              <IconeDoMapa tipo="fundo" />
            </button>
          </>
        ) : (
          botao(atual, () => setAberto(true))
        )}
      </div>
      {aberto && lista === 'objeto' && (
        <div className="mapa__coluna mapa__coluna--objetos" role="group" aria-label="Objeto">
          {OBJETOS.map((o) => (
            <button
              key={o.tipo}
              type="button"
              className="mapa__item"
              aria-label={o.nome}
              title={o.nome}
              aria-pressed={objeto === o.tipo}
              onClick={() => {
                aoEscolherObjeto(o.tipo)
                setLista(null)
              }}
            >
              <IconeDoObjeto tipo={o.tipo} />
            </button>
          ))}
        </div>
      )}
      {aberto && lista === 'fundo' && (
        <div className="mapa__coluna" role="group" aria-label="Fundo">
          {FUNDOS.map((f) => (
            <button
              key={f.tipo}
              type="button"
              className="mapa__item"
              aria-label={f.nome}
              title={f.nome}
              aria-pressed={fundo === f.tipo}
              onClick={() => {
                aoEscolherFundo(f.tipo)
                setLista(null)
              }}
            >
              <AmostraDoFundo tipo={f.tipo} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
