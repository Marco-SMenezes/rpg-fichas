/** Menu vertical do editor: ferramentas em ícones sobre o canto do mapa; os objetos abrem ao lado. */
import { useState } from 'react'
import { OBJETOS, type TipoDeObjeto } from '../../../mapas/mapa'
import { Icone } from '../../componentes/Icone'
import { AmostraDaFerramenta, AmostraDoObjeto } from './ObjetoDoMapa'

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
  aoEscolher,
  aoEscolherObjeto,
}: {
  ferramenta: Ferramenta
  objeto: TipoDeObjeto
  aoEscolher: (f: Ferramenta) => void
  aoEscolherObjeto: (o: TipoDeObjeto) => void
}) {
  const [aberto, setAberto] = useState(true)
  const [objetos, setObjetos] = useState(false)
  const atual = FERRAMENTAS.find((f) => f.id === ferramenta)!
  // O botão de objeto mostra o desenho do que está escolhido.
  const marca = (f: Ferramenta) => (f === 'objeto' ? <AmostraDoObjeto tipo={objeto} /> : <AmostraDaFerramenta tipo={f} />)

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
            setObjetos(false)
          }}
        >
          <Icone nome={aberto ? 'voltar' : 'avancar'} tamanho={24} />
        </button>
        {aberto
          ? FERRAMENTAS.map((f) =>
              botao(f, () => {
                aoEscolher(f.id)
                setObjetos(f.id === 'objeto' && !objetos)
              }),
            )
          : botao(atual, () => setAberto(true))}
      </div>
      {aberto && objetos && (
        <div className="mapa__coluna" role="group" aria-label="Objeto">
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
                setObjetos(false)
              }}
            >
              <AmostraDoObjeto tipo={o.tipo} />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
