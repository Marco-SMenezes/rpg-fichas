/** Menu vertical do editor: ferramentas em ícones sobre o canto do mapa; os objetos abrem ao lado. */
import { useState } from 'react'
import { OBJETOS, type TipoDeObjeto } from '../../../mapas/mapa'
import { Icone, type NomeIcone } from '../../componentes/Icone'
import { AmostraDoObjeto } from './ObjetoDoMapa'

export type Ferramenta = 'mover' | 'sala' | 'agua' | 'parede' | 'porta' | 'objeto' | 'apagar'
const FERRAMENTAS: { id: Ferramenta; nome: string; icone: NomeIcone }[] = [
  { id: 'mover', nome: 'Mover', icone: 'mapa_mover' },
  { id: 'sala', nome: 'Sala', icone: 'mapa_sala' },
  { id: 'agua', nome: 'Água', icone: 'mapa_agua' },
  { id: 'parede', nome: 'Parede', icone: 'mapa_parede' },
  { id: 'porta', nome: 'Porta', icone: 'mapa_porta' },
  { id: 'objeto', nome: 'Objeto', icone: 'mapa_objeto' },
  { id: 'apagar', nome: 'Apagar', icone: 'mapa_apagar' },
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
  const marca = (f: (typeof FERRAMENTAS)[number]) =>
    f.id === 'objeto' && ferramenta === 'objeto' ? <AmostraDoObjeto tipo={objeto} /> : <Icone nome={f.icone} tamanho={24} />

  const botao = (f: (typeof FERRAMENTAS)[number], aoTocar: () => void) => (
    <button key={f.id} type="button" className="mapa__item" aria-label={f.nome} title={f.nome} aria-pressed={ferramenta === f.id} onClick={aoTocar}>
      {marca(f)}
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
