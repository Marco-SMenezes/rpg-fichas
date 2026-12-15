import { useEffect, useState } from 'react'
import { FUNDOS, LARGURAS, LETRAS, type VisualDeAnotacoes } from '../../anotacoes/visual'
import { Dialogo } from './Dialogo'
import { Icone } from './Icone'
import { aplicarVisual, limparVisual, useVisualDeAnotacoes } from './visualDeAnotacoes'

/** Botão de paleta (só o ícone, como o do tema do site) que muda fundo, letra e largura das anotações. Aplica o que foi escolhido enquanto estiver na tela. */
export function PersonalizarAnotacoes() {
  const [aberto, setAberto] = useState(false)
  const [visual, setVisual] = useVisualDeAnotacoes()

  useEffect(() => {
    aplicarVisual(visual)
  }, [visual])
  useEffect(() => limparVisual, [])

  const grupo = <T extends string>(titulo: string, lista: [T, string][], campo: keyof VisualDeAnotacoes) => (
    <div className="campo">
      <span className="rotulo">{titulo}</span>
      <div className="segmentos" role="group" aria-label={titulo}>
        {lista.map(([id, nome]) => (
          <button key={id} type="button" aria-pressed={visual[campo] === id} onClick={() => setVisual({ ...visual, [campo]: id })}>
            {nome}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <>
      <button type="button" className="botao botao--fantasma botao--icone anotacoes__personalizar" onClick={() => setAberto(true)} aria-label="Personalizar anotações" title="Personalizar anotações">
        <Icone nome="paleta" />
      </button>
      <Dialogo aberto={aberto} titulo="Personalizar anotações" aoFechar={() => setAberto(false)}>
        <div className="personalizar-anotacoes">
          {grupo('Fundo da escrita', FUNDOS, 'fundo')}
          {grupo('Tamanho da letra', LETRAS, 'letra')}
          {grupo('Largura do texto', LARGURAS, 'largura')}
        </div>
      </Dialogo>
    </>
  )
}
